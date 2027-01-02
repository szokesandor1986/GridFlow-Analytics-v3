// Hálózatkövető és hálózatképző inverter (E28q): gyenge hálózat, ütemugrás, válaszidők; a szövegek és a két rajz.
"use strict";
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ": " + a + " ≈ " + b);
globalThis.GFI18n = { language: "hu" }; globalThis.GF = { esc: String, numberFormatter: (o) => ({ format: (v) => new Intl.NumberFormat("hu-HU", o).format(v) }) };
require("../assets/gftour.js"); require("../assets/gftour-inv.js");
const T = globalThis.GFTour, D = T.INV, S = T.scenes.inv, at = T.invPhysics;

console.log("[a követő és a hálózatképző modellje]");
for (let s = 2; s <= 10; s++) { const p = at(s); near(p.u * p.cur, 1, 1e-9, s + ": a követő teljes teljesítményt ad"); near(p.u * p.u + (p.cur / s) ** 2, 1, 1e-9, s + ": a feszültségek háromszöge zárul"); near(s * Math.sin(p.ang * Math.PI / 180), p.frm, 1e-9, s + ": a hálózatképző teljesítménye a szögéből"); ok(p.ang <= D.ang, s + ": a szög a megengedetten belül"); }
near(at(2).u, Math.SQRT1_2, 1e-9, "a határon 71 % a feszültség"); near(at(3).u, 0.934, 0.001, "3-szoros hálózaton 93 %"); near(at(8).u, 0.992, 0.001, "8-szoros hálózaton 99 %");
for (const s of [0, 1, 1.9]) ok(at(s).cur === 0 && at(s).off, s + ": kétszeres hálózat alatt a követőnek nincs megoldása");
for (let s = 0; s <= 10; s++) ok(at(s).off === (s <= 2), s + ": a követő a szabvány „nagyon gyenge” határán áll le");
near(at(1).frm, Math.SQRT1_2, 1e-9, "1-szeres hálózaton a hálózatképző 71 %-ot ad"); ok(at(0).gone && at(0).frm === D.loc && at(0).fol === 0, "kiesett hálózatnál a hálózatképző a környéket látja el");
{ let q = null; for (let s = 2; s <= 10; s += 0.5) { const p = at(s); if (q) ok(p.u > q.u && p.ang < q.ang, s + ": erősebb hálózaton nagyobb a feszültség, kisebb a szög"); q = p; } }
ok(at(-3).gone && at(99).s === 10 && at("x").s === 8, "a tartományon kívüli érték a szélére kerül");

console.log("[ütemugrás és idők]");
near(D.deg * 1000, 55.6, 0.05, "egy fok 50 hertznél, milliomod másodperc"); near(D.jump * D.deg, 2.22, 0.01, "a rajzolt ugrás ideje"); near(D.dc / D.gfm, 200, 1e-9, "a két válaszidő aránya");
for (const w of ["grid", "fol", "frm"]) ok(T.invPhase(w, -1) === 0, w + ": az ugrás előtt mind együtt jár"); ok(T.invPhase("grid", 0) === D.jump && T.invPhase("fol", 0) === 0 && T.invPhase("frm", 0) === 0, "az ugrás pillanatában csak a hálózat vált");
for (const ms of [5, 20, 50]) ok(T.invPhase("frm", ms) < T.invPhase("fol", ms) && T.invPhase("fol", ms) < D.jump, ms + " ms: a követő hamarabb veszi át az új ütemet, a hálózatképző tartja a régit"); ok(T.invPhase("fol", 50) > 0.98 * D.jump && T.invPhase("frm", 50) < 0.15 * D.jump, "50 ms után a követő már az új ütemen jár");

