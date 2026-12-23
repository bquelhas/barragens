// 1) A aplicação e os dados funcionam sem rede (rede primeiro, cópia como recurso).
// 2) Fila/retry/cache para os WMS de ortofoto (DGT e PNOA).
// O WMS da DGT devolve 500 em rajadas; 2–3 pedidos em voo + backoff resolvem.
// Tiles sem cobertura (brancos/vazios) recebem um padrão pontilhado.

const CACHE = "orto-v2";
const APP_CACHE = "app-v1";
// Bibliotecas, letras e estilo da base: respondem da cópia e atualizam por trás.
const LIB_HOSTS = new Set(["unpkg.com", "fonts.googleapis.com", "fonts.gstatic.com", "brute.fyi"]);
const TTL_MS = 14 * 24 * 60 * 60 * 1000;
const MAX_IN_FLIGHT = 3;
const HOSTS = new Set([
  "cartografia.dgterritorio.gov.pt",
  "geo.dgterritorio.gov.pt",
  "ortos.dgterritorio.gov.pt",
  "www.ign.es",
]);

const TRANSPARENT = Uint8Array.from(
  atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="),
  (c) => c.charCodeAt(0),
);

let active = 0;
const waiting = [];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function enqueue(task) {
  return new Promise((resolve, reject) => {
    waiting.push({ task, resolve, reject });
    pump();
  });
}

function pump() {
  while (active < MAX_IN_FLIGHT && waiting.length) {
    const job = waiting.shift();
    active += 1;
    Promise.resolve()
      .then(job.task)
      .then(job.resolve, job.reject)
      .finally(() => {
        active -= 1;
        pump();
      });
  }
}

async function fetchWithRetry(url) {
  let last = null;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const response = await fetch(url, { mode: "cors", credentials: "omit" });
      if (response.ok) return response;
      last = response;
      if (![429, 500, 502, 503, 504].includes(response.status)) return response;
      if (response.body) response.body.cancel().catch(() => {});
    } catch (error) {
      last = error;
    }
    if (attempt < 3) await sleep(1000 * 2 ** attempt);
  }
  return last instanceof Response ? last : null;
}

async function isBlank(response) {
  try {
    const blob = await response.blob();
    if (blob.size < 180) return true;
    if (typeof createImageBitmap !== "function" || typeof OffscreenCanvas !== "function") return false;
    const bitmap = await createImageBitmap(blob);
    const canvas = new OffscreenCanvas(16, 16);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(bitmap, 0, 0, 16, 16);
    const data = ctx.getImageData(0, 0, 16, 16).data;
    let min = 255;
    let max = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] === 0) continue;
      const v = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114);
      if (v < min) min = v;
      if (v > max) max = v;
    }
    return max - min < 4 && min > 245;
  } catch (_) {
    return false;
  }
}

function transparentResponse() {
  return new Response(TRANSPARENT, {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "no-store",
      "X-Orto-Error": "1",
    },
  });
}

let patternPromise = null;

/** PNG 256×256 com pontilhado discreto para assinalar “sem cobertura”. */
function patternBlob() {
  if (patternPromise) return patternPromise;
  patternPromise = (async () => {
    if (typeof OffscreenCanvas === "undefined") return null;
    try {
      const canvas = new OffscreenCanvas(256, 256);
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, 256, 256);
      ctx.fillStyle = "rgba(226, 220, 208, 0.72)";
      for (let y = 8; y < 256; y += 16) {
        const off = (Math.floor(y / 16) % 2) ? 8 : 0;
        for (let x = 8; x < 256; x += 16) {
          ctx.beginPath();
          ctx.arc(x + off, y, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      return await canvas.convertToBlob({ type: "image/png" });
    } catch (_) {
      return null;
    }
  })();
  return patternPromise;
}

async function emptyTileResponse() {
  const blob = await patternBlob();
  if (!blob) return transparentResponse();
  return new Response(blob, {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "no-store",
      "X-Orto-Empty": "1",
    },
  });
}

async function respond(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  if (hit) {
    const at = Number(hit.headers.get("X-Orto-Cached") || 0);
    if (at && Date.now() - at < TTL_MS) return hit;
    await cache.delete(request);
  }

  const response = await enqueue(() => fetchWithRetry(request.url));
  if (!response || !response.ok) return emptyTileResponse();
  const ct = response.headers.get("content-type") || "";
  if (!ct.toLowerCase().startsWith("image/")) return emptyTileResponse();
  if (await isBlank(response.clone())) return emptyTileResponse();

  const headers = new Headers(response.headers);
  headers.set("X-Orto-Cached", String(Date.now()));
  const body = await response.clone().arrayBuffer();
  await cache.put(request, new Response(body, { status: 200, headers }));
  return response;
}

/** Mesma origem: rede primeiro (dados sempre frescos); sem rede, a última cópia. */
async function respondApp(request) {
  const cache = await caches.open(APP_CACHE);
  // A cópia guarda-se sem a query: `?v=` muda todas as semanas e acumulava.
  const key = new URL(request.url);
  key.search = "";
  key.hash = "";
  try {
    const response = await fetch(request);
    if (response.ok && response.status === 200) await cache.put(key.href, response.clone());
    return response;
  } catch (err) {
    const hit = await cache.match(key.href);
    if (hit) return hit;
    throw err;
  }
}

async function respondLib(request, event) {
  const cache = await caches.open(APP_CACHE);
  const hit = await cache.match(request);
  const refresh = fetch(request).then(async (response) => {
    if (response.ok || response.type === "opaque") await cache.put(request, response.clone());
    return response;
  });
  if (!hit) return refresh;
  event.waitUntil(refresh.catch(() => {}));
  return hit;
}

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (/^(orto|app)-/.test(key) && key !== CACHE && key !== APP_CACHE) await caches.delete(key);
  }
  await self.clients.claim();
})()));

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  let url;
  try { url = new URL(request.url); } catch (_) { return; }
  if (url.origin === self.location.origin) { event.respondWith(respondApp(request)); return; }
  if (LIB_HOSTS.has(url.hostname)) { event.respondWith(respondLib(request, event)); return; }
  if (!HOSTS.has(url.hostname)) return;
  event.respondWith(respond(request));
});
