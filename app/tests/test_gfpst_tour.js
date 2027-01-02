// Fázistoló transzformátor (E28h): két párhuzamos út terhelése az elfordításból, a hullám késése, a hozzáadott szelet; a szövegek és a két rajz.
"use strict";
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ": " + a + " ≈ " + b);
globalThis.GFI18n = { language: "hu" }; globalThis.GF = { esc: String, numberFormatter: (o) => ({ format: (v) => new Intl.NumberFormat("hu-HU", o).format(v) }) };
require("../assets/gftour.js"); require("../assets/gftour-pst.js");
const T = globalThis.GFTour, D = T.PST, S = T.scenes.pst, at = T.pstPhysics, A = Array.from({ length: 25 }, (_, i) => i), sin = (d) => Math.sin(d * Math.PI / 180);

console.log("[terhelésmegosztás]");
near(D.X[0], 30, 1e-9, "100 km · 0,3 ohm"); near(D.X[1], 75, 1e-9, "250 km · 0,3 ohm"); near(D.X[2], 11.268, 0.001, "a készülék 10 %-os reaktanciája"); near(D.none, 1714.3, 0.05, "készülék nélkül"); near(at(0).P1, 2400 * 75 / 116.2676, 0.01, "elfordítás nélkül a reaktanciák aránya dönt");
for (const a of A) { const p = at(a), q = at(a + 1), tag = a + "°";
  near(p.P1 + p.P2, D.P, 1e-6, tag + ": a két út együtt mindig ugyanannyit visz"); near(p.P1, 160000 / (D.X[0] + D.X[2]) * sin(p.th - a), 1e-6, tag + ": a közvetlen út egyenlete teljesül"); near(p.P2, 160000 / D.X[1] * sin(p.th), 1e-6, tag + ": a kerülő út egyenlete teljesül");
  ok(p.th > a && p.th < 60, tag + ": a szög a stabil tartományban van"); ok(p.P1 > 0 && p.P2 > 0 && p.P1 <= D.none, tag + ": mindkét út a várt irányba visz"); if (a < 24) ok(q.P1 < p.P1 - 10 && q.P2 > p.P2 + 10, tag + ": nagyobb elfordítás, több kerül a hosszú útra");
  ok(p.hot === (a < 7), tag + ": a túlterhelés a számításból jön"); ok(p.P2 < D.lim, tag + ": a kerülő út belefér a határba"); near(p.ms, a / 18, 1e-9, tag + ": 18 fok egy ezredmásodperc");
  const v = [sin(a), 1 - Math.cos(a * Math.PI / 180)]; near(p.add, 100 * Math.hypot(v[0], v[1]), 1e-9, tag + ": a hozzáadott szelet a két nyíl különbsége"); }
near(at(24).add, 41.58, 0.01, "24°: 42 %"); near(at(16).P1, at(16).P2, 10, "16°: a két út közel egyforma"); ok(at(-5).a === 0 && at(99).a === 24 && at(null).a === 0 && at("x").a === 0, "a tartományon kívüli érték a szélére kerül");

console.log("[a rajz és a szövegek]");
{ const svg = S.svg(); ok(!/NaN|undefined|null(?![a-záé])/.test(svg), "a rajzban nincs hibás szám"); const ids = new Set([...svg.matchAll(/data-p="([a-z0-9]+)"/g)].map((m) => m[1]));
  for (const s of S.steps({ v: 12, i: 0 })) { ok(S.cam[s.cam] && s.on.every((i) => ids.has(i)), s.id + ": a kamera és a kiemelt részek léteznek"); ok(s.set >= S.param.min && s.set <= S.param.max, s.id + ": a beállított érték a csúszkán belül van"); ok(!s.inset || S.insets.some((x) => x.id === s.inset), s.id + ": a kis ábra létezik"); }
  for (const k in S.cam) near(S.cam[k][2] / S.cam[k][3], 1.6129, 0.006, k + ": a kamera képaránya"); }
for (const lang of ["hu", "en"]) for (const v of [0, 5, 12, 24]) {
  globalThis.GFI18n.language = lang; const st = S.steps({ v, i: 0 }), txt = st.map((s) => s.kick + s.title + s.text + s.calc).join(" ") + S.src() + S.aria() + S.insets.map((x) => x.html({ v })).join(" "), tag = lang + " " + v;
  ok(st.length === 9 && new Set(st.map((s) => s.title)).size === 9 && !/NaN|undefined|Infinity|∞|null/.test(txt), tag + ": kilenc lépés, különböző címek, nincs hibás szám");
  if (lang === "hu") ok(!/(^|[^a-záéíóöőúüű])(áram|áramot|árammal)(?![a-záéíóöőúüű])/i.test(txt), tag + ": „villamos energia”, nem „áram”"); else ok(!/[őűŐŰáíóúÁÉÍÓÚ]/.test(txt), tag + ": nincs magyar maradék");
  ok(st.every((s) => /<small>/.test(s.calc)), tag + ": minden számnál ott az eredete"); ok((v === 0) === /középen áll|stands in the middle/.test(st[4].calc), tag + ": nullánál a kapcsoló középen áll"); ok((v < 7) === /túlterhelt: <b>|is overloaded/.test(st[0].calc), tag + ": a túlterhelés a szövegben is megjelenik"); ok(/#ff8a5c/.test(S.insets[0].html({ v })) === (v < 7), tag + ": a kis ábra színe is jelzi");
}
globalThis.GFI18n.language = "hu"; { const c = (v, id) => S.steps({ v, i: 0 }).find((s) => s.id === id).calc.replace(/\s/g, " "); ok(/1288 MW/.test(c(12, "all")) && /1112 MW/.test(c(12, "all")) && /1548 MW/.test(c(0, "path")) && /1714 MW/.test(c(0, "path")) && /0,67 ezredmásodperc/.test(c(12, "wave")) && /31 %/.test(c(18, "phase")) && /260 MW-tal/.test(c(12, "tap")) && /1420 MVA/.test(c(12, "dev")) && /2400 MW/.test(c(12, "cmp")), "a kiírt értékek a számításból jönnek"); ok(/feltevések/.test(c(12, "all")) && /szemléltető/.test(c(12, "loop")), "a feltevés és a szemléltető rajz meg van nevezve"); }

console.log("[térhatású rajz]");
require("../assets/gfiso-core.js"); require("../assets/gfiso-motion.js"); require("../assets/gfiso-kit.js"); const G = require("../assets/gfiso-pst.js");
for (const anim of [false, true]) { const s = G.scene(anim); ok(!/NaN|undefined|null/.test(s) && [1, 2, 3, 4, 5, 6].every((i) => s.includes('data-iso-part="' + i + '"')), "mind a hat elem a rajzon, hibás szám nélkül"); ok(/data-iso-route/.test(s) === anim, "áramlás csak a mozgó nézetben"); }
ok(G.parts.length === 6 && G.parts.every((p, i) => p[0] === String(i + 1) && p[1] !== p[2] && p[3].length > 40 && p[4].length > 40 && !/\d/.test(p[3] + p[4]) && !/\báram\b/i.test(p[3])), "hat elem, magyarul és angolul, kitalált szám nélkül");
console.log(n + " ellenőrzés, " + bad + " hiba"); process.exit(bad ? 1 : 0);