console.log("[a rajz és a szövegek]");
{ const svg = S.svg(); ok(!/NaN|undefined|null(?![a-záé])/.test(svg), "a rajzban nincs hibás szám"); const ids = new Set([...svg.matchAll(/data-p="([a-z0-9]+)"/g)].map((m) => m[1])), clips = [...svg.matchAll(/clipPath id="([^"]+)"/g)].map((m) => m[1]);
  ok(clips.length === 3 && new Set(clips).size === 3 && clips.every((c) => svg.includes("url(#" + c + ")")), "a három képernyő kivágása külön azonosítót kap");
  for (const s of S.steps({ v: 8, i: 0 })) { ok(S.cam[s.cam] && s.on.every((i) => ids.has(i)), s.id + ": a kamera és a kiemelt részek léteznek"); ok(s.set >= S.param.min && s.set <= S.param.max, s.id + ": a beállított érték a csúszkán belül van"); }
  for (const id of ["fw", "fg", "f0", "g0", "gx", "gw", "ef", "ec", "ed", "lf", "lc"]) ok(svg.split('data-k="' + id + '"').length === 2, id + ": az állapottól függő rész egyszer van a rajzon");
  for (const k in S.cam) near(S.cam[k][2] / S.cam[k][3], 1.6129, 0.006, k + ": a kamera képaránya"); }
for (const lang of ["hu", "en"]) for (const v of [0, 1, 2, 3, 8, 10]) {
  globalThis.GFI18n.language = lang; const st = S.steps({ v, i: 0 }), txt = st.map((s) => s.kick + s.title + s.text + s.calc).join(" ") + S.src() + S.aria() + S.param.fmt(v), tag = lang + " " + v;
  ok(st.length === 9 && new Set(st.map((s) => s.title)).size === 9 && !/NaN|undefined|Infinity|∞|null(?![aá])/.test(txt), tag + ": kilenc lépés, különböző címek, nincs hibás szám");
  if (lang === "hu") ok(!/(^|[^a-záéíóöőúüű])(áram|áramot|árammal)(?![a-záéíóöőúüű])/i.test(txt), tag + ": „villamos energia”, nem „áram”"); else ok(!/[őűŐŰáíóúÁÉÍÓÚöÖ]/.test(txt), tag + ": nincs magyar maradék");
  ok(st.every((s) => /<small>/.test(s.calc)), tag + ": minden számnál ott az eredete"); ok([0, 1, 2, 4].every((i) => (v <= 2) === /<b>áll<\/b>|stands still/.test(st[i].calc)), tag + ": a szöveg az állapoté");
}
globalThis.GFI18n.language = "hu"; { const c = (v, id) => { const s = S.steps({ v, i: 0 }).find((x) => x.id === id); return (s.text + s.calc).replace(/\s/g, " "); }; ok(/mindkettő/.test(c(8, "all")) && /99 %/.test(c(8, "fol")) && /100 %-át/.test(c(8, "frm")) && /30 %-át/.test(c(0, "frm")) && /2,2 ezredmásodperc/.test(c(8, "jmp")) && /71 %-át/.test(c(1, "weak")) && /93 %/.test(c(3, "weak")) && /környéket/.test(c(0, "weak")) && /200-szoros/.test(c(8, "tim")) && /1,2–1,5/.test(c(8, "lim")) && /75 %/.test(c(8, "irl")) && /95 %/.test(c(8, "irl")) && /390 MW/.test(c(8, "now")), "a dokumentált számok állnak a lépésekben"); ok(/modellből/.test(c(8, "fol")) && /szemléltetések/.test(c(8, "jmp")) && /Feltevés/.test(c(8, "weak")) && /tervezet/.test(c(8, "now")) && /kísérleti/.test(c(8, "now")), "a feltevések és a korlátok ki vannak mondva"); }

console.log("[térhatású rajz]");
require("../assets/gfiso-core.js"); require("../assets/gfiso-motion.js"); const G = require("../assets/gfiso-inv.js");
for (const anim of [false, true]) { const s = G.scene(anim); ok(!/NaN|undefined|null/.test(s) && [1, 2, 3, 4, 5, 6, 7].every((i) => s.includes('data-iso-part="' + i + '"')), "mind a hét elem a rajzon, hibás szám nélkül"); ok(/data-iso-route/.test(s) === anim, "áramlás csak a mozgó nézetben"); }
ok(G.parts.length === 7 && G.parts.every((p, i) => p[0] === String(i + 1) && p[1] !== p[2] && p[3].length > 40 && p[4].length > 40 && !/\d/.test(p[3] + p[4]) && !/\báram\b/i.test(p[3])), "hét elem, magyarul és angolul, kitalált szám nélkül");
console.log(n + " ellenőrzés, " + bad + " hiba"); process.exit(bad ? 1 : 0);
