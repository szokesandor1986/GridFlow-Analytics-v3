// Kapcsolt termelés (E20): a három példagép hőmérlege független számításhoz (gőztáblázat, a kapcsolt számító mérlege) mérve; a hőtároló; a szövegek és a térhatású rajz.
"use strict";
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ": " + a + " ≈ " + b);
globalThis.GFI18n = { language: "hu" }; globalThis.GF = { esc: String, numberFormatter: (o) => ({ format: (v) => new Intl.NumberFormat("hu-HU", o).format(v) }) };
require("../assets/gftour.js"); require("../assets/gftour-chp.js"); require("../assets/gfchp.js");
const T = globalThis.GFTour, K = T.CHP, S = T.scenes.chp, C = globalThis.GFChp, Q = Array.from({ length: 27 }, (_, i) => i * 5), KEYS = ["bp", "ext", "eng"];

console.log("[a gőz állapotai a gőztáblázatból]");
{ // telített víz és gőz: 100 °C: hf 419,1; hg 2675,6; sf 1,3072; sg 7,3541 – 30 °C: hf 125,7; hg 2555,6; sf 0,4368; sg 8,4520; friss gőz: 100 bar, 540 °C: h 3476,9; s 6,7261
  const f = (s, a) => (s - a.sf) / (a.sg - a.sf), A = { hf: 419.1, hg: 2675.6, sf: 1.3072, sg: 7.3541 }, B = { hf: 125.7, hg: 2555.6, sf: 0.4368, sg: 8.452 }, h = (x, a) => a.hf + x * (a.hg - a.hf);
  const h2 = 3476.9 - 0.87 * (3476.9 - h(f(6.7261, A), A)), x2 = (h2 - A.hf) / (A.hg - A.hf), s2 = A.sf + x2 * (A.sg - A.sf), h3 = h2 - 0.85 * (h2 - h(f(s2, B), B));
  near(K.S.h1, 3476.9, 1, "friss gőz"); near(K.S.h2, h2, 3, "a gőz 100 °C-on, 87 %-os belső hatásfokkal"); near(K.S.h3, h3, 3, "a gőz a kondenzátor előtt, 85 %-os belső hatásfokkal"); near(K.S.hc, A.hf, 1, "lecsapódott víz 100 °C-on"); near(K.S.hk, B.hf, 1, "lecsapódott víz 30 °C-on"); ok(x2 > 0.9 && x2 < 1, "a kilépő gőz alig nedves");
}

console.log("[energiamérleg]");
for (const k of KEYS) for (const q of Q) {
  const p = T.chpPhysics(q, k), tag = k + " " + q + " MW"; ok(p.Q === q && p.P >= 0 && p.fuel >= 0 && p.loss >= -1e-9 && p.eta <= 0.95 && p.run === (p.P > 0), tag + ": a hő a kért, a többi nem negatív, a hatásfok 95 % alatt");
  if (k !== "eng") near(p.fuel * K.S.kz, p.P / K.S.g + p.Q + p.cool, 1e-6, tag + ": a gőzbe vitt hő = munka + távhő + a kondenzátor hője");
  if (p.fuel) { const r = C.balance(p.fuel, 100 * p.P / p.fuel, 100 * q / p.fuel, C.REF_E, C.REF_H.hot); near(100 * p.save, r.pes, 1e-6, tag + ": a megtakarítás azonos a kapcsolt számítóéval"); near(p.sep, r.sep, 1e-6, tag + ": a külön termelés tüzelője"); }
}
near(C.REF_E / 100, K.REF.e, 1e-12, "közös referencia: villamos"); near(C.REF_H.hot / 100, K.REF.h, 1e-12, "közös referencia: hő");
for (const k of KEYS) for (let i = 1; i < Q.length; i++) { const a = T.chpPhysics(Q[i - 1], k), b = T.chpPhysics(Q[i], k); ok(k === "ext" ? b.P < a.P && b.cool < a.cool : b.P > a.P, k + " " + Q[i] + ": több hőhöz " + (k === "ext" ? "kevesebb" : "több") + " villamos teljesítmény"); }
{ const a = T.chpPhysics(130, "bp"), b = T.chpPhysics(130, "ext"), c = T.chpPhysics(0, "ext"); near(a.P, b.P, 1e-9, "teljes hőigénynél a gőzelvételes gép is ellennyomású"); near(a.fuel, b.fuel, 1e-9, "és ugyanannyi tüzelőt kér"); near(b.cool, 0, 1e-9, "ekkor nincs kondenzátorhő");
  for (const q of Q.slice(1)) near((c.P - T.chpPhysics(q, "ext").P) / q, K.S.g * (K.S.h2 - K.S.h3) / (K.S.h2 - K.S.hc), 1e-9, "a kieső munka és a hő aránya állandó"); near(130 / (c.P - b.P), 6, 0.1, "1 MW kieső villamos teljesítményért 6 MW hő");
  ok(c.eta > 0.3 && c.eta < 0.36 && c.save < 0 && T.chpPhysics(0, "bp").P === 0 && T.chpPhysics(0, "eng").fuel === 0, "hőigény nélkül: a gőzelvételes gép pazarló, a másik kettő áll"); }
