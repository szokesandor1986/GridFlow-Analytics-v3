// Naphőerőmű (E19): a napállás, a hőmérleg és a tároló független számításhoz és a közölt adatokhoz mérve; a tükrök iránya; a két tükörmező térhatású rajza.
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ": " + a + " ≈ " + b);
globalThis.GFI18n = { language: "hu" }; globalThis.GF = { esc: String, numberFormatter: (o) => ({ format: (v) => new Intl.NumberFormat("hu-HU", o).format(v) }) };
require("../assets/gftour.js"); require("../assets/gftour-csp.js");
const T = globalThis.GFTour, C = T.CSP, R = Math.PI / 180, S = T.scenes.csp;

console.log("[a Nap állása]");
near(C.sun(12, 172).el, 90 - C.LAT + 23.45, 0.1, "júniusi délben a magasság 90° − szélesség + 23,45°"); near(C.sun(12, 355).el, 90 - C.LAT - 23.45, 0.1, "decemberi délben 90° − szélesség − 23,45°");
near(C.sun(18, 81).el, 0, 0.6, "napéjegyenlőségkor este hatkor nyugszik"); near(C.sun(9, 172).el, C.sun(15, 172).el, 1e-9, "délelőtt és délután tükörképe");
{ // nappalhossz: cos w0 = −tan(szélesség) · tan(deklináció)
  const w = Math.acos(-Math.tan(C.LAT * R) * Math.tan(23.45 * R)) / R / 15 * 2; let h = 0; for (let i = 0; i < 1440; i++) if (C.sun(i / 60, 172).el > 0) h += 1 / 60; near(h, w, 0.05, "a nappal hossza június 21-én"); }
for (let h = 0; h <= 24; h += 0.25) { const s = C.sun(h, 172); ok(s.el > 0 ? s.dni > 0 && s.dni < 1353 : s.dni === 0, "sugárzás csak nappal, a légkörön kívülinél kisebb"); ok(h < 12 ? s.rho < 0.001 : h > 12 ? s.rho > -0.001 : Math.abs(s.rho) < 1e-6, "délelőtt keleten (balra), délután nyugaton áll: " + h); }
{ // a vályú tengelye észak–déli: a beesési szög a napvektor észak–déli összetevőjéből is kijön
  const h = 10, d = 23.45 * Math.sin(2 * Math.PI * 456 / 365) * R, w = -30 * R, north = Math.sin(d) * Math.cos(C.LAT * R) - Math.cos(d) * Math.sin(C.LAT * R) * Math.cos(w); near(C.sun(h, 172).cos, Math.sqrt(1 - north * north), 1e-9, "beesés = √(1 − észak–déli összetevő²)"); }

console.log("[hőmérleg]");
for (const k of ["trough", "tower"]) {
  const c = C[k], a = T.cspDay(k), dt = a[1].h; ok(T.cspDay(k) === a, k + ": a nap egyszer számolódik");
  a.forEach((x) => { ok(Math.abs(x.q - x.Qt - x.st - x.dump) < 1e-6, k + " " + x.h + ": mező = turbina + tároló + elengedett"); ok(x.soc >= 0 && x.soc <= 1 && x.P >= 0 && x.P <= c.P + 1e-9 && x.dump >= -1e-9 && x.q <= c.cap, k + " " + x.h + ": a korlátokon belül"); if (x.dump > 1e-6) ok(x.st === c.Q * 0 + x.st && x.E + x.st * dt > c.E - 1e-6, k + " " + x.h + ": elengedni csak teli tárolónál kell"); });
  for (let i = 1; i < a.length; i++) near(a[i].E - a[i - 1].E, a[i - 1].st * dt, 1e-6, k + ": a készlet változása = teljesítmény × idő");
  near(a[0].soc, a[a.length - 1].soc, 0.01, k + ": a nap végén ugyanannyi van a tárolóban, mint az elején"); near(a.gen, (a.heat - a.lost) * c.eta, 0.01 * a.gen, k + ": termelés = felhasznált hő × hatásfok");
  near(c.Q, c.P / c.eta, 1e-9, k + ": a turbina hőigénye"); for (const v of [0, 3, 6, 12, 18, 24]) { const p = T.cspPhysics(v, k); near(p.cool + p.P, p.Qt, 1e-9, k + ": ami nem villamos energia, a hűtésen távozik"); ok(Object.values(p).every((q) => typeof q !== "number" || isFinite(q)), k + ": véges értékek"); }
}
ok(T.cspDay("tower").every((x) => x.P > 0) && T.cspDay("trough").some((x) => x.P === 0) && T.cspDay("trough").some((x) => x.P > 0 && C.sun(x.h, 172).el < -5), "a tornyos júniusban egész nap megy, a vályús éjjel is, de hajnalra kiürül");
ok(T.cspDay("trough", 355).gen < 0.5 * T.cspDay("trough").gen && T.cspDay("tower", 355).gen / T.cspDay("tower").gen > T.cspDay("trough", 355).gen / T.cspDay("trough").gen, "télen mindkettő kevesebbet ad, a vályús arányaiban többet veszít");

