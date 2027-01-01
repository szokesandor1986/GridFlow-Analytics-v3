// Európai gázhálózat (E74): a pontok listája, kapacitás (hiány ≠ nulla), a mért áramlás előjele, átlag, kihasználtság, rendezés, keresés; a hálózati adatfájl épsége.  Futtatás: node tests/test_gfgazhalo.js
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
const H = require("../assets/gfgazhalo.js"), NET = require("../assets/gfgasnet.js"), SITES = require("../assets/gfgassites.js"), EU = require("../assets/gfeuropa.js");
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } };

console.log("[a hálózati adatfájl]");
{
  const P = H.points(NET, SITES, null), ids = P.list.map((p) => p.id); ok(new Set(ids).size === ids.length, "minden pont azonosítója egyedi"); ok(ids.every((s) => /^[a-z0-9-]+$/.test(s)), "az azonosító címben is használható");
  const land = NET.points, in_ = (p) => p.la > 27 && p.la < 72 && p.lo > -26 && p.lo < 46; ok(land.length > 70 && NET.sea.length > 15 && NET.lost.length >= 1, "határpontok, partot érések, nyomvonal nélküli kapcsolatok"); ok(P.list.filter((p) => p.kind !== "logic").every(in_), "minden koordináta Európában");
  ok(land.every((q) => q[2] !== q[3] && /^[A-Z]{2}$/.test(q[2]) && /^[A-Z]{2}$/.test(q[3])), "a határpont két különböző országé"); ok(P.list.filter((p) => p.kind === "logic").every((p) => p.la === undefined && p.x === undefined), "ismert nyomvonal nélkül nincs koordináta");
  ok(Object.keys(H.HU).every((c) => { const p = P.by[H.HU[c]]; return p && [p.a, p.b].sort().join() === ["HU", c].sort().join(); }), "a hat magyar határpont a megfelelő szomszédhoz tartozik"); ok(land.filter((q) => q[2] === "HU" || q[3] === "HU").length === 6, "a magyar határon hat átlépés van");
  ok(NET.pipes.every(([op, w, name, d]) => op >= -1 && op < NET.ops.length && w >= 0 && w <= 3 && name < NET.names.length && /^M-?\d/.test(d)), "a vezetékek mezői épek"); ok(NET.ops.every((s) => s && s.length < 60), "van üzemeltetőnév");
  // a hatféle magyar pont a határ közelében: a rajz iránya az első országból a másodikba mutat
  ok(land.every((q) => q[8] >= -360 && q[8] <= 360), "minden határponthoz tartozik irány"); ok(P.by["nord-stream-12-lubmin"].off && !P.by["langeled-easington"].off, "a nem szállító vezeték jelölve");
  ok(!/entsog/i.test(fs.readFileSync(path.join(ROOT, "assets", "gfgasnet.js"), "utf8")), "a nyilvános fájlban nincs ENTSOG-adat"); ok(!fs.readdirSync(path.join(ROOT, "assets")).some((f) => /gas-network|syscap/i.test(f)), "a kapacitás nem áll az assets között");
}
console.log("[kapacitás: üres, nulla, hiányzó irány]");
{
  const cap = { points: [{ id: "1", key: "dravaszerdahely", name: "A", a: "HR", b: "HU", ab: 50, ba: 0 }, { id: "2", key: "bereg", name: "V", virtual: true, a: "HU", b: "UA", ab: null, ba: 500 }, { id: "3", key: "kiskundorozsma-horgos", name: "K1", a: "HU", b: "RS", ab: 140 }, { id: "4", key: "kiskundorozsma-horgos", name: "K2", a: "RS", b: "HU", ab: 240 }, { id: "5", key: null, name: "Virtuális", virtual: true, a: "BE", b: "NL", ab: 1, ba: null }, { id: "6", key: null, name: "Terminál", in: true, a: "IT", b: null, ba: 99 }] };
  const P = H.points(NET, SITES, cap), c = (id) => H.capacity(P.by[id]);
  ok(c("dravaszerdahely").ab === 50 && c("dravaszerdahely").ba === 0, "a közölt nulla nulla marad"); ok(c("bereg").ab === null && c("bereg").ba === 500, "az üres cella null, nem nulla, és nem az ellenirányé"); ok(c("kiskundorozsma-horgos").ab === 140 && c("kiskundorozsma-horgos").ba === 240, "két pont egy helyen: irányonként, fordított országsorrenddel is");
  const v = P.by["cap-5"]; ok(v.kind === "logic" && v.virtual && v.x === undefined, "a virtuális pont sematikus kapcsolat, koordináta nélkül"); ok(P.by["cap-6"].kind === "lng" && P.by["cap-6"].x === undefined, "az ismeretlen helyű terminál nem kap helyet"); ok(H.capacity(P.by["mosonmagyarovar"]) === null, "kapacitásadat nélkül nincs érték");
}
console.log("[mért áramlás]");
{
  const gas = { flows: { days: ["d1", "d2", "d3"], points: [{ id: "a", country: "RS", side: "entry", gwh: [10, null, 5] }, { id: "b", country: "RS", side: "exit", gwh: [3, 4, 5] }, { id: "c", country: "SK", side: "exit", gwh: [7, 7, 0] }, { id: "d", country: "XX", side: "entry", gwh: [99, 99, 99] }] } }, F = H.flows(gas), r = F.by["kiskundorozsma-horgos"], s = F.by["balassagyarmat-velke-zlievce"];
  ok(r.net[0] === 7 && r.net[2] === 0, "nettó = belépés − kilépés; a kiegyenlített nap valódi nulla"); ok(r.net[1] === null && F.net[1] === null && F.in[1] === null, "hiányzó napon nincs összeg"); ok(s.net[0] === -7 && s.in[0] === 0, "csak kilépő pont: negatív; a nem létező oldal nulla"); ok(F.net[0] === 0 && F.ids.length === 2, "ismeretlen ország pontja nem kerül a magyar összegbe"); ok(H.flows({}) === null && H.flows(null) === null, "adat nélkül nincs áramlás");
}
console.log("[átlag, kihasználtság, rendezés, keresés]");
{
  ok(H.mean([1, 2, 3, 4], 3, 2) === 3.5 && H.mean([1, 2], 1, 3) === null && H.mean([1, null, 3], 2, 3) === null, "az átlaghoz minden nap kell"); ok(H.use(50, 200, "2026-01-01", "2026-01-01") === 25 && H.use(50, 200, "2026-01-02", "2026-01-01") === null && H.use(50, 0, "x", "x") === null && H.use(50, null, "x", "x") === null, "kihasználtság csak a referencianapon és valódi kapacitással");
  const rows = [3, null, -5, 0].map((v, i) => ({ n: "p" + i, s: { v } })); ok(H.sort(rows, "v", -1, "hu").map((r) => r.s.v).join() === "3,0,-5," && H.sort(rows, "v", 1, "hu").map((r) => r.s.v).join() === "-5,0,3,", "a hiányzó érték mindkét irányban a végén");
  const P = H.points(NET, SITES, null); ok(H.find(P.list, "drava")[0].id === "dravaszerdahely" && H.find(P.list, "HORGOS")[0].id === "kiskundorozsma-horgos" && H.find(P.list, "swinoujscie")[0].n === "Świnoujście" && !H.find(P.list, "  ").length && !H.find(P.list, "zzzz").length, "keresés ékezet nélkül, a név közepén is");
}
console.log(n + " ellenőrzés, " + bad + " hiba"); process.exit(bad ? 1 : 0);
