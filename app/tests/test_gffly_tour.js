// Lendkerekes tároló (E28k): energia, peremsebesség, időtartam, veszteség; a szövegek és a két rajz.
"use strict";
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ": " + a + " ≈ " + b);
globalThis.GFI18n = { language: "hu" }; globalThis.GF = { esc: String, numberFormatter: (o) => ({ format: (v) => new Intl.NumberFormat("hu-HU", o).format(v) }) };
require("../assets/gftour.js"); require("../assets/gftour-fly.js");
const T = globalThis.GFTour, D = T.FLY, S = T.scenes.fly, at = T.flyPhysics;

console.log("[energia és idő]");
near(D.J, 4225, 1e-9, "tömör korong tehetetlensége: fél · tömeg · sugár²"); { const w = 1800 * 2 * Math.PI / 60; near(D.E, 0.5 * 4225 * w * w / 3.6e6, 1e-9, "energia, kWh"); } near(D.E, 20.85, 0.01, "kWh"); near(at(100).rim, 245.04, 0.01, "peremsebesség, m/s"); near(at(100).kmh, 882, 0.5, "peremsebesség, km/h"); near(D.sec, 56.3, 0.05, "teljes teljesítmény ideje, s");
near(D.sec * D.P / 3.6, D.E * 0.75, 1e-9, "fél fordulatig az energia háromnegyede jön ki"); near(0.5 * D.fm * Math.pow(0.32, 2) * Math.pow(D.fn * Math.PI / 30, 2) / 3.6e6, 45.9, 0.5, "a gyors gép teljes tömegéből számolt felső határ"); ok(D.fE < 45, "a gyors gép közölt energiája a felső határ alatt van");
{ let prev = -1; for (let v = 0; v <= 100; v += 5) { const p = at(v); near(p.E, D.E * v * v / 1e4, 1e-9, v + " %: az energia a fordulat négyzetével nő"); near(p.n, D.n * v / 100, 1e-9, v + " %: fordulat"); ok(p.E > prev, v + " %: gyorsabban több energia"); ok((p.sec > 0) === (v > 50) && p.sec <= D.sec + 1e-9, v + " %: teljes teljesítmény csak fél fordulat fölött"); ok(p.off === (v === 0), v + " %: áll vagy forog"); prev = p.E; } }
near(at(50).share, 0.25, 1e-12, "fél fordulaton az energia negyede"); ok(at(-5).q === 0 && at(999).q === 1 && at("x").q === 1, "a tartományon kívüli érték a szélére kerül");
near(20 * 365.25 * 24 * 60 / D.cyc, 10.5, 0.05, "húsz év alatt egymillió töltés: kb. tízpercenként egy"); ok(D.fn / D.n > 8.5 && D.fn / D.n < 9 && D.fm / D.m > 0.2 && D.fm / D.m < 0.25 && D.fE > D.E, "a két gép összevetése: közel kilencszeres fordulat, nem egészen negyed tömeg, több energia"); ok(D.E / 8 > 2 && D.fE / 8 < 3.2, "a háztartási összevetés két-három nap");
{ let a = 0, b = 0; const N = 5000; for (let i = 0; i < N; i++) { a += T.flySplit.fast((i + 0.5) / N) / N; b += Math.abs(T.flySplit.slow((i + 0.5) / N)) / N; } ok(Math.abs(a) < 0.01 && b > 0.2, "a gyors rész átlaga nulla: a lendkerék nem ürül ki tőle"); }

console.log("[a rajz és a szövegek]");
{ const svg = S.svg(); ok(!/NaN|undefined|null(?![a-záé])/.test(svg), "a rajzban nincs hibás szám"); const ids = new Set([...svg.matchAll(/data-p="([a-z0-9]+)"/g)].map((m) => m[1]));
  for (const s of S.steps({ v: 100, i: 0 })) { ok(S.cam[s.cam] && s.on.every((i) => ids.has(i)), s.id + ": a kamera és a kiemelt részek léteznek"); ok(s.set >= S.param.min && s.set <= S.param.max, s.id + ": a beállított érték a csúszkán belül van"); ok(!s.inset || S.insets.some((x) => x.id === s.inset), s.id + ": a kis ábra létezik"); }
  for (const k in S.cam) near(S.cam[k][2] / S.cam[k][3], 1.6129, 0.006, k + ": a kamera képaránya"); }
for (const lang of ["hu", "en"]) for (const v of [0, 25, 50, 75, 100]) {
  globalThis.GFI18n.language = lang; const st = S.steps({ v, i: 0 }), txt = st.map((s) => s.kick + s.title + s.text + s.calc).join(" ") + S.src() + S.aria() + S.param.fmt(v) + S.insets.map((x) => x.html({ v })).join(" "), tag = lang + " " + v;
  ok(st.length === 9 && new Set(st.map((s) => s.title)).size === 9 && !/NaN|undefined|Infinity|∞|null/.test(txt), tag + ": kilenc lépés, különböző címek, nincs hibás szám");
  if (lang === "hu") ok(!/(^|[^a-záéíóöőúüű])(áram|áramot|árammal)(?![a-záéíóöőúüű])/i.test(txt), tag + ": „villamos energia”, nem „áram”"); else ok(!/[őűŐŰáíóúÁÉÍÓÚ]/.test(txt), tag + ": nincs magyar maradék");
  ok(st.every((s) => /<small>/.test(s.calc)), tag + ": minden számnál ott az eredete"); ok((v === 0) === /<b>áll<\/b>|stands still/.test(st[4].calc), tag + ": a szöveg az állapoté"); ok((v === 25 || v === 50) === /nem tudja|no longer/.test(st[4].calc), tag + ": fél fordulat alatt nincs teljes teljesítmény");
}
globalThis.GFI18n.language = "hu"; { const c = (v, id) => { const s = S.steps({ v, i: 0 }).find((x) => x.id === id); return (s.text + s.calc).replace(/\s/g, " "); }; ok(/20,8 kWh/.test(c(100, "all")) && /882 km\/h/.test(c(100, "rot")) && /25 %-a/.test(c(50, "sq")) && /92 %/.test(c(100, "hou")) && /1 MW-ot/.test(c(100, "mg")) && /56 másodpercig/.test(c(100, "mg")) && /51 %/.test(c(100, "keep")) && /13 %/.test(c(100, "keep")) && /1 000 000/.test(c(100, "split")), "a dokumentált számok állnak a lépésekben"); ok(/nem független mérés/.test(c(100, "hou")) && /Feltevés/.test(c(100, "mg")), "a gyártói közlés és a feltevés jelölve van"); }

console.log("[térhatású rajz]");
require("../assets/gfiso-core.js"); require("../assets/gfiso-motion.js"); require("../assets/gfiso-kit.js"); const G = require("../assets/gfiso-fly.js");
for (const anim of [false, true]) { const s = G.scene(anim); ok(!/NaN|undefined|null/.test(s) && [1, 2, 3, 4, 5, 6, 7].every((i) => s.includes('data-iso-part="' + i + '"')), "mind a hét elem a rajzon, hibás szám nélkül"); ok(/data-iso-route/.test(s) === anim, "áramlás csak a mozgó nézetben"); }
ok(G.parts.length === 7 && G.parts.every((p, i) => p[0] === String(i + 1) && p[1] !== p[2] && p[3].length > 40 && p[4].length > 40 && !/\d/.test(p[3] + p[4]) && !/\báram\b/i.test(p[3])), "hét elem, magyarul és angolul, kitalált szám nélkül");
console.log(n + " ellenőrzés, " + bad + " hiba"); process.exit(bad ? 1 : 0);
