// Szél és nap Európában (E47): egységek (ország vagy zóna), óra közötti érték, európai összeg, legerősebb ország, éjszaka.  Futtatás: node tests/test_gfeuwx.js
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
const W = require("../assets/gfeuwx.js"), EU = require("../assets/gfeuropa.js"), M = require("../assets/gfeumap.js");
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8")), C = read("demo-countries.json"), X = read("demo-engineer.json"), now = Date.parse(C.generated_utc);
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(typeof a === "number" && Math.abs(a - b) <= e, m + " (" + a + " ~ " + b + ")");
const m = EU.model(C, null, X, now), i = m.to, num = (v) => typeof v === "number";

console.log("[egységek]");
{
  const U = W.units(m), id = U.map((u) => u.id); ok(new Set(id).size === id.length && U.length > 30, "minden egység egyszer szerepel (" + id.length + ")"); ok(id.includes("DE") !== id.includes("DE_LU") && id.includes("HU") && id.includes("NO_2") && !id.includes("NO"), "felosztott ország helyett a zónái");
  ok(U.every((u) => u.shapes.length && u.shapes.every((z) => M.shapes[z]) && num(u.lat) && u.lat > 34 && u.lat < 72 && u.lon > -25 && u.lon < 45), "mindnek van helye és alakja a térképen");
  const h = U.find((u) => u.id === "HU"), raw = X.generation.wind.map((v) => (num(v) ? Math.max(0, v) : null)); let top = 0; X.hourly_ts.forEach((t, k) => { if (m.ts.indexOf(t) >= 0 && m.ts.indexOf(t) <= i && raw[k] > top) top = raw[k]; }); near(h.wind.top, top, 1e-6, "Magyarország szélcsúcsa a nyers sorból"); near(h.wind.v[i], raw[X.hourly_ts.indexOf(m.ts[i])], 1e-6, "a mostani óra a közölt érték");
  const cut = JSON.parse(JSON.stringify(C)); Object.keys(cut.zones).forEach((z) => { if (/^NO/.test(z)) { delete cut.zones[z].generation.wind; delete cut.zones[z].generation.solar; } if (z === "FR") cut.zones[z].generation.wind[i] = null; });
  const V = W.units(EU.model(cut, null, X, now)); ok(!V.some((u) => /^NO/.test(u.id)), "amelyik ország nem közöl, az nem kap jelet"); ok(V.find((u) => u.id === "FR").wind.v[i] === null, "a hiányzó óra null, nem nulla");
}
console.log("[óra között]");
ok(W.between([10, 20, null, 40], 0) === 10 && W.between([10, 20, null, 40], 0.5) === 15 && W.between([10, 20, null, 40], 1.4) === 20 && W.between([10, 20, null, 40], 1.6) === null && W.between([10, 20, null, 40], 2) === null && W.between([10, 20, null, 40], 2.7) === 40, "egyenletes átmenet, a hiányzó óra körül nincs kitalált érték");

console.log("[összeg és legerősebb]");
{
  const T = W.total(m, i); let w = 0, s = 0, a = 0, k = 0; EU.COUNTRIES.forEach((z) => { const g = EU.gen(m, z, i); if (g == null) return; k++; w += EU.part(m, z, i, ["wind"]) || 0; s += EU.part(m, z, i, ["solar"]) || 0; a += EU.made(m, z, i); }); near(T.wind, w, 1e-6, "szél"); near(T.solar, s, 1e-6, "nap"); near(T.all, a, 1e-6, "termelés"); ok(T.n === k && T.wind < T.all, k + " ország");
  const b = W.best(m, i, "wind"), all = EU.COUNTRIES.map((z) => [z, EU.part(m, z, i, ["wind"]) || 0]).sort((x, y) => y[1] - x[1])[0]; ok(b.z === all[0] && b.mw === all[1] && b.of > 0 && b.of <= 1, "a legtöbb szél: " + b.z);
  const night = m.ts.findIndex((t, q) => q >= m.from && new Date(t).getUTCHours() === 1); const d = W.best(m, night, "solar"); ok(!d || d.mw >= W.MIN.solar, "éjjel nincs napenergia-első"); ok(W.best(m, -5, "wind") === null && W.total(m, -5).n === 0 && W.total(m, -5).wind === null, "nem létező óra: nincs adat");
}
console.log("[éjszaka]");
{
  ok(W.dark(30) === 0 && W.dark(-20) === 1 && W.dark(0) > 0.2 && W.dark(0) < 0.5, "világos, sötét, alkony"); const S = EU.sun(Date.parse("2026-12-21T23:00:00Z")), D = EU.sun(Date.parse("2026-06-21T11:00:00Z")); ok(W.dark(EU.elev(47.5, 19, S)) === 1 && W.dark(EU.elev(47.5, 19, D)) === 0, "Budapest december éjfélkor és júniusi délben");
}
console.log(n + " ellenőrzés, " + bad + " hiba"); process.exit(bad ? 1 : 0);
