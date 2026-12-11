#!/usr/bin/env python3
"""Recolhe as fichas do CNPGB e cruza-as com o OSM que o projeto já tem.

Fonte: https://cnpgb.apambiente.pt/lista_barragens (lista em 9 páginas) e uma
página de detalhe por barragem. Um pedido de cada vez, 1,5 s entre pedidos,
User-Agent identificado e cache local (não repete pedidos).

Saídas:
  data/barragens_cnpgb.geojson   (pontos + ficha técnica normalizada)
  data/barragens_cnpbg.csv       (inspeção rápida)

Regras: campo ausente fica null; unidades na chave; o par OSM exige nome
normalizado compatível e distância <= 2 km; tudo o que não casa é marcado.
"""
from __future__ import annotations

import argparse
import csv
import html
import json
import math
import os
import re
import sys
import time
import unicodedata
import urllib.error
import urllib.request
from datetime import datetime, timezone

BASE = "https://cnpgb.apambiente.pt"
LISTA = BASE + "/lista_barragens"
UA = "brutemaps-dados/1.0 (recolha unica de fichas publicas; contacto bquelhas)"
DELAY = 1.5
CACHE = os.environ.get("CNPGB_CACHE", "/tmp/opencode/cnpbg")
FONTE = "CNPGB/APA — https://cnpgb.apambiente.pt/lista_barragens"

SECOES = {
    "UTILIZAÇÕES", "LOCALIZAÇÃO", "DADOS GERAIS", "CARACTERÍSTICAS HIDROLÓGICAS",
    "CARACTERÍSTICAS DA ALBUFEIRA", "CARACTERÍSTICAS DA BARRAGEM",
    "DESCARREGADOR DE CHEIAS", "DESCARGA DE FUNDO", "CENTRAL HIDROELÉCTRICA",
}


# ---------------------------------------------------------------- rede/cache

def get(url: str, dest: str, tries: int = 4) -> str:
    if os.path.exists(dest):
        return open(dest, encoding="utf-8", errors="ignore").read()
    last = None
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=45) as r:
                body = r.read()
            h = body.decode("utf-8", "ignore")
            if len(h) < 500:
                raise ValueError(f"resposta curta ({len(h)} B)")
            os.makedirs(os.path.dirname(dest), exist_ok=True)
            open(dest, "w", encoding="utf-8").write(h)
            time.sleep(DELAY)
            return h
        except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError, ValueError) as e:
            last = e
            time.sleep(DELAY * (2 ** i))
    raise RuntimeError(f"{url}: {last}")


def recolher_lista() -> dict:
    """Devolve {path: meta} com todas as páginas da lista (0..N)."""
    reg: dict[str, dict] = {}
    paginas = os.path.join(CACHE, "pages")
    h0 = get(LISTA, os.path.join(paginas, "list_0.html"))
    npag = max([int(x) for x in re.findall(r"page=(\d+)", h0)] + [0]) + 1
    for p in range(npag):
        fn = os.path.join(paginas, f"list_{p}.html")
        h = h0 if p == 0 else get(LISTA + f"?page={p}", fn)
        for b in re.split(r'<div class="panel panel-white col-xs-12', h):
            tm = re.search(r'<h4 class="field-content"><a href="(/content/[^"]+)">([^<]+)</a>', b)
            if not tm:
                continue
            path, nome = tm.group(1), html.unescape(tm.group(2)).strip()
            txt = html.unescape(re.sub(r"<[^>]+>", "\n", b))
            txt = re.sub(r"\n\s*\n+", "\n", txt)
            d: dict = {}
            for k in ("Distrito", "Concelho", "Local", "Bacia Hidrográfica", "Linha de Água"):
                mm = re.search(rf"{k}\s+-\s+([^\n]+)", txt)
                d[k] = mm.group(1).strip() if mm else None
            loc = re.search(r'href="(https://(?:www\.)?google\.com/maps[^"]+|https://maps\.app\.goo\.gl/[^"]+)"', b)
            d["maps_url"] = html.unescape(loc.group(1)) if loc else None
            reg[path] = {"nome": nome, **d}
    return reg


def recolher_detalhes(reg: dict) -> None:
    for path, meta in reg.items():
        slug = path.split("/content/")[-1]
        get(BASE + path, os.path.join(CACHE, "detail", slug + ".html"))


# ------------------------------------------------------------------- parsing

