// Kis moduláris reaktor (E28n), tervezett típus: maradékhő, elforrt víz, ár, méret; a szövegek és a két rajz.
"use strict";
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ": " + a + " ≈ " + b);
globalThis.GFI18n = { language: "hu" }; globalThis.GF = { esc: String, numberFormatter: (o) => ({ format: (v) => new Intl.NumberFormat("hu-HU", o).format(v) }) };
require("../assets/gftour.js"); require("../assets/gftour-smr.js");
const T = globalThis.GFTour, D = T.SMR, S = T.scenes.smr, at = T.smrPhysics;

console.log("[maradékhő, víz, ár]");
near(T.smrDecay(1), 0.06, 0.001, "a leálláskor hat százalék"); near(T.smrDecay(3600), 0.0101, 0.0002, "egy óra múlva egy százalék"); near(D.d1, 3.86, 0.02, "egy nap múlva, MW"); ok(T.smrDecay(86400) < 0.005, "egy nap múlva kevesebb, mint fél százalék"); near(D.Q * T.smrDecay(7 * 86400), 2.07, 0.02, "hét nap múlva, MW");
{ let prev = 1; for (let h = 0; h <= 168; h += 6) { const d = T.smrDecay(h * 3600); ok(d > 0 && d < prev, h + " óra: a maradékhő csökken"); prev = d; } }
{ // az összeg egyezik a görbe alatti terület lépésenkénti összegével
  let sum = 0, N = 200000, tm = 7 * 86400; for (let i = 0; i < N; i++) { const a = tm * Math.pow(i / N, 4), b = tm * Math.pow((i + 1) / N, 4); if (a < 1) continue; sum += (b - a) * (T.smrDecay(a) + T.smrDecay(b)) / 2; } near(T.smrHeat(tm) / sum, 1, 0.002, "a képlet összege a görbe alatti terület"); }
near(D.W, 708, 1, "hét nap alatt elforrt víz, m³"); near(D.W * 1000 * (D.dh + D.hv), D.Q * T.smrHeat(7 * 86400), 1e-3, "a víz éppen a maradékhőt viszi el"); near(D.one, 7.7, 1e-9, "az első blokk közös létesítményekkel"); near(D.next, 4.4, 1e-9, "a következők darabja"); near(D.one + 3 * D.next, D.all, 1e-9, "a négy blokk együtt"); near(D.epr / D.P, 5.3, 0.05, "egy nagy blokk ötnek felel meg"); near(D.twh, 2.37, 0.01, "évi termelés, TWh"); near(D.hu / D.twh, 20, 0.2, "a magyar fogyasztás huszada");
{ let prev = -1; for (let v = 0; v <= 100; v += 5) { const p = at(v); near(p.el + p.waste, p.th, 1e-9, v + " %: a hőmérleg zárt"); near(p.el / (p.th || 1), v ? D.P / D.Q : 0, 1e-9, v + " %: állandó hatásfok"); near(p.circ ** 3, p.q, 1e-9, v + " %: a keringés a köbgyökkel megy"); ok(p.el > prev && p.off === (v === 0), v + " %: állapot"); prev = p.el; } }
ok(at(-5).q === 0 && at(999).q === 1 && at("x").q === 1, "a tartományon kívüli érték a szélére kerül"); ok(T.smrPlans.length === 5 && T.smrPlans.every((r) => r[1] >= 1 && r[1] <= 3) && T.smrPlans[4][1] === 1, "egy terv sem működő erőmű; Magyarország a szándéknál tart");

console.log("[a rajz és a szövegek]");
{ const svg = S.svg(); ok(!/NaN|undefined|null(?![a-záé])/.test(svg), "a rajzban nincs hibás szám"); const ids = new Set([...svg.matchAll(/data-p="([a-z0-9]+)"/g)].map((m) => m[1]));
  for (const s of S.steps({ v: 100, i: 0 })) { ok(S.cam[s.cam] && s.on.every((i) => ids.has(i)), s.id + ": a kamera és a kiemelt részek léteznek"); ok(s.set >= S.param.min && s.set <= S.param.max, s.id + ": a beállított érték a csúszkán belül van"); ok(!s.inset || S.insets.some((x) => x.id === s.inset), s.id + ": a kis ábra létezik"); }
  for (const k in S.cam) near(S.cam[k][2] / S.cam[k][3], 1.6129, 0.006, k + ": a kamera képaránya"); }
