// Hidrogénlánc (E28f): anyag- és energiamérleg, a koncepció körhatásfoka; a szövegek és a két rajz.
"use strict";
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ": " + a + " ≈ " + b), within = (a, lo, hi, m) => ok(a >= lo && a <= hi, m + ": " + (+a).toFixed(3) + " a " + lo + "–" + hi + " sávban");
globalThis.GFI18n = { language: "hu" }; globalThis.GF = { esc: String, numberFormatter: (o) => ({ format: (v) => new Intl.NumberFormat("hu-HU", o).format(v) }) };
require("../assets/gftour.js"); require("../assets/gftour-h2.js");
const T = globalThis.GFTour, D = T.H2, S = T.scenes.h2, at = T.h2Physics, V = Array.from({ length: 21 }, (_, i) => 5 * i);

console.log("[a lánc]");
near(100 * D.round, 35.3, 0.05, "a koncepció körhatásfoka"); near(D.wat, 1 + D.ox, 0.002, "a víz tömege = hidrogén + oxigén"); near(100 * D.el, 64.1, 0.05, "elektrolizáló");
// kézi ellenőrzés: a víz bontásának égéshője 39,4 kWh/kg, ennél kevesebből nem megy, a fűtőérték (33,3) pedig ennél kisebb
ok(D.e > 39.4 && D.H < 39.4, "a felvett energia több, mint amennyit a víz bontása elvben kíván"); near(D.H * 3.6, 120, 0.05, "33,33 kWh/kg = 120 MJ/kg");
within(D.comp, 0.5, 2, "a sűrítés töredéke az elektrolízisnek, kWh/kg"); near(D.store, 33.33, 1e-9, "1000 tonna = 33,33 GWh"); near(D.out, 18.33, 0.01, "ebből 18,3 GWh villamos energia"); near(D.rho * D.H, 3, 0.01, "egy köbméter hidrogén: 3 kWh");
within(D.cav * 1000 / 300000, 3, 15, "a HySecure-kaverna átlagos hidrogénsűrűsége nagy nyomású gáznak megfelelő, kg/m³");

console.log("[mérleg]");
for (const v of V) { const p = at(v), tag = v + " MW";
  ok(p.on === v > 0, tag + ": jár vagy áll"); near(p.chem + p.heat, v, 1e-9, tag + ": felvétel = hidrogén + hő"); near(p.back + p.stack, p.chem, 1e-9, tag + ": hidrogén = villamos energia + a turbina vesztesége");
  near(p.m * D.H / 1000, p.chem, 1e-9, tag + ": a hidrogén tömege és energiája összetartozik"); near(p.water, p.m + p.ox, 0.002 * p.m + 1e-9, tag + ": víz = hidrogén + oxigén"); if (v) near(p.days * 24 * p.m, D.cav * 1000, 1e-6, tag + ": ennyi nap alatt telik meg"); else ok(p.m === 0 && p.back === 0 && p.days === Infinity, tag + ": álló gépnél nincs termelés"); }
ok(at(-5).P === 0 && at(500).P === D.PM && at(null).P === 0, "a tartományon kívüli érték a szélére kerül");

console.log("[a rajz és a szövegek]");
{ const svg = S.svg(); ok(!/NaN|undefined|null(?![a-záé])/.test(svg), "a rajzban nincs hibás szám"); const ids = new Set([...svg.matchAll(/data-p="([a-z0-9]+)"/g)].map((m) => m[1]));
  for (const s of S.steps({ v: 80, i: 0 })) { ok(S.cam[s.cam] && s.on.every((i) => ids.has(i)), s.id + ": a kamera és a kiemelt részek léteznek"); ok(s.set >= S.param.min && s.set <= S.param.max, s.id + ": a beállított érték a csúszkán belül van"); ok(!s.inset || S.insets.some((x) => x.id === s.inset), s.id + ": a kis ábra létezik"); }
  for (const k in S.cam) near(S.cam[k][2] / S.cam[k][3], 1.6129, 0.006, k + ": a kamera képaránya");
  const w = [...svg.matchAll(/class="h-b[012]" x="760" y="\d+" width="([\d.]+)"/g)].map((m) => +m[1]); near(w[1] / w[0], D.el, 0.001, "a sávok hossza: hidrogén"); near(w[2] / w[0], D.round, 0.001, "a sávok hossza: vissza a hálózatra"); }
for (const lang of ["hu", "en"]) for (const v of [0, 5, 50, 80, 100]) {
  globalThis.GFI18n.language = lang; const st = S.steps({ v, i: 0 }), txt = st.map((s) => s.kick + s.title + s.text + s.calc).join(" ") + S.src() + S.aria() + S.insets.map((x) => x.html({ v })).join(" "), tag = lang + " " + v;
  ok(st.length === 9 && new Set(st.map((s) => s.title)).size === 9 && !/NaN|undefined|Infinity|∞|null|−\d/.test(txt), tag + ": kilenc lépés, különböző címek, nincs hibás vagy negatív szám");
  if (lang === "hu") ok(!/(^|[^a-záéíóöőúüű])(áram|áramot|árammal)(?![a-záéíóöőúüű])/i.test(txt), tag + ": „villamos energia”, nem „áram”"); else ok(!/[őűŐŰáíóúÁÉÍÓÚ]/.test(txt), tag + ": nincs magyar maradék");
  ok(st.every((s) => /<small>/.test(s.calc)), tag + ": minden számnál ott az eredete"); ok((v === 0) === /elektrolizáló áll|electrolyser stands still/.test(st[4].calc), tag + ": a gép állását a turbina lépése is kimondja");
}
globalThis.GFI18n.language = "hu"; { const c = (v, id) => S.steps({ v, i: 0 }).find((s) => s.id === id).calc; ok(/1,5 tonna/.test(c(80, "all")) && /51 MW/.test(c(80, "hall")) && /27 nap/.test(c(80, "cav")) && /28 MWh/.test(c(80, "turb")) && /35,3 %/.test(c(80, "round")) && /450-szerese/.test(c(80, "why")), "a kiírt értékek a számításból jönnek"); ok(/még nem működik/.test(c(80, "all")) && /Sűrítés és tárolás nélkül/.test(c(80, "round")), "a lap kimondja, mi hiányzik a számításból, és hogy ilyen lánc még nincs"); }

console.log("[térhatású rajz]");
require("../assets/gfiso-core.js"); require("../assets/gfiso-motion.js"); require("../assets/gfiso-kit.js"); const G = require("../assets/gfiso-h2.js");
for (const anim of [false, true]) { const s = G.scene(anim); ok(!/NaN|undefined|null/.test(s) && [1, 2, 3, 4, 5, 6, 7].every((i) => s.includes('data-iso-part="' + i + '"')), "mind a hét elem a rajzon, hibás szám nélkül"); ok(/data-iso-route/.test(s) === anim, "áramlás csak a mozgó nézetben"); }
ok(G.parts.length === 7 && G.parts.every((p, i) => p[0] === String(i + 1) && p[1] !== p[2] && p[3].length > 40 && p[4].length > 40 && !/\d/.test(p[3] + p[4]) && !/\báram\b/i.test(p[3])), "hét elem, magyarul és angolul, kitalált szám nélkül");
console.log(n + " ellenőrzés, " + bad + " hiba"); process.exit(bad ? 1 : 0);
