// Európai földgáz (E45): a megtelő térkép szintje, a napi modell, telek egymáson, LNG havonta, gáz a termelésben, megállapítások.  Futtatás: node tests/test_gfeugaz.js
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
const Z = require("../assets/gfeugaz.js"), EU = require("../assets/gfeuropa.js"), M = require("../assets/gfeumap.js");
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")), G = read("demo-gas.json");
let n = 0, bad = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + " (" + a + " ~ " + b + ")");

console.log("[szint: a terület szerint]");
{
  const sq = Z.profile(["M0 0L100 0L100 200L0 200Z"]); near(sq.area, 20000, 1, "négyzet területe"); near(Z.level(sq, 0.25), 150, 1.1, "téglalap negyede"); near(Z.level(sq, 0), 200, 1e-6, "üres: a legalja"); near(Z.level(sq, 1), 0, 1e-6, "tele: a teteje");
  const tri = Z.profile(["M0 200L200 200L100 0Z"]); near(Z.level(tri, 0.75), 100, 2, "háromszög: a terület háromnegyede az alsó felében van");
  const rel = Z.profile(["M0 0l100 0l0 200l-100 0z"]); near(rel.area, 20000, 1, "relatív koordináták"); const hole = Z.profile(["M0 0L100 0L100 100L0 100ZM25 25L75 25L75 75L25 75Z"]); near(hole.area, 7500, 60, "a lyuk nem számít bele");
  ok(Z.level(sq, 1.4) === Z.level(sq, 1) && Z.level(sq, -1) === Z.level(sq, 0), "0 és 100 % közé szorít");
  // független ellenőrzés a valódi térképen: rácspontokkal mérve is a kért hányad van a szint alatt
  const inside = (rings, x, y) => { let c = false; rings.forEach((r) => { for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; }); return c; };
  const rings = (d) => d.split("M").filter(Boolean).map((r) => { const rel2 = /[a-z]/.test(r.replace(/z/gi, "")), a = r.match(/-?\d+\.?\d*/g).map(Number), out = []; let x = 0, y = 0; for (let k = 0; k + 1 < a.length; k += 2) { if (rel2 && k) { x += a[k]; y += a[k + 1]; } else { x = a[k]; y = a[k + 1]; } out.push([x, y]); } return out; });
  ["HU", "PL", "FR"].forEach((z) => { const p = Z.profile([M.shapes[z]]), R = rings(M.shapes[z]), y = Z.level(p, 0.6); let all = 0, low = 0; for (let i = 0; i < 90; i++) for (let j = 0; j < 90; j++) { const X = p.box[0] + (i + 0.5) / 90 * (p.box[2] - p.box[0]), Y = p.box[1] + (j + 0.5) / 90 * (p.box[3] - p.box[1]); if (inside(R, X, Y)) { all++; if (Y > y) low++; } } near(low / all, 0.6, 0.015, z + ": 60 % a szint alatt"); });
}

console.log("[napi modell]");
const m = Z.model(G), last = m.n;
{
  ok(m.list.length === 13 && m.list.indexOf("EU") < 0 && m.list.every((z) => Z.zones(z).length), "13 ország, mind rajta van a térképen (" + m.list + ")"); ok(Z.zones("DE")[0] === "DE_LU" && Z.zones("IT").length === 7, "Németország és Olaszország zónái");
  ok(m.full("EU", last) === G.agsi.series.EU.full[last] && m.full("XX", last) === null, "a közölt érték, ismeretlen ország: null");
  const w = m.net("EU", last); ok(!w.made && Math.abs(w.v - (G.agsi.series.EU.wdr[last] - G.agsi.series.EU.inj[last])) < 1e-9, "EU: a közölt ki- és betárolás különbsége");
  const d = m.net("DE", last), g = G.agsi.series.DE.gis; ok(d.made && Math.abs(d.v - (g[last - 1] - g[last]) * 1000) < 1e-6, "ahol nincs közölt forgalom: a készlet változása, jelölve");
  ok(m.lngs.every((z) => Z.SEA[z] || z === "GB") && m.lng("HU", last) === null, "minden közlő LNG-országnak van helye a térképen, terminál nélkül null (" + m.lngs + ")");
  ok(m.dates[m.ago(last)] === "2025" + m.dates[last].slice(4) && m.ago(0) === -1, "egy évvel korábbi nap"); ok(Z.yearAgo("2028-02-29") === "2027-02-28", "szökőnap");
  ok(Z.model(null) === null && Z.model({ agsi: { dates: [], series: {} } }) === null, "adat nélkül null");
  const cut = JSON.parse(JSON.stringify(G)); cut.agsi.series.EU.full[last] = null; cut.agsi.series.HU.full[5] = null; const c = Z.model(cut); ok(c.n === last - 1 && c.full("HU", 5) === null, "a hiányzó nap null, az utolsó nap az utolsó közölt");
  const only = JSON.parse(JSON.stringify(G)); delete only.lng; const o = Z.model(only); ok(o.lngs.length === 0 && o.lng("EU", last) === null && Z.months(o) === null && Z.facts(o, last).length === 2, "LNG nélkül is működik");
}

