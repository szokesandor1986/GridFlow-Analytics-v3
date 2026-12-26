// Egyenáramú összeköttetés (E18): a példa (gftour-hvdc.js) fizikája független számítással, a két hullámalak felharmonikusai, az összeköttetések listája és
// a kizárólag egyenáramú határok (gfhvdc.js), és a két átalakító térhatású rajza (gfiso-hvdc.js).
// Futtatás: node tests/test_gfhvdc.js
"use strict";
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + " (" + a + " helyett " + b + ")");
globalThis.GFI18n = { language: "hu" };
globalThis.GF = { esc: String, numberFormatter: (o) => ({ format: (v) => new Intl.NumberFormat("hu-HU", o).format(v) }) };
require("../assets/gftour.js"); require("../assets/gftour-hvdc.js"); const T = globalThis.GFTour, F = T.hvdcPhysics, C = T.HVDC;

console.log("[átvitel és veszteség]");
for (const [k, st] of [["vsc", 0.010], ["lcc", 0.0075]]) {
  const p = F(100, k), I = (1400 - 1400 * st) * 1e6 / (2 * 525e3), R = 0.0113 * (1 + 0.00393 * 20) * 600;
  near(p.c1, 1400 * st, 1e-9, k + ": az első állomás vesztesége teljes terhelésen"); near(p.I, I, 0.01, k + ": a kábel árama"); near(p.cab, 2 * I * I * R / 1e6, 0.01, k + ": a két kábel vesztesége");
  near(p.out + p.loss, p.P, 1e-9, k + ": ami elindul, az megérkezik vagy veszteség"); near(p.loss, p.c1 + p.cab + p.c2, 1e-9, k + ": a veszteség a három rész összege"); near(p.Iac, 1400e6 / (Math.sqrt(3) * 400e3), 0.01, k + ": a hálózati oldal árama");
  for (let v = -100; v <= 100; v += 5) { const a = F(v, k), b = F(-v, k); ok(Math.abs(a.out - b.out) < 1e-9 && a.dir === -b.dir + 0 && a.loss >= 0 && Object.values(a).every((x) => x === null || typeof x === "boolean" || Number.isFinite(x)), k + " " + v + " %: a két irány azonos nagyságú"); if (!a.off) ok(a.eta > 0.9 && a.eta < 1, k + " " + v + " %: a megérkező rész 90 és 100 % között"); }
}
near(F(50, "vsc").cab / F(100, "vsc").cab, 0.25, 0.01, "fele teljesítménynél a kábelveszteség negyede"); ok(F(100, "lcc").loss < F(100, "vsc").loss, "a tirisztoros állomás vesztesége kisebb"); near(0.0113, 0.0072 * 2500 / 1600, 0.0001, "az ellenállás a közölt 2500 mm²-es érték átszámítása");
ok(F(0, "vsc").off && !F(5, "vsc").off && F(5, "lcc").off && !F(10, "lcc").off, "a tirisztoros a legkisebb teljesítménye alatt áll, a modulos nem");

console.log("[megfordítás és meddő teljesítmény]");
ok(F(-60, "vsc").pol === 1 && F(-60, "vsc").cur === -1, "modulos: a feszültség marad, az áram fordul"); ok(F(-60, "lcc").pol === -1 && F(-60, "lcc").cur === 1, "tirisztoros: a feszültség fordul, az áram iránya marad");
for (const k of ["vsc", "lcc"]) for (const v of [-80, 80]) { const p = F(v, k); ok(Math.sign(p.pol * p.cur) === p.dir, k + " " + v + " %: feszültség és áram előjele együtt adja az irányt"); } ok(F(-100, "lcc").Q === 840 && F(100, "lcc").Q === 840 && F(100, "vsc").Q === 0, "a meddőigény iránytól független, a modulosnak nem kell");

