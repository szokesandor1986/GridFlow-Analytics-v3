// Napkövető, kétoldalas napelem (E19a): a tábla szöge, a visszabillenés, a hátoldali fény és az éves többlet független számításhoz és a közölt sávokhoz mérve; a rajzok.
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ": " + a + " ≈ " + b);
globalThis.GFI18n = { language: "hu" }; globalThis.GF = { esc: String, numberFormatter: (o) => ({ format: (v) => new Intl.NumberFormat("hu-HU", o).format(v) }) };
require("../assets/gftour.js"); require("../assets/gftour-solar.js"); require("../assets/gftour-csp.js"); require("../assets/gftour-solartrack.js");
const T = globalThis.GFTour, K = T.TRACK, S = T.scenes.solartrack, R = Math.PI / 180, hours = Array.from({ length: 97 }, (_, i) => i / 4);

console.log("[a tábla szöge]");
near(T.trackAt(12, "jun").el, 90 - 37.2 + 23.45, 0.1, "júniusi délben a Nap magassága"); near(T.trackAt(12, "dec").el, 90 - 37.2 - 23.45, 0.1, "decemberi délben a Nap magassága");
for (const v of ["jun", "dec"]) for (const h of hours) {
  const p = T.trackAt(h, v), q = T.trackAt(24 - h, v), c = T.CSP.sun(h, K.DAYS[v]), tag = v + " " + h; near(p.el, c.el, 1e-9, tag + ": ugyanaz a napállás, mint a naphőerőműnél"); near(p.dni, c.dni, 1e-6, tag + ": ugyanaz a sugárzás");
  near(p.a, -q.a, 1e-6, tag + ": délelőtt és délután tükörképe"); ok(Math.abs(p.a) <= 60 && (p.night ? p.a === 0 && p.pt === 0 && p.pb === 0 && p.pf === 0 : h === 12 ? Math.abs(p.a) < 1e-9 : (p.a > 0) === (h > 12)), tag + ": reggel kelet, este nyugat felé, éjjel vízszintes és nem termel");
  if (!p.night) { // a sorok távolsága és szélessége a fényre merőlegesen mérve: a szomszéd épp nem kap árnyékot
    const gap = K.PITCH * Math.cos(p.theta * R), wide = K.W * Math.cos((p.theta - p.a) * R); if (p.back && Math.abs(p.a) < 60) near(gap, wide, 1e-6, tag + ": visszabillenve az árnyék széle épp a következő sor szélén van"); else ok(gap >= wide - 1e-9, tag + ": nincs árnyék a szomszédon");
    ok(p.back === (K.PITCH * Math.cos(p.theta * R) < K.W), tag + ": csak akkor billen vissza, ha különben árnyékolna");
  }
}
ok(T.trackAt(6, "jun").back && !T.trackAt(9, "jun").back && T.trackAt(8.5, "dec").back, "reggel visszabillen, délelőtt már nem");

console.log("[besugárzás és teljesítmény]");
{ const p = T.trackAt(12, "jun"), s = Math.sin(p.el * R); near(p.front, p.dni * s + 0.1 * p.dni, 1e-6, "délben a vízszintes tábla a vízszintes felületre jutó fényt kapja"); }
for (const h of [7, 9, 12, 16]) for (const v of ["jun", "dec"]) { const p = T.trackAt(h, v); if (!p.night && p.fix > 25 && p.front > 25) { near(p.pf, T.solarPhysics(p.fix).ac, 1e-6, "ugyanaz a modul és inverter, mint a naperőmű-jelenetben, rögzített " + v + h); near(p.pt, T.solarPhysics(p.front).ac, 1e-6, "napkövető " + v + h); } }
{ // rögzített tábla: a napvektor és a tábla normálisa közti szögből
  const h = 10, d = 23.45 * Math.sin(2 * Math.PI * 456 / 365) * R, f = 37.2 * R, w = -30 * R, p = T.trackAt(h, "jun"), beta = 30 * R; // cos θ = sin δ sin(φ−β) + cos δ cos(φ−β) cos ω
  const cos = Math.sin(d) * Math.sin(f - beta) + Math.cos(d) * Math.cos(f - beta) * Math.cos(w); near((p.fix - 0.1 * p.dni * (1 + Math.cos(beta)) / 2 - 0.2 * (p.dni * Math.sin(p.el * R) + 0.1 * p.dni) * (1 - Math.cos(beta)) / 2) / p.dni, cos, 1e-6, "a rögzített tábla beesési szöge a tankönyvi képlettel"); }
{ // hátoldal délben, vízszintes tábláknál: a talaj mentén integrálva (a szomszédok a tábla síkjában vannak, nem takarnak)
  const s = K.sun(12, 172), dhi = 0.1 * s.dni; let sum = 0; for (const u0 of [-0.4, -0.2, 0, 0.2, 0.4]) for (let x = -60; x < 60; x += 0.01) { const m = Math.round(x / K.PITCH), lit = Math.abs(x - m * K.PITCH) > K.W / 2 ? 1 : 0, r2 = (x - u0 * K.W) ** 2 + K.H ** 2; sum += (s.dni * s.up * lit + dhi * (1 - K.GCR)) * K.H * K.H / (2 * r2 ** 1.5) * 0.01 / 5; }
  const r = K.rear(s, 0); near(r.g, sum, 0.03 * sum, "a hátoldal fénye délben, másik módszerrel"); near(r.sky, 0, 1e-9, "a vízszintes tábla hátoldala nem lát eget"); }
