import test from "node:test";
import assert from "node:assert/strict";
import {
  buildGeoJson,
  buildOsmXml,
  closeRing,
  ringAreaHa,
  tagsFor,
} from "../js/draw.js";

const polygon = {
  id: "drw_test",
  name: "Albufeira & <teste>",
  kind: "reservoir",
  start: "1995",
  end: "2025",
  source: "Águas Represadas; ortofoto DGT 1995",
  note: "linha \"nova\"",
  coords: [[-7.5, 38.19], [-7.4, 38.19], [-7.4, 38.25], [-7.5, 38.25]],
};

test("closeRing fecha o anel sem duplicar o primeiro ponto", () => {
  const ring = closeRing(polygon.coords);
  assert.equal(ring.length, polygon.coords.length + 1);
  assert.deepEqual(ring[0], ring[ring.length - 1]);
  assert.equal(closeRing(ring).length, ring.length);
});

test("ringAreaHa dá uma ordem de grandeza correta", () => {
  const ha = ringAreaHa([[0, 0], [0.01, 0], [0.01, 0.01], [0, 0.01]]);
  assert.ok(ha > 120 && ha < 128, `área inesperada: ${ha}`);
  assert.equal(ringAreaHa([[0, 0], [1, 0]]), 0);
});

test("tagsFor aplica o preset e omite campos vazios", () => {
  const tags = tagsFor(polygon);
  assert.equal(tags.natural, "water");
  assert.equal(tags.water, "reservoir");
  assert.equal(tags.name, "Albufeira & <teste>");
  assert.equal(tags.start_date, "1995");
  assert.equal(tags.end_date, "2025");
  assert.ok(!("historic" in tags));
  const empty = tagsFor({ kind: "custom", name: "", start: "", end: "", source: "", note: "" });
  assert.deepEqual(empty, {});
});

test("buildOsmXml produz nodes/way fechados e escapa XML", () => {
  const xml = buildOsmXml([polygon]);
  assert.match(xml, /<osm version="0\.6"/);
  assert.match(xml, /<node id="-1" lat="38\.1900000" lon="-7\.5000000" \/>/);
  assert.equal((xml.match(/<node /g) || []).length, 4);
  assert.equal((xml.match(/<nd ref="/g) || []).length, 5);
  assert.match(xml, /<nd ref="-1" \/>[\s\S]*<nd ref="-1" \/>/);
  assert.match(xml, /k="name" v="Albufeira &amp; &lt;teste&gt;"/);
  assert.match(xml, /k="note" v="linha &quot;nova&quot;"/);
  assert.match(xml, /<way id="-5">/);
});

test("buildGeoJson fecha o anel e mantém as propriedades", () => {
  const gj = buildGeoJson([polygon]);
  assert.equal(gj.type, "FeatureCollection");
  const f = gj.features[0];
  assert.equal(f.geometry.type, "Polygon");
  const ring = f.geometry.coordinates[0];
  assert.deepEqual(ring[0], ring[ring.length - 1]);
  assert.equal(f.properties.name, polygon.name);
  assert.equal(f.properties.natural, "water");
  assert.equal(f.properties.kind, "reservoir");
});
