// A kezdőképernyő tiszta részei (assets/gfnow.js): árpillanat, árskála, áramlási nyíl geometriája, figyelő sor modellje.
// Futtatás: node tests/test_gfnow.js
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const ctx = { console, Math, Date, JSON, Object, Array, Number, String, Error, Intl, URLSearchParams }; ctx.window = ctx; ctx.globalThis = ctx;
ctx.GF = { esc: s => String(s), nf: x => String(x) };
vm.createContext(ctx);
["assets/gfmap-hu.js", "assets/gfmap.js", "assets/gfnow.js"].forEach(f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx));
const N = ctx.GFNow, M = ctx.GFMap, D = ctx.GFMapData;
let n = 0, fail = 0;
function ok(c, m) { n++; if (!c) { fail++; console.log("  HIBA " + m); } }

// ---- árpillanat
const T = ["2026-11-24T10:00:00Z", "2026-11-24T10:15:00Z", "2026-11-24T10:30:00Z", "2026-11-24T10:45:00Z"];
const DD = { prices: { ts: T, zones: { HU: [100, 110, null, 130], AT: [90, 95, 99, 101] } } };
ok(N.priceNow(DD, Date.parse("2026-11-24T10:20:00Z")).v === 110, "az utolsó, nem későbbi rácspont ára");
ok(N.priceNow(DD, Date.parse("2026-11-24T10:30:00Z")) === null, "ha a rácspont ára hiányzik, nincs ár (nem az előző érték, nem 0)");
ok(N.priceNow(DD, Date.parse("2026-11-24T10:50:00Z")).v === 130, "későbbi pillanat: az utolsó rácspont");
ok(N.priceNow(DD, Date.parse("2026-11-24T11:00:00Z")) === null, "a legutóbbi ár nem él tovább a következő időszakban");
ok(N.priceNow(DD, Date.parse("2026-11-24T09:00:00Z")) === null, "az első rácspont előtt nincs ár");
ok(N.priceNow(DD, Date.parse("2026-11-24T10:35:00Z"), "AT").v === 99, "másik zóna ára");
ok(N.priceNow(DD, 0, "XX") === null && N.priceNow(null, 0) === null && N.priceNow({}, 0) === null, "ismeretlen zóna vagy hiányzó adat: null");
ok(N.priceNow({ prices: { ts: T, zones: { HU: [-12, 0, 5, 7] } } }, Date.parse("2026-11-24T10:20:00Z")).v === 0, "a 0 €/MWh valódi ár, nem hiány");

const mixed = {prices:{ts:["2026-11-23T10:00:00Z",...T],zones:{HU:[80,100,110,null,130]}}};
ok(N.priceNow(mixed,Date.parse("2026-11-23T10:45:00Z")).stepMinutes===60,"régi órás ár nem válik negyedórássá");
const q=N.priceNow(mixed,Date.parse("2026-11-24T10:20:00Z"));
ok(q.stepMinutes===15&&Date.parse(q.end)===Date.parse(T[2]),"negyedórás időszak vége");
ok(N.priceNow({prices:{ts:[T[0],T[0],T[1]],zones:{HU:[1,2,3]}}},Date.parse(T[0]))===null,"duplikált ár nem választható");
ok(N.priceNow({prices:{ts:[T[0],T[2]],zones:{HU:[1,2]}}},Date.parse(T[1]))===null,"hiányzó negyedóra nem tölthető előző árral");
ok(N.priceNow(DD,NaN)===null,"érvénytelen lekérdezési időpont");

// ---- árskála
const sc = N.priceScale([10, 20, null, 30]);
ok(sc(10) === 0 && sc(30) === 1 && sc(20) === 0.5 && sc(null) === null && sc(undefined) === null, "a skála a legolcsóbb és a legdrágább zóna közé esik, hiányra null");
ok(N.priceScale([5, 5])(5) === 0.5, "egyforma árak: középérték, nincs osztás nullával");
ok(N.priceScale([null, null])(5) === null, "ár nélkül nincs skála");
ok(N.priceScale([-20, -10])(-20) === 0 && N.priceScale([-20, -10])(-10) === 1, "negatív árak is skálázhatók");

// ---- nyíl geometriája
const hu = M.parsePath(D.hu);
Object.keys(D.countries).forEach(k => {
  const c = D.countries[k]; if (c.lx == null) return;
  const g = N.flowGeometry(hu, [c.lx, c.ly], 46);
  ok(!!g && M.inside(hu, g.entry[0] + g.u[0] * -3, g.entry[1] + g.u[1] * -3), `${k}: a belépési pont a magyar határnál van, a nyíl kifelé mutat`);
  if (g) {
    ok(Math.abs(Math.hypot(g.u[0], g.u[1]) - 1) < 1e-6, `${k}: egységvektor`);
    ok(Math.abs(Math.hypot(g.out[0] - g.entry[0], g.out[1] - g.entry[1]) - 46) < 1e-6, `${k}: a nyíl hossza 46`);
    ok(!M.inside(hu, g.out[0], g.out[1]), `${k}: a nyíl vége Magyarországon kívül van`);
  }
});
ok(N.flowGeometry(hu, null, 46) === null && N.flowGeometry([], [1, 1], 46) === null, "hiányzó adatból nincs nyíl");

