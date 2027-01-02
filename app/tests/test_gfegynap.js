// Európa egy napja (E14): napállás, a nap óráinak modellje, hiányzó órák, megállapítások. Hálózat nélkül: node tests/test_gfegynap.js
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
const EU = require("../assets/gfeuropa.js"), D = require("../assets/gfegynap.js"), Sol = require("../assets/gfsolarday.js");
let bad = 0; const ok = (c, t) => { console.log((c ? "  ok   " : "  HIBA ") + t); if (!c) bad++; }, near = (a, b, e) => Math.abs(a - b) <= e;
const H = 36e5, local = (ms) => EU.clock(ms), mins = (ms) => { const c = local(ms).split(":"); return +c[0] * 60 + +c[1]; };

console.log("[napállás]");
const sunPos = (Sol.sunPos || (globalThis.GFSolarDay || {}).sunPos); let worst = 0;
for (const t of ["2026-03-20T06:10:00Z", "2026-06-21T02:30:00Z", "2026-12-25T07:20:00Z", "2027-02-28T15:00:00Z"]) for (const p of [[47.5, 19], [38, -8], [65, 26], [35, 33]]) { const ms = Date.parse(t); worst = Math.max(worst, Math.abs(D.elev(p[0], p[1], D.sun(ms)) - sunPos(p[0], p[1], ms).el)); }
ok(worst < 0.01, "a napmagasság egyezik a Naptermelés napja modul külön számításával (legnagyobb eltérés " + worst.toFixed(4) + "°)");
// Budapest, 2026. december 25.: a naptári napkelte 7:30, a napnyugta 15:57 körül van
const day = (s) => Date.parse(s), bp = D.rise(47.5, 19.05, day("2026-12-24T23:00:00Z"), day("2026-12-25T23:00:00Z"));
ok(near(mins(bp.up), 7 * 60 + 30, 3) && near(mins(bp.down), 15 * 60 + 57, 3), "Budapest, december 25.: napkelte " + local(bp.up) + ", napnyugta " + local(bp.down));
const su = D.rise(47.5, 19.05, day("2026-06-20T22:00:00Z"), day("2026-06-21T22:00:00Z")); ok(near(mins(su.up), 4 * 60 + 46, 3) && near(mins(su.down), 20 * 60 + 45, 3), "Budapest, június 21.: " + local(su.up) + " és " + local(su.down));
ok(D.rise(70, 25, day("2026-12-24T23:00:00Z"), day("2026-12-25T23:00:00Z")).up === null, "sarki éjszakában nincs napkelte");

console.log("[vetület és a nappal vonala]");
let far = 0; for (const p of [[47.5, 19], [36, -6], [70, 28], [35, 33], [55.1, 13.9]]) { const q = D.unproject(...EU.project(p[0], p[1])); far = Math.max(far, Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1])); } ok(far < 1e-6, "a vetület oda-vissza ugyanazt a pontot adja");
for (const t of ["2026-12-25T06:30:00Z", "2026-06-21T03:00:00Z", "2026-03-20T17:00:00Z"]) {
  const ms = Date.parse(t), e = D.edge(ms).filter(Boolean), off = Math.max(...e.map((p) => { const g = D.unproject(p.at[0], p.at[1]); return Math.abs(D.elev(g[0], g[1], D.sun(ms)) + 0.833); }));
  ok(e.length > 10 && off < 1e-6, t + ": a vonal minden pontján a nap épp a látóhatáron van"); const next = D.sun(ms + 6e5);
  ok(e.every((p) => { const g = D.unproject(p.at[0], p.at[1]), d = D.elev(g[0], g[1], next) + 0.833; return Math.abs(d) < 0.05 || (d > 0) === p.up; }), t + ": a napkelte és a napnyugta oldala helyes (tíz perc múlva feljebb, illetve lejjebb van a nap)");
}
const C = D.CENTER; ok(Object.keys(C).length >= 30 && near(C.HU.lat, 47.2, 0.3) && near(C.HU.lon, 19.5, 0.8) && C.SE.lat > 57 && C.SE.lat < 64, "az országok közepe a helyén van (Magyarország " + C.HU.lat.toFixed(1) + "°, Svédország " + C.SE.lat.toFixed(1) + "°)");
ok(C.IT.z === "IT_NORD" && C.DE_LU && !C.IT_NORD, "a felosztott ország egyszer szerepel");
ok(D.isDark("HU", Date.parse("2026-12-25T00:00:00Z")) && !D.isDark("HU", Date.parse("2026-12-25T06:00:00Z")) && !D.isDark("HU", Date.parse("2026-12-25T15:00:00Z")), "a sötét óra: éjfél igen, a szürkület órái nem");

