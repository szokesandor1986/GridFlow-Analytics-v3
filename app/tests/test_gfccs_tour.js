// Szén-dioxid-leválasztás és -tárolás (E28o), fejlesztés alatt: mérleg, energiaigény, kibocsátás; a szövegek és a két rajz.
"use strict";
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ": " + a + " ≈ " + b);
globalThis.GFI18n = { language: "hu" }; globalThis.GF = { esc: String, numberFormatter: (o) => ({ format: (v) => new Intl.NumberFormat("hu-HU", o).format(v) }) };
require("../assets/gftour.js"); require("../assets/gftour-ccs.js");
const T = globalThis.GFTour, D = T.CCS, S = T.scenes.ccs, at = T.ccsPhysics;

console.log("[mérleg és energiaigény]");
near(D.m, 278.6, 0.1, "a füst szén-dioxidja, t óránként"); near(D.k0, 348, 0.5, "gázerőmű, kg/MWh"); near(D.kc, 851, 1, "szénerőmű, kg/MWh"); near(D.w, 0.44, 0.001, "egy leválasztott tonna ára, MWh"); near(D.x, 400, 2, "négyszázszor kisebb hely"); near(D.share, 0.18, 0.005, "a világ kibocsátásának aránya, %");
{ const p = at(90); near(p.eff, 0.5, 1e-9, "90 %-nál 50 % a hatásfok"); near(p.el, 690, 0.5, "90 %-nál a teljesítmény"); near(p.heat, 87, 0.1, "a gőz ára, MW"); near(p.cmp, 23.3, 0.1, "a sűrítő, MW"); near(p.kg, 40.4, 0.1, "kg/MWh"); near(p.day, 6018, 1, "tonna naponta"); near(p.yr, 1.5, 0.01, "millió tonna évente"); near(D.P0 / p.el, 1.16, 0.001, "ugyanannyi energiához több gáz"); near(D.k0 / p.kg, 8.6, 0.1, "a kibocsátás kb. a kilencedére esik"); near(p.lost / D.P0, 1 / 7, 0.006, "a hetedét viszi el"); }
{ let prev = null; for (let v = 0; v <= 95; v += 5) { const p = at(v); near(p.got + p.out, D.m, 1e-9, v + " %: a szén-dioxid mérlege zárt"); near(p.el + p.heat + p.cmp, D.P0, 1e-9, v + " %: az energia mérlege zárt"); near(p.eff, p.el / D.Q, 1e-12, v + " %: hatásfok"); ok(p.off === (v === 0), v + " %: állapot"); if (prev) ok(p.el < prev.el && p.kg < prev.kg && p.got > prev.got, v + " %: több leválasztás, kevesebb energia, kisebb kibocsátás"); prev = p; } }
ok(at(-5).c === 0 && at(999).c === D.max && at("x").c === D.at, "a tartományon kívüli érték a szélére kerül"); { const q = D.tee * 1e6 / (742 / 0.5 * D.f * 0.95); ok(q > 6000 && q < 8000, "a Teesside közölt adatai (742 MW, évi 2 millió t) évi " + Math.round(q) + " órával adódnak ki"); }
ok(T.ccsPlaces.length === 5 && T.ccsPlaces.every((r) => r[1] >= 1 && r[1] <= 4) && T.ccsPlaces[3][1] === 3 && T.ccsPlaces[4][1] === 1, "a gázerőmű még épül; Magyarország a lehetőségnél tart");

console.log("[a rajz és a szövegek]");
{ const svg = S.svg(); ok(!/NaN|undefined|null(?![a-záé])/.test(svg), "a rajzban nincs hibás szám"); const ids = new Set([...svg.matchAll(/data-p="([a-z0-9]+)"/g)].map((m) => m[1]));
  for (const s of S.steps({ v: 90, i: 0 })) { ok(S.cam[s.cam] && s.on.every((i) => ids.has(i)), s.id + ": a kamera és a kiemelt részek léteznek"); ok(s.set >= S.param.min && s.set <= S.param.max, s.id + ": a beállított érték a csúszkán belül van"); ok(!s.inset || S.insets.some((x) => x.id === s.inset), s.id + ": a kis ábra létezik"); }
  for (const k in S.cam) near(S.cam[k][2] / S.cam[k][3], 1.6129, 0.006, k + ": a kamera képaránya"); }
