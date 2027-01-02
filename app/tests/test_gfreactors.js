// Atomerőmű-család (E23): EPR, forralóvizes és nehézvizes blokk. A hőmérleg, a gőz, az üzemanyag és a maradékhő független úton ellenőrizve, a közölt adatokhoz mérve; a szövegek és a három térhatású rajz.
"use strict";
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ": " + a + " ≈ " + b);
globalThis.GFI18n = { language: "hu" }; globalThis.GF = { esc: String, numberFormatter: (o) => ({ format: (v) => new Intl.NumberFormat(globalThis.GFI18n.language === "en" ? "en-GB" : "hu-HU", o).format(v) }) };
require("../assets/gftour.js"); require("../assets/gftour-reactors.js"); require("../assets/gftour-nuclear.js");
const T = globalThis.GFTour, R = T.REACTORS, S = T.scenes.reactors, KEYS = ["epr", "bwr", "cdu"], Q = Array.from({ length: 21 }, (_, i) => i * 5), F = T.reactorPhysics;

console.log("[közölt adatok]");
{ const { epr: e, bwr: b, cdu: c } = R.D; ok(e.P === 4300 && e.E === 1600 && e.m === 2443 && e.pr === 155 && e.ps === 78 && e.ts === 293 && e.n === 1500 && e.N === 241 && e.w === 23135, "Olkiluoto 3");
  ok(b.P === 2500 && b.E === 890 && b.m === 1260 && b.pr === 70 && b.ps === 67 && b.ts === 283 && b.n === 3000 && b.N === 500, "Olkiluoto 1"); ok(c.P === 2064 && c.E === 650 && c.m === 1033 && c.pr === 99 && c.ps === 47 && c.ts === 260 && c.n === 1500 && c.N === 380 && c.bu === 7.5, "Cernavodă 1 / CANDU 6"); }

console.log("[gőz és hő]");
// telítési hőmérséklet: IAPWS-IF97, 4. tartomány, 31. egyenlet; a közreadott ellenőrző pontokkal igazolva
const k = [0, 1167.0521452767, -724213.16703206, -17.073846940092, 12020.82470247, -3232555.0322333, 14.91510861353, -4823.2657361591, 405113.40542057, -0.23855557567849, 650.17534844798];
const tsat = (bar) => { const b = Math.pow(bar / 10, 0.25), E = b * b + k[3] * b + k[6], f = k[1] * b * b + k[4] * b + k[7], g = k[2] * b * b + k[5] * b + k[8], d = 2 * g / (-f - Math.sqrt(f * f - 4 * E * g)); return (k[10] + d - Math.sqrt((k[10] + d) ** 2 - 4 * (k[9] + k[10] * d))) / 2 - 273.15; };
near(tsat(1), 99.606, 0.001, "IF97 ellenőrző pont, 0,1 MPa"); near(tsat(10), 179.886, 0.001, "IF97 ellenőrző pont, 1 MPa"); near(tsat(100), 310.999, 0.001, "IF97 ellenőrző pont, 10 MPa");
for (const x of KEYS) near(tsat(R.D[x].ps), R.D[x].ts, 1, x + ": a közölt gőznyomás és gőzhőmérséklet telített gőzt ad");
near(tsat(70), 286, 0.5, "forralóvizes: 70 baron 286 fokon forr"); ok(tsat(155) > 340 && tsat(155) - 329 > 10, "EPR: 155 baron a 329 fokos víz nem forr fel"); near(tsat(99), 310, 1, "nehézvizes: a kilépő víz a forrásponton van");
// a gőz entalpianövekménye (kJ/kg) gőztáblából: telített gőz a közölt nyomáson, tápvíz a közölt hőmérsékleten (230, 185, 187 °C)
for (const [x, dh] of [["epr", 2761 - 990], ["bwr", 2776 - 785], ["cdu", 2796 - 794]]) near(R.D[x].m * dh / 1000 / R.D[x].P, 1, 0.01, x + ": a közölt gőzmennyiség viszi el a közölt hőt");
{ const cp = 4300e3 / (23135 * (329 - 296)); ok(cp > 5.3 && cp < 6, "EPR: a primer víz felmelegedése a víz fajhőjével összhangban: " + cp.toFixed(2)); near(461.5 * 373.15 / 101325, 1.7, 0.01, "egy kilogramm gőz térfogata"); near(170 / (23.77 * 10.97), 2 / 3, 0.02, "az olvadékcsapda a teniszpályához mérve"); }