console.log("[egy nap órái]");
const T = (a, n) => Array.from({ length: n }, (x, i) => new Date(Date.parse(a) + i * H).toISOString().slice(0, 19) + "Z");
function sample(start, n) {                                                     // két ország, két árzóna, naponta 6–17 óráig (UTC) süt
  const ts = T(start, n), s = (k) => ts.map((t) => { const h = +t.slice(11, 13); return h >= 6 && h < 17 ? k * (12 - Math.abs(11.5 - h)) : 0; }), flat = (v) => ts.map(() => v);
  return { C: { hourly_ts: ts, zones: { ES: { generation: { solar: s(1000), gas: flat(100) } }, DE_LU: { generation: { solar: s(500), gas: flat(100) } }, AT: { generation: { solar: s(5), gas: flat(100) } }, IT_NORD: { generation: { solar: s(20), gas: flat(1) } }, IT_SUD: { generation: { solar: s(30), gas: flat(1) } } } },
    E: { ts, zones: { ES: ts.map((t, i) => 40 + (i % 24)), DE_LU: flat(100), AT: flat(110), IT_NORD: flat(120), IT_SUD: flat(80) }, flows: [] } };
}
let S = sample("2026-12-23T23:00:00Z", 72), m = EU.model(S.C, S.E, null), L = D.days(m);
ok(L.map((d) => d.key).join() === "2026-12-24,2026-12-25,2026-12-26" && L.every((d) => d.ms.length === 24), "három teljes nap, budapesti idő szerint");
let B = D.build(m, L[1]); ok(B.hours.every((h) => h.state === "full" && !h.miss.length), "hiánytalan nap: minden óra teljes");
const x = L[1].i[12], sum = 1000 * (12 - 0.5) + 500 * 11.5 + 5 * 11.5 + 50 * 11.5; ok(near(B.hours[12].sum, sum, 1e-6), "az összeg a négy ország összege, Olaszországé a két zónájából (" + B.hours[12].sum + ")");
ok(near(D.solar(m, "IT", x), 575, 1e-6) && D.solar(m, "FR", x) === null, "zónák összege; ismeretlen ország null");
const p = B.hours[12].price; ok(p.lo === 40 + (x % 24) && p.hi === 120 && p.mid === 100 && p.loZ.join() === "ES" && p.hiZ.join() === "IT_NORD" && p.n === 5, "az ár sávja és a középső ár (medián)");
ok(B.hours[0].lit === 0 && B.hours[12].lit === B.countries && B.hours[8].lit > 0 && B.hours[8].lit < B.countries, "éjfélkor sehol, délben mindenhol nappal van, reggel részben (" + B.hours[8].lit + "/" + B.countries + ")");
const lit = B.hours.map((h) => h.lit), up = lit.indexOf(Math.max(...lit)); ok(lit.slice(0, up).every((v, k) => v <= lit[k + 1]), "a nappal délelőtt egyre több országot ér el");
ok(B.hours[D.dawn(B)].lit > 5 && B.hours[D.dawn(B)].lit < 31, "megnyitáskor a nappal határa Európa fölött jár (" + local(B.hours[D.dawn(B)].ms) + ")");