for (const q of Q) { const e = T.chpPhysics(q, "eng"); ok(e.n === Math.ceil(q / 10) && e.load <= 1 && (!q || e.load > 0.45), "gázmotor " + q + ": annyi jár, amennyi kell"); near(e.P, q, 1e-9, "gázmotor: ugyanannyi hő és villamos teljesítmény"); }

console.log("[távhővíz és hőtároló]");
{ let e = 0; for (let t = 55; t < 95; t++) e += 30000 * 970 * 4.19 / 3.6e6; near(K.W.E, e, 1e-6, "a tároló hője fokonként összegezve"); ok(K.W.E > 1200 && K.W.E < 1500, "a közölt, 1500 MWh fölötti érték alatt marad, mert kisebb hőmérséklet-különbséggel számol: " + K.W.E.toFixed(0)); near(T.chpPhysics(100, "bp").flow, 100e3 / (4.19 * 40), 1e-9, "a keringő víz tömegárama"); near(T.chpPhysics(100, "ext").hours, K.W.E / 100, 1e-9, "hány órára elég"); }

console.log("[a rajz és a szövegek]");
{ const svg = S.svg(); ok(!/NaN|undefined|null(?![a-záé])/.test(svg), "a rajzban nincs hibás szám"); for (const [k, c] of Object.entries(S.cam)) near(c[2] / c[3], 1000 / 620, 0.01, k + ": kameraarány"); }
for (const lang of ["hu", "en"]) for (const v of KEYS) for (const q of [0, 5, 60, 80, 130]) {
  globalThis.GFI18n.language = lang; const st = S.steps({ v: q, variant: v, i: 0 }), txt = st.map((s) => s.kick + s.title + s.text + s.calc).join(" "), tag = lang + " " + v + " " + q;
  ok(st.length === 8 && new Set(st.map((s) => s.title)).size === 8 && !/NaN|undefined|Infinity|∞|null/.test(txt), tag + ": nyolc lépés, különböző címek, nincs hibás szám"); if (lang === "hu") ok(!/(^|[^a-záéíóöőúüű])(áram|áramot|árammal)(?![a-záéíóöőúüű])/i.test(txt), tag + ": „villamos energia”, nem „áram”"); else ok(!/[őűŐŰáéíóúÁÉÍÓÚ]/.test(txt.replace(/Avedøre/g, "")), tag + ": nincs magyar maradék");
}
globalThis.GFI18n.language = "hu"; { const at = (q, v, i) => S.steps({ v: q, variant: v, i: 0 })[i].calc;
  ok(/áll/.test(at(0, "bp", 1)) && /áll/.test(at(0, "eng", 1)) && !/áll/.test(at(0, "ext", 1)), "hőigény nélkül csak a gőzelvételes gép dolgozik"); ok(/15\s%/.test(at(130, "bp", 7)) && /25\s%/.test(at(130, "eng", 7)) && /15\s%/.test(at(130, "ext", 7)) && /59\s%\stöbblet/.test(at(0, "ext", 7)), "a megtakarítás gépenként, és a többlettüzelő is kiíródik"); }

console.log("[térhatású rajz]");
require("../assets/gfiso-core.js"); require("../assets/gfiso-motion.js"); require("../assets/gfiso-kit.js"); const G = require("../assets/gfiso-chp.js"), SETS = { bp: G.parts, ext: G.partsExt, eng: G.partsEng };
for (const set of KEYS) { for (const anim of [false, true]) { const s = G.scene(anim, { set }); ok(!/NaN|undefined|null/.test(s) && [1, 2, 3, 4, 5, 6, 7, 8].every((i) => s.includes('data-iso-part="' + i + '"')), set + ": mind a nyolc elem a rajzon, hibás szám nélkül"); ok(/data-iso-route/.test(s) === anim, set + ": áramlás csak a mozgó nézetben"); }
  ok(SETS[set].length === 8 && SETS[set].every((p, i) => p[0] === String(i + 1) && p[1] !== p[2] && p[3].length > 40 && p[4].length > 40 && !/\d/.test(p[3] + p[4]) && !/\báram\b/i.test(p[3])), set + ": nyolc elem, magyarul és angolul, kitalált szám nélkül"); }
ok(new Set(KEYS.map((set) => G.scene(false, { set }))).size === 3 && G.scene(false) === G.scene(false, { set: "bp" }) && (G.scene(false, { set: "eng" }).match(/gfiso-flame/g) || []).length === 0, "a három gép rajza különbözik, az alap az ellennyomású; a motoroknál nincs kazánláng");
console.log("Összesen: " + (n - bad) + " zöld, " + bad + " bukott"); process.exit(bad ? 1 : 0);