console.log("[váltakozó áramú kábel]");
{ const ic = 2 * Math.PI * 50 * 0.2e-6 * 400e3 / Math.sqrt(3); near(C.AC.km, ic, 1e-9, "töltőáram kilométerenként"); near(C.AC.L, 1200 / ic, 1e-9, "a hossz, ahol a töltőáram kitölti a kábelt"); ok(C.AC.L > 80 && C.AC.L < 86, "kb. 83 km"); }
near(T.hvdcAcRoom(0), 1, 1e-12, "a kábel elején minden hely a hasznos áramé"); ok(T.hvdcAcRoom(C.AC.L) === 0 && T.hvdcAcRoom(600) === 0, "a határon túl semmi"); near(T.hvdcAcRoom(C.AC.L * 0.6) ** 2 + 0.36, 1, 1e-9, "a két áram négyzetesen adódik össze");

console.log("[hullámalakok]");
{ const M = 14400, har = (k, h, N) => { let a = 0, b = 0; for (let i = 0; i < M; i++) { const d = (i + 0.5) * 360 / M, y = T.hvdcWave(k, d, N); a += y * Math.sin(h * d * Math.PI / 180); b += y * Math.cos(h * d * Math.PI / 180); } return 2 * Math.hypot(a, b) / M; }, one = har("lcc", 1);
  for (const h of [3, 5, 7, 9, 17, 19]) ok(har("lcc", h) / one < 1e-3, "tizenkét ütem: nincs " + h + ". felharmonikus"); for (const h of [11, 13, 23, 25]) near(har("lcc", h) / one, 1 / h, 1e-3, "tizenkét ütem: a(z) " + h + ". felharmonikus az alap 1/" + h + "-e");
  const lev = (k, N) => { const s = new Set(); for (let i = 0; i < 3600; i++) s.add(Math.abs(T.hvdcWave(k, (i + 0.5) / 10, N)).toFixed(4)); s.delete("0.0000"); return s.size; }; ok(lev("lcc") === 3, "három szint felfelé és lefelé"); ok(2 * lev("vsc", 6) + 1 === 13, "a modulos rajzán 13 szint van");
  const thd = (N) => { let r = 0; for (let i = 0; i < M; i++) r += T.hvdcWave("vsc", (i + 0.5) * 360 / M, N) ** 2; const a = har("vsc", 1, N); return Math.sqrt(Math.max(0, r / M - a * a / 2)) / (a / Math.SQRT2); }; ok(thd(6) > 0.03 && thd(200) < 0.005, "több modullal a hullám közelít a szinuszhoz (" + (100 * thd(6)).toFixed(1) + " %, " + (100 * thd(200)).toFixed(2) + " %)"); }

console.log("[jelenet]");
const S = T.scenes.hvdc; ok(S.variants.map((x) => x.id).join() === "vsc,lcc" && S.param.min === -100 && S.param.max === 100, "két változat, a csúszka előjeles átvitel"); ok(/^1400\sMW$/.test(S.param.fmt(100)) && /^[−-]700\sMW$/.test(S.param.fmt(-50)), "a csúszka kiírása MW-ban");
for (const lang of ["hu", "en"]) { globalThis.GFI18n.language = lang; for (const variant of ["vsc", "lcc"]) for (const v of [100, 0, -100]) { const st = S.steps({ v, variant, i: 0 }), all = st.map((x) => x.title + x.text + x.calc).join(" "), tag = lang + " " + variant + " " + v;
  ok(st.length === 8 && new Set(st.map((x) => x.title)).size === 8 && st.every((x) => S.cam[x.cam]) && new Set(st.map((x) => x.cam)).size >= 6, tag + ": nyolc egyedi lépés, élő kamerával"); ok(st.every((x) => x.on.every((o) => S.svg().includes('data-p="' + o + '"'))), tag + ": minden kiemelt elem létezik");
  ok(!/NaN|undefined|Infinity|null(?![a-záé])/.test(all + S.svg() + S.insets.map((i) => i.html({ v, variant })).join("")), tag + ": nincs hibás érték"); if (lang === "en") ok(!/[áéíóöőúüű]/i.test(all.replace(/<[^>]+>/g, " ")), tag + ": nincs magyar maradék");
  ok(/tirisztor|thyristor/i.test(all) === (variant === "lcc") && /IGBT/.test(all) === (variant === "vsc"), tag + ": a kapcsolóelem a változaté"); } }
