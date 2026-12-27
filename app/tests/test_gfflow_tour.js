// Folyadékáramos akkumulátor (E28m): folyadékmennyiség, színek, méretezés, összehasonlítás; a szövegek és a két rajz.
"use strict";
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ": " + a + " ≈ " + b);
globalThis.GFI18n = { language: "hu" }; globalThis.GF = { esc: String, numberFormatter: (o) => ({ format: (v) => new Intl.NumberFormat("hu-HU", o).format(v) }) };
require("../assets/gftour.js"); require("../assets/gftour-flow.js");
const T = globalThis.GFTour, D = T.FLOW, S = T.scenes.flow, at = T.flowPhysics;

console.log("[folyadék, idő, cellák]");
near(D.V, 800, 1e-9, "20 MWh literenként 25 Wh-val: 800 m³"); near(D.pool / D.V, 3.1, 0.05, "egy olimpiai medence harmada"); near(D.h, 10, 1e-12, "tíz óra"); near(D.ls, 22.2, 0.05, "legkisebb átfolyás, liter másodpercenként"); near(D.ls * 3600 * D.h / 1000, D.V, 1e-9, "tíz óra alatt éppen az egész folyadék átfolyik egyszer"); near(D.cells, 640, 1e-9, "cellák sorban");
near(D.C.E / D.C.P, 5, 1e-12, "Jimusaer: öt óra"); near(D.C.E / D.E, 50, 1e-12, "ötvenszeres"); near(D.L.E / D.L.P, 1.75, 1e-12, "Laufenburg: nem egészen két óra"); near(D.years, 32.9, 0.05, "napi egy töltéssel, év"); near(D.li / D.wh, 10, 1e-12, "tizedannyi energia literenként"); ok(D.U < 1.5, "egy cella kisebb feszültségű egy ceruzaelemnél"); ok(D.eff[0] < D.eff[1] && D.eff[1] <= D.lef[0], "a hatásfoktartományok sorrendje");
{ let prev = -1; const cols = new Set(); for (let v = 0; v <= 100; v += 5) { const p = at(v); near(p.E, D.E * v / 100, 1e-9, v + " %: energia"); near(p.h * D.P, p.E, 1e-9, v + " %: idő és teljesítmény szorzata"); ok(/^#[0-9a-f]{6}$/.test(p.neg) && /^#[0-9a-f]{6}$/.test(p.pos) && p.neg !== p.pos, v + " %: két külön szín"); ok(p.E > prev && p.empty === (v === 0) && p.full === (v === 100), v + " %: állapot"); cols.add(p.neg + p.pos); prev = p.E; } ok(cols.size === 21, "a színpár minden töltöttségnél más"); }
{ const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), a = rgb(at(0).neg), b = rgb(at(100).neg), c = rgb(at(0).pos), d = rgb(at(100).pos); ok(a[1] > a[0] && a[1] > a[2], "lemerült negatív oldal: zöld"); ok(b[2] > b[0] && b[0] > b[1], "töltött negatív oldal: lila"); ok(c[2] > c[1] && c[1] > c[0], "lemerült pozitív oldal: kék"); ok(d[0] > d[1] && d[1] > d[2], "töltött pozitív oldal: sárga"); }
ok(at(-5).q === 0 && at(999).q === 1 && at("x").q === 0, "a tartományon kívüli érték a szélére kerül"); ok(T.flowMix[0][0] === T.flowMix[1][0] && T.flowMix[1][1] === T.flowMix[2][1] && T.flowMix[2][0] > T.flowMix[1][0], "a méretpéldákban egyszerre csak egy dolog változik");

console.log("[a rajz és a szövegek]");
{ const svg = S.svg(); ok(!/NaN|undefined|null(?![a-záé])/.test(svg), "a rajzban nincs hibás szám"); const ids = new Set([...svg.matchAll(/data-p="([a-z0-9]+)"/g)].map((m) => m[1]));
  for (const s of S.steps({ v: 60, i: 0 })) { ok(S.cam[s.cam] && s.on.every((i) => ids.has(i)), s.id + ": a kamera és a kiemelt részek léteznek"); ok(s.set >= S.param.min && s.set <= S.param.max, s.id + ": a beállított érték a csúszkán belül van"); ok(!s.inset || S.insets.some((x) => x.id === s.inset), s.id + ": a kis ábra létezik"); }
  for (const k in S.cam) near(S.cam[k][2] / S.cam[k][3], 1.6129, 0.006, k + ": a kamera képaránya"); }
for (const lang of ["hu", "en"]) for (const v of [0, 5, 60, 100]) {
  globalThis.GFI18n.language = lang; const st = S.steps({ v, i: 0 }), txt = st.map((s) => s.kick + s.title + s.text + s.calc).join(" ") + S.src() + S.aria() + S.param.fmt(v) + S.insets.map((x) => x.html({ v })).join(" "), tag = lang + " " + v;
  ok(st.length === 9 && new Set(st.map((s) => s.title)).size === 9 && !/NaN|undefined|Infinity|∞|null(?!a)/.test(txt), tag + ": kilenc lépés, különböző címek, nincs hibás szám");
  if (lang === "hu") ok(!/(^|[^a-záéíóöőúüű])(áram|áramot|árammal)(?![a-záéíóöőúüű])/i.test(txt), tag + ": „villamos energia”, nem „áram”"); else ok(!/[őűŐŰáíóúÁÉÍÓÚ]/.test(txt), tag + ": nincs magyar maradék");
  ok(st.every((s) => /<small>/.test(s.calc)), tag + ": minden számnál ott az eredete"); ok((v === 0) === /<b>áll<\/b>|stands still/.test(st[4].calc) && (v === 0) === /lemerült<\/b>|discharged<\/b>/.test(st[0].calc), tag + ": a szöveg az állapoté");
}
globalThis.GFI18n.language = "hu"; { const c = (v, id) => { const s = S.steps({ v, i: 0 }).find((x) => x.id === id); return (s.text + s.calc).replace(/\s/g, " "); }; ok(/12 MWh/.test(c(60, "all")) && /60 %-ban/.test(c(60, "tk")) && /1,25 volt/.test(c(60, "cell")) && /640 cella/.test(c(60, "stk")) && /6,0 óráig/.test(c(60, "pmp")) && /22 liter/.test(c(60, "pmp")) && /800 m³/.test(c(60, "size")) && /33 évig/.test(c(60, "cmp")) && /50-szer/.test(c(60, "big")) && /1000 megawattos/.test(c(60, "big")), "a dokumentált számok állnak a lépésekben"); ok(/feltevés/.test(c(60, "stk")) && /elvi keverékek/.test(c(60, "tk")) && /kitalált példa/.test(c(60, "size")) && /tervez/.test(c(60, "big")), "a feltevések, a kitalált példa és a terv jelölve vannak"); }

console.log("[térhatású rajz]");
require("../assets/gfiso-core.js"); require("../assets/gfiso-motion.js"); require("../assets/gfiso-kit.js"); const G = require("../assets/gfiso-flow.js");
for (const anim of [false, true]) { const s = G.scene(anim); ok(!/NaN|undefined|null/.test(s) && [1, 2, 3, 4, 5, 6, 7].every((i) => s.includes('data-iso-part="' + i + '"')), "mind a hét elem a rajzon, hibás szám nélkül"); ok(/data-iso-route/.test(s) === anim, "áramlás csak a mozgó nézetben"); }
ok(G.parts.length === 7 && G.parts.every((p, i) => p[0] === String(i + 1) && p[1] !== p[2] && p[3].length > 40 && p[4].length > 40 && !/\d/.test(p[3] + p[4]) && !/\báram\b/i.test(p[3])), "hét elem, magyarul és angolul, kitalált szám nélkül");
console.log(n + " ellenőrzés, " + bad + " hiba"); process.exit(bad ? 1 : 0);