console.log("[hiányzó órák]");
const cut = (zone, list) => list.forEach((k) => { Object.values(S.C.zones[zone].generation).forEach((a) => { a[L[1].i[k]] = null; }); });
cut("ES", [10]); cut("AT", [11]); ["ES", "DE_LU", "AT", "IT_NORD", "IT_SUD"].forEach((z) => cut(z, [13, 2])); cut("IT_SUD", [14]); S.E.zones.ES[L[1].i[15]] = null; Object.keys(S.E.zones).forEach((z) => { S.E.zones[z][L[1].i[16]] = null; });
m = EU.model(S.C, S.E, null); B = D.build(m, L[1]);
ok(B.hours[10].state === "part" && B.hours[10].miss.join() === "ES" && B.hours[10].sum < 6000, "a nagy ország hiánya: hiányos óra, a megjött részösszeg látszik");
ok(B.hours[11].state === "full" && B.hours[11].miss.join() === "AT", "a kis ország hiánya: az óra teljesnek számít, de a hiányzó ország meg van nevezve");
ok(B.hours[13].state === "none" && B.hours[13].sum === null && B.hours[13].miss.length === 4, "ha senki sem közölt: nincs adat, nem nulla");
ok(B.hours[2].sum === null && !B.hours[2].miss.length, "éjjel a hiányzó naperőművi adat nem hiány, de nulla sem lesz belőle");
ok(D.solar(m, "IT", L[1].i[14]) === null && B.hours[14].miss.join() === "IT", "ha egy zóna hiányzik, az ország összege sem ismert");
ok(B.hours[15].price.n === 4 && B.hours[15].pmiss.join() === "ES" && B.hours[16].price === null && B.hours[16].pmiss.length === 5, "hiányzó ár: a többiből számol és megnevezi; ha mind hiányzik, nincs ár");
const one = D.pick(m, B, "ES"); ok(one[10].state === "none" && one[10].sum === null && one[2].state === "dark" && one[12].state === "full", "egy ország sora: nincs adat, éjszaka, teljes");
const it = D.pick(m, B, "IT"); ok(it[12].price.lo === 80 && it[12].price.hi === 120 && it[12].price.n === 2, "a felosztott ország ára a zónái sávja");
const f = D.findings(B0(B), false); ok(f.length === 3 && /teljes órák közül/.test(f[1].title) && /napi összeget nem írunk/.test(f[1].text), "hiányos napon a csúcs csak a teljes órákra igaz, és nincs napi összeg");
function B0(b) { b.at = (z, h) => (h.i < 0 ? null : EU.price(m, z, h.i)); return b; }

console.log("[félbehagyott nap, óraátállítás]");
S = sample("2026-12-23T23:00:00Z", 72); Object.values(S.C.zones).forEach((z) => Object.values(z.generation).forEach((a) => { for (let i = 58; i < 72; i++) a[i] = null; })); m = EU.model(S.C, S.E, null); L = D.days(m);
B = D.build(m, L[2]); ok(B.hours[9].state === "full" && B.hours[10].state === "wait" && B.hours[20].state === "wait" && B.hours[20].price, "a mai nap hátralévő órái: még nem jött adat, az ár viszont ismert");
ok(D.first(L, m) === 1, "megnyitáskor az utolsó teljes nap látszik");
S = sample("2026-10-24T22:00:00Z", 48); m = EU.model(S.C, S.E, null); L = D.days(m); ok(L[0].key === "2026-10-25" && L[0].ms.length === 25, "az óraátállítás napja 25 órás");
S = sample("2026-03-28T23:00:00Z", 48); m = EU.model(S.C, S.E, null); L = D.days(m); ok(L[0].key === "2026-03-29" && L[0].ms.length === 23, "a tavaszi átállítás napja 23 órás");
S = sample("2026-12-25T04:00:00Z", 30); m = EU.model(S.C, S.E, null); L = D.days(m); ok(L[0].ms.length === 24 && L[0].i[0] === -1 && D.build(m, L[0]).hours[0].state !== "full", "ami az adatsor előtt van, az hiányzik, nem nulla");
ok(!D.days(EU.model(null, null, null)).length && !D.days(EU.model(S.C, null, null)).length, "adat nélkül nincs választható nap");

console.log("[megállapítások a mintaadatból]");
const J = (n) => JSON.parse(fs.readFileSync(path.join(ROOT, "demo-" + n), "utf8")); m = EU.model(J("countries.json"), J("europe.json"), J("engineer.json")); L = D.days(m); B = B0(D.build(m, L[D.first(L, m)]));
for (const en of [false, true]) { const g = D.findings(B, en), txt = g.map((q) => q.title + " " + q.text).join(" "); ok(g.length === 3 && !/NaN|undefined|null/.test(txt) && !/\báram\b/.test(txt), (en ? "angol: " : "magyar: ") + txt.slice(0, 160)); }
const pk = B.hours.slice().sort((a, b) => b.sum - a.sum)[0], txt = D.findings(B, false)[1].title; ok(txt.indexOf(EU.nf(pk.sum / 1000, 1, false)) > 0 && txt.indexOf(local(pk.ms)) > 0, "a csúcs órája és értéke a modellből");
console.log(bad ? "\nHIBÁS: " + bad : "\nMINDEN OK"); process.exit(bad ? 1 : 0);