def texto(fn: str) -> list[str]:
    h = open(fn, encoding="utf-8", errors="ignore").read()
    h = re.sub(r"<script.*?</script>|<style.*?</style>", "", h, flags=re.S)
    h = re.sub(r"<sup>\s*2\s*</sup>", "²", h, flags=re.I)
    h = re.sub(r"<sup>\s*3\s*</sup>", "³", h, flags=re.I)
    h = re.sub(r"<br\s*/?>", "\n", h, flags=re.I)
    h = re.sub(r"</(div|p|li|h\d|tr|table)>", "\n", h, flags=re.I)
    h = re.sub(r"<[^>]+>", "", h)
    h = html.unescape(h).replace("\xa0", " ")
    linhas = []
    for l in h.split("\n"):
        l = re.sub(r"\s+", " ", l).strip()
        if l:
            linhas.append(l)
    return linhas


def parse_detalhe(fn: str) -> dict:
    linhas = texto(fn)
    out: dict = {}
    secao = None
    vistos: set[str] = set()

    def guarda(label: str, valor: str):
        key = label.lower()
        if key in vistos:
            return
        vistos.add(key)
        out.setdefault(secao or "outros", {})[label] = valor.strip()

    for l in linhas:
        if l.upper() in SECOES:
            secao = l.upper()
            continue
        if l.upper().startswith("GALERIA"):
            secao = None
            continue
        if l.upper().startswith("LOCALIZAÇÃO NO MAPA"):
            continue
        if secao == "CARACTERÍSTICAS DA BARRAGEM" and not re.search(r"\s[-–—]\s", l) and len(l) < 60:
            if re.match(r"(Betão|Aterro|Enrocamento|Alvenaria|Terra|Barragem)", l, re.I):
                out.setdefault("_tipo_barragem", l)
                continue
        m = re.match(r"^(.+?)\s+[-–—]\s*(.*)$", l)
        if m:
            guarda(m.group(1).strip(), m.group(2).strip())
    return out


def num(s: str | None) -> float | None:
    if not s:
        return None
    s = s.strip().replace(" ", "").replace("\u202f", "")
    # "2 x 19 = 38 m" -> usa o último número (resultado)
    if "=" in s and re.search(r"=\s*\d", s):
        s = s.split("=")[-1]
    m = re.search(r"-?\d[\d.,]*", s)
    if not m:
        return None
    s = m.group(0)
    # separadores: vírgula decimal pt; ponto pode ser decimal ou milhar.
    if "," in s and "." in s:
        if s.rfind(",") > s.rfind("."):
            s = s.replace(".", "").replace(",", ".")
        else:
            s = s.replace(",", "")
    elif "," in s:
        if s.count(",") > 1:
            s = s.replace(",", "")
        else:
            s = s.replace(",", ".")
    elif "." in s:
        if s.count(".") > 1:
            s = s.replace(".", "")
        else:
            inteiro, decimal = s.split(".")
            if len(decimal) == 3 and 1 <= len(inteiro) <= 3:
                s = inteiro + decimal  # 1.095 -> 1095
    try:
        return float(s)
    except ValueError:
        return None


def pares(ficha: dict) -> dict[str, str]:
    """Todos os pares secção/label -> valor (primeira ocorrência)."""
    d: dict[str, str] = {}
    for sec, dd in ficha.items():
        if not isinstance(dd, dict):
            continue
        for k, v in dd.items():
            d.setdefault(f"{sec}|{k}", v)
            d.setdefault(k, v)
    return d


def area_m2(v: str | None) -> float | None:
    if not v:
        return None
    s = v.lower().replace(" ", "")
    if "ha" in s:
        n = num(v)
        return n * 10000 if n is not None else None
    m = re.search(r"(-?\d+(?:[.,]\d+)?)km\s*[2²]", s)
    if m:
        return num(m.group(1)) * 1e6
    m = re.search(r"(-?\d+(?:[.,]\d+)?)x1000m\s*[2²]", s)
    if m:
        return num(m.group(1)) * 1000
    m = re.search(r"(-?\d+(?:[.,]\d+)?)\s*m\s*[2²]", s)
    if m:
        return num(m.group(1))
    n = num(v)
    # fichas antigas escrevem só "1733" a querer 1733 x 1000 m2
    if n is not None and n < 100000:
        return n * 1000
    return n


