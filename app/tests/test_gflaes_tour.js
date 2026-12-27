// Folyékonylevegős tároló (LAES, E28j): napirend, energia- és anyagmérleg, térfogat; a szövegek és a két rajz.
"use strict";
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ": " + a + " ≈ " + b);
globalThis.GFI18n = { language: "hu" }; globalThis.GF = { esc: String, numberFormatter: (o) => ({ format: (v) => new Intl.NumberFormat("hu-HU", o).format(v) }) };
require("../assets/gftour.js"); require("../assets/gftour-laes.js");
const T = globalThis.GFTour, D = T.LAES, S = T.scenes.laes, at = T.laesPhysics, Q = Array.from({ length: 97 }, (_, i) => i / 4);

console.log("[méret és mérleg]");
near(D.IN, 545.45, 0.01, "300 MWh / 0,55"); near(D.TC, 10.909, 0.001, "töltési idő"); near(D.TD, 6, 1e-9, "kisütési idő"); ok(D.H0 + D.TC < D.H1 && D.H1 + D.TD < 24, "a töltés a kisütés előtt véget ér, éjfélre a nap lezárul");
near(D.w, 4 * 1.005 * 463 * 0.88 * (1 - Math.pow(70 / 1.013, -0.2857 / 4)) - 69 * 100 / 840 / 0.75, 1e-6, "egy kilogramm munkája: négy fokozat a szivattyú nélkül"); near(D.w * D.em / 3600, 0.1123, 0.0001, "kWh/kg"); near(D.m, 2672, 1, "tonna"); near(D.V, 3181, 1, "m³"); near(D.dia, 15.94, 0.01, "tartály, m"); near(Math.PI * D.dia ** 3 / 4, D.V, 1e-6, "a tartály térfogata");
ok(D.E * 1000 / D.V < 170, "a tárolt energia az elvi felső határ (170 kWh/m³) alatt van"); ok(D.IN / D.m > D.E / D.m, "a töltés többet visz el, mint amennyit a kisütés visszaad"); ok(D.eta * 100 > D.lo && D.eta * 100 < D.hi, "a példagép hatásfoka a közölt tartományban van");
console.log("[napirend]");
{ let inE = 0, outE = 0, prev = 0; const N = 24000; for (let i = 0; i < N; i++) { const p = at((i + 0.5) * 24 / N); if (p.P < 0) inE -= p.P * 24 / N; else outE += p.P * 24 / N; if (i && Math.abs(p.soc - prev) > 0.001) bad++; prev = p.soc; } near(inE, D.IN, 0.2, "a nap során felvett energia"); near(outE, D.E, 0.2, "a nap során visszaadott energia"); }
for (const h of Q) { const p = at(h), tag = h + " óra"; ok(p.soc >= 0 && p.soc <= 1 && ["charge", "run", "stop"].includes(p.mode), tag + ": érvényes állapot"); ok((p.mode === "charge") === (p.P < 0) && (p.mode === "run") === (p.P > 0), tag + ": az előjel az üzemmódé"); near(p.e, D.E * p.soc, 1e-9, tag + ": energia"); near(p.V * D.rho * D.vol / 1000, p.m, 1e-6, tag + ": tömeg és térfogat"); ok(p.mode !== "stop" || (p.flow === 0 && p.P === 0), tag + ": álló telepen nincs áramlás"); }
near(at(19).flow * D.w * D.em / 1000, D.P, 1e-6, "a kitáguló levegő épp a teljesítményt adja"); ok(at(-3).h === 0 && at(99).h === 24 && at("x").h === 0, "a tartományon kívüli érték a szélére kerül");

