// Európai földgáz (E45): a napi modell, telek egymáson, LNG havonta, gáz a termelésben, megállapítások.  Futtatás: node tests/test_gfeugaz.js
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
const Z = require("../assets/gfeugaz.js"), EU = require("../assets/gfeuropa.js");
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")), G = read("demo-gas.json");
let n = 0, bad = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + " (" + a + " ~ " + b + ")");

console.log("[napi modell]");
const m = Z.model(G), last = m.n;
{
  ok(m.list.length === 13 && m.list.indexOf("EU") < 0 && m.list.every((z) => Z.zones(z).length), "13 ország, mind rajta van a térképen (" + m.list + ")"); ok(Z.zones("DE")[0] === "DE_LU" && Z.zones("IT").length === 7, "Németország és Olaszország zónái");
  ok(m.full("EU", last) === G.agsi.series.EU.full[last] && m.full("XX", last) === null, "a közölt érték, ismeretlen ország: null");
  const w = m.net("EU", last); ok(!w.made && Math.abs(w.v - (G.agsi.series.EU.wdr[last] - G.agsi.series.EU.inj[last])) < 1e-9, "EU: a közölt ki- és betárolás különbsége");
  const d = m.net("DE", last), g = G.agsi.series.DE.gis; ok(d.made && Math.abs(d.v - (g[last - 1] - g[last]) * 1000) < 1e-6, "ahol nincs közölt forgalom: a készlet változása, jelölve");
  ok(m.lngs.every((z) => Z.zones(z).length) && m.lng("HU", last) === null, "minden közlő LNG-ország rajta van a térképen, terminál nélkül null (" + m.lngs + ")");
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
console.log("[az LNG ismételt utolsó sora]");
{
  // a forrás az utolsó közölt nap után az előző értéket ismétli: a hasonlítás a közölt nap egy évvel korábbi párjával készül
  const g = read("demo-gas.json"), d = g.agsi.dates, e = d.length - 1, L = g.lng; L.last_day = d[e - 1]; const at = (x) => L.dates.indexOf(x), s = L.series.EU.send; s[at(d[e])] = s[at(d[e - 1])];
  const k = Z.model(g), day = d[e - 1], old = s[at(String(+day.slice(0, 4) - 1) + day.slice(4))], now = s[at(day)], f = Z.facts(k, k.n).find((x) => x.id === "lng"), p = 100 * (now - old) / old;
  ok(k.lng("EU", e) === null && k.lng("EU", e - 1) === now, "az ismételt nap nem érték"); ok(f.text.indexOf(EU.nf(now, 0) + "\u00a0GWh, egy évvel korábban " + EU.nf(old, 0)) > 0 && (Math.abs(p) < 0.5 || f.title.indexOf(EU.nf(Math.abs(p), 0) + " százalékkal " + (p < 0 ? "kevesebb" : "több")) > 0), "nap a saját, egy évvel korábbi párjával: " + f.title + " / " + f.text);
}
console.log(n + " ellenőrzés, " + bad + " hiba"); process.exit(bad ? 1 : 0);