console.log("[telek]");
{
  ok(Z.gasYear("2026-09-30") === 2025 && Z.gasYear("2026-10-01") === 2026 && Z.gyName(2099) === "2099/00", "gázév");
  const S = Z.seasons(m, "EU"), A = G.agsi; ok(S.length === 6 && S[0].name === "2021/22", "hat gázév"); const q = S[2]; ok(q.v[0] === A.series.EU.full[A.dates.indexOf("2023-10-01")] && q.v[365] === A.series.EU.full[A.dates.indexOf("2024-09-30")], "az első és az utolsó nap (szökőév: 366 nap)");
  const lo = Math.min(...A.dates.map((d, i) => (d > "2023-11-30" && d < "2024-07-28" ? A.series.EU.full[i] : 101))); ok(S[2].low.v === lo, "a tél végi mélypont"); ok(S[0].done && !S[5].done, "a mostani tél még tart"); ok(S[5].v.slice(-30).every((v) => v === null), "a jövő üres, nem nulla");
}

console.log("[LNG havonta]");
{
  const D = Z.months(m, 5), L = G.lng, days = L.dates.map((d, i) => [d, i]).filter((x) => x[0].slice(0, 7) === "2025-03").map((x) => x[1]), q = D.list.find((x) => x.m === "2025-03");
  near(q.eu, days.reduce((s, i) => s + L.series.EU.send[i], 0) / 31, 1e-6, "a hónap napi átlaga"); ok(q.whole && !D.list[D.list.length - 1].whole, "a félbemaradt hónap jelölve");
  const sum = (z) => L.series[z].send.reduce((s, v) => s + (v || 0), 0); ok(D.own.length === 5 && D.own.every((z, k) => !k || sum(D.own[k - 1]) >= sum(z)), "az öt legnagyobb, csökkenő sorrendben"); ok(D.list.every((x) => x.rest >= 0), "a többi ország sosem negatív");
}

console.log("[gáz a termelésben]");
{
  const e = EU.model(read("demo-countries.json"), null, read("demo-engineer.json")), a = Z.burn(e); ok(a.length > 15 && a.every((x) => x.v >= 0 && x.v <= 100 && x.mw >= 0) && a.every((x, i) => !i || a[i - 1].v >= x.v), "arányok 0 és 100 % között, csökkenő sorrend (" + a.length + ")");
  const h = a.find((x) => x.z === "HU"); let g = 0, s = 0; for (let i = e.from; i <= e.to; i++) { g += e.g.HU.gas[i]; s += EU.gen(e, "HU", i); } near(h.v, 100 * g / s, 1e-6, "Magyarország aránya"); ok(Z.burn(null).length === 0, "adat nélkül üres");
}

console.log("[megállapítások]");
["hu", "en"].forEach((l) => { const F = Z.facts(m, last, l === "en"); ok(F.length === 3 && F.map((f) => f.id).join() === "eu,range,lng", l + ": három állítás"); ok(F.every((f) => !/undefined|NaN|null/.test(f.title + f.text)), l + ": nincs hiányzó érték"); if (l === "en") ok(!/[őűáéí]/.test(F.map((f) => f.title + f.text).join("")), "angolul nincs magyar szöveg"); });
{ const c = JSON.parse(JSON.stringify(G)), k = m.ago(last); c.agsi.series.EU.full[k] = c.agsi.series.EU.full[last] + 12.5; const f = Z.facts(Z.model(c), last)[0]; ok(f.title.indexOf("12,5 százalékponttal üresebbek") > 0, "az eltérés iránya és nagysága (" + f.title + ")"); c.agsi.series.EU.full[k] = c.agsi.series.EU.full[last] - 3; ok(Z.facts(Z.model(c), last)[0].title.indexOf("3,0 százalékponttal teltebbek") > 0, "fordítva is"); }
ok(Z.name("DE") === "Németország" && Z.name("EU", true) === "European Union" && Z.name("IT", true) === "Italy", "nevek");
console.log(n + " ellenőrzés, " + bad + " hiba"); process.exit(bad ? 1 : 0);