console.log("[a rajz és a szövegek]");
{ const svg = S.svg(); ok(!/NaN|undefined|null(?![a-záé])/.test(svg), "a rajzban nincs hibás szám"); const ids = new Set([...svg.matchAll(/data-p="([a-z0-9]+)"/g)].map((m) => m[1]));
  for (const s of S.steps({ v: 19, i: 0 })) { ok(S.cam[s.cam] && s.on.every((i) => ids.has(i)), s.id + ": a kamera és a kiemelt részek léteznek"); ok(s.set >= S.param.min && s.set <= S.param.max, s.id + ": a beállított érték a csúszkán belül van"); ok(!s.inset || S.insets.some((x) => x.id === s.inset), s.id + ": a kis ábra létezik"); }
  for (const k in S.cam) near(S.cam[k][2] / S.cam[k][3], 1.6129, 0.006, k + ": a kamera képaránya"); }
for (const lang of ["hu", "en"]) for (const v of [0, 10, 15.5, 19, 24]) {
  globalThis.GFI18n.language = lang; const st = S.steps({ v, i: 0 }), txt = st.map((s) => s.kick + s.title + s.text + s.calc).join(" ") + S.src() + S.aria() + S.param.fmt(v) + S.insets.map((x) => x.html({ v })).join(" "), tag = lang + " " + v;
  ok(st.length === 9 && new Set(st.map((s) => s.title)).size === 9 && !/NaN|undefined|Infinity|∞|null/.test(txt), tag + ": kilenc lépés, különböző címek, nincs hibás szám");
  if (lang === "hu") ok(!/(^|[^a-záéíóöőúüű])(áram|áramot|árammal)(?![a-záéíóöőúüű])/i.test(txt), tag + ": „villamos energia”, nem „áram”"); else ok(!/[őűŐŰáíóúÁÉÍÓÚ]/.test(txt), tag + ": nincs magyar maradék");
  ok(st.every((s) => /<small>/.test(s.calc)), tag + ": minden számnál ott az eredete"); ok((v === 10) === /<b>tölt<\/b>|is <b>charging/.test(st[0].calc) && (v === 19) === /<b>kisüt<\/b>|is <b>discharging/.test(st[4].calc) && [0, 15.5, 24].includes(v) === /<b>áll<\/b>|stands still/.test(st[4].calc), tag + ": a szöveg az üzemmódé");
}
globalThis.GFI18n.language = "hu"; { const c = (v, id) => { const s = S.steps({ v, i: 0 }).find((x) => x.id === id); return (s.text + s.calc).replace(/\s/g, " "); }; ok(/68 kg/.test(c(10, "liq")) && /−196/.test(c(10, "liq")) && /700 m³/.test(c(10, "vol")) && /2700 tonna/.test(c(10, "tank")) && /16 méter/.test(c(10, "tank")) && /124 kg/.test(c(19, "tur")) && /4,0 óráig/.test(c(19, "tur")) && /50–60 %/.test(c(19, "eff")) && /545 MWh/.test(c(19, "eff")), "a kiírt értékek a számításból jönnek"); ok(/épül/.test(c(19, "why")) && /becslés/.test(c(19, "eff")), "kimondja, hogy a nagy telep még épül, és a hatásfok becslés"); }

console.log("[térhatású rajz]");
require("../assets/gfiso-core.js"); require("../assets/gfiso-motion.js"); require("../assets/gfiso-kit.js"); const G = require("../assets/gfiso-laes.js");
for (const anim of [false, true]) { const s = G.scene(anim); ok(!/NaN|undefined|null/.test(s) && [1, 2, 3, 4, 5, 6, 7].every((i) => s.includes('data-iso-part="' + i + '"')), "mind a hét elem a rajzon, hibás szám nélkül"); ok(/data-iso-route/.test(s) === anim, "áramlás csak a mozgó nézetben"); }
ok(G.parts.length === 7 && G.parts.every((p, i) => p[0] === String(i + 1) && p[1] !== p[2] && p[3].length > 40 && p[4].length > 40 && !/\d/.test(p[3] + p[4]) && !/\báram\b/i.test(p[3])), "hét elem, magyarul és angolul, kitalált szám nélkül");
console.log(n + " ellenőrzés, " + bad + " hiba"); process.exit(bad ? 1 : 0);
