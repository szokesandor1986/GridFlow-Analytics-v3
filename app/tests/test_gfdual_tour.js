// Úszó naperőmű és agrár-napelem (E28p): területhaszon, termés, víz; a szövegek és a két rajz.
"use strict";
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ": " + a + " ≈ " + b);
globalThis.GFI18n = { language: "hu" }; globalThis.GF = { esc: String, numberFormatter: (o) => ({ format: (v) => new Intl.NumberFormat("hu-HU", o).format(v) }) };
require("../assets/gftour.js"); require("../assets/gftour-dual.js");
const T = globalThis.GFTour, D = T.DUAL, S = T.scenes.dual, at = T.dualPhysics;

console.log("[területhaszon, termés, víz]");
{ const p = at(35); near(p.mw, 0.735, 1e-9, "MW hektáronként"); near(p.mwh, 882, 1e-6, "MWh hektáronként egy évben"); near(p.crop, 0.8075, 1e-9, "termés"); near(p.el, 0.778, 0.001, "villamos energia a szokásos naperőműhöz mérve"); near(100 * p.both, D.y17, 2.5, "a számolt területhaszon a 2017-es mérést adja vissza"); ok(1 - p.crop >= 0.18 && 1 - p.crop <= 0.195, "a termés vesztesége a mért 18–19 % körül van"); near(p.water, 2205, 1e-6, "megmaradó víz, m³"); }
near(at(0).lake, 9000, 1e-9, "egy hektár tó évi párolgása, m³"); near(100 * D.wor / D.dem, 29.7, 0.1, "a világ igényének aránya, %"); ok(at(60).crop >= D.min, "a csúszka végén is teljesül a német előírás legkisebb termése"); near(10 * D.pm * D.park, 0.945, 1e-9, "a szokásos naperőmű kb. 1 MW hektáronként");
{ let prev = null; for (let v = 0; v <= 60; v += 5) { const p = at(v); near(p.both, p.crop + p.el, 1e-12, v + " %: az együttes haszon a két rész összege"); ok(p.off === (v === 0) && p.water <= p.lake, v + " %: állapot, a megmaradó víz nem több a párolgásnál"); if (prev) ok(p.mw > prev.mw && p.crop < prev.crop && p.water > prev.water, v + " %: több napelem, több energia, kisebb termés, több víz"); prev = p; } }
ok(at(-5).c === 0 && at(999).c === D.max && at("x").c === 0.35, "a tartományon kívüli érték a szélére kerül"); near(at(35).crop, 1 - D.shade * 0.35, 1e-12, "a termés arányosan csökken"); ok(T.dualPlaces.length === 4 && T.dualPlaces.reduce((a, r) => a + r[1], 0) === 186, "a négy telep összege");

console.log("[a rajz és a szövegek]");
{ const svg = S.svg(); ok(!/NaN|undefined|null(?![a-záé])/.test(svg), "a rajzban nincs hibás szám"); const ids = new Set([...svg.matchAll(/data-p="([a-z0-9]+)"/g)].map((m) => m[1]));
  for (const s of S.steps({ v: 35, i: 0 })) { ok(S.cam[s.cam] && s.on.every((i) => ids.has(i)), s.id + ": a kamera és a kiemelt részek léteznek"); ok(s.set >= S.param.min && s.set <= S.param.max, s.id + ": a beállított érték a csúszkán belül van"); }
  for (let i = 0; i < 8; i++) ok(svg.split('data-k="u' + i + '"').length === 3 && svg.split('data-k="r' + i + '"').length === 3, "a " + (i + 1) + ". tábla a vízen és a szántón is ott van, a hozzá tartozó fénysugárral");
  for (const k in S.cam) near(S.cam[k][2] / S.cam[k][3], 1.6129, 0.006, k + ": a kamera képaránya"); }
for (const lang of ["hu", "en"]) for (const v of [0, 5, 35, 60]) {
  globalThis.GFI18n.language = lang; const st = S.steps({ v, i: 0 }), txt = st.map((s) => s.kick + s.title + s.text + s.calc).join(" ") + S.src() + S.aria() + S.param.fmt(v), tag = lang + " " + v;
  ok(st.length === 9 && new Set(st.map((s) => s.title)).size === 9 && !/NaN|undefined|Infinity|∞|null(?![aá])/.test(txt), tag + ": kilenc lépés, különböző címek, nincs hibás szám");
  if (lang === "hu") ok(!/(^|[^a-záéíóöőúüű])(áram|áramot|árammal)(?![a-záéíóöőúüű])/i.test(txt), tag + ": „villamos energia”, nem „áram”"); else ok(!/[őűŐŰáíóúÁÉÍÓÚöÖ]/.test(txt), tag + ": nincs magyar maradék");
  ok(st.every((s) => /<small>/.test(s.calc)), tag + ": minden számnál ott az eredete"); ok([0, 1, 2, 3, 4].every((i) => (v === 0) === /<b>áll<\/b>|stands still/.test(st[i].calc)), tag + ": a szöveg az állapoté");
}
globalThis.GFI18n.language = "hu"; { const c = (v, id) => { const s = S.steps({ v, i: 0 }).find((x) => x.id === id); return (s.text + s.calc).replace(/\s/g, " "); }; ok(/900 MWh-t/.test(c(35, "all")) && /0,7 MW/.test(c(35, "flo")) && /2200 m³/.test(c(35, "coo")) && /9000 m³/.test(c(0, "coo")) && /81 %-a/.test(c(35, "agr")) && /78 %/.test(c(35, "lig")) && /159 %/.test(c(35, "ler")) && /186 %/.test(c(35, "ler")) && /7,5 GWh/.test(c(35, "hyb")) && /9434 TWh/.test(c(35, "wor")) && /30 %-a/.test(c(35, "wor")) && /186 MW/.test(c(35, "now")), "a dokumentált számok állnak a lépésekben"); ok(/feltevés/.test(c(35, "coo")) && /becslés/.test(c(35, "agr")) && /szemléltetés/.test(c(35, "hyb")) && /elméleti/.test(c(35, "wor")) && /nem találtunk/.test(c(35, "now")), "a feltevések és a korlátok ki vannak mondva"); }

console.log("[térhatású rajz]");
require("../assets/gfiso-core.js"); require("../assets/gfiso-motion.js"); require("../assets/gfiso-kit.js"); const G = require("../assets/gfiso-dual.js");
for (const anim of [false, true]) { const s = G.scene(anim); ok(!/NaN|undefined|null/.test(s) && [1, 2, 3, 4, 5, 6, 7].every((i) => s.includes('data-iso-part="' + i + '"')), "mind a hét elem a rajzon, hibás szám nélkül"); ok(/data-iso-route/.test(s) === anim, "áramlás csak a mozgó nézetben"); }
ok(G.parts.length === 7 && G.parts.every((p, i) => p[0] === String(i + 1) && p[1] !== p[2] && p[3].length > 40 && p[4].length > 40 && !/\d/.test(p[3] + p[4]) && !/\báram\b/i.test(p[3])), "hét elem, magyarul és angolul, kitalált szám nélkül");
console.log(n + " ellenőrzés, " + bad + " hiba"); process.exit(bad ? 1 : 0);
