// Tározós vízerőmű (E22): a teljesítmény, a vízsugár, a fordulat és a turbinafajta független úton ellenőrizve, a közölt adatokhoz mérve; a szövegek és a két térhatású rajz.
"use strict";
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ": " + a + " ≈ " + b);
globalThis.GFI18n = { language: "hu" }; globalThis.GF = { esc: String, numberFormatter: (o) => ({ format: (v) => new Intl.NumberFormat(globalThis.GFI18n.language === "en" ? "en-GB" : "hu-HU", o).format(v) }) };
require("../assets/gftour.js"); require("../assets/gftour-hydrores.js");
const T = globalThis.GFTour, H = T.HYDRORES, S = T.scenes.hydrores, KEYS = ["francis", "pelton"], Q = Array.from({ length: 21 }, (_, i) => i * 5), g = 9.81;

console.log("[közölt adatok]");
{ const f = H.D.francis, p = H.D.pelton; ok(f.P === 350 && f.H === 543 && f.Hb === 585 && f.Q === 70 && f.V === 3506e6, "Svartisen: 350 MW, 543 m nettó és 585 m teljes esés, 70 m³/s, 3506 millió m³");
  ok(p.P === 423 && p.H === 1869 && p.Hb === 1883 && p.Q === 25 && p.jets === 5 && p.V === 400e6, "Bieudron: 423 MW, 1869 és 1883 m, 3 × 25 m³/s, öt fúvóka, 400 millió m³");
  near(T.hydroresPhysics(100, "francis").rpm, 333, 0.5, "Svartisen közölt fordulata"); near(T.hydroresPhysics(100, "pelton").rpm, 428.6, 0.05, "Bieudron közölt fordulata"); near(T.hydroresPhysics(100, "pelton").c, 191.5, 0.1, "Bieudron közölt sugársebessége");
  ok(p.P / 465 > 0.85 && p.P / 465 < 0.95, "a turbina teljesítménye a 465 MVA-es generátorhoz szokásos teljesítménytényezőt ad"); }

console.log("[mérlegek]");
for (const k of KEYS) { const d = H.D[k]; let last = 0;
  ok(d.full > 0.9 && d.full < 0.96, k + ": a közölt P, Q és H hihető hatásfokot ad: " + d.full.toFixed(3)); near(d.e[d.e.length - 1][1], d.P * 1e6 / (1000 * g * d.Q * d.H), 1e-12, k + ": a görbe végpontja");
  for (const v of Q) { const p = T.hydroresPhysics(v, k), tag = k + " " + v + " %"; ok(p.off === v < 100 * d.lo - 1e-6, tag + ": a legkisebb vízhozam alatt áll"); near(p.P + p.loss, p.hyd, 1e-9, tag + ": a víz teljesítménye = villamos + veszteség");
    if (p.off) { ok(!p.P && !p.Q && !p.rpm && !p.jets && p.m3 === null, tag + ": álló gép"); continue; }
    ok(p.P > last, tag + ": több vízből több teljesítmény"); last = p.P; near(p.m3 * 1000 * g * d.H * p.eta / 3.6e6, 1, 1e-9, tag + ": egy kilowattóra vize helyzeti energiából"); near(p.Q * 3600 / (p.P * 1000), p.m3, 1e-9, tag + ": ugyanaz a vízhozamból");
    if (k === "pelton") { ok(p.jets >= 1 && p.jets <= 5 && p.needle > 0 && p.needle <= 1, tag + ": egy és öt közötti sugár"); near(p.jets * Math.PI * p.dj * p.dj / 4 * p.c, p.Q, 1e-9, tag + ": a sugarak keresztmetszete adja a vízhozamot"); }
    else ok(p.jets === 0, tag + ": a Francisnál nincs sugár"); }
  near(T.hydroresPhysics(100, k).P, d.P, 1e-9, k + ": teljes vízhozamnál a közölt teljesítmény"); }
{ // a fajlagos fordulat dönti el, melyik turbina való az esethez: Francis kb. 20–100, Pelton sugaranként kb. 2–10
  const nq = (n, q, h) => n * Math.sqrt(q) / Math.pow(h, 0.75), f = nq(1000 / 3, 70, 543), p = nq(3000 / 7, 5, 1869); ok(f > 20 && f < 100, "Francis fajlagos fordulata: " + f.toFixed(1)); ok(p > 2 && p < 10, "Pelton fajlagos fordulata sugaranként: " + p.toFixed(1)); }
{ const e = (v, k) => T.hydroresPhysics(v, k).eta; ok(e(30, "pelton") - e(30, "francis") > 0.08 && e(40, "pelton") > e(40, "francis"), "kevés vízzel a Pelton a jobb"); ok(e(90, "francis") > e(90, "pelton"), "teljes terhelés közelében a Francis a jobb"); ok(e(100, "pelton") - e(30, "pelton") < 0.05 && e(100, "francis") - e(30, "francis") > 0.15, "a szöveg állítása: a Pelton alig, a Francis sokat romlik");
  const p = T.hydroresPhysics(100, "pelton"); near(p.dia, 60 * 0.47 * Math.sqrt(2 * g * 1869) / (Math.PI * 3000 / 7), 1e-9, "a kerék átmérője a kerületi sebességből"); near(p.dia, 4, 0.05, "kb. 4 m"); near(p.c * 3.6, 689, 0.5, "a sugár km/h-ban"); near(p.dj, 0.18, 0.005, "a sugár 18 cm");
  near(T.hydroresPhysics(100, "francis").bar, 57.4, 0.05, "585 m vízoszlop"); near(p.bar, 184.7, 0.05, "1883 m vízoszlop"); near(H.riverM3, 3.6e6 / (1000 * g * 9 * 0.9), 1e-9, "folyami erőmű: 9 m esés, 90 %"); near(3506e6 / 70 / 86400, 579.7, 0.05, "a svartiseni tó napjai"); near(400e6 / 25 / 86400, 185.2, 0.05, "a Dix-tó napjai"); }

