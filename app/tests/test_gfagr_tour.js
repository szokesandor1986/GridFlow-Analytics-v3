// Gázhűtésű reaktor (AGR, E28i): hő, bruttó és nettó teljesítmény, a keringő gáz mennyisége; a szövegek és a két rajz.
"use strict";
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ": " + a + " ≈ " + b);
globalThis.GFI18n = { language: "hu" }; globalThis.GF = { esc: String, numberFormatter: (o) => ({ format: (v) => new Intl.NumberFormat("hu-HU", o).format(v) }) };
require("../assets/gftour.js"); require("../assets/gftour-agr.js"); require("../assets/gftour-reactors.js");
const T = globalThis.GFTour, D = T.AGR, S = T.scenes.agr, at = T.agrPhysics, Q = Array.from({ length: 21 }, (_, i) => i * 5);

console.log("[teljesítmény és gáz]");
near(at(100).gas, 3898.6, 0.5, "1623 MW / (1,15 · 362) = 3899 kg/s"); near(100 * D.G / D.P, 42.02, 0.01, "bruttó hatásfok"); near(100 * D.E / D.P, 37.28, 0.01, "nettó hatásfok"); near(at(100).own, 77, 1e-9, "saját fogyasztás"); ok(D.E < D.E0 && D.E0 < D.G, "a mai nettó a tervezett alatt, az pedig a bruttó alatt van");
ok(D.pwr.ts === T.REACTORS.D.epr.ts, "a nyomottvizes gőzhőmérséklet a reaktorcsalád közölt adata"); ok(D.hot > D.ts && D.pwr.hot > D.pwr.ts && D.cold < D.ts, "a gőz mindig hidegebb, mint ami fejleszti");
for (const v of Q) { const p = at(v), tag = v + " %";
  ok(p.off === (v < 25), tag + ": 25 % alatt áll"); near(p.gross + p.waste, p.th, 1e-9, tag + ": a hő a generátorra és a hűtővízbe jut"); near(p.net + p.own, p.gross, 1e-9, tag + ": a bruttó a nettó és a saját fogyasztás összege");
  near(p.gas * D.cp * (D.hot - D.cold) / 1000, p.th, 1e-9, tag + ": a gáz épp a reaktor hőjét viszi"); if (!p.off) near(p.th, 16.23 * v, 1e-6, tag + ": a hő arányos a csúszkával"); else ok(p.th === 0 && p.net === 0 && p.gas === 0, tag + ": álló blokk, nulla teljesítmény"); }
ok(at(-5).off && at(999).q === 1 && at(null).q === 1 && at("x").q === 1, "a tartományon kívüli érték a szélére kerül");

console.log("[a rajz és a szövegek]");
{ const svg = S.svg(); ok(!/NaN|undefined|null(?![a-záé])/.test(svg), "a rajzban nincs hibás szám"); const ids = new Set([...svg.matchAll(/data-p="([a-z0-9]+)"/g)].map((m) => m[1]));
  for (const s of S.steps({ v: 100, i: 0 })) { ok(S.cam[s.cam] && s.on.every((i) => ids.has(i)), s.id + ": a kamera és a kiemelt részek léteznek"); ok(s.set >= S.param.min && s.set <= S.param.max, s.id + ": a beállított érték a csúszkán belül van"); ok(!s.inset || S.insets.some((x) => x.id === s.inset), s.id + ": a kis ábra létezik"); }
  for (const k in S.cam) near(S.cam[k][2] / S.cam[k][3], 1.6129, 0.006, k + ": a kamera képaránya"); }
for (const lang of ["hu", "en"]) for (const v of [0, 25, 60, 100]) {
  globalThis.GFI18n.language = lang; const st = S.steps({ v, i: 0 }), txt = st.map((s) => s.kick + s.title + s.text + s.calc).join(" ") + S.src() + S.aria() + S.insets.map((x) => x.html({ v })).join(" "), tag = lang + " " + v;
  ok(st.length === 9 && new Set(st.map((s) => s.title)).size === 9 && !/NaN|undefined|Infinity|∞|null/.test(txt), tag + ": kilenc lépés, különböző címek, nincs hibás szám");
  if (lang === "hu") ok(!/(^|[^a-záéíóöőúüű])(áram|áramot|árammal)(?![a-záéíóöőúüű])/i.test(txt), tag + ": „villamos energia”, nem „áram”"); else ok(!/[őűŐŰáíóúÁÉÍÓÚ]/.test(txt), tag + ": nincs magyar maradék");
  ok(st.every((s) => /<small>/.test(s.calc)), tag + ": minden számnál ott az eredete"); ok((v === 0) === /<b>áll<\/b>|stands still/.test(st[4].calc), tag + ": csak a kikapcsolt blokk áll");
}
globalThis.GFI18n.language = "hu"; { const c = (v, id) => S.steps({ v, i: 0 }).find((s) => s.id === id).calc.replace(/\s/g, " "); ok(/1623 MW/.test(c(100, "all")) && /605 MW/.test(c(100, "all")) && /3,9 tonna/.test(c(100, "gas")) && /682 MW/.test(c(100, "tur")) && /941 MW/.test(c(100, "tur")) && /42 %/.test(c(100, "temp")) && /37 %/.test(c(100, "net")) && /77 MW/.test(c(100, "net")) && /2030/.test(c(100, "age")), "a kiírt értékek a számításból jönnek"); ok(/303 MW/.test(c(50, "why")), "fél teljesítményen a fele jut a hálózatra"); }

console.log("[térhatású rajz]");
require("../assets/gfiso-core.js"); require("../assets/gfiso-motion.js"); require("../assets/gfiso-kit.js"); const G = require("../assets/gfiso-agr.js");
for (const anim of [false, true]) { const s = G.scene(anim); ok(!/NaN|undefined|null/.test(s) && [1, 2, 3, 4, 5, 6, 7, 8].every((i) => s.includes('data-iso-part="' + i + '"')), "mind a nyolc elem a rajzon, hibás szám nélkül"); ok(/data-iso-route/.test(s) === anim, "áramlás csak a mozgó nézetben"); }
ok(G.parts.length === 8 && G.parts.every((p, i) => p[0] === String(i + 1) && p[1] !== p[2] && p[3].length > 40 && p[4].length > 40 && !/\d/.test(p[3] + p[4]) && !/\báram\b/i.test(p[3])), "nyolc elem, magyarul és angolul, kitalált szám nélkül");
console.log(n + " ellenőrzés, " + bad + " hiba"); process.exit(bad ? 1 : 0);
