// Szinkronkompenzátor és STATCOM (E28g): meddő teljesítmény a feszültségből, a két hullám, a forgási energia; a szövegek és a két rajz.
"use strict";
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ": " + a + " ≈ " + b);
globalThis.GFI18n = { language: "hu" }; globalThis.GF = { esc: String, numberFormatter: (o) => ({ format: (v) => new Intl.NumberFormat("hu-HU", o).format(v) }) };
require("../assets/gftour.js"); require("../assets/gftour-syn.js");
const T = globalThis.GFTour, D = T.SYN, S = T.scenes.syn, at = T.synPhysics, V = Array.from({ length: 21 }, (_, i) => 95 + i / 2);

console.log("[forgási energia]");
near(D.P, 160, 1e-9, "2 · 4000 MWs · 1 Hz/s / 50 Hz = 160 MW"); near(D.E05, 79.6, 1e-9, "fél hertz alatt leadott energia"); near(D.MWh, 1.111, 0.001, "4000 MWs MWh-ban"); ok(D.MWh < D.bat, "kevesebb, mint egy akkumulátoros konténer");
{ // a teljesítmény a leadott energia deriváltja: kis lépéssel is ugyanaz
  const E = (f) => D.E * (f / D.f) ** 2, dt = 1e-4; near((E(D.f) - E(D.f - D.r * dt)) / dt, D.P, 0.01, "a 160 MW az energia változásából is kijön"); }

console.log("[meddő teljesítmény]");
for (const v of V) { const p = at(v), m = at(200 - v), tag = v + " %";
  ok(p.on === (v !== 100), tag + ": csak eltérésnél avatkozik be"); ok(Math.sign(p.syn) === Math.sign(100 - v) && Math.sign(p.stat) === Math.sign(100 - v), tag + ": alacsony feszültségnél ad, magasnál elnyel"); near(p.syn, -m.syn, 1e-9, tag + ": a két irány szimmetrikus");
  ok(Math.abs(p.syn) <= D.Q && Math.abs(p.stat) <= D.Q * 1.05 + 1e-9, tag + ": a névlegesnél nem több"); near(p.kV, 400 * v / 100, 1e-9, tag + ": kilovolt");
  // a két feszültség különbségéből a meddő teljesítmény visszaszámolható: Q = U · (E − U) / x
  near(D.Q * (v / 100) * (p.E - v) / 100 / D.x, p.syn, 1e-6, tag + ": a hullámok különbsége adja a teljesítményt"); ok(Math.sign(p.E - v) === Math.sign(100 - v), tag + ": nagyobb hullám ad, kisebb elnyel"); }
near(at(95).stat, 285, 1e-9, "95 %: a STATCOM a feszültséggel arányosan kevesebbet ad"); near(at(97).stat, 291, 1e-9, "97 %: épp a határon"); near(at(98).stat, 200, 1e-9, "98 %: 200 Mvar"); ok(at(20).V === 95 && at(300).V === 105 && at(null).V === 100 && at("x").V === 100, "a tartományon kívüli érték a szélére kerül");

console.log("[a rajz és a szövegek]");
{ const svg = S.svg(); ok(!/NaN|undefined|null(?![a-záé])/.test(svg), "a rajzban nincs hibás szám"); const ids = new Set([...svg.matchAll(/data-p="([a-z0-9]+)"/g)].map((m) => m[1]));
  for (const s of S.steps({ v: 98, i: 0 })) { ok(S.cam[s.cam] && s.on.every((i) => ids.has(i)), s.id + ": a kamera és a kiemelt részek léteznek"); ok(s.set >= S.param.min && s.set <= S.param.max, s.id + ": a beállított érték a csúszkán belül van"); ok(!s.inset || S.insets.some((x) => x.id === s.inset), s.id + ": a kis ábra létezik"); }
  for (const k in S.cam) near(S.cam[k][2] / S.cam[k][3], 1.6129, 0.006, k + ": a kamera képaránya"); }
for (const lang of ["hu", "en"]) for (const v of [95, 98, 100, 101.5, 105]) {
  globalThis.GFI18n.language = lang; const st = S.steps({ v, i: 0 }), txt = st.map((s) => s.kick + s.title + s.text + s.calc).join(" ") + S.src() + S.aria() + S.insets.map((x) => x.html({ v })).join(" "), tag = lang + " " + v;
  ok(st.length === 9 && new Set(st.map((s) => s.title)).size === 9 && !/NaN|undefined|Infinity|∞|null/.test(txt), tag + ": kilenc lépés, különböző címek, nincs hibás szám");
  if (lang === "hu") ok(!/(^|[^a-záéíóöőúüű])(áram|áramot|árammal)(?![a-záéíóöőúüű])/i.test(txt), tag + ": „villamos energia”, nem „áram”"); else ok(!/[őűŐŰáíóúÁÉÍÓÚ]/.test(txt), tag + ": nincs magyar maradék");
  ok(st.every((s) => /<small>/.test(s.calc)), tag + ": minden számnál ott az eredete"); ok((v === 100) === /a helyén áll|stands where it should/.test(st[4].calc), tag + ": névleges feszültségnél nem avatkozik be"); if (v !== 100) ok((v < 100) === /ad\.|supplies/.test(st[4].calc.split("<small>")[0]), tag + ": a szöveg iránya egyezik a számítással");
}
globalThis.GFI18n.language = "hu"; { const c = (v, id) => S.steps({ v, i: 0 }).find((s) => s.id === id).calc; ok(/200 Mvar/.test(c(98, "stat")) && /285 Mvar/.test(c(95, "stat")) && /300 Mvar/.test(c(95, "syn")) && /160 MW/.test(c(98, "fly")) && /1,1 MWh/.test(c(98, "fly")) && /80 MWs/.test(c(98, "freq")) && /104,8 %/.test(c(98, "wave")) && /392 kV/.test(c(98, "volt")), "a kiírt értékek a számításból jönnek"); ok(/feltevés/.test(c(98, "syn")) && /gyártói adat/.test(c(98, "stat")), "a feltevés és a gyártói adat meg van nevezve"); }

console.log("[térhatású rajz]");
require("../assets/gfiso-core.js"); require("../assets/gfiso-motion.js"); require("../assets/gfiso-kit.js"); const G = require("../assets/gfiso-syn.js");
for (const anim of [false, true]) { const s = G.scene(anim); ok(!/NaN|undefined|null/.test(s) && [1, 2, 3, 4, 5, 6].every((i) => s.includes('data-iso-part="' + i + '"')), "mind a hat elem a rajzon, hibás szám nélkül"); ok(/data-iso-route/.test(s) === anim, "áramlás csak a mozgó nézetben"); }
ok(G.parts.length === 6 && G.parts.every((p, i) => p[0] === String(i + 1) && p[1] !== p[2] && p[3].length > 40 && p[4].length > 40 && !/\d/.test(p[3] + p[4]) && !/\báram\b/i.test(p[3])), "hat elem, magyarul és angolul, kitalált szám nélkül");
console.log(n + " ellenőrzés, " + bad + " hiba"); process.exit(bad ? 1 : 0);