for (const v of ["jun", "dec"]) for (const h of hours) { const p = T.trackAt(h, v), w = T.trackAt(h, v, 0.82); ok(p.rear >= 0 && p.rear <= 0.2 * (p.dni * p.up + 0.1 * p.dni) + 0.1 * p.dni + 1e-9 && w.rear >= p.rear, v + " " + h + ": a hátoldal kevesebbet kap, mint a talajra jutó fény visszavert része és az égbolt; hó fölött többet"); }

console.log("[napi és éves termelés]");
for (const v of ["jun", "dec"]) { const d = T.trackDay(v); ok(T.trackDay(v) === d, "egy nap egyszer számolódik"); near(d.fix, d.slice(0, 96).reduce((s, x) => s + x.pf / 4, 0), 1e-9, "napi összeg"); ok(d.bif > d.trk && Math.max(...d.map((x) => x.pb)) < 5, "a kétoldalas többet ad, a névleges alatt"); }
ok(T.trackDay("jun").trk > 1.3 * T.trackDay("jun").fix && T.trackDay("dec").trk < T.trackDay("dec").fix, "nyáron sokkal több, télen derült napon kevesebb");
for (const v of ["jun", "dec"]) for (const [k, r] of Object.entries(K.SOIL)) { const d = T.trackDay(v, r), g = 100 * (d.bif / d.trk - 1); ok(g > 3.9 && g < 15, v + " " + k + ": a kétoldalas többlet a közölt 4–15 % sávban: " + g.toFixed(1)); }
{ let f = 0, t = 0, b = 0; for (let d = 5; d < 366; d += 10) { K.DAYS.x = d; for (let h = 0; h < 24; h += 0.5) { const p = T.trackAt(h, "x"); f += p.pf; t += p.pt; b += p.pb; } } delete K.DAYS.x;
  const g = 100 * (t / f - 1), q = 100 * (b / t - 1); ok(g > 15 && g < 25, "a követés éves többlete a közölt 15–25 % sávban: " + g.toFixed(1)); ok(q > 3.9 && q < 15, "a kétoldalas modulé a közölt 4–15 % sávban: " + q.toFixed(1)); }

console.log("[a rajz és a szövegek]");
{ const svg = S.svg(); ok(!/NaN|undefined|null(?![a-záé])/.test(svg), "a rajzban nincs hibás szám"); for (const c of Object.values(S.cam)) near(c[2] / c[3], 1000 / 620, 0.01, "kameraarány"); near(92 / 263, K.GCR, 0.001, "a rajz arányos: táblaszélesség / sorköz"); }
for (const lang of ["hu", "en"]) for (const v of ["jun", "dec"]) for (const h of [0, 3, 6, 8.5, 9, 12, 15, 18, 24]) { globalThis.GFI18n.language = lang; const st = S.steps({ v: h, variant: v, i: 0 }); ok(st.length === 7 && st.every((x) => x.title && x.text && x.calc && !/NaN|undefined/.test(x.title + x.text + x.calc)), lang + " " + v + " " + h + ": hét teljes lépés"); }
globalThis.GFI18n.language = "hu"; { const at = (h, v, i) => S.steps({ v: h, variant: v, i: 0 })[i].calc;
  ok(/látóhatár alatt/.test(at(2, "jun", 0)) && /kelet felé/.test(at(9, "jun", 0)) && /nyugat felé/.test(at(15, "jun", 0)) && /vízszintes/.test(at(12, "jun", 0)), "irányok"); ok(/mégis csak/.test(at(6, "jun", 3)) && /nem kell visszabillenni/.test(at(10, "jun", 3)), "visszabillenés szövege");
  ok(/\+42 %/.test(at(12, "jun", 6)) && /−18 %/.test(at(12, "dec", 6)), "a napi összevetés mindkét évszakban"); }

console.log("[térhatású rajz]");
require("../assets/gfiso-core.js"); const M = require("../assets/gfiso-motion.js"), G = require("../assets/gfiso-solar.js"); ok(!!M, "mozgáskészlet");
for (const set of ["fix", "track"]) for (const anim of [false, true]) { const s = G.scene(anim, set); ok(!/NaN|undefined|null/.test(s) && [1, 2, 3, 4, 5, 6].every((i) => s.includes('data-iso-part="' + i + '"')), set + ": mind a hat rész megvan"); }
{ const q = [0, 0.25, 0.5, 0.75, 1].map((u) => G.trackTables(u)); ok(new Set(q).size === 5 && q.every((s) => (s.match(/<polygon/g) || []).length === G.TX.length * 2), "a táblák a napszakkal együtt billennek"); }
ok(G.scene(false) === G.scene(false, "fix") && G.scene(false) !== G.scene(false, "track") && G.partsTrack[1][1] !== G.parts[1][1] && G.partsTrack.every((p) => !/\d/.test(p[3] + p[4])), "az alap a rögzített; a követőnek saját tartója van, kitalált szám nélkül");
console.log("Összesen: " + (n - bad) + " zöld, " + bad + " bukott"); process.exit(bad ? 1 : 0);
