// Hőtároló kőtorony (E28l): hőmérleg, méret, összehasonlítás, elvi árgörbe; a szövegek és a két rajz.
"use strict";
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ": " + a + " ≈ " + b);
globalThis.GFI18n = { language: "hu" }; globalThis.GF = { esc: String, numberFormatter: (o) => ({ format: (v) => new Intl.NumberFormat("hu-HU", o).format(v) }) };
require("../assets/gftour.js"); require("../assets/gftour-heat.js");
const T = globalThis.GFTour, D = T.HEAT, S = T.scenes.heat, at = T.heatPhysics;

console.log("[hőmérleg és méret]");
near(D.dT, 180, 1e-9, "100 MWh 2000 tonna kőben átlagosan 180 fok"); ok(D.dT < D.hot - 100, "az átlagos fölmelegedés jóval a legforróbb pont alatt van"); near(D.vol, Math.PI * 7.5 * 7.5 * 13, 1e-9, "a torony térfogata"); near(D.dens, 43.5, 0.1, "hő köbméterenként, kWh"); near(D.water, 45.2, 0.1, "víz köbméterenként, kWh"); ok(Math.abs(D.dens - D.water) / D.water < 0.1, "a kőtorony köbméterenként nem tárol többet a víznél");
near(D.ratio, (2 / 7 + 4 / 4) / (2 / 13 + 4 / 15), 1e-12, "felület a térfogathoz: a két torony aránya"); near(D.ratio, 3.06, 0.01, "kb. háromszor"); near(D.dWin, 14.3, 0.05, "téli napi töltés, óra"); near(D.dSum, 3.3, 0.05, "nyári napi töltés, óra"); ok(D.dWin < 24, "télen is belefér a napba a pótlás"); ok(D.E / (D.win * 24) < D.P, "a téli átlagos hőigény a tároló teljesítménye alatt van");
near(D.V.E * 1e6 / D.V.V, 81.8, 0.1, "Varanto: kWh köbméterenként"); near(D.V.E * 3.6e9 / (D.V.V * 950 * 4.2), 73.8, 0.1, "Varanto: a hőfoklépcső, fok: hihető 140 fokos víznél"); near(D.V.E * 1000 / D.E, 900, 1e-9, "ennyi kőtorony"); near(D.next / D.E, 2.5, 1e-12, "Vääksy két és félszeres"); near(D.m / D.sm, 20, 1e-12, "húszszoros kőmennyiség");
{ let prev = -1; for (let v = 0; v <= 100; v += 5) { const p = at(v); near(p.E, v, 1e-9, v + " %: tárolt hő"); near(p.E + p.left * D.P, D.E, 1e-9, v + " %: a hiányzó rész töltési ideje"); near(p.win / p.sum || D.win / D.sum, D.win / D.sum, 1e-12, v + " %: tél és nyár aránya"); near(p.dT * D.m * 1000 * D.c / 3.6e6, p.E, 1e-9, v + " %: a fölmelegedésből visszaszámolt hő"); ok(p.E > prev && p.empty === (v === 0) && p.full === (v === 100), v + " %: állapot"); prev = p.E; } }
ok(at(-5).q === 0 && at(999).q === 1 && at("x").q === 0, "a tartományon kívüli érték a szélére kerül"); { let lo = 9, hi = -9; for (let i = 0; i <= 336; i++) { const v = T.heatPrice(i / 336); lo = Math.min(lo, v); hi = Math.max(hi, v); } ok(lo > -0.05 && hi < 1.06, "az elvi árgörbe az ábrán belül marad"); }

