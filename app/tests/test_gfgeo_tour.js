// Geotermikus erőmű (E28c): hőmérleg, a turai kutak és a tervezett erőmű közölt adatai, független gőztáblázati ellenőrzés a toszkánai gépre; a szövegek és a két rajz.
"use strict";
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ": " + a + " ≈ " + b), within = (a, lo, hi, m) => ok(a >= lo && a <= hi, m + ": " + (+a).toFixed(3) + " a " + lo + "–" + hi + " sávban");
globalThis.GFI18n = { language: "hu" }; globalThis.GF = { esc: String, numberFormatter: (o) => ({ format: (v) => new Intl.NumberFormat("hu-HU", o).format(v) }) };
require("../assets/gftour.js"); require("../assets/gftour-geo.js");
const T = globalThis.GFTour, D = T.GEO, S = T.scenes.geo, at = T.geoPhysics, Z = Array.from({ length: 26 }, (_, i) => +(0.5 + i / 10).toFixed(1));

console.log("[közölt adatok]");
{ const p = at(1.8); near(p.T, 125, 1e-6, "1,8 km mélyen 125 °C (Tura, V-1A kút)"); near(p.G, 7.7, 1e-9, "bruttó 7,7 MW a két kút vizéből"); near(p.N, 5.9, 1e-9, "nettó 5,9 MW"); near(p.m, 1000 / 3.6 * 0.9391, 0.6, "1000 m³/h 125 °C-os víz tömege (gőztáblázat: 939,1 kg/m³)"); within(p.eta, 0.07, 0.13, "nettó hatásfok az ilyen erőművek szokásos sávjában"); within(D.rel, 0.4, 0.85, "az elvi legjobb hatásfok közölt hányada (legfeljebb 85 %)"); }
{ const t1 = 3.5 / (at(1.8).G / at(1.8).heat), q = t1 * 1000 / (4.2 * 61) / 0.939 * 3.6; within(q, 300, 700, "a mai, 3,5 MW-os erőmű vízigénye a két kút hozama között van, m³/h"); }
near(at(1).hu, 56, 1e-9, "országos átlag 1 km-en"); near(at(1).world, 41, 1e-9, "világátlag 1 km-en"); near(D.hu / D.world, 1.5, 1e-9, "másfélszeres melegedés");

console.log("[mérleg]");
for (const z of Z) { const p = at(z), tag = z + " km";
  ok(p.world < p.hu && p.hu < p.T, tag + ": a világ, az ország, Tura sorrendje"); near(p.G + p.cool, p.on ? p.heat : 0, 1e-9, tag + ": hő = villamos + hűtés"); near(p.N + p.own, p.G, 1e-9, tag + ": nettó + önfogyasztás = bruttó"); ok(p.N >= 0 && p.heat >= 0 && p.cool >= 0, tag + ": nincs negatív érték");
  const carnot = 1 - (D.T0 + 273.15) / (p.T + 273.15); ok(!p.on || p.G / p.heat < carnot, tag + ": a hatásfok az elvi határ alatt"); ok(p.on === (z > T.geoLimit.z), tag + ": termel vagy áll"); }
for (let i = 1; i < Z.length; i++) { const a = at(Z[i - 1]), b = at(Z[i]); ok(b.T > a.T && b.heat >= a.heat && b.N >= a.N && (!a.on || b.eta > a.eta) && b.m < a.m, Z[i] + " km: melegebb víz, több hő, jobb kihasználás"); }
within(T.geoLimit.T, 75, 100, "a termelés kezdete: a szokásos 80–100 °C-os határ közelében"); near(at(T.geoLimit.z + 1e-6).N, 0, 0.001, "a határon a szivattyúk éppen elviszik a termelést"); ok(at(0.5).heat === 0 && at(0.5).N === 0, "64 °C alatt nincs átadható hő");
ok(at(-1).z === 0 && at(9).z === 3 && at(null).z === 0, "a tartományon kívüli érték a szélére kerül");

