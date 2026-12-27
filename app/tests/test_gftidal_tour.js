// Árapály-erőmű (E28b): a gép közölt névleges pontjai, víz- és energiamérleg egy teljes árapályra, a közölt éves termelés nagyságrendje; a szövegek és a két rajz.
"use strict";
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ": " + a + " ≈ " + b), within = (a, lo, hi, m) => ok(a >= lo && a <= hi, m + ": " + (+a).toFixed(3) + " a " + lo + "–" + hi + " sávban");
globalThis.GFI18n = { language: "hu" }; globalThis.GF = { esc: String, numberFormatter: (o) => ({ format: (v) => new Intl.NumberFormat("hu-HU", o).format(v) }) };
require("../assets/gftour.js"); require("../assets/gftour-tidal.js");
const T = globalThis.GFTour, D = T.TIDE, S = T.scenes.tidal, at = T.tideAt, max = (a, f) => Math.max(...a.map(f)), min = (a, f) => Math.min(...a.map(f));

console.log("[a gép közölt pontjai]");
near(D.n * D.Pu, 240, 1e-9, "24 gép, 240 MW"); { const u = T.tideUnit(5.65); near(u.P, 10, 1e-6, "névleges esésnél 10 MW"); near(u.Q, 275, 1e-6, "névleges esésnél 275 m³/s"); }
near(T.tideUnit(4).Q, 260, 1e-9, "4 méteren kb. 260 m³/s"); ok(T.tideUnit(2.99).P === 0 && T.tideUnit(-2).P === 0 && T.tideUnit(NaN).P === 0 && T.tideUnit(3).P > 0, "3 m alatt áll a gép");
near(T.tideUnit(8).P, 10, 1e-9, "a névleges esés fölött is legfeljebb 10 MW"); ok(T.tideUnit(8).Q < T.tideUnit(5.65).Q, "nagyobb eséshez kevesebb víz kell ugyanannyi teljesítményhez");
{ const u = T.tideUnit(5.65); within(u.P * 1e6 / (1025 * 9.81 * 5.65 * u.Q), 0.6, 0.93, "a visszaszámolt hatásfok lehetséges érték"); }

console.log("[egy teljes árapály]");
for (const R of [5, 6, 8.2, 10, 12, 13.5]) {
  const c = T.tideCycle(R), r = c.rows, tag = R + " m-es árapály", dt = 60; near(max(r, (x) => x.zs) - min(r, (x) => x.zs), R, 0.01, tag + ": a tenger szintje ennyit változik"); near(r.length * dt / 3600, D.T, 0.02, tag + ": egy teljes árapály");
  const out = r.reduce((s, x) => s + Math.max(0, x.Q) * dt, 0), inn = r.reduce((s, x) => s - Math.min(0, x.Q) * dt, 0); near(out / inn, 1, 0.01, tag + ": amennyi víz befolyik, annyi folyik ki"); ok(out < D.vol * 1e6, tag + ": a kifolyt víz nem több a medence hasznos térfogatánál");
  near(c.E, r.reduce((s, x) => s + x.P * dt / 3600, 0), 1e-6, tag + ": az energia a teljesítmény összege"); const work = r.reduce((s, x) => s + (x.mode === "gen" ? 1025 * 9.81 * x.Q * x.H * dt / 3.6e9 : 0), 0); within(c.E / work, 0.4, 0.93, tag + ": az energia a víz munkájának reális része");
  ok(max(r, (x) => x.P) <= 240 + 1e-9 && max(r, (x) => x.Q) <= 6700 && -min(r, (x) => x.Q) <= 9600 + 1e-9, tag + ": a teljesítmény és a vízhozam a közölt határokon belül marad"); ok(max(r, (x) => x.zb) <= max(r, (x) => x.zs) + 0.01 && min(r, (x) => x.zb) >= min(r, (x) => x.zs), tag + ": szivattyú nélkül a medence nem lépi túl a tenger szintjeit");
  ok(r.every((x) => (x.mode === "gen") === (x.P > 0) && (x.mode !== "gen" || x.H >= D.He) && (x.mode !== "fill" || (x.H < 0 && x.Q < 0)) && ((x.mode !== "hold" && x.mode !== "wait") || x.Q === 0)), tag + ": minden üzemmódban csak az történik, ami lehet");
  ok(r.find((x) => x.mode === "gen").H >= D.Hs, tag + ": legalább 4 méternél indul"); near(r[0].zb, r[r.length - 1].zb, 0.08, tag + ": a menet önmagába tér vissza");
}
{ const E = [5, 6, 8.2, 10, 12, 13.5].map((R) => T.tideCycle(R).E); ok(E.every((e, i) => !i || e > E[i - 1]), "nagyobb árapály, több energia"); within(T.tideCycle(12).E / T.tideCycle(6).E, 3.3, 4.7, "kétszer akkora árapály: csaknem négyszer annyi energia (a jól ismert négyzetes összefüggés)"); }
{ const y = T.tideCycle(8.2).E * 8766 / D.T / 1000; within(y / D.year, 0.8, 1.05, "éves összegre átszámolva a közölt termelés közelében, szivattyúzás nélkül kicsit alatta: " + y.toFixed(0) + " GWh"); }
{ let v = 0; for (let i = 0; i < 1350; i++) v += T.tideArea((i + 0.5) / 100) / 100; near(T.tideArea(D.top) / 1e6, 22, 1e-6, "a telt medence felülete 22 km²"); near(v / 1e6, 184, 0.1, "a medence térfogata 184 millió m³"); ok(T.tideArea(0) > 0 && T.tideArea(5) > T.tideArea(2), "lejjebb kisebb a medence, de sosem fogy el"); }
ok(at(-3).t === 0 && at(null).t === 0 && at(99).t <= D.T && at("4.5").mode === "gen", "a tartományon kívüli érték a szélére kerül");
ok(at(1).mode === "hold" && at(4.5).mode === "gen" && at(7.5).mode === "wait" && at(10.5).mode === "fill", "a menet sorrendje: várakozás, termelés, várakozás, töltés");
within(24 * 60 - 2 * D.T * 60, -52, -48, "két dagály kb. 50 perccel hosszabb egy napnál");