globalThis.GFI18n.language = "hu"; ok(/szemléltető példa/i.test(S.src()) && /NordLink/.test(S.src()) && /nem mérés/.test(S.src()), "a forrássor kimondja, hogy ez példa, és a veszteség számolt");

console.log("[összeköttetések]");
const H = require("../assets/gfhvdc.js"), EU = require("../assets/gfeuropa.js"), LAND = { GB: [49.8, 61, -8.7, 1.9], FR: [42.3, 51.2, -5, 8.3], ES: [36, 43.8, -9.4, 4.4], DK: [54.5, 57.8, 8, 15.2], NO: [57.9, 71.2, 4.5, 31.2], DE: [47.2, 55.1, 5.8, 15.1], SE: [55.3, 69.1, 11, 24.2], FI: [59.7, 70.1, 20.5, 31.6], EE: [57.5, 59.8, 21.7, 28.3], LT: [53.8, 56.5, 20.9, 26.9], PL: [49, 54.9, 14.1, 24.2], NL: [50.7, 53.6, 3.3, 7.3], BE: [49.4, 51.6, 2.5, 6.5], IT: [36.6, 47.1, 6.6, 18.6], ME: [41.8, 43.6, 18.4, 20.4], GR: [34.8, 41.8, 19.3, 28.3], IE: [51.4, 55.4, -10.5, -5.9] };
ok(H.LINKS.length === 35 && new Set(H.LINKS.map((x) => x.id)).size === 35 && new Set(H.LINKS.map((x) => x.n)).size === 35, "35 egyedi összeköttetés");
for (const x of H.LINKS) { const r = Math.PI / 180, [, a, b] = x.a, [, c, d] = x.b, km = 6371 * Math.acos(Math.sin(a * r) * Math.sin(c * r) + Math.cos(a * r) * Math.cos(c * r) * Math.cos((b - d) * r));
  ok(x.mw >= 300 && x.mw <= 2200 && x.kv >= 150 && x.kv <= 600 && x.y >= 1965 && x.y <= 2026 && ["vsc", "lcc", "mix"].includes(x.type), x.id + ": hihető adatok, 300 MW-tól"); ok(x.km == null || (x.km >= 0.93 * km && x.km <= 2.6 * km), x.id + ": a hossz nem rövidebb a légvonalnál (" + x.km + " / " + km.toFixed(0) + " km)");
  for (const e of [x.a, x.b]) { const q = LAND[e[0]]; ok(q && e[1] >= q[0] && e[1] <= q[1] && e[2] >= q[2] && e[2] <= q[3], x.id + ": az állomás a megadott országban van (" + e + ")"); } if (x.type === "vsc") ok(x.y >= 1999, x.id + ": modulos átalakító nem lehet régebbi a technikánál"); }
ok(H.LINKS.reduce((m, x) => (x.km > m.km ? x : m), { km: 0 }).id === "viking" && H.byId("viking").km === 765, "a leghosszabb a Viking Link"); { const q = H.byId("nordlink"); ok(q.mw === C.PN && q.kv === C.U && Math.abs(q.km - C.L) < 30, "a példa a NordLink adataihoz közeli"); }
const items = H.items(EU.project); ok(items.length === 35 && items.every((x, i) => x.ends.length === 2 && x.ends.flat().concat(x.at).every(Number.isFinite) && (!i || items[i - 1].mw >= x.mw)) && items[9].mw > items[10].mw, "térképelemek nagyság szerint, a tizedik helynél nincs holtverseny"); { const w = items.filter((x) => x.off); ok(w.map((x) => x.id).sort().join() === "eleclink,ifa" && w[0].off === -w[1].off, "az azonos végpontú pár egymás mellett"); }

