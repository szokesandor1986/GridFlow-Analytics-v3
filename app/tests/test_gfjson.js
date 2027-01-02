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
  // hamis nulla (E66, E67): nagy előrejelzés mellett, erős szél után, sok erőműnél előrejelzés nélkül is; a csendes óra nullája nem az
  const hours = Array.from({ length: 24 }, (_, i) => new Date(Date.UTC(2000, 0, 1, i)).toISOString()), day = (f) => hours.map((_, i) => f(i));
  const bad = (g, z, p) => Object.keys(GF.falseZeros({ generation: g, solar_wind_forecast: p }, hours, z)).map(Number);
  assert.deepStrictEqual(bad({ wind: day((i) => (i < 20 ? 30 : 0)) }, "RO"), [], "elcsendesedő szél: a nulla valódi");
  assert.deepStrictEqual(bad({ wind: day((i) => (i < 20 ? 300 : 0)) }, "RO"), [20, 21, 22, 23], "erős szél után a nulla hamis");
  assert.deepStrictEqual(bad({ wind: day((i) => (i < 20 ? 30 : 0)) }, "RO", { wind: day(() => 4000) }), [20, 21, 22, 23], "nagy előrejelzés mellett a nulla hamis");
  assert.strictEqual(bad({ wind: day(() => 0) }, "DE_LU").length, 24, "a német szél nullája előrejelzés nélkül is hamis");
  assert.deepStrictEqual(bad({ solar: day(() => 0) }, "DE_LU"), [7, 8, 9, 10, 11, 12, 13, 14, 15, 16], "a német nap nullája nappal hamis, éjjel nem");
  assert.deepStrictEqual(bad({ solar: day((i) => (i > 7 && i < 16 ? 900 : 0)), wind: day(() => null) }, "DE_LU"), [], "éjszakai nulla és hiányzó érték: nem hamis nulla");
  assert.deepStrictEqual([bad({ solar: day(() => 0) }, "SK"), Object.keys(GF.falseZeros(null, hours, "DE_LU"))], [[], []], "kevés naperőműnél és adat nélkül nem ítél");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(GF.BIG)), require("../assets/gfeuropa.js").BIG, "a két szabály ugyanazt az országlistát használja");
  // pótló termelés (E79, kitalált számok): egy óra vagy teljesen az ENTSO-E-é, vagy teljesen a pótló forrásé
  const T = hours.slice(0, 8), ok = { wind: 100, solar: 200, gas: 300 }, row = (f) => ["wind", "solar", "gas"].reduce((o, k) => (o[k] = T.map((_, i) => f(i, k)), o), {});
  const C = (generation, more) => Object.assign({ hourly_ts: T, zones: { DE_LU: { load: { actual: T.map(() => 500) }, generation }, FR: { generation: { nuclear: T.map(() => 9) } } } }, more);
  const P = (f, more) => Object.assign({ demo: undefined, hourly_ts: T.concat(hours[8]), zones: { DE_LU: Object.assign({ source: "Forrás", url: "https://pelda.hu/a", covers: "Németország", covers_en: "Germany", generation: ["wind", "solar", "gas"].reduce((o, k) => (o[k] = T.concat(hours[8]).map((_, i) => f(i, k)), o), {}) }, more) } });
  const full = P((i, k) => ok[k] + 5), plain = (x) => JSON.parse(JSON.stringify(x)), fill = (c, p) => plain(GF.fillIn(c, p));
  const good = C(row((i, k) => ok[k]));
  assert.deepStrictEqual(fill(good, full), plain(C(row((i, k) => ok[k]))), "ép ENTSO-E mellett semmi nem változik, a jelölés sem kerül be");
  const half = fill(C(row((i, k) => (i === 3 && k !== "gas" ? 0 : ok[k]))), full), g = half.zones.DE_LU.generation;
  assert.deepStrictEqual([g.wind, g.gas], [[100, 100, 100, 105, 100, 100, 100, 100], [300, 300, 300, 305, 300, 300, 300, 300]], "a hibás óra egészben a pótló forrásé, a többi az ENTSO-E-é");
  assert.deepStrictEqual([Object.keys(half.filled), half.filled.DE_LU.hours, half.zones.DE_LU.load.actual[0], half.zones.FR.generation.nuclear[3]], [["DE_LU"], { 3: 1 }, 500, 9], "a jelölés csak a pótolt órára szól; a fogyasztás és a többi ország érintetlen");
  assert.deepStrictEqual(fill(C(row((i, k) => (i === 2 ? null : ok[k]))), full).filled.DE_LU.hours, { 2: 1 }, "a hiányzó óra pótolt");
  const late = fill(C(row((i, k) => (i > 3 && k !== "gas" ? 0 : ok[k]))), P((i, k) => (i < 6 ? ok[k] : null))).zones.DE_LU.generation;
  assert.deepStrictEqual([late.wind, late.gas], [[100, 100, 100, 100, 100, 100, null, null], [300, 300, 300, 300, 300, 300, null, null]], "a hibás szakasz végén, ahol még pótlás sincs, hiány marad, nem nulla");
  assert.deepStrictEqual(fill(C(row((i, k) => (i > 5 ? null : ok[k]))), P((i, k) => (i < 5 ? ok[k] : null))), plain(C(row((i, k) => (i > 5 ? null : ok[k])))), "ép szakasz után a pótló forrás késése nem vesz el semmit");
  assert.strictEqual(fill(C(row((i, k) => (k === "wind" ? 0 : ok[k]))), P((i, k) => (k === "wind" ? 20 : ok[k]))).filled, undefined, "kis szélnél a nulla nem ok a pótlásra");
  const dk = fill({ hourly_ts: T, zones: { FR: {} } }, { hourly_ts: T, zones: { DK: { source: "E", covers: "Dánia", covers_en: "Denmark", generation: { wind: T.map(() => 7) } } } });
  assert.deepStrictEqual([dk.zones.DK.generation.wind.length, Object.keys(dk.filled.DK.hours).length], [8, 8], "a hiányzó ország termelése teljes egészében a pótló forrásé");
  assert.strictEqual(fill(C(row(() => 0)), Object.assign(P((i, k) => ok[k]), { demo: true })).filled, undefined, "demó és valódi adat nem keveredik");
  assert.deepStrictEqual([GF.fillIn(null, full), fill(good, null).filled, fill(good, { zones: { DE_LU: {} }, hourly_ts: T }).filled], [null, undefined, undefined], "hiányzó vagy üres pótlás: nincs változás");
  const f = fill(C(row((i, k) => (i === 3 ? 0 : ok[k]))), P((i, k) => ok[k], { held: { bio: T[2] } })).filled;
  assert.ok(/Németország – Forrás\. A német biomassza január 1\. óta becslés/.test(GF.filledNote(f, null, false)) && /Germany – Forrás\. German biomass since 1 January is an estimate/.test(GF.filledNote(f, ["DE_LU"], true)), "forrás és becslés mindkét nyelven");
  assert.deepStrictEqual([GF.filledNote(f, ["FR"], false), GF.filledNote(f, null, false, 4, 7), GF.filledNote(null, null, false)], ["", "", ""], "ahol nincs pótolt óra, nincs felirat");
  assert.ok(/<a href="https:\/\/pelda\.hu\/a" rel="noopener">Forrás<\/a>/.test(GF.filledNote(f, null, false, 3, 3, true)) && !/<a/.test(GF.filledNote({ X: Object.assign({}, f.DE_LU, { url: "javascript:x" }) }, null, false, null, null, true)), "csak https-hivatkozás");
  console.log("test_gfjson: 34 ellenőrzés OK");
})().catch((e) => { console.error(e); process.exit(1); });
