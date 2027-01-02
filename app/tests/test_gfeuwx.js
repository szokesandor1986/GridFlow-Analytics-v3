// Szél és nap Európában (E47, E72): országok és területi összegek, hiányos összeg, változás, kihasználtság, napi értékek, beépített teljesítmény, időjárási rács.  Futtatás: node tests/test_gfeuwx.js
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
const W = require("../assets/gfeuwx.js"), EU = require("../assets/gfeuropa.js"), CAP = require("../assets/gfeucap.js");
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")), C = read("demo-countries.json"), X = read("demo-engineer.json"), now = Date.parse(C.generated_utc), copy = (x) => JSON.parse(JSON.stringify(x));
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, num = (v) => typeof v === "number" && isFinite(v), near = (a, b, e, m) => ok(num(a) && Math.abs(a - b) <= e, m + " (" + a + " ~ " + b + ")");
const make = (c) => W.model(EU.model(c, null, X, now), CAP, X.installed_mw), D = make(C), m = D.m, i = m.to, raw = (c, z, f) => EU.model(c, null, X, now).ts.map((t) => c.zones[z].generation[f][c.hourly_ts.indexOf(t)]);

console.log("[országsor]");
{
  const r = D.row("PL", "wind"), w = raw(C, "PL", "wind"); near(r.v[i], w[i], 1e-6, "a termelés a nyers adat"); near(r.step[i], w[i] - w[i - 1], 1e-6, "a változás az előző órához"); near(r.use[i], 100 * w[i] / CAP.data.PL.wind[0], 1e-6, "kihasználtság = termelés / beépített teljesítmény"); ok(r.of === 1 && r.n[i] === 1 && !r.low[i], "egy ország sosem hiányos összeg");
  const both = D.row("PL", "both"), s = D.row("PL", "solar"); near(both.v[i], r.v[i] + s.v[i], 1e-6, "szél + nap"); near(both.use[i], 100 * both.v[i] / (CAP.data.PL.wind[0] + CAP.data.PL.solar[0]), 1e-6, "együttes kihasználtság");
  const hu = D.capacity("HU", "solar"); ok(hu.mw === X.installed_mw.solar && hu.years === null, "Magyarország kapacitása az ENTSO-E értéke, nem az Eurostaté");
}
console.log("[hiányzó adat]");
{
  const c = copy(C), k = c.hourly_ts.indexOf(m.ts[i]); c.zones.FR.generation.wind[k] = null; c.zones.PL.generation.wind[k] = 0; c.zones.AT.generation.wind[k] = 0; c.zones.AT.generation.wind[k - 1] = 50; if (c.zones.AT.solar_wind_forecast) c.zones.AT.solar_wind_forecast.wind[k] = 3; const H = make(c), r = H.row("FR", "wind"); ok(r.v[i] === null && r.step[i] === null && r.use[i] === null && r.n[i] === 0, "a hiányzó óra mindenhol hiány"); ok(H.row("FR", "wind").v[i - 1] === D.row("FR", "wind").v[i - 1], "a többi óra marad");
  ok(H.row("AT", "wind").v[i] === 0 && H.row("AT", "wind").use[i] === 0, "a valódi nulla nulla marad"); ok(H.row("PL", "wind").v[i] === null, "ahol a pontos nulla nem lehet valódi (nagy szélerőműpark), ott hiány");
  const a = D.row("EUR", "wind"), b = H.row("EUR", "wind"); near(b.v[i], a.v[i] - D.row("FR", "wind").v[i] - D.row("PL", "wind").v[i] - D.row("AT", "wind").v[i], 1e-6, "az összeg a közlőké"); ok(b.n[i] === a.n[i] - 2 && b.of === a.of, "a hiányzók száma látszik: " + b.n[i] + "/" + b.of); near(b.use[i], 100 * b.ug[i] / b.uc[i], 1e-9, "a kihasználtság a saját számlálójából és nevezőjéből jön"); near(a.uc[i] - b.uc[i], CAP.data.FR.wind[0] + CAP.data.PL.wind[0], 1e-6, "a nem közlő ország kapacitása a nevezőből is kimarad");
  const d = copy(C); Object.keys(d.zones).forEach((z) => { if (d.zones[z].generation.wind && z !== "HU") d.zones[z].generation.wind[k] = null; }); const L = make(d).row("EUR", "wind"); ok(L.low[i] === true && !a.low[i - 5], "ha a zöm hiányzik, az összeg csak alsó becslés"); const gone = copy(d); Object.keys(gone.zones).forEach((z) => { if (z !== "HU") gone.zones[z].generation = {}; }); const lone = make(gone).row("EU27", "solar"); ok(lone.n[i] === 1 && Math.abs(lone.v[i] - D.row("HU", "solar").v[i]) < 1e-6 && lone.of > 10 && lone.low[i] === true, "aki nem közöl, nem szerepel az összegben, de a hiányzók között igen (E77): " + lone.n[i] + "/" + lone.of);
  { const q = copy(C); q.zones.DK.generation = {}; ["DK_1", "DK_2"].forEach((z) => { if (q.zones[z]) q.zones[z].generation = {}; }); q.zones.SK.generation.wind = null; const Q = make(q), r = Q.row("EUR", "wind"), e = D.row("EUR", "wind");   // Dánia egyszer sem közölt: üres sor, a kapacitása ismert; Szlovákia 4 MW szele nem számít hiánynak
    ok(Q.list.includes("DK") && Q.S.DK.wind.every((v) => v === null) && Q.row("DK", "wind").v[i] === null && Q.row("DK", "both").v[i] === null, "a sosem közlő ország üres sorral szerepel, nem nullával"); near(Q.capacity("DK", "wind").mw, CAP.data.DK.wind[0], 1e-9, "a kapacitása látszik"); near(Q.capacity("EUR", "wind").mw - r.uc[i], CAP.data.DK.wind[0], 1e-6, "az összkapacitásban benne van, a kihasználtság nevezőjében nincs");
    ok(!Q.S.SK.wind && r.of === e.of + (D.S.DK && D.S.DK.wind ? 0 : 1) - (D.S.SK && D.S.SK.wind ? 1 : 0), "a 100 MW alatti park hiánya nem számít: " + r.of + "/" + e.of); ok([r.v[i], r.use[i], r.step[i]].every(num), "az összeg szám marad"); }
}
console.log("[terület]");
{
  const e = D.row("EUR", "both"), u = D.row("EU27", "both"), out = D.list.filter((z) => !EU.EU27.includes(z)), q = out.reduce((s, z) => s + (D.S[z].both ? D.S[z].both[i] || 0 : 0), 0); near(e.v[i] - u.v[i], q, 1e-6, "Európa és az EU-27 különbsége pontosan a nem tagállamok: " + out); const c = D.capacity("EU27", "wind"); near(c.mw, c.list.reduce((s, z) => s + (z === "HU" ? X.installed_mw.wind : CAP.data[z].wind[0]), 0), 1e-6, "a területi kapacitás az országoké"); ok(c.years[0] >= 2023 && c.years[1] <= 2026, "évszámmal: " + c.years);
}
console.log("[napi értékek]");
{
  const d = D.day("PL", "solar", i), r = D.row("PL", "solar"), idx = m.ts.map((t, k) => k).filter((k) => k <= i && W.dayKey(m.ts[k]) === W.dayKey(m.ts[i])); near(d.mwh, idx.reduce((s, k) => s + r.v[k], 0), 1e-6, "a napi energia az óraértékek összege (MWh)"); ok(d.top === Math.max(...idx.map((k) => r.v[k])) && r.v[d.at] === d.top && d.got === idx.length && d.hours === 24, "napi legnagyobb és órája, " + d.got + "/" + d.hours + " óra");
  const sw = (day) => { const ts = []; for (let t = Date.parse(day + "T00:00Z") - 3 * 36e5; ts.length < 40; t += 36e5) ts.push(new Date(t).toISOString().replace(".000", "")); const f = { hourly_ts: ts, zones: { PL: { generation: { wind: ts.map(() => 100), coal: ts.map(() => 5000) } } } }; const q = W.model(EU.model(f, null, null, Date.parse(ts[39])), CAP), at = ts.findIndex((t) => t.includes(day + "T12")); q.m.to = 39; return q.day("PL", "wind", at); }; ok(sw("2026-03-29").hours === 23 && sw("2026-10-25").hours === 25 && sw("2026-10-25").mwh === 2500, "óraátállításkor a nap 23, illetve 25 órás");
}
console.log("[kiírás]");
ok(W.pct(100 * 44 / 9004, false) === "0,5\u00a0%" && W.pct(0, false) === "0\u00a0%" && W.pct(0.01, false) === "<0,1\u00a0%" && W.pct(102.1, true) === "102%" && W.pct(null) === null, "a 44 MW a 9004-ből 0,5 %, nem 0 %");
console.log("[időjárási rács]");
{
  const grid = { lat0: 60, lon0: 0, dlat: 10, dlon: 10, ny: 3, nx: 3 }, F = (v) => [Array(9).fill(v), Array(9).fill(v)], wx = { grid, ts: ["2027-01-01T00:00:00Z", "2027-01-01T03:00:00Z"], vars: { wind_speed_10m: { scale: 10 }, wind_direction_10m: { scale: 1 }, shortwave_radiation: { scale: 1 } }, data: { wind_speed_10m: [Array(9).fill(100), Array(9).fill(40)], wind_direction_10m: F(270), shortwave_radiation: [[0, 100, 200, 0, 100, 200, 0, 100, 200], F(0)[0]] } };
  const w = W.weather(wx), t = (h) => w.at(Date.parse("2027-01-01T00:00Z") + h * 36e5), c = w.cell(55, 5); near(w.value("wind_speed_10m", c, t(0)), 10, 1e-9, "a léptékkel osztott szélsebesség"); near(w.value("wind_speed_10m", c, t(1)), 8, 1e-9, "két időpont között egyenletesen"); const uv = w.uv(c, t(0)); ok(Math.abs(uv[0] - 10) < 1e-9 && Math.abs(uv[1]) < 1e-9, "a 270 fokos (nyugati) szél kelet felé fúj: " + uv);
  near(w.value("shortwave_radiation", w.cell(50, 15), t(0)), 150, 1e-9, "rácspontok között egyenletesen"); ok(w.cell(70, 5) === null && w.cell(55, -1) === null && w.at(Date.parse("2027-01-02T00:00Z")) === null, "a rácson és az időszakon kívül nincs érték"); wx.data.wind_speed_10m[0][0] = null; ok(W.weather(wx).value("wind_speed_10m", c, t(0)) === null && W.weather(null) === null, "a hiányzó rácspont hiány marad");
}
console.log(n + " ellenőrzés, " + bad + " hiba"); process.exit(bad ? 1 : 0);