console.log("[határok, amelyeket csak egyenáramú kábel keresztez]");
const two = (z) => (z === "DE_LU" ? "DE" : z), used = [];
for (const [a, b, ids] of H.BORDERS) { ok(ids.length && ids.every((id) => { const x = H.byId(id), e = [x.a[0], x.b[0]].sort().join(); used.push(id); return e === [two(a), two(b)].sort().join() || (id === "moyle" && a === "GB" && b === "IE"); }), a + "–" + b + ": a felsorolt kábelek ezt a határt keresztezik"); const all = H.LINKS.filter((x) => [x.a[0], x.b[0]].sort().join() === [two(a), two(b)].sort().join()); ok(all.every((x) => ids.includes(x.id)), a + "–" + b + ": egy listabeli kábel sem maradt ki"); }
ok(new Set(used).size === used.length, "minden kábel egy határhoz tartozik"); for (const q of ["DK-DE_LU", "DK-SE", "FR-ES", "FR-IT", "BE-DE_LU", "SE-FI"]) ok(!H.BORDERS.some((b) => [b[0], b[1]].sort().join() === q.split("-").sort().join()), q + ": vegyes határ, nem szerepel"); ok(H.cap(["ifa", "ifa2", "eleclink"]) === 4000, "Franciaország–Nagy-Britannia: 4000 MW");
{ const m = { now: 2, ts: [0, 1, 2], flows: [{ a: "FR", b: "GB", mw: [900, 1000, null] }, { a: "GB", b: "NO", mw: [-1100, -1200, -1300] }, { a: "PL", b: "SE", mw: [3, 2, 1] }, { a: "FR", b: "ES", mw: [500, 500, 500] }] }, r = H.at(m, 1);
  ok(r.rows.map((x) => x.from + x.to + x.mw).join() === "NOGB1200,FRGB1000" && r.total === 2200, "irány és nagyság a mért előjelből, csökkenő sorban"); ok(r.idle.length === 1 && r.idle[0].b === "PL" && r.none.length === H.BORDERS.length - 3, "az álló kábel nem hiányzó adat, a hiány nem nulla"); ok(H.now(m).i === 1, "a legteljesebb friss óra, nem a hiányos utolsó"); ok(H.now({ now: 0, flows: [] }) === null && H.now(null) === null, "adat nélkül nincs eredmény"); }

console.log("[térhatású rajz]");
const G = require("../assets/gfiso-hvdc.js"), seen = {};
for (const lang of ["hu", "en"]) { globalThis.GFI18n.language = lang; for (const set of ["vsc", "lcc"]) { const s = G.scene(true, { set }), P = set === "lcc" ? G.partsLcc : G.parts, tag = lang + " " + set; ok(!/NaN|undefined|Infinity/.test(s) && P.every((p) => s.includes('data-iso-part="' + p[0] + '"')), tag + ": minden elem a rajzon van"); seen[set] = s; if (lang === "en") ok(P.every((p) => !/[áéíóöőúüű]/i.test(p[2] + p[4])), tag + ": nincs magyar maradék"); } }
ok(seen.vsc !== seen.lcc, "a két átalakító rajza különbözik"); ok(!/gfiso-current/.test(G.scene(false)), "álló rajzon nincs mozgó elem"); ok(G.partsLcc.length === 7 && G.parts.concat(G.partsLcc).every((p) => p.length === 5 && p.every((x) => typeof x === "string") && !/\d/.test(p[3] + p[4])), "minden elemnek kétnyelvű neve és leírása van, kitalált szám nélkül");
console.log(n + " ellenőrzés, " + bad + " hiba"); process.exit(bad ? 1 : 0);