for (const lang of ["hu", "en"]) for (const v of [0, 5, 60, 95]) {
  globalThis.GFI18n.language = lang; const st = S.steps({ v, i: 0 }), txt = st.map((s) => s.kick + s.title + s.text + s.calc).join(" ") + S.src() + S.aria() + S.param.fmt(v) + S.insets.map((x) => x.html({ v })).join(" "), tag = lang + " " + v;
  ok(st.length === 9 && new Set(st.map((s) => s.title)).size === 9 && !/NaN|undefined|Infinity|∞|null(?![aá])/.test(txt), tag + ": kilenc lépés, különböző címek, nincs hibás szám");
  if (lang === "hu") ok(!/(^|[^a-záéíóöőúüű])(áram|áramot|árammal)(?![a-záéíóöőúüű])/i.test(txt), tag + ": „villamos energia”, nem „áram”"); else ok(!/[őűŐŰáíóúÁÉÍÓÚ]/.test(txt), tag + ": nincs magyar maradék");
  ok(st.every((s) => /<small>/.test(s.calc)), tag + ": minden számnál ott az eredete"); ok([0, 1, 2, 3, 4, 5].every((i) => (v === 0) === /<b>áll<\/b>|stands still/.test(st[i].calc)), tag + ": a szöveg az állapoté");
  ok(/fejlesztés alatt/i.test(st[0].text) || /in development/i.test(st[0].text), tag + ": az első lépés kimondja, hogy fejlesztés alatt van"); ok(/fejlesztés alatt|in development/.test(S.src()), tag + ": a rajz alatt is ott van");
}
globalThis.GFI18n.language = "hu"; { const c = (v, id) => { const s = S.steps({ v, i: 0 }).find((x) => x.id === id); return (s.text + s.calc).replace(/\s/g, " "); }; ok(/251 tonna/.test(c(90, "all")) && /90 tonnát/.test(c(90, "abs")) && /87 MW/.test(c(90, "des")) && /6000 tonna/.test(c(90, "comp")) && /279 tonna/.test(c(0, "off")) && /1,5 millió tonnát/.test(c(90, "sto")) && /16 %-kal/.test(c(90, "cost")) && /690 MW/.test(c(90, "cost")) && /350/.test(c(90, "air")) && /40 kg/.test(c(90, "air")) && /0,2 %-át/.test(c(90, "now")), "a dokumentált számok állnak a lépésekben"); ok(/példaerőmű/.test(c(90, "all")) && /metán/.test(c(90, "air")) && /tanulmányokból/.test(c(90, "cost")) && /2023-ig/.test(c(90, "now")), "a feltevések és a korlátok ki vannak mondva"); }

console.log("[térhatású rajz]");
require("../assets/gfiso-core.js"); require("../assets/gfiso-motion.js"); require("../assets/gfiso-kit.js"); const G = require("../assets/gfiso-ccs.js");
for (const anim of [false, true]) { const s = G.scene(anim); ok(!/NaN|undefined|null/.test(s) && [1, 2, 3, 4, 5, 6, 7].every((i) => s.includes('data-iso-part="' + i + '"')), "mind a hét elem a rajzon, hibás szám nélkül"); ok(/data-iso-route/.test(s) === anim, "áramlás csak a mozgó nézetben"); }
ok(G.parts.length === 7 && G.parts.every((p, i) => p[0] === String(i + 1) && p[1] !== p[2] && p[3].length > 40 && p[4].length > 40 && !/\d/.test(p[3] + p[4]) && !/\báram\b/i.test(p[3])), "hét elem, magyarul és angolul, kitalált szám nélkül");
console.log(n + " ellenőrzés, " + bad + " hiba"); process.exit(bad ? 1 : 0);
