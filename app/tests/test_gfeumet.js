// Időjárás-térkép (E50): a rács simítása, időbeli átmenet, szélirány, országátlag, csúcs, hiányzó pont, elavult fájl, színskála.  Futtatás: node tests/test_gfeumet.js
"use strict";
const fs = require("fs"), path = require("path"), X = require("../assets/gfeumet.js"), EU = require("../assets/gfeuropa.js"), demo = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "demo-wxeu.json"), "utf8"));
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(typeof a === "number" && Math.abs(a - b) <= e, m + " (" + a + " ~ " + b + ")");
const T0 = Date.parse("2026-12-30T00:00:00Z"), H = 36e5, SC = { temperature_2m: 10, wind_speed_10m: 10, wind_direction_10m: 1, precipitation: 10, shortwave_radiation: 1, cloud_cover: 1 };
/** Kézzel számolható fájl: f(név, szélesség, hosszúság, lépés) → érték vagy null. */
function make(f, steps) {
  const g = { lat0: 70, lon0: -24, dlat: 1.5, dlon: 2.5, ny: 25, nx: 29 }, data = {}, N = steps || 5;
  Object.keys(SC).forEach((k) => { data[k] = []; for (let i = 0; i < N; i++) { const r = []; for (let y = 0; y < g.ny; y++) for (let x = 0; x < g.nx; x++) { const v = f(k, g.lat0 - y * g.dlat, g.lon0 + x * g.dlon, i); r.push(v == null ? null : Math.round(v * SC[k])); } data[k].push(r); } });
  return { schema: 1, generated_utc: "2026-12-30T06:20:00Z", grid: g, ts: Array.from({ length: N }, (_, i) => new Date(T0 + i * 3 * H).toISOString()), vars: Object.fromEntries(Object.keys(SC).map((k) => [k, { scale: SC[k] }])), data };
}
const flat = (o) => (k) => (k in o ? o[k] : 0), at = (m, lat, lon) => Float32Array.from(m.spot(lat, lon));

