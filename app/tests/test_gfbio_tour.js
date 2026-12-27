// Biomassza-erőmű és biogáz (E28d): a fa fűtőértéke és hőmérlege, a pécsi és a szarvasi közölt adatok, Eurostat-arányok; a szövegek és a két rajz.
"use strict";
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ": " + a + " ≈ " + b), within = (a, lo, hi, m) => ok(a >= lo && a <= hi, m + ": " + (+a).toFixed(3) + " a " + lo + "–" + hi + " sávban");
globalThis.GFI18n = { language: "hu" }; globalThis.GF = { esc: String, numberFormatter: (o) => ({ format: (v) => new Intl.NumberFormat("hu-HU", o).format(v) }) };
require("../assets/gftour.js"); require("../assets/gftour-bio.js");
const T = globalThis.GFTour, D = T.BIO, B = T.BIOGAS, E = T.BIOEU, S = T.scenes.bio, at = T.bioPhysics, W = Array.from({ length: 14 }, (_, i) => 10 + 5 * i);

console.log("[közölt adatok]");
{ const p = at(D.w); near(p.m * D.hours / 1000, D.kt, 1e-6, "egy év alatt a közölt 400 ezer tonna fa fogy el"); near(p.P * D.hours / 1000, D.GWh, 1e-9, "egy év alatt a közölt 330 GWh"); within(D.hours, 6000, 8000, "az óraszám az erőmű szokásos sávjában");
  within(p.eta, 0.25, 0.32, "hatásfok: kisebb a Połaniecben közölt 36,5 %-nál"); within((D.TJ / 3600 * 1000 + D.GWh) / (D.kt * p.lhv / 3600 * 1000), 0.35, 0.6, "a távhővel együtt a tüzelő hőjének nagyobb része hasznosul"); }
// kézi ellenőrzés: 1 kg fából 40 % víz; 0,6 · 19 − 0,4 · 2,443 = 10,42 MJ
near(at(0).lhv, 19, 1e-9, "száraz fa: 19 MJ/kg"); near(at(40).lhv, 10.4228, 1e-4, "40 % nedvesség: 10,42 MJ/kg"); near(at(50).lhv, 8.2785, 1e-4, "50 % nedvesség: 8,28 MJ/kg");
{ const o2 = 0.5 * 32 / 12 + 0.06 * 8 - 0.43, air = o2 / 0.232; near(D.air, 1.25 * air + 1, 0.12, "füstgáz egy kg száraz fából: 50 % szén, 6 % hidrogén, 43 % oxigén, 25 % légfelesleg"); }

console.log("[mérleg]");
for (const w of W) { const p = at(w), tag = w + " %";
  near(p.steam + p.stack, p.lhv, 1e-9, tag + ": a fa hője = a gőz hője + a kémény vesztesége"); ok(p.on === (w < T.bioLimit) && p.P === (p.on ? D.P : 0), tag + ": ég vagy áll"); if (!p.on) { ok(p.m === 0 && p.water === 0 && p.fuel === 0 && p.day === 0 && p.eta === 0, tag + ": álló gépnél nincs fogyasztás"); continue; }
  near(p.m / 3.6 * p.lhv * p.eta, D.P, 1e-6, tag + ": tüzelő · hatásfok = teljesítmény"); near(p.water / p.m, w / 100, 1e-9, tag + ": a víz a nedvesség szerint"); near(p.day * D.truck, p.m * 24, 1e-6, tag + ": kamionok"); ok(p.eta < 0.31 && p.eta > 0.2, tag + ": reális hatásfok"); }
for (let i = 1; i < W.length; i++) { const a = at(W[i - 1]), b = at(W[i]); ok(b.lhv < a.lhv && b.Tf < a.Tf && b.co2 > a.co2 && b.need > a.need && (!b.on || b.eta < a.eta), W[i] + " %: nedvesebb fa, kisebb fűtőérték, hidegebb láng, több fa"); }
within(T.bioLimit, 65, 75, "a tűz kialvásának elvi határa a gyakorlatban égetett legnedvesebb tüzelő (65 %, Valmet) fölött van, de nem sokkal"); ok(at(-5).w === 0 && at(200).w === 75 && at(null).w === 0, "a tartományon kívüli érték a szélére kerül");
within(at(0).co2, 90, 100, "száraz fa: kg szén-dioxid egy GJ hőre"); within(at(40).co2, 100, 112, "40 % nedves fa: az IPCC 112-es alapértéke alatt");

