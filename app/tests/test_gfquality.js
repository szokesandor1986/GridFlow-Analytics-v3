// Az adatminőség-jelölések és a mozgás tiszta logikájának (assets/gfquality.js) tesztje Node-ban, böngésző nélkül.
// Futtatás:  node tests/test_gfquality.js
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const ROOT = path.resolve(__dirname, "..");

function load() {
  const ctx = { console, Math, Date, JSON, Object, Array, Number, String, Error, Intl, isFinite };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(ROOT, "assets/gfquality.js"), "utf8"), ctx);
  return ctx.GFQ;
}
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; console.log("  ok   " + m); };
const eq = (a, b, m) => { assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m + " (" + JSON.stringify(a) + " vs " + JSON.stringify(b) + ")"); n++; console.log("  ok   " + m); };
const Q = load();

console.log("[minőségek]");
eq(Object.keys(Q.Q), ["measured", "calculated", "estimated", "forecast", "missing"], "öt adatminőség, rögzített sorrendben");
const labels = Object.values(Q.Q).map((d) => d.label);
eq(labels, ["MÉRT", "SZÁMÍTOTT", "BECSÜLT", "ELŐREJELZETT", "NINCS ADAT"], "a szavak a megállapodás szerintiek");
ok(new Set(Object.values(Q.Q).map((d) => d.glyph)).size === 5, "minden minőségnek külön glifája van");
assert.throws(() => Q.describe("kitalalt"), /ismeretlen/); n++; console.log("  ok   ismeretlen minőségre hibát dob");

console.log("[vonalstílus]");
const dashes = ["measured", "calculated", "estimated", "forecast"].map((q) => Q.lineStyle(q).dash);
ok(new Set(dashes).size === 4, "a négy vonalstílus szaggatásmintája páronként különbözik (" + dashes.join(" | ") + ")");
eq(Q.lineStyle("measured").dash, "", "a mért vonal folytonos");
eq(Q.lineStyle("estimated").cap, "round", "a becsült vonal kerek végű pontsor");
eq(Q.lineStyle("missing"), null, "hiányzó adatnak nincs vonala");