console.log("[idő és hely]");
{
  const m = X.model(make((k, lat, lon, i) => (k === "temperature_2m" ? 40 - 0.6 * lat + 0.2 * lon + 2 * i : 0)), T0 + 6.5 * H); near(m.now, 6.5 / 3, 1e-9, "a mostani idő tört lépésben"); ok(m.W === 113 && m.H === 97 && m.n === 5, "négyszeres sűrítés");
  [[47.5, 19, 0], [52.3, 4.9, 1.5], [38.2, -9.1, 3.25], [64.9, 25.4, 4]].forEach((q) => near(X.point(m, q[2], q[0], q[1]).temp, 40 - 0.6 * q[0] + 0.2 * q[1] + 2 * q[2], 0.08, "egyenletesen változó mező: " + q));
  near(X.spline(1, 2, 3, 4, 0.5), 2.5, 1e-9, "egyenes"); near(X.spline(0, 0, 1, 1, 0.5), 0.5, 1e-9, "szimmetrikus átmenet"); ok(X.spline(NaN, 5, 7, NaN, 0) === 5 && Math.abs(X.spline(NaN, 5, 7, NaN, 0.5) - 6) < 1e-9 && Number.isNaN(X.spline(1, NaN, 2, 3, 0.5)), "a szélen egyenesen folytat, hiányból nem csinál számot");
}
console.log("[szélirány]");
{
  const m = X.model(make((k, lat, lon, i) => (k === "wind_speed_10m" ? 10 : k === "wind_direction_10m" ? (i % 2 ? 10 : 350) : 0)), T0); const a = X.point(m, 0, 50, 10), b = X.point(m, 0.5, 50, 10); near(a.from, 350, 0.5, "honnan fúj"); ok(b.from < 1 || b.from > 359, "350° és 10° között észak van, nem dél (" + b.from + ")"); near(a.wind, 10, 0.05, "sebesség");
  const u = m.field("u", 0), v = m.field("v", 0); ok(u[5000] > 0 && v[5000] < 0, "a 350 fokos szél délkelet felé visz"); ok(X.side(350)[1] === "north" && X.side(225)[1] === "southwest" && X.side(80)[1] === "east", "égtájak");
}
console.log("[hiány]");
{
  const hole = (lat, lon) => Math.abs(lat - 47.5) < 1 && Math.abs(lon - 18.5) < 1, d = make((k, lat, lon) => (k === "temperature_2m" ? (hole(lat, lon) ? null : 12) : k === "precipitation" ? (lon > 10 ? 6 : 0) : 5)), m = X.model(d, T0 + H); ok(X.point(m, 0, 47.5, 18.5).temp === null, "a hiányzó pont helyén nincs érték"); near(X.point(m, 0, 52, 5).temp, 12, 0.01, "máshol van");
  const s = { A: at(m, 47.5, 18.5), B: at(m, 52, 5) }, o = X.means(m, "temp", 0, s); ok(!("A" in o) && Math.abs(o.B - 12) < 0.01, "a hiányzó ország kimarad, nem nulla"); ok(X.whole(m, "temp", 0, { A: s.A }, 0) === null, "adat nélkül nincs átlag"); let lo = 9; m.field("rain", 0).forEach((v) => { lo = Math.min(lo, v); }); ok(lo === 0, "a simítás nem csinál negatív csapadékot (" + lo + ")");
}
console.log("[elavult vagy hibás fájl]");
{
  const d = make(flat({ temperature_2m: 5 })); ok(X.model(d, T0) && X.model(d, T0 + 12 * H) && !X.model(d, T0 - 1) && !X.model(d, T0 + 12 * H + 1), "csak addig él, amíg a mostani időt lefedi"); ok(!X.model(null, T0) && !X.model({}, T0) && !X.model({ ...d, ts: d.ts.slice(0, 3) }, T0), "hibás alak: null");
  const c = JSON.parse(JSON.stringify(d)); delete c.data.cloud_cover; ok(!X.model(c, T0), "hiányzó mennyiség: null");
}
console.log("[átlag, sorrend, csúcs]");
{
  const m = X.model(make((k, lat, lon, i) => (k === "wind_speed_10m" ? (lon < 0 ? (i === 4 ? 20 : 8) : i === 1 ? 30 : 4) : 0)), T0 + 7 * H), two = (a, b) => Float32Array.from([...a, ...b]), s = { W: two(at(m, 45, -14), at(m, 50, -16)), E: at(m, 50, 20) }, o = X.means(m, "wind", 0, s); near(o.W, 8, 0.01, "nyugat"); near(o.E, 4, 0.01, "kelet");
  const r = X.ranked(o); ok(r[0].z === "W" && r[1].z === "E", "csökkenő sorrend"); const all = X.whole(m, "wind", 0, s, 6); near(all.mean, (8 + 8 + 4) / 3, 0.01, "területarányos átlag"); near(all.part, 2 / 3, 1e-6, "a küszöb feletti terület aránya");
  const a = X.ahead(m, "wind", s, 1); ok(a.z === "W" && a.i === 4 && Math.abs(a.v - 20) < 0.01, "a csúcs csak a hátralévő időből jön, a múltbeli 30-as nem számít: " + JSON.stringify(a)); const l = X.ahead(m, "wind", s, -1); ok(l.z === "E" && Math.abs(l.v - 4) < 0.01, "a legkisebb is");
}
console.log("[színskála]");
{
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  ["dark", "light"].forEach((th) => ["wind", "sun", "rain"].forEach((k) => { const [lo, hi] = X.SCALE[k], from = k === "rain" ? 0.5 : k === "sun" ? 40 : lo, y = []; for (let i = 0; i <= 40; i++) y.push(lum(X.tone(th, k, from + (hi - from) * i / 40))); const s = th === "dark" ? 1 : -1; ok(y.every((v, i) => !i || s * (v - y[i - 1]) > -1e-6), th + " " + k + ": a világosság egy irányba változik"); ok(Math.abs(y[40] - y[0]) > 0.25, th + " " + k + ": a két vége jól elválik"); }));
  ["dark", "light"].forEach((th) => { const a = X.tone(th, "temp", -15), b = X.tone(th, "temp", 25), z = X.tone(th, "temp", 0); ok(a[2] > a[0] && b[0] > b[2] && Math.max(z[0], z[1], z[2]) - Math.min(z[0], z[1], z[2]) < 26, th + ": hideg kék, meleg narancs, 0 °C semleges"); });
}
console.log("[mintafájl]");
{
  const m = X.model(demo, Date.parse(demo.generated_utc)); ok(m && m.demo && m.n === 25 && m.now > 8 && m.now < 9, "a minta a gyűjtő alakját követi: 24 óra vissza, 48 előre"); const h = X.point(m, m.now, 47.5, 19); ok(h.temp > -25 && h.temp < 35 && h.wind >= 0 && h.rain >= 0 && h.sun >= 0 && h.cloud >= 0 && h.cloud <= 101, "életszerű értékek: " + JSON.stringify(h));
  const g = demo.grid, edge = [[34, -24], [70, 46]].map((q) => m.spot(q[0], q[1])); ok(edge[0][0] === 0 && edge[0][1] === m.H - 1 && edge[1][0] === m.W - 1 && edge[1][1] === 0 && g.ny * g.nx === 725, "a rács sarkai"); const p = EU.project(50, 10), q = EU.unproject(p[0], p[1]); near(q[0], 50, 1e-6, "a vetület oda-vissza"); near(q[1], 10, 1e-6, "a vetület oda-vissza");
}
console.log(n + " ellenőrzés, " + bad + " hiba"); process.exit(bad ? 1 : 0);