console.log("[mérlegek]");
for (const x of KEYS) { const d = R.D[x]; let last = 0; for (const v of Q) { const p = F(v, x), tag = x + " " + v + " %"; ok(p.off === v < 25, tag + ": 25 % alatt áll"); near(p.el + p.waste, p.th, 1e-9, tag + ": hő = villamos + hulladékhő");
    if (p.off) { ok(!p.th && !p.el && !p.rpm && !p.steam && !p.kgDay, tag + ": álló gép"); continue; }
    ok(p.el > last, tag + ": több hőből több villamos teljesítmény"); last = p.el; near(p.per * d.N, p.th, 1e-9, tag + ": a kazetták együtt a teljes hőt adják"); near(p.kgDay * d.bu, p.th + (p.mod || 0), 1e-9, tag + ": az urán a teljes hőt fedezi"); ok(p.decay.every((y, i, a) => y > 0 && (!i || y < a[i - 1])), tag + ": a maradékhő csökken"); }
  near(F(100, x).el, d.E, 1e-9, x + ": teljes teljesítményen a közölt érték"); }
near(100 * F(100, "epr").eta, 37.2, 0.05, "EPR hatásfok"); near(100 * F(100, "bwr").eta, 35.6, 0.05, "forralóvizes hatásfok"); near(100 * F(100, "cdu").eta, 31.5, 0.05, "nehézvizes hatásfok"); ok(KEYS.every((x, i) => !i || R.D[x].ts < R.D[KEYS[i - 1]].ts && F(100, x).eta < F(100, KEYS[i - 1]).eta), "a forróbb gőzhöz jobb hatásfok tartozik");
near(F(100, "epr").kgDay * 365 * 0.93 / 1000, 32, 1, "EPR: a TVO szerint évente kb. 32 tonna urán"); near(F(100, "bwr").kgDay * 365 * 0.95 / 1000, 20, 1, "forralóvizes: évente kb. 20 tonna urán"); ok(F(100, "cdu").bundles > 14.5 && F(100, "cdu").bundles < 18, "nehézvizes: a közölt napi 16–18 köteg közelében: " + F(100, "cdu").bundles.toFixed(1)); near(F(100, "cdu").kgDay / 18.7, F(100, "cdu").bundles, 1e-9, "a kötegek tömege");
ok(F(100, "cdu").kgDay / F(100, "cdu").el > 6 * F(100, "epr").kgDay / F(100, "epr").el, "a lap állítása: a nehézvizesen ugyanannyi energiához több urán megy át");
// maradékhő: Way–Wigner-képlet, egy év üzem után; a közölt, kerekített arányok ennek a környékén vannak
for (const [h, y] of R.DECAY) { const s = Math.max(1, h * 3600), w = 0.0622 * (Math.pow(s, -0.2) - Math.pow(s + 3.156e7, -0.2)); ok(y / w > 1 / 1.6 && y / w < 1.6, "maradékhő " + h + " óra után: " + y + " és " + w.toFixed(4)); }
{ const p = T.nuclearPhysics(100); near(p.decay0 / p.th, R.DECAY[0][1], 1e-12, "a paksi lap ugyanazt a maradékhőt mutatja: azonnal"); near(p.decay1h / p.th, R.DECAY[1][1], 1e-12, "egy óra múlva"); near(p.decay1d / p.th, R.DECAY[2][1], 1e-12, "egy nap múlva"); }

console.log("[a zónák rajza]");
for (const x of KEYS) { const c = R.cells(x), s = new Set(c.map((p) => p.map((y) => y || 0).join())); ok(c.length === R.D[x].N && s.size === c.length, x + ": " + R.D[x].N + " különböző hely"); ok(c.every((p) => s.has([-p[0] || 0, p[1]].join()) && s.has([p[0], -p[1] || 0].join())), x + ": tükrös elrendezés"); }
{ const c = R.crossings(), s = new Set(R.cells("bwr").map(String)); ok(c.length === 121 && new Set(c.map(String)).size === 121 && c.every((p) => [[0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5]].every((d) => s.has([p[0] + d[0], p[1] + d[1]].join()))), "121 kereszt alakú rúd, mindegyik körül négy kazetta"); }

