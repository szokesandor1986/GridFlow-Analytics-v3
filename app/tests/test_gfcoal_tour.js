// Szén- és lignitblokk (E21): az energiamérleg és a tüzelőfogyasztás független úton, a szén-dioxid a tüzelő széntartalmával ellenőrizve; a szövegek és a térhatású rajz.
"use strict";
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ": " + a + " ≈ " + b);
globalThis.GFI18n = { language: "hu" }; globalThis.GF = { esc: String, numberFormatter: (o) => ({ format: (v) => new Intl.NumberFormat("hu-HU", o).format(v) }) };
require("../assets/gftour.js"); require("../assets/gftour-coal.js");
const T = globalThis.GFTour, K = T.COAL, S = T.scenes.coal, KEYS = ["hard", "lig"], Q = Array.from({ length: 21 }, (_, i) => i * 5);

console.log("[közölt adatok]");
near(K.D.hard.G, 912, 0, "RDK 8: bruttó teljesítmény"); near(K.D.lig.G, 1100, 0, "Neurath F/G: bruttó teljesítmény"); near(K.D.hard.e, 0.46, 1e-9, "RDK 8: nettó hatásfok"); near(K.D.lig.e, 0.43, 1e-9, "Neurath: nettó hatásfok");
for (const k of KEYS) { const d = K.D[k]; ok(d.p > 221 && d.t === 600 && d.rh >= 605 && d.rh <= 620, k + ": kritikus nyomás fölötti friss gőz, újrahevítéssel"); ok(d.P < d.G && d.P / d.G > 0.9, k + ": az önfogyasztás tíz százalék alatt"); }

console.log("[energia- és anyagmérleg]");
for (const k of KEYS) for (const v of Q) {
  const p = T.coalPhysics(v, k), d = K.D[k], tag = k + " " + v + " %"; ok(p.run === v >= d.lo && (p.P > 0) === p.run, tag + ": a legkisebb terhelés alatt áll");
  near(p.P + p.own + p.stack + p.cool, p.fuel, 1e-6, tag + ": tüzelőhő = hálózat + önfogyasztás + füstgáz + hűtés"); near(p.G - p.P, p.own, 1e-9, tag + ": bruttó és nettó különbsége"); ok(p.cool >= 0 && p.own >= 0 && p.stack >= 0, tag + ": nincs negatív tag");
  if (p.run) { const kgs = p.fuel / d.H; near(p.coal, kgs * 3600 / 1000, 1e-6, tag + ": óránkénti tüzelő a fűtőértékből"); near(p.co2 * 1000 / p.P, d.c * 3.6 / p.eta, 1e-6, tag + ": kg CO2/MWh a tényezőből és a hatásfokból"); near(p.so2, p.coal * d.s * 64 / 32, 0.02 * p.so2, tag + ": kén-dioxid a kén tömegéből"); near(p.so2out / p.so2, 0.03, 1e-9, tag + ": 97 %-os leválasztás"); }
  else ok(!p.coal && !p.co2 && !p.cool && !p.so2, tag + ": álló blokk nem fogyaszt");
}
{ // a szén-dioxidból visszaszámolt széntartalom a tüzelő ismert összetételének sávjában van
  const C = (k) => { const p = T.coalPhysics(100, k); return p.co2 * 12 / 44 / p.coal; }; ok(C("hard") > 0.66 && C("hard") < 0.75, "kőszén: a tömeg kb. 70 %-a szén (" + C("hard").toFixed(3) + ")"); ok(C("lig") > 0.24 && C("lig") < 0.30, "lignit: a nedves tömeg kb. 27 %-a szén (" + C("lig").toFixed(3) + ")"); }
{ // a hűtött hőből a lecsapódó gőz a friss gőz fele és háromnegyede között (a többit a tápvíz-előmelegítők veszik el): RDK 8, 2347 t/h
  const p = T.coalPhysics(100, "hard"), kgs = p.cool * 1000 / 2200; ok(kgs / (2347 / 3.6) > 0.5 && kgs / (2347 / 3.6) < 0.75, "a kondenzátor gőze a közölt gőzáramhoz mérve: " + (kgs / (2347 / 3.6)).toFixed(2)); }