{ console.log("[toszkánai gép, gőztáblázat (IAPWS-IF97)]"); const d = T.GEODRY, h1 = 2859, s1 = 7.02, x = (s1 - 0.5925) / (8.2273 - 0.5925), h2 = 173.8 + x * (2576.2 - 173.8), ideal = d.m * (h1 - h2) / 1000; // 5,5 bar, 204 °C; 0,08 bar
  within(d.G / ideal, 0.70, 0.88, "a közölt 57 MW a veszteségmentes munka reális része"); ok(d.N < d.G && d.n * d.P === 120, "nettó kisebb a bruttónál; két gép, 120 MW"); within(d.m * 3.6 / d.N, 7, 10, "gőz egy nettó MW-ra, t/h: a szokásos 7–10 közötti"); }
within(20e6 / (3530 * 8760), 0.6, 0.7, "150 európai erőmű: az idő kétharmada teljes erővel");

console.log("[a rajz és a szövegek]");
{ const svg = S.svg(); ok(!/NaN|undefined|null(?![a-záé])/.test(svg), "a rajzban nincs hibás szám"); const ids = new Set([...svg.matchAll(/data-p="([a-z]+)"/g)].map((m) => m[1])); for (const s of S.steps({ v: 1.8, i: 0 })) { ok(S.cam[s.cam] && s.on.every((i) => ids.has(i)), s.id + ": a kamera és a kiemelt részek léteznek"); ok(s.set >= S.param.min && s.set <= S.param.max, s.id + ": a beállított mélység a csúszkán van"); }
  for (const k in S.cam) near(S.cam[k][2] / S.cam[k][3], 1.6129, 0.006, k + ": a kamera képaránya"); }
for (const lang of ["hu", "en"]) for (const v of [0.5, 1, 1.2, 1.8, 3]) {
  globalThis.GFI18n.language = lang; const st = S.steps({ v, i: 0 }), txt = st.map((s) => s.kick + s.title + s.text + s.calc).join(" ") + S.src() + S.aria(), tag = lang + " " + v;
  ok(st.length === 9 && new Set(st.map((s) => s.title)).size === 9 && !/NaN|undefined|Infinity|∞|null|−\d/.test(txt), tag + ": kilenc lépés, különböző címek, nincs hibás vagy negatív szám"); if (lang === "hu") ok(!/(^|[^a-záéíóöőúüű])(áram|áramot|árammal)(?![a-záéíóöőúüű])/i.test(txt), tag + ": „villamos energia”, nem „áram”"); else ok(!/[őűŐŰáéíóúÁÉÍÓÚ]/.test(txt), tag + ": nincs magyar szó az angol szövegben");
  ok(st.every((s) => /<small>/.test(s.calc)), tag + ": minden számnál ott az eredete");
}
globalThis.GFI18n.language = "hu"; { const c = (v, id) => S.steps({ v, i: 0 }).find((s) => s.id === id).calc; ok(/5,9\sMW/.test(c(1.8, "all")) && /nem termel/.test(c(1, "all")) && /74\s°C/.test(c(1, "depth")) && /9\s%/.test(c(1.8, "use")) && /58\s°C/.test(c(1.8, "green")), "a kiírt értékek a számításból jönnek"); }

console.log("[térhatású rajz]");
require("../assets/gfiso-core.js"); require("../assets/gfiso-motion.js"); require("../assets/gfiso-kit.js"); const G = require("../assets/gfiso-geo.js");
for (const anim of [false, true]) { const s = G.scene(anim); ok(!/NaN|undefined|null/.test(s) && [1, 2, 3, 4, 5, 6, 7, 8].every((i) => s.includes('data-iso-part="' + i + '"')), "mind a nyolc elem a rajzon, hibás szám nélkül"); ok(/data-iso-route/.test(s) === anim, "áramlás csak a mozgó nézetben"); }
ok(G.parts.length === 8 && G.parts.every((p, i) => p[0] === String(i + 1) && p[1] !== p[2] && p[3].length > 40 && p[4].length > 40 && !/\d/.test(p[3] + p[4]) && !/\báram\b/i.test(p[3])), "nyolc elem, magyarul és angolul, kitalált szám nélkül");
console.log("Összesen: " + (n - bad) + " zöld, " + bad + " bukott"); process.exit(bad ? 1 : 0);