console.log("[a rajz és a szövegek]");
const txt = (s) => s.replace(/<[^>]+>/g, " ");
for (const lang of ["hu", "en"]) for (const x of KEYS) {
  globalThis.GFI18n.language = lang; const at = (v) => S.steps({ v, variant: x }), L = at(100), Z = at(0), id = lang + " " + x;
  ok(L.length === 9 && new Set(L.map((s) => s.title)).size === 9, id + ": kilenc lépés, egyedi címek");
  for (const v of [0, 10, 25, 60, 100]) at(v).forEach((s, i) => { const all = s.kick + s.title + s.text + s.calc; ok(s.kick && s.title && s.text && s.calc && S.cam[s.cam] && !/NaN|undefined|Infinity|∞|null/.test(all), id + " " + v + " % " + (i + 1) + ". lépés teljes, hibás szám nélkül"); if (lang === "en") ok(!/[áéíóöőúüűÁÉÍÓÖŐÚÜŰ]/.test(txt(all)), id + " " + (i + 1) + ": nincs magyar betű"); else ok(!/(^|[^a-záéíóöőúüű])(áram|áramot|árammal)([^a-záéíóöőúüű]|$)/i.test(txt(all)), id + " " + (i + 1) + ": villamos energia, nem áram"); });
  ok((lang === "hu" ? /áll/ : /stands still/).test(Z[4].calc) && L[4].set < 100 && L[4].calc !== at(L[4].set)[4].calc, id + ": hő nélkül áll, a turbina szövege a csúszkával változik");
  const num = (v) => new Intl.NumberFormat(lang === "en" ? "en-GB" : "hu-HU", { maximumFractionDigits: 0 }).format(v); ok(txt(L[0].calc).includes(num(R.D[x].P) + " MW") && txt(L[0].calc).includes(num(R.D[x].E) + " MW"), id + ": a közölt hő és villamos teljesítmény olvasható");
  const svg = S.svg(); ok((svg.match(/<g/g) || []).length === (svg.match(/<\/g>/g) || []).length && !/NaN|undefined/.test(svg), id + ": hibátlan, lezárt rajz");
  const parts = new Set([...svg.matchAll(/data-p="([^"]+)"/g)].map((m) => m[1])); parts.forEach((p) => ok(/^[a-z]+$/.test(p), "részazonosító: " + p)); L.forEach((s) => (s.on || []).forEach((p) => ok(parts.has(p), id + ": a(z) " + p + " rész létezik")));
  ok((lang === "en") === /^Animated/.test(S.aria()), id + ": felolvasott leírás");
}
Object.values(S.cam).forEach((c) => near(c[2] / c[3], 1000 / 620, 0.004, "kameraarány"));
ok(S.param.min === 0 && S.param.max === 100 && S.param.def === 100 && S.variants.map((v) => v.id).join() === KEYS.join(), "csúszka: 0–100 % hő; három reaktor");
{ const I = require("../assets/gfiso-reactors.js"), sc = KEYS.map((x) => I.scene(true, { set: x })); ok(new Set(sc).size === 3 && !/NaN|undefined/.test(sc.join("")) && I.scene(true) === sc[0], "a három térhatású rajz különbözik és hibátlan; alapból az EPR látszik");
  const [w] = [I.viewBox().split(" ").map(Number)]; ok(w.length === 4 && w.every(Number.isFinite), "közös kivágat");
  for (const x of KEYS) { const s = I.scene(false, { set: x }), P = I.sets[x].parts; ok(P.length === 9 && P.every((y) => y.length === 5 && y.every(Boolean) && s.includes('data-iso-part="' + y[0] + '"') && !/\d/.test(y[3] + y[4])), x + ": mind a kilenc rész a rajzon, két nyelven, számadat nélkül");
    const ys = [...s.matchAll(/points="([^"]+)"/g)].flatMap((m) => m[1].split(" ").map((q) => q.split(",").map(Number))); ok(ys.every((q) => q[0] >= w[0] && q[0] <= w[0] + w[2] && q[1] >= w[1] && q[1] <= w[1] + w[3]), x + ": a rajz egyetlen része sem lóg ki a kivágatból"); } }
if (bad) { console.log("gfreactors: " + bad + " HIBA / " + n); process.exit(1); } console.log("gfreactors: " + n + " ellenőrzés rendben");