def volume_m3(v: str | None, contexto_capacidade: bool = False) -> float | None:
    if not v:
        return None
    s = v.lower().replace(" ", "")
    m = re.search(r"(-?\d+(?:[.,]\d+)?)hm\s*[3³]", s)
    if m:
        return num(m.group(1)) * 1e6
    m = re.search(r"(-?\d+(?:[.,]\d+)?)x10\s*[3³]", s)
    if m:
        return num(m.group(1)) * 1000
    m = re.search(r"(-?\d+(?:[.,]\d+)?)x1000m\s*[3³]", s)
    if m:
        return num(m.group(1)) * 1000
    m = re.search(r"(-?\d+(?:[.,]\d+)?)\s*m\s*[3³]", s)
    if m:
        return num(m.group(1))
    n = num(v)
    if n is None:
        return None
    if contexto_capacidade and n < 100000:
        # fichas antigas escrevem "10900" a querer 10 900 x 1000 m3
        return n * 1000
    return n


def desenvolvimento(v: str | None) -> float | None:
    if not v:
        return None
    m = re.search(r"(\d+)\s*v[ãa]os\s*de\s*([\d.,]+)\s*m", v, re.I)
    if m:
        return num(m.group(1)) * num(m.group(2))
    return num(v)


def coord_de_url(u: str | None) -> tuple[float, float] | None:
    if not u:
        return None
    m = re.search(r"!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)", u)
    if m:
        return float(m.group(1)), float(m.group(2))
    m = re.search(r"/search/(-?\d+(?:\.\d+)?),\s*\+?(-?\d+(?:\.\d+)?)", u)
    if m:
        return float(m.group(1)), float(m.group(2))
    m = re.search(r"@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)", u)
    if m:
        return float(m.group(1)), float(m.group(2))
    m = re.search(r"ll=(-?\d+(?:\.\d+)?)(?:%2C|,)(-?\d+(?:\.\d+)?)", u)
    if m:
        return float(m.group(1)), float(m.group(2))
    m = re.search(r"%40(-?\d+(?:\.\d+)?)%2C(-?\d+(?:\.\d+)?)", u)
    if m:
        return float(m.group(1)), float(m.group(2))
    return None


def resolver_curto(u: str) -> str | None:
    fn = os.path.join(CACHE, "maps", u.rstrip("/").split("/")[-1] + ".txt")
    if os.path.exists(fn):
        return open(fn).read().strip()
    try:
        req = urllib.request.Request(u, headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=25) as r:
            final = r.url
        os.makedirs(os.path.dirname(fn), exist_ok=True)
        open(fn, "w").write(final)
        time.sleep(DELAY)
        return final
    except Exception as e:
        print(f"  AVISO: link de mapa não resolvido ({u}): {e}", file=sys.stderr)
        return None


# -------------------------------------------------------------- normalização

def norm_nome(s: str | None) -> str:
    if not s:
        return ""
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    s = re.sub(r"\([^)]*\)", " ", s)
    s = re.sub(r"[^a-z0-9]+", " ", s)
    lixo = {"barragem", "albufeira", "acude", "presa", "represa", "de", "da", "do", "das", "dos", "e"}
    return " ".join(t for t in s.split() if t not in lixo)


def nomes_compativeis(a: str | None, b: str | None) -> bool:
    x, y = norm_nome(a), norm_nome(b)
    if not x or not y:
        return False
    return x == y or (min(len(x), len(y)) >= 5 and (x in y or y in x))


def nome_global_compat(a: str | None, b: str | None) -> bool:
    """Mais estrito: para corrigir coordenadas sem distância, exige quase-igualdade."""
    import difflib
    x, y = norm_nome(a), norm_nome(b)
    if not x or not y:
        return False
    if x == y:
        return True
    if difflib.SequenceMatcher(None, x, y).ratio() >= 0.90:
        return True
    tx, ty = x.split(), y.split()
    if len(tx) < len(ty):
        tx, ty = ty, tx
    return len(" ".join(ty)) >= 8 and all(t in tx for t in ty)


def haversine_m(lat1, lon1, lat2, lon2) -> float:
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = math.radians(lat2 - lat1), math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def titulo(s: str) -> str:
    """Maiúsculas do CNPGB -> forma legível."""
    minus = {"de", "da", "do", "das", "dos", "e", "a", "o", "as", "os", "em"}
    partes = []
    for i, p in enumerate(s.title().split()):
        base = p.strip("()").lower()
        if base in minus and i:
            partes.append(p.lower())
        elif base in ("ii", "iii", "iv", "vi"):
            partes.append(p.upper())
        else:
            partes.append(p)
    return " ".join(partes)