console.log("[a rajz és a szövegek]");
const txt = (s) => s.replace(/<[^>]+>/g, " ");
for (const lang of ["hu", "en"]) for (const k of KEYS) {
  globalThis.GFI18n.language = lang; const at = (v) => S.steps({ v, variant: k }), L = at(100), Z = at(0), id = lang + " " + k;
  ok(L.length === 9 && new Set(L.map((s) => s.title)).size === 9, id + ": kilenc lépés, egyedi címek");
  for (const v of [0, 10, 30, 60, 100]) at(v).forEach((s, i) => { const all = s.kick + s.title + s.text + s.calc; ok(s.kick && s.title && s.text && s.calc && S.cam[s.cam] && !/NaN|undefined|Infinity|∞|null/.test(all), id + " " + v + " % " + (i + 1) + ". lépés teljes, hibás szám nélkül"); if (lang === "en") ok(!/[áéíóöőúüűÁÉÍÓÖŐÚÜŰ]/.test(txt(all)), id + " " + (i + 1) + ": nincs magyar betű"); else ok(!/(^|[^a-záéíóöőúüű])(áram|áramot|árammal)([^a-záéíóöőúüű]|$)/i.test(txt(all)), id + " " + (i + 1) + ": villamos energia, nem áram"); });
  ok((lang === "hu" ? /áll/ : /stands still/).test(Z[4].calc), id + ": víz nélkül áll"); ok(L[4].set < 100 && L[4].calc !== at(L[4].set)[4].calc, id + ": a járókerék szövege a csúszkával változik");
  ok(txt(L[0].calc).includes(H.D[k].P + " MW") && txt(at(30)[6].calc).includes(k === "pelton" ? "88" : "77"), id + ": a közölt teljesítmény és a részterhelés hatásfoka olvasható");
  const svg = S.svg(); ok((svg.match(/<g/g) || []).length === (svg.match(/<\/g>/g) || []).length && !/NaN|undefined/.test(svg), id + ": hibátlan, lezárt rajz");
  const parts = new Set([...svg.matchAll(/data-p="([^"]+)"/g)].map((m) => m[1])); parts.forEach((p) => ok(/^[a-z]+$/.test(p), "részazonosító: " + p)); L.forEach((s) => (s.on || []).forEach((p) => ok(parts.has(p), id + ": a(z) " + p + " rész létezik")));
  ok((lang === "en") === /^Animated/.test(S.aria()), id + ": felolvasott leírás");
}
Object.values(S.cam).forEach((c) => near(c[2] / c[3], 1000 / 620, 0.004, "kameraarány"));
ok(S.param.min === 0 && S.param.max === 100 && S.param.def === 100 && S.variants.map((v) => v.id).join() === KEYS.join(), "csúszka: 0–100 % vízhozam; két turbina");
{ const I = require("../assets/gfiso-hydrores.js"), f = I.scene(true, { set: "francis" }), p = I.scene(true, { set: "pelton" }); ok(f !== p && !/NaN|undefined/.test(f + p), "a két térhatású rajz különbözik és hibátlan");
  for (const k of KEYS) { const s = I.scene(false, { set: k }), P = I.sets[k].parts; ok(P.length === 8 && P.every((x) => x.length === 5 && x.every(Boolean) && s.includes('data-iso-part="' + x[0] + '"')), k + ": mind a nyolc rész a rajzon, két nyelven"); }
  // az alvíz és a gép szintje: a Francis alatta, a Pelton fölötte ül
  ok(I.sets.francis.z < I.sets.francis.level && I.sets.pelton.z > I.sets.pelton.level, "a Francis az alvíz alatt, a Pelton fölötte"); }
if (bad) { console.log("gfhydrores: " + bad + " HIBA / " + n); process.exit(1); } console.log("gfhydrores: " + n + " ellenőrzés rendben");
