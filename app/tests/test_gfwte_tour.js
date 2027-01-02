// Hulladékhasznosító mű (E28a): energia- és tömegmérleg, a gőz munkája független gőztáblázati számmal, a távhő villamos „ára”, közölt sávok; a szövegek és a térhatású rajz.
"use strict";
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ": " + a + " ≈ " + b), within = (a, lo, hi, m) => ok(a >= lo && a <= hi, m + ": " + (+a).toFixed(3) + " a " + lo + "–" + hi + " sávban");
globalThis.GFI18n = { language: "hu" }; globalThis.GF = { esc: String, numberFormatter: (o) => ({ format: (v) => new Intl.NumberFormat("hu-HU", o).format(v) }) };
require("../assets/gftour.js"); require("../assets/gftour-wte.js");
const T = globalThis.GFTour, D = T.WTE, S = T.scenes.wte, Q = Array.from({ length: 21 }, (_, i) => i * 5), at = (v) => T.wtePhysics(v);

console.log("[közölt sávok]");
near(D.W, 4 * 15, 1e-9, "négy kazán, egyenként 15 t/h (Budapest)"); near(D.H, 9.8, 1e-9, "az európai átlagos fűtőérték (CEWEP)"); within(at(0).P / at(0).F, 0.22, 0.28, "nettó villamos hatásfok távhő nélkül");
within(D.own, 0.062, 0.257, "önfogyasztás, MWh/t (BREF)"); within(D.slag, 0.15, 0.25, "salak, a tömeg része"); within(1000 * D.res, 40, 65, "félszáraz tisztítás maradéka, kg/t"); within(at(0).fos * 1000 / D.W, 260, 780, "fosszilis szén-dioxid, kg/t"); near(D.bio, 0.63, 1e-9, "a szén növényi eredetű része (CEWEP)");

console.log("[mérleg]");
for (const v of Q) { const p = at(v), tag = "távhőigény " + v + " %";
  near(p.F, 60 * 9.8 / 3.6, 1e-9, tag + ": a tűz hője állandó"); near(p.P + p.own + p.Q + p.cond + p.loss, p.F, 1e-6, tag + ": tüzelőhő = villamos + önfogyasztás + távhő + hűtés + veszteség"); ok(p.cond > 0 && p.P > 0, tag + ": marad hűtendő gőz, és villamos energia is jut a hálózatra");
  near(p.slag + p.res + p.gas, p.W, 1e-9, tag + ": salak + szűrőmaradék + elgázosodó rész = beadott tömeg"); near(p.bio + p.fos, p.co2, 1e-9, tag + ": növényi és fosszilis szén-dioxid"); near(p.use, (p.P + p.Q) / p.F, 1e-12, tag + ": hasznosított rész"); near(p.perUse, 1000 * p.fos / (p.P + p.Q), 1e-9, tag + ": kg fosszilis CO2 egy hasznos MWh-ra"); }
for (let i = 1; i < Q.length; i++) { const a = at(Q[i - 1]), b = at(Q[i]); ok(b.P < a.P && b.Q > a.Q && b.use > a.use && b.perUse < a.perUse, Q[i] + " %: több távhő, kevesebb villamos energia, jobb hasznosítás"); }
ok(at(-5).Q === 0 && at(140).Q === D.Q && at(null).Q === 0, "a tartományon kívüli érték a szélére kerül");