console.log("[a rajz és a szövegek]");
{ const svg = S.svg(); ok(!/NaN|undefined|null(?![a-záé])/.test(svg), "a rajzban nincs hibás szám"); ok(D.cheap > 48 && D.cheap < 90, "az elvi hét olcsó órái: " + D.cheap); const ids = new Set([...svg.matchAll(/data-p="([a-z0-9]+)"/g)].map((m) => m[1]));
  const r = [...svg.matchAll(/<circle class="q-(s2|salt|wat)"[^>]* r="([\d.]+)"/g)].map((m) => +m[2]); near((r[2] / r[0]) ** 2, 900, 20, "a körök területe a hővel arányos"); near((r[1] / r[0]) ** 2, 10.1, 0.3, "a sóé is");
  for (const s of S.steps({ v: 60, i: 0 })) { ok(S.cam[s.cam] && s.on.every((i) => ids.has(i)), s.id + ": a kamera és a kiemelt részek léteznek"); ok(s.set >= S.param.min && s.set <= S.param.max, s.id + ": a beállított érték a csúszkán belül van"); ok(!s.inset || S.insets.some((x) => x.id === s.inset), s.id + ": a kis ábra létezik"); }
  for (const k in S.cam) near(S.cam[k][2] / S.cam[k][3], 1.6129, 0.006, k + ": a kamera képaránya"); }
for (const lang of ["hu", "en"]) for (const v of [0, 5, 60, 100]) {
  globalThis.GFI18n.language = lang; const st = S.steps({ v, i: 0 }), txt = st.map((s) => s.kick + s.title + s.text + s.calc).join(" ") + S.src() + S.aria() + S.param.fmt(v) + S.insets.map((x) => x.html({ v })).join(" "), tag = lang + " " + v;
  ok(st.length === 9 && new Set(st.map((s) => s.title)).size === 9 && !/NaN|undefined|Infinity|∞|null(?!a)/.test(txt), tag + ": kilenc lépés, különböző címek, nincs hibás szám");
  if (lang === "hu") ok(!/(^|[^a-záéíóöőúüű])(áram|áramot|árammal)(?![a-záéíóöőúüű])/i.test(txt), tag + ": „villamos energia”, nem „áram”"); else ok(!/[őűŐŰáíóúÁÉÍÓÚ]/.test(txt), tag + ": nincs magyar maradék");
  ok(st.every((s) => /<small>/.test(s.calc)), tag + ": minden számnál ott az eredete"); ok((v === 0) === /<b>áll<\/b>|stands still/.test(st[4].calc) && (v === 100) === /tele van|is <b>full/.test(st[1].calc), tag + ": a szöveg az állapoté");
}
globalThis.GFI18n.language = "hu"; { const c = (v, id) => { const s = S.steps({ v, i: 0 }).find((x) => x.id === id); return (s.text + s.calc).replace(/\s/g, " "); }; ok(/60 MWh/.test(c(60, "all")) && /80 óra/.test(c(20, "ch")) && /180 fokkal/.test(c(100, "sand")) && /3,1-szer/.test(c(100, "size")) && /7,0 napra/.test(c(100, "dis")) && /30 napra/.test(c(100, "dis")) && /14 óra/.test(c(60, "price")) && /900 kőtoronnyal/.test(c(60, "big")) && /kő 44, víz 45/.test(c(60, "big")), "a dokumentált számok állnak a lépésekben"); ok(/Feltevés/.test(c(60, "back")) && /elvi rajz/.test(c(60, "price")) && /Feltevés/.test(c(20, "ch")), "a feltevések jelölve vannak"); }

console.log("[térhatású rajz]");
require("../assets/gfiso-core.js"); require("../assets/gfiso-motion.js"); require("../assets/gfiso-kit.js"); const G = require("../assets/gfiso-heat.js");
for (const anim of [false, true]) { const s = G.scene(anim); ok(!/NaN|undefined|null/.test(s) && [1, 2, 3, 4, 5, 6, 7].every((i) => s.includes('data-iso-part="' + i + '"')), "mind a hét elem a rajzon, hibás szám nélkül"); ok(/data-iso-route/.test(s) === anim, "áramlás csak a mozgó nézetben"); }
ok(G.parts.length === 7 && G.parts.every((p, i) => p[0] === String(i + 1) && p[1] !== p[2] && p[3].length > 40 && p[4].length > 40 && !/\d/.test(p[3] + p[4]) && !/\báram\b/i.test(p[3])), "hét elem, magyarul és angolul, kitalált szám nélkül");
console.log(n + " ellenőrzés, " + bad + " hiba"); process.exit(bad ? 1 : 0);
