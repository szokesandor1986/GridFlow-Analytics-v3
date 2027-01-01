// Gáztárolói térkép (E73): napi sorok a hat mutatóhoz, a nettó mozgás előjele, egyszeri átsorolás, egy évvel korábbi eltérés, az LNG utolsó közölt napja; a telephelyek.  Futtatás: node tests/test_gfgazmap.js
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
const Z = require("../assets/gfeugaz.js"), P = require("../assets/gfgazmap.js"), EU = require("../assets/gfeuropa.js"), M = require("../assets/gfeumap.js"), SITES = require("../assets/gfgassites.js");
const RAW = fs.readFileSync(path.join(ROOT, "demo-gas.json"), "utf8"), read = () => JSON.parse(RAW), G = read(), A = G.agsi.series, N = G.agsi.dates.length - 1;
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(a != null && Math.abs(a - b) <= e, m + " (" + a + " ~ " + b + ")");
const make = (g) => { const m = Z.model(g); return { m, R: P.rows(m) }; };

console.log("[napi sorok]");
{
  const { m, R } = make(G), eu = A.EU; ok(P.Q.map((x) => x[0]).join() === "full,twh,cap,net,diff,lng", "a hat réteg sorrendje");
  ok(R.row("EU", "full").v[N] === eu.full[N] && R.row("EU", "twh").v[N] === eu.gis[N] && R.row("EU", "cap").v[N] === eu.wgv[N], "töltöttség, energia, kapacitás: a közölt EU-összesítés");
  near(R.row("EU", "net").v[N], eu.inj[N] - eu.wdr[N], 1e-9, "nettó mozgás: + betárolás, − kitárolás"); ok(!R.row("EU", "net").made, "az EU-nál közölt adatból");
  const de = R.row("DE", "net"); near(de.v[N], (A.DE.gis[N] - A.DE.gis[N - 1]) * 1000, 1e-6, "közölt mozgás nélkül a készlet változása"); ok(de.made, "számítottként jelölve"); ok(de.v[0] === null, "az első napon nincs változás, nem nulla");
  const a = m.ago(N); near(R.row("FR", "diff").v[N], A.FR.full[N] - A.FR.full[a], 1e-9, "eltérés az előző év azonos napjától, százalékpont"); ok(R.row("FR", "diff").v[0] === null, "előző év nélkül null");
  ok(!R.row("HU", "lng").some && R.row("EU", "lng").v[N] === G.lng.series.EU.send[N], "LNG csak ott, ahol a forrás közli");
}
console.log("[hiány, nulla, átsorolás]");
{
  const g = read(), s = g.agsi.series; s.AT.full[N] = null; s.AT.gis[N] = null; s.SK.full[N] = 0; s.SK.gis[N] = 0; s.SK.gis[N - 1] = 0; s.PL.gis[N] = s.PL.gis[N - 1] + 0.05 * s.PL.wgv[N]; s.RO.gis[N] = s.RO.gis[N - 1] - 0.02 * s.RO.wgv[N]; s.HU.inj[N] = s.HU.wdr[N] = 0;
  const { R } = make(g); ok(["full", "twh", "net", "diff"].every((q) => R.row("AT", q).v[N] === null), "a hiányzó nap minden mutatóban null"); ok(R.row("SK", "full").v[N] === 0 && R.row("SK", "net").v[N] === 0 && R.row("HU", "net").v[N] === 0, "a valódi nulla nulla marad");
  ok(R.row("PL", "net").v[N] === null, "a kapacitás 3 %-ánál nagyobb egynapos ugrás átsorolás, nem betárolás"); near(R.row("RO", "net").v[N], -20 * s.RO.wgv[N], 1e-6, "a fizikailag lehetséges kitárolás megmarad"); ok(R.near("AT", "full", N) === N - 1 && R.near("AT", "full", -1) === -1, "a legutóbbi közölt nap");
}
console.log("[az LNG utolsó napja]");
{
  const g = read(); g.lng.last_day = g.agsi.dates[N - 1]; g.lng.series.EU.send[N] = g.lng.series.EU.send[N - 1]; const { R } = make(g); ok(R.last === N - 1 && R.row("EU", "lng").v[N] === null && R.row("EU", "lng").v[N - 1] === g.lng.series.EU.send[N - 1], "a forrás ismételt sora nem új mérés"); delete g.lng; ok(!make(g).R.row("EU", "lng").some, "LNG-adat nélkül is működik");
}
console.log("[telephelyek]");
{
  ok(SITES.lng.length >= 20 && SITES.ugs.length >= 75, "terminálok és tárolók (" + SITES.lng.length + ", " + SITES.ugs.length + ")"); const all = SITES.lng.concat(SITES.ugs); ok(new Set(all.map((x) => x[0] + x[1])).size === all.length && new Set(all.map((x) => x[2] + "/" + x[3])).size === all.length, "nincs ismétlődő név vagy hely");
  // a hely az ország térképi alakján belül vagy a partja közelében van: sokszögteszt és a határvonaltól mért távolság
  const rings = (d) => d.split("M").filter(Boolean).map((r) => { const a = (r.match(/-?\d+\.?\d*/g) || []).map(Number), rel = /[a-z]/.test(r.replace(/z/gi, "")), out = []; let x = 0, y = 0; for (let k = 0; k + 1 < a.length; k += 2) { if (rel && k) { x += a[k]; y += a[k + 1]; } else { x = a[k]; y = a[k + 1]; } out.push([x / 10, y / 10]); } return out; });
  const own = { MT: null, DE: ["DE_LU"] }, far = []; all.forEach(([name, c, la, lo]) => { if (c === "MT" || c === "TR") return; const zs = own[c] || EU.SPLIT[c] || [c], [x, y] = EU.project(la, lo); let hit = false, d = 1e9; zs.forEach((z) => M.shapes[z] && rings(M.shapes[z]).forEach((r) => { let q = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) q = !q; const ux = r[j][0] - r[i][0], uy = r[j][1] - r[i][1], k = Math.max(0, Math.min(1, ((x - r[i][0]) * ux + (y - r[i][1]) * uy) / (ux * ux + uy * uy || 1))); d = Math.min(d, Math.hypot(r[i][0] + k * ux - x, r[i][1] + k * uy - y)); } if (q) hit = true; })); if (!hit && d > 3) far.push(name + " " + c + " " + d.toFixed(1)); });
  ok(!far.length, "minden hely a megadott országban van: " + far.join(", "));
}
console.log(n + " ellenőrzés, " + bad + " hiba"); process.exit(bad ? 1 : 0);