# ---------------------------------------------------------------- ficha final

def ficha_normalizada(meta: dict, ficha_bruta: dict) -> dict:
    ficha = pares(ficha_bruta)
    ficha["_tipo_barragem"] = ficha_bruta.get("_tipo_barragem")

    def g(*keys):
        for k in keys:
            if ficha.get(k) is not None:
                return ficha.get(k)
        for k in keys:
            if k.endswith("*"):
                pref = k[:-1]
                pref_label = pref.split("|")[-1]
                for fk, fv in ficha.items():
                    if (fk.startswith(pref) or fk.split("|")[-1].startswith(pref_label)) and fv is not None:
                        return fv
        return None
    dist = meta.get("Distrito") or g("LOCALIZAÇÃO|Distrito", "Distrito")
    conc = meta.get("Concelho") or g("LOCALIZAÇÃO|Concelho", "Concelho")
    local = meta.get("Local") or g("LOCALIZAÇÃO|Local", "Local")
    bacia = meta.get("Bacia Hidrográfica") or g("LOCALIZAÇÃO|Bacia Hidrográfica", "Bacia Hidrográfica")
    rio = g("LOCALIZAÇÃO|Linha de Água", "Linha de Água") or meta.get("Linha de Água")
    if rio:
        rio = re.split(r"\s+Promotor\s*-\s*", rio)[0].strip() or None

    tipo = ficha.get("_tipo_barragem")
    if not tipo:
        tipo = g("CARACTERÍSTICAS DA BARRAGEM|Tipo",
                 "CARACTERÍSTICAS DA BARRAGEM|Estrutura",
                 "CARACTERÍSTICAS DA BARRAGEM|Outros")
        material = g("CARACTERÍSTICAS DA BARRAGEM|Material")
        if material and tipo and norm_nome(material) not in norm_nome(tipo):
            tipo = f"{material} - {tipo}"
        elif material and not tipo:
            tipo = material
        tipologia = g("CARACTERÍSTICAS DA BARRAGEM|Tipologia de aterro")
        if tipologia and not tipo:
            tipo = f"Aterro - {tipologia}"
    if not tipo:
        for mat in ("Betão", "Aterro", "Enrocamento", "Alvenaria", "Terra", "Barragem mista"):
            if g(f"CARACTERÍSTICAS DA BARRAGEM|{mat}"):
                tipo = f"{mat} - {g(f'CARACTERÍSTICAS DA BARRAGEM|{mat}')}"
                break

    cap_total_m3 = volume_m3(g("CARACTERÍSTICAS DA ALBUFEIRA|Capacidade total",
                               "CARACTERÍSTICAS DA ALBUFEIRA|Capacidade (NPA*",
                               "CARACTERÍSTICAS HIDROLÓGICAS|Capacidade total",
                               "Capacidade total"), True)
    cap_util_m3 = volume_m3(g("CARACTERÍSTICAS DA ALBUFEIRA|Capacidade útil"), True)
    vol_morto_m3 = volume_m3(g("CARACTERÍSTICAS DA ALBUFEIRA|Volume morto"), True)
    area_m = area_m2(g("CARACTERÍSTICAS DA ALBUFEIRA|Área inundada ao NPA",
                       "CARACTERÍSTICAS DA ALBUFEIRA|Área inundada (NPA*"))
    vol_betao_m3 = volume_m3(g("CARACTERÍSTICAS DA BARRAGEM|Volume de betão",
                               "CARACTERÍSTICAS DA BARRAGEM|Volume do betão",
                               "CARACTERÍSTICAS DA BARRAGEM|Volume total de betão",
                               "CARACTERÍSTICAS DA BARRAGEM|Volume de betão/Alvenaria"))
    vol_aterro_m3 = volume_m3(g("CARACTERÍSTICAS DA BARRAGEM|Volume de aterro",
                                "CARACTERÍSTICAS DA BARRAGEM|Volume do aterro"))
    vol_alvenaria_m3 = volume_m3(g("CARACTERÍSTICAS DA BARRAGEM|Volume de alvenaria"))

    caudal_integral_m3 = volume_m3(g("CARACTERÍSTICAS HIDROLÓGICAS|Caudal integral médio anual"))

    def m3s(v):
        return num(v)

    return {
        "nome": titulo(meta["nome"]),
        "nome_cnpgb": meta["nome"],
        "distrito": dist,
        "concelho": conc,
        "localidade": local,
        "bacia_hidrografica": bacia,
        "rio": rio,
        "uso": g("UTILIZAÇÕES") or ficha.get("LOCALIZAÇÃO|UTILIZAÇÕES"),
        "tipo_barragem": tipo,
        "altura_acima_fundacao_m": num(g("CARACTERÍSTICAS DA BARRAGEM|Altura acima da fundação")),
        "altura_acima_terreno_natural_m": num(g("CARACTERÍSTICAS DA BARRAGEM|Altura acima do terreno natural")),
        "cota_coroamento_m": num(g("CARACTERÍSTICAS DA BARRAGEM|Cota do coroamento")),
        "comprimento_coroamento_m": num(g("CARACTERÍSTICAS DA BARRAGEM|Comprimento do coroamento",
                                           "CARACTERÍSTICAS DA BARRAGEM|Desenvolvimento")),
        "largura_coroamento_m": num(g("CARACTERÍSTICAS DA BARRAGEM|Largura do coroamento",
                                     "CARACTERÍSTICAS DA BARRAGEM|Espessura no coroamento")),
        "fundacao": g("CARACTERÍSTICAS DA BARRAGEM|Fundação", "CARACTERÍSTICAS DA BARRAGEM|Tipo de fundação"),
        "volume_betao_m3": vol_betao_m3,
        "volume_aterro_m3": vol_aterro_m3,
        "volume_alvenaria_m3": vol_alvenaria_m3,
        "area_inundada_npa_ha": (area_m / 10000) if area_m is not None else None,
        "area_inundada_npa_m2": area_m,
        "capacidade_total_hm3": (cap_total_m3 / 1e6) if cap_total_m3 is not None else None,
        "capacidade_util_hm3": (cap_util_m3 / 1e6) if cap_util_m3 is not None else None,
        "volume_morto_hm3": (vol_morto_m3 / 1e6) if vol_morto_m3 is not None else None,
        "npa_m": num(g("CARACTERÍSTICAS DA ALBUFEIRA|Nível de pleno armazenamento (NPA)",
                       "CARACTERÍSTICAS DA ALBUFEIRA|NPA",
                       "CARACTERÍSTICAS DA ALBUFEIRA|Nível de pleno armazenamento (NPAv)")),
        "nmc_m": num(g("CARACTERÍSTICAS DA ALBUFEIRA|Nível de máxima cheia (NMC)")),
        "nme_m": num(g("CARACTERÍSTICAS DA ALBUFEIRA|Nível mínimo de exploração (Nme)",
                       "CARACTERÍSTICAS DA ALBUFEIRA|Nível mínimo de exploração (NmE)")),
        "npa_inverno_m": num(g("CARACTERÍSTICAS DA ALBUFEIRA|NPA de Inverno")),
        "descarregador_localizacao": g("DESCARREGADOR DE CHEIAS|Localização"),
        "descarregador_controlo": g("DESCARREGADOR DE CHEIAS|Tipo de controlo"),
        "descarregador_tipo": g("DESCARREGADOR DE CHEIAS|Tipo de descarregador"),
        "descarregador_soleira_cota_m": num(g("DESCARREGADOR DE CHEIAS|Cota da crista da soleira",
                                               "DESCARREGADOR DE CHEIAS|Cota da soleira")),
        "descarregador_soleira_desenvolvimento_m": desenvolvimento(g("DESCARREGADOR DE CHEIAS|Desenvolvimento da soleira",
                                                                     "DESCARREGADOR DE CHEIAS|Comprimento soleira")),
        "descarregador_comportas": g("DESCARREGADOR DE CHEIAS|Comportas", "DESCARREGADOR DE CHEIAS|Comporta"),
        "descarregador_caudal_max_m3s": num(g("DESCARREGADOR DE CHEIAS|Caudal máximo descarregado",
                                              "DESCARREGADOR DE CHEIAS|Caudal Max. Desc.",
                                              "DESCARREGADOR DE CHEIAS|Caudal max. desc.")),
        "descarregador_dissipacao": g("DESCARREGADOR DE CHEIAS|Dissipação de energia"),
        "descarga_fundo_localizacao": g("DESCARGA DE FUNDO|Localização"),
        "descarga_fundo_tipo": g("DESCARGA DE FUNDO|Tipo", "DESCARGA DE FUNDO|Tipologia"),
        "descarga_fundo_seccao": g("DESCARGA DE FUNDO|Secção da conduta",
                                   "DESCARGA DE FUNDO|Secção das condutas",
                                   "DESCARGA DE FUNDO|Secção da galeria"),
        "descarga_fundo_caudal_max_m3s": num(g("DESCARGA DE FUNDO|Caudal máximo")),
        "descarga_fundo_controlo_montante": g("DESCARGA DE FUNDO|Controlo a montante"),
        "descarga_fundo_controlo_jusante": g("DESCARGA DE FUNDO|Controlo a jusante"),
        "descarga_fundo_dissipacao": g("DESCARGA DE FUNDO|Dissipação de energia"),
        "promotor": g("DADOS GERAIS|Promotor", "DADOS GERAIS|Promotor – EDP"),
        "dono_obra": g("DADOS GERAIS|Dono de Obra (RSB)", "DADOS GERAIS|Dono da Obra"),
        "projectista": g("DADOS GERAIS|Projectista", "DADOS GERAIS|Projetista",
                         "DADOS GERAIS|Projectista – CPPE"),
        "construtor": g("DADOS GERAIS|Construtor", "DADOS GERAIS|Construtor – Fomento de Construcciones y Contratos"),
        "ano_projecto": num(g("DADOS GERAIS|Ano de Projecto", "DADOS GERAIS|Ano de projecto",
                              "DADOS GERAIS|Ano de Projeto")),
        "ano_conclusao": num(g("DADOS GERAIS|Ano de Conclusão", "DADOS GERAIS|Ano de conclusão")),
        "area_bacia_km2": num(g("CARACTERÍSTICAS HIDROLÓGICAS|Área da Bacia Hidrográfica")),
        "precipitacao_media_anual_mm": num(g("CARACTERÍSTICAS HIDROLÓGICAS|Precipitação média anual")),
        "caudal_integral_medio_anual_hm3": (caudal_integral_m3 / 1e6) if caudal_integral_m3 is not None else None,
        "caudal_cheia_m3s": m3s(g("CARACTERÍSTICAS HIDROLÓGICAS|Caudal de cheia")),
        "periodo_retorno_anos": num(g("CARACTERÍSTICAS HIDROLÓGICAS|Período de retorno")),
        "central_tipo": g("CENTRAL HIDROELÉCTRICA|Tipo de central"),
        "central_grupos_n": num(g("CENTRAL HIDROELÉCTRICA|Nº de grupos instalados")),
        "central_grupos_tipo": g("CENTRAL HIDROELÉCTRICA|Tipo de grupos"),
        "potencia_instalada_mw": num(g("CENTRAL HIDROELÉCTRICA|Potência total Instalada")),
        "energia_media_anual_gwh": num(g("CENTRAL HIDROELÉCTRICA|Energia produzida em ano médio")),
    }