{ // független ellenőrzés gőztáblázati értékekkel (IAPWS-IF97, kJ/kg): 45 bar, 400 °C friss gőz; 0,1 bar kondenzátor; 2,5 bar elvétel; 130 °C tápvíz
  const h1 = 3205, s1 = 6.70, hw = 546, sat = (sf, sg, hf, hg) => { const x = (s1 - sf) / (sg - sf); return hf + x * (hg - hf); }, hc = sat(0.649, 8.150, 191.8, 2584.7), he = sat(1.607, 7.053, 535.4, 2716.9);
  const m = at(0).St * 1000 / (h1 - hw); near(at(0).steam, m * 3.6, 0.02 * m * 3.6, "gőzáram a hőmérlegből, t/h"); within(at(0).steam / D.W, 40 / 15 * 0.95, 40 / 15 * 1.2, "gőz egy tonna hulladékból: a budapesti 40/15 közelében (nagyobb fűtőértékkel kicsit több)");
  const work = at(0).G * 1000 / m, ideal = h1 - hc; within(work / ideal, 0.70, 0.85, "a turbina a veszteségmentes munka reális részét adja (előmelegítő-elvétellel)");
  const e1 = h1 - 0.85 * (h1 - he), e2 = h1 - 0.85 * (h1 - hc), beta = (e1 - e2) / (e1 - 535.4); near(D.beta, beta, 0.02, "egy MW távhő ennyi MW villamos teljesítménybe kerül"); ok(at(100).Q * 1000 / (e1 - 535.4) < m, "a legnagyobb távhőhöz van elég gőz"); }
{ const C = 1000 * at(0).co2 / D.W * 12 / 44; within(C, 230, 300, "a szén-dioxidból visszaszámolt széntartalom, kg/t"); }

console.log("[a rajz és a szövegek]");
{ const svg = S.svg(); ok(!/NaN|undefined|null(?![a-záé])/.test(svg), "a rajzban nincs hibás szám"); const ids = new Set([...svg.matchAll(/data-p="([a-z]+)"/g)].map((m) => m[1])); for (const s of S.steps({ v: 50, i: 0 })) ok(S.cam[s.cam] && s.on.every((i) => ids.has(i)), s.id + ": a kamera és a kiemelt részek léteznek"); }
for (const lang of ["hu", "en"]) for (const v of [0, 25, 50, 100]) {
  globalThis.GFI18n.language = lang; const st = S.steps({ v, i: 0 }), txt = st.map((s) => s.kick + s.title + s.text + s.calc).join(" "), tag = lang + " " + v;
  ok(st.length === 9 && new Set(st.map((s) => s.title)).size === 9 && !/NaN|undefined|Infinity|∞|null/.test(txt), tag + ": kilenc lépés, különböző címek, nincs hibás szám"); if (lang === "hu") ok(!/(^|[^a-záéíóöőúüű])(áram|áramot|árammal)(?![a-záéíóöőúüű])/i.test(txt), tag + ": „villamos energia”, nem „áram”"); else ok(!/[őűŐŰáéíóúÁÉÍÓÚ]/.test(txt), tag + ": nincs magyar maradék");
  ok(st.every((s) => /<small>/.test(s.calc)), tag + ": minden számnál ott az eredete");
}
globalThis.GFI18n.language = "hu"; { const c = (v, id) => S.steps({ v, i: 0 }).find((s) => s.id === id).calc; ok(/163\sMW/.test(c(0, "fire")) && /36\sMW/.test(c(0, "heat")) && /22\sMW/.test(c(100, "heat")) && /80\sMW/.test(c(100, "heat")), "a kiírt értékek a mérlegből jönnek"); ok(/12,6\stonna/.test(c(50, "slag")) && /3\stonna/.test(c(50, "clean")) && /22\stonna/.test(c(50, "co")), "salak, maradék, fosszilis szén-dioxid óránként"); }

console.log("[térhatású rajz]");
require("../assets/gfiso-core.js"); require("../assets/gfiso-motion.js"); require("../assets/gfiso-kit.js"); const G = require("../assets/gfiso-wte.js");
for (const anim of [false, true]) { const s = G.scene(anim); ok(!/NaN|undefined|null/.test(s) && [1, 2, 3, 4, 5, 6, 7, 8].every((i) => s.includes('data-iso-part="' + i + '"')), "mind a nyolc elem a rajzon, hibás szám nélkül"); ok(/data-iso-route/.test(s) === anim, "áramlás csak a mozgó nézetben"); }
ok(G.parts.length === 8 && G.parts.every((p, i) => p[0] === String(i + 1) && p[1] !== p[2] && p[3].length > 40 && p[4].length > 40 && !/\d/.test(p[3] + p[4]) && !/\báram\b/i.test(p[3])), "nyolc elem, magyarul és angolul, kitalált szám nélkül");
console.log("Összesen: " + (n - bad) + " zöld, " + bad + " bukott"); process.exit(bad ? 1 : 0);