console.log("[kitöltés]");
const a = {};
["measured", "calculated", "estimated", "forecast", "missing"].forEach((q) => { a[q] = Q.areaStyle(q, "#123456", "p", "x"); });
eq(a.measured.fill, "#123456", "a mért terület tömör");
ok(/^url\(#p-calculated-x\)$/.test(a.calculated.fill), "a számított terület vonalkázott mintát használ");
ok(/^url\(#p-estimated-x\)$/.test(a.estimated.fill), "a becsült terület pontozott mintát használ");
eq([a.forecast.fill, a.forecast.dash], ["none", "5 3"], "az előrejelzett terület kitöltés nélküli, szaggatott kontúr");
eq([a.missing.fill, a.missing.stroke], ["none", "none"], "hiányzó adat nem rajzol területet");
const defs = Q.patternDefs("p", { x: "var(--s-gas)", y: "#fff" });
ok((defs.match(/<pattern /g) || []).length === 4, "színenként két minta készül (vonalkázott, pontozott)");
ok(defs.indexOf('style="fill:var(--s-gas)') >= 0, "a minta CSS-változót használ, így követi a témát");

console.log("[hiányzó adat nem nulla]");
eq(Q.segments([1, 2, null, null, 3, undefined, 4, 5]), [[0, 1], [4, 4], [6, 7]], "a szakaszok a hiányzó értékeknél megszakadnak");
eq(Q.segments([null, null]), [], "csupa hiányzó érték: nincs szakasz");
eq(Q.segments([0, 0, 0]), [[0, 2]], "a nulla érvényes érték, nem hiány");
eq(Q.linePath([0, 1, 2, 3, 4], [1, 2, null, 4, null]), "M0 1 L1 2 M3 4 L3 4", "az útvonal megszakad, a különálló pont nulla hosszúságú szakasz");
ok(Q.linePath([0, 1, 2], [null, null, null]) === "", "csupa hiányzó érték: üres útvonal");
ok(Q.linePath([0, 1, 2], [0, 0, 0]) === "M0 0 L1 0 L2 0", "a nulla értékű görbe valódi nullát rajzol");
eq(Q.sumNullable([[1, 2, 3], [1, null, 1], [0, 0, 0]]), [2, null, 4], "az összeg hiányzik, ha bármelyik tag hiányzik; a nulla tag nem hiány");
eq(Q.sumNullable([]), [], "üres bemenet: üres kimenet");

console.log("[idő]");
eq(Q.localTime("2026-11-28T10:00:00Z"), "2026-11-28 11:00 CET", "téli idő: UTC+1, a zóna kiírva");
eq(Q.localTime("2026-07-01T10:00:00Z"), "2026-07-01 12:00 CEST", "nyári idő: UTC+2, a zóna kiírva");
eq(Q.localTime("2026-03-29T00:30:00Z"), "2026-03-29 01:30 CET", "óraátállítás előtt (március 29.) még CET");
eq(Q.localTime("2026-03-29T01:30:00Z"), "2026-03-29 03:30 CEST", "óraátállítás után az óra 03:30 CEST (a 02:xx kimarad)");
eq(Q.localTime("2026-10-25T00:30:00Z"), "2026-10-25 02:30 CEST", "őszi átállás előtt CEST");
eq(Q.localTime("2026-10-25T01:30:00Z"), "2026-10-25 02:30 CET", "őszi átállás után ugyanaz a helyi óra CET (25 órás nap)");
eq(Q.localTime("nem dátum"), "", "érvénytelen időből üres szöveg");
eq(Q.localTime("2026-11-28T23:30:00Z"), "2026-11-29 00:30 CET", "éjfél utáni helyi idő a következő napra esik, 24 helyett 00");

console.log("[címke]");
eq(Q.label("measured", "ENTSO-E", "2026-11-28 11:00 CET"), "■ MÉRT · ENTSO-E · 2026-11-28 11:00 CET", "a címke szövege");
const h = Q.chipHTML("calculated", "ENTSO-E <b>", "x\"y");
ok(h.indexOf("q-calculated") > 0 && h.indexOf("SZÁMÍTOTT") > 0, "a címke HTML-je tartalmazza az osztályt és a szót");
ok(h.indexOf("<b>") < 0 && h.indexOf("&lt;b&gt;") > 0 && h.indexOf("&quot;") > 0, "a forrás és az idő ki van szűrve (nincs HTML-befecskendezés)");
ok(Q.chipHTML("missing").indexOf("qsrc") < 0, "forrás nélkül nincs forrás-elem");

console.log("[mozgás]");
near01(Q.easeOutBack(0), 0, "a felfutás nullán indul");
near01(Q.easeOutBack(1), 1, "a felfutás az értéken ér véget");
ok(Math.max.apply(null, [0.5, 0.6, 0.7, 0.8, 0.9].map(Q.easeOutBack)) > 1, "enyhe túllendülés az érték előtt");
ok(Q.easeOutCubic(0.5) > 0.5 && Q.easeOutCubic(1) === 1, "a lassuló ütem gyorsan indul, az értéken ér véget");
ok(Q.reducedMotion() === false, "matchMedia nélkül nincs csökkentett mozgás (a böngészőteszt a valós beállítást nézi)");
function near01(v, t, m) { ok(Math.abs(v - t) < 1e-9, m); }

console.log("[adatfrissesség]");
{
  const txt = (o, en) => Q.fresh(Object.assign({ now: "2027-01-01T20:00:00Z" }, o), en).replace(/<\/span><span/g, "</span> | <span").replace(/<[^>]+>/g, "");
  eq(txt({ q: "measured", to: "2027-01-01T17:00:00Z", got: "2027-01-01T18:43:32Z", every: 2, cov: "26/32 ország" }), "MÉRT | Adat: jan. 1. 18:00-ig | Letöltve: jan. 1. 19:43 | Késés: 1 óra 44 perc | Lefedettség: 26/32 ország", "óránkénti adat: budapesti idő, a késés a letöltésig számít");
  eq(txt({ q: "estimated", to: "2027-01-01T17:00:00Z", got: "2027-01-01T18:43:32Z" }, true), "ESTIMATED | Data: to 1 Jan 18:00 | Downloaded: 1 Jan 19:43 | Delay: 1 h 44 min", "angolul");
  eq(txt({ data: "2026. szept.", to: Date.UTC(2026, 9, 1), pub: "2026-12-22", got: "2027-01-01" }), "Adat: 2026. szept. | A forrás közlése: 2026. dec. 22. | Letöltve: 2027. jan. 1. | Késés: 93 nap", "havi adat: a forrás közlése is látszik, a késés napban");
  eq(txt({ ref: "2026-01-01" }), "Referenciaidő: 2026. jan. 1.", "rögzített adat: csak a referenciaidő, kitalált mérési idő nélkül");
  eq(txt({ q: "measured", to: "2027-01-01T17:00:00Z" }), "MÉRT | Adat: jan. 1. 18:00-ig", "ismeretlen letöltési időnél nincs késés: nem nulla, hanem kimarad");
  ok(/Nem frissült: 3 nap/.test(txt({ to: "2026-12-29T17:00:00Z", got: "2026-12-29T19:00:00Z", every: 2 })) && !/Nem frissült/.test(txt({ to: "2027-01-01T13:00:00Z", got: "2027-01-01T14:30:00Z", every: 2 })), "a szokásosnál jóval régebbi letöltést jelzi");
  ok(!/Késés/.test(txt({ to: "2027-01-02T23:00:00Z", got: "2027-01-01T18:00:00Z" })), "jövőbeli (másnapi) adatnál nincs negatív késés");
  eq(txt({ to: "2026-10-25T01:00:00Z", got: "2026-10-25T03:00:00Z" }), "Adat: okt. 25. 02:00-ig | Letöltve: okt. 25. 04:00 | Késés: 2 óra", "óraátállításkor a késés a valódi eltelt idő");
  eq([Q.gasEnd("2026-12-31"), Q.gasEnd("2026-07-01"), Q.gasEnd("2026-10-24"), Q.gasEnd("2026-03-28")].map((x) => new Date(x).toISOString()), ["2027-01-01T05:00:00.000Z", "2026-07-02T04:00:00.000Z", "2026-10-25T05:00:00.000Z", "2026-03-29T04:00:00.000Z"], "a gáznap reggel 6-kor ér véget, óraátállításkor is");
  ok(/&lt;b/.test(Q.fresh({ cov: "<b>" })), "a szöveg nem értelmeződik HTML-ként");
}

console.log("\n%d ellenőrzés rendben", n);