# ---------------------------------------------------------------------- OSM

def carregar_osm_dams(raiz: str) -> list[dict]:
    out = []
    for fn in ("data/dams_pt.geojson", "data/dams_es.geojson"):
        p = os.path.join(raiz, fn)
        if not os.path.exists(p):
            continue
        for f in json.load(open(p))["features"]:
            pr = f["properties"]
            nome = pr.get("name") or pr.get("name_pt") or pr.get("name_es")
            g = f.get("geometry") or {}
            if not nome or g.get("type") != "Point":
                continue
            lon, lat = g["coordinates"][:2]
            out.append({"dam_id": pr.get("dam_id"), "nome": nome, "lat": lat, "lon": lon,
                        "country": pr.get("country")})
    return out


def par_osm(reg: dict, osm: list[dict]) -> tuple[dict | None, float | None]:
    """Melhor par: nome compatível e <= 2 km. Devolve (osm, distância)."""
    lat = reg.get("lat") if reg.get("lat") is not None else reg.get("lat_cnpgb")
    lon = reg.get("lon") if reg.get("lon") is not None else reg.get("lon_cnpgb")
    if lat is None:
        return None, None
    cands = []
    for o in osm:
        d = haversine_m(lat, lon, o["lat"], o["lon"])
        if d <= 2000 and nomes_compativeis(reg["nome"], o["nome"]):
            cands.append((d, o))
    if not cands:
        return None, None
    cands.sort(key=lambda x: x[0])
    return cands[0][1], cands[0][0]