console.log("[a rajz és a szövegek]");
{ const svg = S.svg(); ok(!/NaN|undefined|null(?![a-záé])/.test(svg), "a rajzban nincs hibás szám"); const ids = new Set([...svg.matchAll(/data-p="([a-z]+)"/g)].map((m) => m[1])); for (const s of S.steps({ v: 4.5, i: 0 })) ok(S.cam[s.cam] && s.on.every((i) => ids.has(i)), s.id + ": a kamera és a kiemelt részek léteznek"); for (const s of S.steps({ v: 4.5, i: 0 })) ok(s.set == null || (s.set >= S.param.min && s.set <= S.param.max), s.id + ": a beállított idő a csúszkán van");
  for (const k in S.cam) near(S.cam[k][2] / S.cam[k][3], 1.6129, 0.006, k + ": a kamera képaránya"); }
for (const lang of ["hu", "en"]) for (const v of [0, 2, 4.5, 7.5, 10.5, 12.4]) {
  globalThis.GFI18n.language = lang; const st = S.steps({ v, i: 0 }), txt = st.map((s) => s.kick + s.title + s.text + s.calc).join(" ") + S.insets[0].html({ v }) + S.src() + S.aria(), tag = lang + " " + v;
  ok(st.length === 9 && new Set(st.map((s) => s.title)).size === 9 && !/NaN|undefined|Infinity|∞|null|−\d/.test(txt), tag + ": kilenc lépés, különböző címek, nincs hibás vagy negatív szám"); if (lang === "hu") ok(!/(^|[^a-záéíóöőúüű])(áram|áramot|árammal)(?![a-záéíóöőúüű])/i.test(txt) && !/szökőár/i.test(txt), tag + ": „villamos energia”, nem „áram”; és nem szökőár"); else ok(!/[őűŐŰáéíóúÁÉÍÓÚ]/.test(txt), tag + ": nincs magyar szó az angol szövegben");
  ok(st.every((s) => /<small>/.test(s.calc)), tag + ": minden számnál ott az eredete");
}
globalThis.GFI18n.language = "hu"; { const c = (v, id) => S.steps({ v, i: 0 }).find((s) => s.id === id).calc; ok(/202\sMW/.test(c(4.5, "all")) && /<b>0\sMW/.test(c(10.5, "all")) && /telik/.test(c(10.5, "all")) && /m³<\/b> víz ömlik be/.test(c(10.5, "fill")) && /24\s%/.test(c(4.5, "why")), "a kiírt értékek a számításból jönnek"); }
{ const H = 5, up = 0.5; ok(H / up === 10, "fél méterre emelve, 5 méterről leengedve tízszeres energia"); }

console.log("[térhatású rajz]");
require("../assets/gfiso-core.js"); require("../assets/gfiso-motion.js"); require("../assets/gfiso-kit.js"); const G = require("../assets/gfiso-tidal.js");
for (const anim of [false, true]) { const s = G.scene(anim); ok(!/NaN|undefined|null/.test(s) && [1, 2, 3, 4, 5, 6, 7, 8].every((i) => s.includes('data-iso-part="' + i + '"')), "mind a nyolc elem a rajzon, hibás szám nélkül"); ok(/data-iso-route/.test(s) === anim, "áramlás csak a mozgó nézetben"); }
ok(G.parts.length === 8 && G.parts.every((p, i) => p[0] === String(i + 1) && p[1] !== p[2] && p[3].length > 40 && p[4].length > 40 && !/\d/.test(p[3] + p[4]) && !/\báram\b/i.test(p[3])), "nyolc elem, magyarul és angolul, kitalált szám nélkül");
{ globalThis.GFI18n.language = "hu"; const c = (v) => T.scenes.tidal.steps({ v, i: 4 })[4].calc; ok(/gép áll/.test(c(0)) && /gép áll/.test(c(12.4)) && /MW/.test(c(4.5)) && !/áll:/.test(c(4.5)), "nulla teljesítménynél a szöveg kimondja, hogy a gép áll"); }
console.log("Összesen: " + (n - bad) + " zöld, " + bad + " bukott"); process.exit(bad ? 1 : 0);