// ---- figyelő sor modellje
ok(N.watchModel(null).state === "nodata", "jelzési adat nélkül „nincs adat”, nem nyugodt");
const calm = N.watchModel({ alerts: [], checks: [{ state: "ok" }, { state: "ok" }, { state: "nodata" }] });
ok(calm.state === "calm" && calm.nOk === 2 && calm.nNo === 1, "nincs jelzés: nyugodt; a hiányzó mutatók külön számolódnak");
const al = N.watchModel({ alerts: [1, 2, 3, 4].map(i => ({ title: "t" + i, value: i, unit: "MW", when: "most", summary: "s", level: "info", kind: "k" })), checks: [] });
ok(al.state === "alert" && al.lines.length === 3 && al.n === 4, "legfeljebb három sor látszik, az összes darabszám megmarad");

// ---- számok felfutása: csak vizuális; a végén az eredeti szöveg áll, hiányzó érték nem animálódik
ok(JSON.stringify(N.parseHu("1\u00a0286")) === '{"v":1286,"d":0}', "parseHu: ezres tagolás");
ok(JSON.stringify(N.parseHu("49,972")) === '{"v":49.972,"d":3}', "parseHu: tizedesvessző és tizedesszám");
ok(N.parseHu("nincs adat") === null && N.parseHu("–") === null && N.parseHu("") === null, "parseHu: nem szám → null (nincs animáció)");
ok(N.easeOut(0) === 0 && N.easeOut(1) === 1 && N.easeOut(0.5) > 0.5 && N.easeOut(2) === 1, "easeOut: 0..1, lassuló");
ok(N.countUp({ firstChild: null }, 100) === false, "countUp: szövegcsomópont nélkül nem fut");

// ---- a fájlokban nincs „áram” az energia helyén, és nincs találgatás
const src = fs.readFileSync(path.join(ROOT, "assets/gfnow.js"), "utf8");
ok(!/villamos áram|áramtermel|áramfogyaszt|áramrendszer|áramár/i.test(src), "a szövegekben nincs „áram” az energia helyén");
ok(/nincs adat/.test(src) && /hiányzó ≠ nulla/.test(src), "a hiányt kimondja a felület („nincs adat”, „hiányzó ≠ nulla”)");
ok(N.watchModel({alerts:[],checks:[{state:"nodata"}]}).state==="nodata","hiányzó ellenőrzések nem jelentenek nyugodt állapotot");
// --- ártérkép: határonkénti nettó és színezés ---
(function () {
  var now = Date.parse("2026-12-20T12:30:00Z");
  var D = { hourly_ts: ["2026-12-20T10:00:00Z", "2026-12-20T11:00:00Z", "2026-12-20T13:00:00Z"], complete: [true, true, true],
    borders: [{ code: "AT", import_mw: [100, 300, 999], export_mw: [50, 100, 0] }, { code: "SK", import_mw: [10, 20, 30], export_mw: [null, null, null] }] };
  var r = N.borderNetAt(D, now);
  ok(r && r.ts === "2026-12-20T11:00:00Z", "a nettó a legutóbbi teljes, nem jövőbeli órára vonatkozik");
  ok(r.byCode.AT === 200, "nettó = import − export (pozitív: import)");
  ok(!("SK" in r.byCode), "hiányzó exportsor nem lesz nulla");
  ok(N.borderNetAt({ hourly_ts: ["2026-12-20T11:00:00Z"], complete: [false], borders: [] }, now) === null, "nem teljes órából nincs nettó");
  ok(N.priceTint(80, 80).side === "eq", "azonos ár: semleges");
  ok(N.priceTint(100, 80).side === "hi" && N.priceTint(60, 80).side === "lo", "drágább / olcsóbb oldal");
  ok(N.priceTint(80 + 120, 80).t === 1 && N.priceTint(80 + 1000, 80).t === 1, "a skála ±120 €/MWh felett telít");
  ok(N.priceTint(null, 80) === null && N.priceTint(80, null) === null, "hiányzó ár nem kap színt");
})();
console.log(fail ? `${fail} HIBA / ${n}` : `${n} ellenőrzés rendben.`);
process.exit(fail ? 1 : 0);