console.log("[biogáz és Eurostat]");
near(B.kwh, 1200, 1e-9, "egy tehén: 500 m³ · 6 kWh · 40 %"); within(B.GWh * 1000 / B.P, 5500, 8760, "a szarvasi üzem óraszáma"); within(B.perT, 100, 400, "Szarvas: kWh egy tonna alapanyagból");
near(100 * (E.bio + E.gas) / E.all, 4.6, 0.05, "az unió aránya"); near(100 * (E.hu + E.huGas) / E.huAll, 5.7, 0.05, "Magyarország aránya"); ok(E.hu * 1000 > D.GWh, "a pécsi blokk termelése belefér a hazai összegbe");

console.log("[a rajz és a szövegek]");
{ const svg = S.svg(); ok(!/NaN|undefined|null(?![a-záé])/.test(svg), "a rajzban nincs hibás szám"); const ids = new Set([...svg.matchAll(/data-p="([a-z]+)"/g)].map((m) => m[1])); for (const s of S.steps({ v: 40, i: 0 })) { ok(S.cam[s.cam] && s.on.every((i) => ids.has(i)), s.id + ": a kamera és a kiemelt részek léteznek"); ok(s.set >= S.param.min && s.set <= S.param.max, s.id + ": a beállított nedvesség a csúszkán van"); }
  for (const k in S.cam) near(S.cam[k][2] / S.cam[k][3], 1.6129, 0.006, k + ": a kamera képaránya"); }
for (const lang of ["hu", "en"]) for (const v of [10, 40, 55, 70, 75]) {
  globalThis.GFI18n.language = lang; const st = S.steps({ v, i: 0 }), txt = st.map((s) => s.kick + s.title + s.text + s.calc).join(" ") + S.src() + S.aria() + S.insets[0].html({ v }), tag = lang + " " + v;
  ok(st.length === 9 && new Set(st.map((s) => s.title)).size === 9 && !/NaN|undefined|Infinity|∞|null|−\d/.test(txt), tag + ": kilenc lépés, különböző címek, nincs hibás vagy negatív szám"); if (lang === "hu") ok(!/(^|[^a-záéíóöőúüű])(áram|áramot|árammal)(?![a-záéíóöőúüű])/i.test(txt), tag + ": „villamos energia”, nem „áram”"); else ok(!/[őűŐŰáíóúÁÉÍÓÚ]/.test(txt.replace(/Pécs/g, "")), tag + ": nincs magyar szó az angol szövegben");
  ok(st.every((s) => /<small>/.test(s.calc)), tag + ": minden számnál ott az eredete"); ok((v === 75) === /a gép áll|the machine stands still/.test(st[4].calc), tag + ": a gép állását a turbina lépése is kimondja");
}
globalThis.GFI18n.language = "hu"; { const c = (v, id) => S.steps({ v, i: 0 }).find((s) => s.id === id).calc; ok(/60 tonna/.test(c(40, "all")) && /89 tonna/.test(c(55, "wet")) && /49 tonna/.test(c(55, "wet")) && /60 kamion/.test(c(40, "yard")) && /28\s%/.test(c(40, "turb")) && /106 kg/.test(c(40, "co")) && /1200\skWh/.test(c(40, "gas")), "a kiírt értékek a számításból jönnek"); }

console.log("[térhatású rajz]");
require("../assets/gfiso-core.js"); require("../assets/gfiso-motion.js"); require("../assets/gfiso-kit.js"); const G = require("../assets/gfiso-bio.js");
for (const anim of [false, true]) { const s = G.scene(anim); ok(!/NaN|undefined|null/.test(s) && [1, 2, 3, 4, 5, 6, 7, 8].every((i) => s.includes('data-iso-part="' + i + '"')), "mind a nyolc elem a rajzon, hibás szám nélkül"); ok(/data-iso-route/.test(s) === anim, "áramlás csak a mozgó nézetben"); }
ok(G.parts.length === 8 && G.parts.every((p, i) => p[0] === String(i + 1) && p[1] !== p[2] && p[3].length > 40 && p[4].length > 40 && !/\d/.test(p[3] + p[4]) && !/\báram\b/i.test(p[3])), "nyolc elem, magyarul és angolul, kitalált szám nélkül");
console.log("Összesen: " + (n - bad) + " zöld, " + bad + " bukott"); process.exit(bad ? 1 : 0);