def par_osm_global(reg: dict, osm: list[dict]) -> list[tuple[float, dict]]:
    """Todos os pares só por nome (para corrigir links errados do CNPGB)."""
    if not norm_nome(reg["nome"]):
        return []
    lat = reg.get("lat") if reg.get("lat") is not None else reg.get("lat_cnpgb")
    lon = reg.get("lon") if reg.get("lon") is not None else reg.get("lon_cnpgb")
    out = []
    for o in osm:
        if nome_global_compat(reg["nome"], o["nome"]):
            d = haversine_m(lat, lon, o["lat"], o["lon"]) if lat is not None else math.inf
            out.append((d, o))
    return sorted(out, key=lambda x: x[0])


# --------------------------------------------------------------------- main

def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--raiz", default=os.path.expanduser("~/projetos/barragens"))
    a = ap.parse_args()
    raiz = a.raiz
    recolhido = datetime.now(timezone.utc).replace(microsecond=0).isoformat()

    print("1/5 lista do CNPGB…")
    reg = recolher_lista()
    print(f"   {len(reg)} fichas na lista (9 páginas)")

    print("2/5 páginas de detalhe…")
    recolher_detalhes(reg)

    print("3/5 parsing e coordenadas…")
    osm = carregar_osm_dams(raiz)
    registos = []
    for path, meta in reg.items():
        slug = path.split("/content/")[-1]
        ficha = parse_detalhe(os.path.join(CACHE, "detail", slug + ".html"))
        norm = ficha_normalizada(meta, ficha)

        # URL do mapa: lista; se faltar, a da ficha de detalhe
        url = meta.get("maps_url")
        if not url:
            h = open(os.path.join(CACHE, "detail", slug + ".html"), encoding="utf-8", errors="ignore").read()
            bloco = re.search(r"field-name-field-localiza-o-da-barragem(.*?)</div>\s*</div>\s*</div>", h, re.S)
            if bloco:
                for u in re.findall(r'href="([^"]+)"', bloco.group(1)):
                    u = html.unescape(u)
                    if "google" in u or "goo.gl" in u:
                        url = u
                        break
        c = coord_de_url(url)
        if not c and url and "goo.gl" in url:
            c = coord_de_url(resolver_curto(url))

        rec = {"id": slug, "path": path, **norm,
               "lat_cnpgb": c[0] if c else None, "lon_cnpgb": c[1] if c else None,
               "coord_fonte": "cnpgb_link" if c else None,
               "coord_conflito_cnpgb": False,
               "fonte": FONTE, "fonte_url": BASE + path, "recolhido_em": recolhido}
        registos.append(rec)

    # pares OSM (nome compatível + <= 2 km). Usa as coordenadas do link CNPGB.
    for rec in registos:
        o, d = par_osm(rec, osm)
        rec["osm_dam_id"] = o["dam_id"] if o else None
        rec["osm_nome"] = o["nome"] if o else None
        rec["osm_dist_m"] = round(d) if d is not None else None
        rec["sem_par_osm"] = o is None

    # coord final: OSM quando há par; corrige links errados quando o nome OSM é
    # único e o link CNPGB está a mais de 2 km (ou não existe).
    for rec in registos:
        lat, lon = rec.get("lat_cnpgb"), rec.get("lon_cnpgb")
        if rec["sem_par_osm"]:
            glob = par_osm_global(rec, osm)
            if glob:
                exatos = [(d, o) for d, o in glob if norm_nome(o["nome"]) == norm_nome(rec["nome"])]
                escolha = None
                if exatos and len({norm_nome(o["nome"]) for _, o in exatos}) == 1:
                    escolha = exatos[0]
                elif not exatos and len({norm_nome(o["nome"]) for _, o in glob}) == 1:
                    escolha = glob[0]
                if escolha:
                    d, o = escolha
                    if lat is None:
                        lat, lon = o["lat"], o["lon"]
                        rec["coord_fonte"] = "osm_nome"
                        rec["coord_conflito_cnpgb"] = False
                    elif d > 2000:
                        rec["lat_cnpgb_original"] = lat
                        rec["lon_cnpgb_original"] = lon
                        lat, lon = o["lat"], o["lon"]
                        rec["coord_fonte"] = "osm_nome"
                        rec["coord_conflito_cnpgb"] = True
        elif rec["osm_dam_id"]:
            # par válido: a coordenada exata do OSM é melhor que o centro do link
            for o in osm:
                if o["dam_id"] == rec["osm_dam_id"]:
                    lat, lon = o["lat"], o["lon"]
                    rec["coord_fonte"] = "osm_par"
                    break
        rec["lat"], rec["lon"] = lat, lon

    # segunda passagem: com a coordenada final, os registos corrigidos pelo nome
    # já podem contar como par (nome compatível + 0 m).
    for rec in registos:
        if rec["sem_par_osm"]:
            o, d = par_osm(rec, osm)
            if o is not None:
                rec["osm_dam_id"] = o["dam_id"]
                rec["osm_nome"] = o["nome"]
                rec["osm_dist_m"] = round(d)
                rec["sem_par_osm"] = False

    # remove auxiliares internos
    for rec in registos:
        rec.pop("path", None)

    # GeoJSON
    feats = []
    for rec in registos:
        geom = None
        if rec["lat"] is not None and rec["lon"] is not None:
            geom = {"type": "Point", "coordinates": [round(rec["lon"], 7), round(rec["lat"], 7)]}
        feats.append({"type": "Feature", "geometry": geom, "properties": rec})
    fc = {"type": "FeatureCollection",
          "name": "barragens_cnpgb",
          "fonte": FONTE,
          "recolhido_em": recolhido,
          "licenca": "Dados públicos do CNPGB/APA; ver docs/09-fontes-e-autorizacoes.md",
          "features": feats}
    os.makedirs(os.path.join(raiz, "data"), exist_ok=True)
    with open(os.path.join(raiz, "data/barragens_cnpgb.geojson"), "w", encoding="utf-8") as f:
        json.dump(fc, f, ensure_ascii=False, indent=1)

    # CSV
    colunas = [
        "nome", "distrito", "concelho", "localidade", "bacia_hidrografica", "rio", "uso",
        "tipo_barragem", "altura_acima_fundacao_m", "altura_acima_terreno_natural_m",
        "cota_coroamento_m", "comprimento_coroamento_m", "largura_coroamento_m", "fundacao",
        "area_inundada_npa_ha", "capacidade_total_hm3", "capacidade_util_hm3", "volume_morto_hm3",
        "npa_m", "nmc_m", "nme_m", "descarregador_tipo", "descarregador_controlo",
        "descarregador_soleira_cota_m", "descarregador_soleira_desenvolvimento_m",
        "descarregador_caudal_max_m3s", "descarga_fundo_tipo", "descarga_fundo_seccao",
        "descarga_fundo_caudal_max_m3s", "promotor", "construtor", "ano_projecto", "ano_conclusao",
        "lat", "lon", "coord_fonte", "osm_dam_id", "osm_nome", "osm_dist_m", "sem_par_osm",
        "fonte", "recolhido_em",
    ]
    with open(os.path.join(raiz, "data/barragens_cnpbg.csv"), "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=colunas, extrasaction="ignore")
        w.writeheader()
        for rec in registos:
            w.writerow(rec)

    # estatísticas
    print("\n4/5 estatísticas por campo")
    total = len(registos)
    for k in colunas:
        if k in ("nome", "distrito", "concelho", "localidade", "bacia_hidrografica", "rio", "uso",
                 "tipo_barragem", "fundacao", "descarregador_tipo", "descarregador_controlo",
                 "descarga_fundo_tipo", "descarga_fundo_seccao", "promotor", "construtor",
                 "lat", "lon", "coord_fonte", "sem_par_osm"):
            n = sum(1 for r in registos if r.get(k) not in (None, "", False))
        else:
            n = sum(1 for r in registos if r.get(k) is not None)
        print(f"   {k:42s} {n:3d}/{total}")

    com_coord = sum(1 for r in registos if r.get("lat") is not None)
    com_par = sum(1 for r in registos if not r.get("sem_par_osm"))
    conflitos = [r["nome"] for r in registos if r.get("coord_conflito_cnpgb")]
    print(f"\n5/5 {total} fichas · {com_coord} com coordenadas · {com_par} com par OSM · "
          f"{total - com_par} sem par")
    if conflitos:
        print("   links CNPGB corrigidos pelo OSM: " + ", ".join(conflitos))
    print("   data/barragens_cnpgb.geojson")
    print("   data/barragens_cnpbg.csv")


if __name__ == "__main__":
    main()
