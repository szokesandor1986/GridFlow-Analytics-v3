// GF.getJson: az egyszerre kért adatfájl egyszer töltődik le, minden kérő saját példányt kap. Futtatás: node tests/test_gfjson.js
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const stub = () => ({ setAttribute() {}, removeAttribute() {}, getAttribute() { return null; }, addEventListener() {}, appendChild() {}, classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } }, style: {}, querySelector() { return null; }, querySelectorAll() { return []; } });
let now = 1_000_000, calls = 0, fail = false;
class Clock extends Date { static now() { return now; } }
const ctx = { console, Math, Date: Clock, JSON, Object, Array, Number, String, Error, Intl, Promise, setTimeout, clearTimeout, URLSearchParams, location: { search: "", hash: "" }, localStorage: { getItem() { return null; }, setItem() {} }, matchMedia() { return { matches: false, addEventListener() {}, addListener() {} }; }, addEventListener() {}, navigator: { userAgent: "node" },
  fetch: async (url) => { calls++; return fail ? { ok: false, status: 503 } : { ok: true, text: async () => JSON.stringify({ url, generation: { solar: [-1, 2] } }) }; } };
ctx.document = Object.assign(stub(), { readyState: "complete", documentElement: stub(), body: stub(), head: stub(), getElementById() { return null; }, createElement: stub, addEventListener() {} });
ctx.window = ctx; ctx.self = ctx; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.resolve(__dirname, "../assets/gf.js"), "utf8"), ctx);
const GF = ctx.GF;
(async () => {
  const [a, b] = await Promise.all([GF.getJson("data.json"), GF.getJson("data.json")]);
  assert.strictEqual(calls, 1, "egyszerre kért fájl: egy letöltés");
  a.generation.solar[1] = 99;
  assert.deepStrictEqual(Array.from(b.generation.solar), [0, 2], "saját példány, a szűrés mindkettőn lefut");
  now += 61000; await GF.getJson("data.json");
  assert.strictEqual(calls, 2, "egy perc után újra lekéri");
  await GF.getJson("data.json", { signal: {} });
  assert.strictEqual(calls, 3, "megszakítható kérés nem osztozik");
  fail = true;
  await assert.rejects(GF.getJson("engineer.json"));
  fail = false;
  await GF.getJson("engineer.json");
  assert.strictEqual(calls, 5, "a hiba nem marad a gyorsítótárban");
  // csak lezárt gáznap (kitalált számok): a lekéréskor futó nap és a még nem lezárt előző nap kimarad
  const gas = (when) => ({ flows: { retrieved_utc: when, days: ["2000-01-01", "2000-01-02", "2000-01-03"], points: [{ gwh: [10, 20, 3] }] } });
  const days = (when) => Array.from(GF.closedGasDays(gas(when)).flows.days);
  assert.deepStrictEqual(days("2000-01-03T09:00:00Z"), ["2000-01-01", "2000-01-02"], "a mai, futó gáznap kimarad");
  assert.deepStrictEqual(days("2000-01-02T23:20:00Z"), ["2000-01-01"], "a reggel 6 előtt még nyitott előző nap is kimarad");
  assert.deepStrictEqual(days("2000-01-04T06:00:00Z"), ["2000-01-01", "2000-01-02", "2000-01-03"], "lezárt napok maradnak");
  assert.deepStrictEqual(Array.from(GF.closedGasDays(gas("2000-01-03T09:00:00Z")).flows.points[0].gwh), [10, 20], "az értékek a napokkal együtt rövidülnek");
  assert.deepStrictEqual(days("nem dátum"), ["2000-01-01", "2000-01-02", "2000-01-03"], "időbélyeg nélkül nem vág");
  assert.deepStrictEqual(GF.closedGasDays({ generation: 1 }), { generation: 1 }, "más fájlhoz nem nyúl");
  // hamis nulla (E66): pontosan 0 MW legalább 1000 MW-os előrejelzés mellett; a kis előrejelzésű, a hiányzó és az előrejelzés nélküli óra nem az
  const zone = { generation: { wind: [0, 0, 5, null, 0], solar: [0, 0, 0, 0, 0] }, solar_wind_forecast: { wind: [40000, 200, 40000, 40000, null], solar: [0, 0, 0, 0, 7000] } };
  assert.deepStrictEqual([0, 1, 2, 3, 4].map((k) => GF.falseZero(zone, k)), [true, false, false, false, true], "hamis nulla");
  assert.deepStrictEqual([GF.falseZero(null, 0), GF.falseZero({ generation: zone.generation }, 0)], [false, false], "előrejelzés nélkül nem ítél");
  console.log("test_gfjson: 13 ellenőrzés OK");
})().catch((e) => { console.error(e); process.exit(1); });