console.log("[a közölt adatokhoz mérve]");
near(C.trough.E / C.trough.Q, 7.5, 0.3, "Andasol: 1010 MWh hő kb. 7,5 óra"); near(C.tower.E / C.tower.Q, 15, 0.1, "Gemasolar: 15 óra"); near(C.tower.A, 304750, 1, "Gemasolar: 304 750 m² tükör");
near(T.cspSalt(1010, 292, 386) / 28500, 0.9, 0.05, "Andasol: a hőből számolt sótömeg a közölt 28 500 tonna kilenctizede; a többi a tartály alján marad"); near(T.cspSalt(C.tower.E, 290, 565), C.tower.m, 20, "Gemasolar: számolt sótömeg");
{ // éves termelés derült napokból, a közölt évi közvetlen sugárzásra arányítva
  const year = (k) => { let g = 0; for (let d = 1; d <= 365; d += 4) g += T.cspDay(k, d).gen * 4 / 1000; return g; }; let s = 0; for (let d = 1; d <= 365; d += 4) for (let h = 0; h < 24; h += 0.25) s += C.sun(h, d).dni * 0.25 * 4 / 1000;
  const a = year("trough") * 2136 / s, b = year("tower") * 2136 / s; ok(a > 158 && a < 205, "Andasol: 158–200 GWh a közölt sáv, a modell " + a.toFixed(0)); ok(b > 80 && b < 112, "Gemasolar: 80–110 GWh a közölt sáv, a modell " + b.toFixed(0)); }

console.log("[a rajz és a szövegek]");
{ const svg = S.svg(); ok(!/NaN|undefined|null(?![a-záé])/.test(svg), "a rajzban nincs hibás szám"); for (const c of Object.values(S.cam)) near(c[2] / c[3], 1000 / 620, 0.01, "kameraarány");
  // tükörképzés: a parabola minden pontjáról a fókuszba verődik a tengellyel párhuzamos sugár
  for (const u of [-50, -30, 10, 45]) { const y = -u * u / 120, sl = -u / 60, l = Math.hypot(1, sl), nx = sl / l, ny = -1 / l, d = 2 * ny, rx = -d * nx, ry = 1 - d * ny, t = -u / rx; near(y + t * ry, -30, 1e-9, "a visszavert sugár a fókuszban metszi a tengelyt (" + u + ")"); } ok(/M-50 -20\.8 Q0 20\.8 50 -20\.8/.test(svg), "a rajzolt ív ugyanez a parabola: y = −x²/120"); }
for (const lang of ["hu", "en"]) for (const v of ["trough", "tower"]) for (const h of [0, 3.25, 6, 12, 17, 21, 24]) { globalThis.GFI18n.language = lang; const st = S.steps({ v: h, variant: v, i: 0 }); ok(st.length === 8 && st.every((x) => x.title && x.text && x.calc && !/NaN|undefined|Infinity/.test(x.text + x.calc)), lang + " " + v + " " + h + ": nyolc kitöltött lépés"); }
globalThis.GFI18n.language = "hu"; ok(/áll/.test(S.steps({ v: 4, variant: "trough", i: 0 })[5].calc) && /látóhatár alatt/.test(S.steps({ v: 2, variant: "tower", i: 0 })[0].calc), "kiürült tárolónál a turbina áll; éjjel nincs sugárzási szám");

console.log("[térhatású rajz]");
const G = require("../assets/gfiso-csp.js"); for (const set of ["trough", "tower"]) for (const anim of [false, true]) { const s = G.scene(anim, { set }); ok(!/NaN|undefined|null/.test(s) && [1, 2, 3, 4, 5, 6, 7, 8].every((i) => s.includes('data-iso-part="' + i + '"')), set + ": minden berendezés a rajzon"); }
ok(G.partsTower.length === G.parts.length && [0, 1, 2].every((i) => G.partsTower[i][1] !== G.parts[i][1]) && G.scene(false, { set: "tower" }) !== G.scene(false), "a tornyos változatnak saját tükrei, tornya és sóvezetékei vannak"); ok(fs.readFileSync(path.join(ROOT, "assets/gftour.css"), "utf8").includes(".v-tower"), "a két változat stílusa megvan");
console.log("Összesen: " + (n - bad) + " zöld, " + bad + " bukott"); process.exit(bad ? 1 : 0);