for (const lang of ["hu", "en"]) for (const v of [0, 5, 60, 100]) {
  globalThis.GFI18n.language = lang; const st = S.steps({ v, i: 0 }), txt = st.map((s) => s.kick + s.title + s.text + s.calc).join(" ") + S.src() + S.aria() + S.param.fmt(v) + S.insets.map((x) => x.html({ v })).join(" "), tag = lang + " " + v;
  ok(st.length === 9 && new Set(st.map((s) => s.title)).size === 9 && !/NaN|undefined|Infinity|∞|null(?![aá])/.test(txt), tag + ": kilenc lépés, különböző címek, nincs hibás szám");
  if (lang === "hu") ok(!/(^|[^a-záéíóöőúüű])(áram|áramot|árammal)(?![a-záéíóöőúüű])/i.test(txt), tag + ": „villamos energia”, nem „áram”"); else ok(!/[őűŐŰáíóúÁÉÍÓÚ]/.test(txt), tag + ": nincs magyar maradék");
  ok(st.every((s) => /<small>/.test(s.calc)), tag + ": minden számnál ott az eredete"); ok([0, 1, 2, 4].every((i) => (v === 0) === /<b>áll<\/b>|stands still/.test(st[i].calc)), tag + ": a szöveg az állapoté");
  ok(/terv/i.test(st[0].text) || /plan/i.test(st[0].text), tag + ": az első lépés kimondja, hogy terv"); ok(/tervezett típus|planned type/.test(S.src()), tag + ": a rajz alatt is ott van, hogy tervezett");
}
globalThis.GFI18n.language = "hu"; { const c = (v, id) => { const s = S.steps({ v, i: 0 }).find((x) => x.id === id); return (s.text + s.calc).replace(/\s/g, " "); }; ok(/300 MW/.test(c(100, "all")) && /79 %/.test(c(50, "ves")) && /435 MW/.test(c(50, "tur")) && /150 MW/.test(c(50, "tur")) && /34 %/.test(c(100, "tur")) && /2,4 TWh/.test(c(100, "sha")) && /3,9 MW/.test(c(0, "cool")) && /700 m³/.test(c(0, "dec")) && /1,7/.test(c(100, "size")) && /7,7 milliárd/.test(c(100, "cost")) && /4,4 milliárd/.test(c(100, "cost")), "a dokumentált számok állnak a lépésekben"); ok(/feltevés/.test(c(100, "sha")) && /becslés/.test(c(100, "ves")) && /saját számítás/.test(c(0, "dec")) && /közelítő képlet/.test(c(0, "cool")), "a feltevések és a saját számítások jelölve vannak"); }

console.log("[térhatású rajz]");
require("../assets/gfiso-core.js"); require("../assets/gfiso-motion.js"); require("../assets/gfiso-kit.js"); const G = require("../assets/gfiso-smr.js");
for (const anim of [false, true]) { const s = G.scene(anim); ok(!/NaN|undefined|null/.test(s) && [1, 2, 3, 4, 5, 6, 7].every((i) => s.includes('data-iso-part="' + i + '"')), "mind a hét elem a rajzon, hibás szám nélkül"); ok(/data-iso-route/.test(s) === anim, "áramlás csak a mozgó nézetben"); }
ok(G.parts.length === 7 && G.parts.every((p, i) => p[0] === String(i + 1) && p[1] !== p[2] && p[3].length > 40 && p[4].length > 40 && !/\d/.test(p[3] + p[4]) && !/\báram\b/i.test(p[3])), "hét elem, magyarul és angolul, kitalált szám nélkül");
console.log(n + " ellenőrzés, " + bad + " hiba"); process.exit(bad ? 1 : 0);