for (const k of KEYS) { let last = 0; for (const v of Q.filter((q) => q >= K.D[k].lo)) { const e = T.coalPhysics(v, k).eta; ok(e > last, k + " " + v + " %: a hatásfok a terheléssel nő"); last = e; } near(last, K.D[k].e, 1e-9, k + ": teljes terhelésen a közölt hatásfok"); }
{ const h = T.coalPhysics(100, "hard"), l = T.coalPhysics(100, "lig"); near(l.coal / l.fuel / (h.coal / h.fuel), 27.3 / 8.85, 1e-9, "azonos hőhöz háromszor annyi lignit"); ok(l.perMWh > h.perMWh && h.perMWh > 2 * K.gasPerMWh, "sorrend: lignit, kőszén, és a gáz több mint kétszeresét adja a kőszén"); near(K.gasPerMWh, 56.1 * 3.6 / 0.59, 1e-9, "gáz: 342 kg/MWh"); near(l.water / l.coal, 0.55, 1e-9, "a lignit víztartalma"); near(h.wagons, h.coal / 60, 1e-9, "vagonok"); }

console.log("[a rajz és a szövegek]");
{ const svg = S.svg(); ok(!/NaN|undefined|null(?![a-záé])/.test(svg), "a rajzban nincs hibás szám"); for (const [k, c] of Object.entries(S.cam)) near(c[2] / c[3], 1000 / 620, 0.01, k + ": kameraarány"); const ids = new Set([...svg.matchAll(/data-p="([a-z]+)"/g)].map((m) => m[1])); for (const v of KEYS) for (const s of S.steps({ v: 100, variant: v, i: 0 })) ok(S.cam[s.cam] && s.on.every((i) => ids.has(i)), v + " " + s.id + ": a kamera és a kiemelt részek léteznek"); }
for (const lang of ["hu", "en"]) for (const v of KEYS) for (const q of [0, 20, 25, 40, 70, 100]) {
  globalThis.GFI18n.language = lang; const st = S.steps({ v: q, variant: v, i: 0 }), txt = st.map((s) => s.kick + s.title + s.text + s.calc).join(" "), tag = lang + " " + v + " " + q;
  ok(st.length === 8 && new Set(st.map((s) => s.title)).size === 8 && !/NaN|undefined|Infinity|∞|null/.test(txt), tag + ": nyolc lépés, különböző címek, nincs hibás szám"); if (lang === "hu") ok(!/(^|[^a-záéíóöőúüű])(áram|áramot|árammal)(?![a-záéíóöőúüű])/i.test(txt), tag + ": „villamos energia”, nem „áram”"); else ok(!/[őűŐŰáéíóúÁÉÍÓÚ]/.test(txt), tag + ": nincs magyar maradék");
}
globalThis.GFI18n.language = "hu"; { const at = (q, v, i) => S.steps({ v: q, variant: v, i: 0 })[i].calc;
  ok(/áll/.test(at(20, "hard", 0)) && !/áll/.test(at(25, "hard", 0)) && /áll/.test(at(35, "lig", 0)) && !/áll/.test(at(40, "lig", 0)), "a két blokk más terhelés alatt áll le"); ok(/244\stonna/.test(at(100, "hard", 1)) && /993\stonna/.test(at(100, "lig", 1)) && /738\skg/.test(at(100, "hard", 6)) && /947\skg/.test(at(100, "lig", 6)), "a kiírt fogyasztás és szén-dioxid"); ok(/számolt|számolva/i.test(at(100, "hard", 6)) && /példa/i.test(at(100, "lig", 5)) && /Közölt adat/.test(at(100, "hard", 3)), "a számolt, a példa- és a közölt érték jelölve"); }

console.log("[térhatású rajz]");
require("../assets/gfiso-core.js"); require("../assets/gfiso-motion.js"); require("../assets/gfiso-kit.js"); const G = require("../assets/gfiso-coal.js"), SETS = { hard: G.parts, lig: G.partsLig };
for (const set of KEYS) { for (const anim of [false, true]) { const s = G.scene(anim, { set }); ok(!/NaN|undefined|null/.test(s) && [1, 2, 3, 4, 5, 6, 7, 8].every((i) => s.includes('data-iso-part="' + i + '"')), set + ": mind a nyolc elem a rajzon, hibás szám nélkül"); ok(/data-iso-route/.test(s) === anim, set + ": áramlás csak a mozgó nézetben"); }
  ok(SETS[set].length === 8 && SETS[set].every((p, i) => p[0] === String(i + 1) && p[1] !== p[2] && p[3].length > 40 && p[4].length > 40 && !/\d/.test(p[3] + p[4]) && !/\báram\b/i.test(p[3])), set + ": nyolc elem, magyarul és angolul, kitalált szám nélkül"); }
ok(G.scene(false, { set: "hard" }) !== G.scene(false, { set: "lig" }) && G.scene(false) === G.scene(false, { set: "hard" }), "a két blokk rajza különbözik, az alap a kőszén");
console.log("Összesen: " + (n - bad) + " zöld, " + bad + " bukott"); process.exit(bad ? 1 : 0);
