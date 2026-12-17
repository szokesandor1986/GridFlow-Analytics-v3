// A vezetett jelenetek (assets/gftour.js): szélfizika, jelenet-nyilvántartás, magyar/angol szövegek, és az erőműhöz kötött szélsebesség (P3.windNow).
// Futtatás: node tests/test_gftour.js
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const ctx = { console, Math, Date, JSON, Object, Array, Number, String, Error, Intl, URLSearchParams }; ctx.window = ctx; ctx.globalThis = ctx;
ctx.GF = { esc: s => String(s), nf: x => String(x),
  numberFormatter: o => ({ format: v => new Intl.NumberFormat(ctx.GFI18n && ctx.GFI18n.language === "en" ? "en-GB" : "hu-HU", o).format(v) }) };
vm.createContext(ctx);
["assets/gfplants.js", "assets/gfmap-hu.js", "assets/gfmap.js", "assets/gfplants3.js", "assets/gftour.js"].forEach(f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f }));
const T = ctx.GFTour, P3 = ctx.GFPlants3;
let n = 0, fail = 0;
function ok(c, m) { n++; if (!c) { fail++; console.log("  HIBA " + m); } }

console.log("[szélfizika]");
const p0 = T.windPhysics(0), p3 = T.windPhysics(3), p6 = T.windPhysics(6), p12 = T.windPhysics(12), p30 = T.windPhysics(30);
ok(p0.el === 0 && p0.avail === 0, "szélcsend: nincs teljesítmény");
ok(p3.el > 0 && p3.el < p6.el && p6.el < p12.el, "a villamos teljesítmény a szélsebességgel nő (3 < 6 < 12 m/s)");
ok(Math.abs(p12.el - 2) < 1e-9 || p12.el <= 2 + 1e-9, "a teljesítmény nem lépi túl a névleges 2 MW-ot");
ok(p30.el === 0, "25 m/s felett a gép leáll (kikapcsolási sebesség)");
// P ~ v^3 a névleges alatt: a kétszeres szél nyolcszoros rotorteljesítmény
const a4 = T.windPhysics(4).avail, a8 = T.windPhysics(8).avail;
ok(Math.abs(a8 / a4 - 8) < 1e-6, "a rotoron átáramló szélteljesítmény a sebesség köbével nő (P ~ v³)");
// ρ=1,225; A=π·45²; P=½ρAv³ 8 m/s-nál
const A = Math.PI * 45 * 45, pe = 0.5 * 1.225 * A * 512 / 1e6;
ok(Math.abs(a8 - pe) / pe < 1e-6, "a szélteljesítmény ½·ρ·A·v³ (ρ=1,225 kg/m³, 90 m rotor)");

console.log("[P3.windNow]");
const W = { ts: ["2026-01-01T10:00:00Z", "2026-01-01T11:00:00Z", "2026-01-01T12:00:00Z"], places: [
  { name: "Közel", lat: 47.0, lon: 17.0, hourly: { wind_speed_120m: [5, 7, 9] } },
  { name: "Messze", lat: 48.0, lon: 21.0, hourly: { wind_speed_120m: [1, 1, 1] } }] };
const t = Date.parse("2026-01-01T11:10Z");
const r = P3.windNow(W, 47.05, 17.05, t);
ok(r && r.place === "Közel" && r.v === 7, "a legközelebbi pont és a legközelebbi óra értéke");
ok(r && r.km > 0 && r.km < 15, "a távolság km-ben értelmes");
ok(P3.windNow(W, 47, 17, Date.parse("2026-01-02T11:00Z")) === null, "3 óránál régebbi adatból nem mutat sebességet");
ok(P3.windNow(null, 47, 17, t) === null && P3.windNow(W, NaN, 17, t) === null, "hiányzó adat vagy koordináta: null, nem kitalált érték");
ok(P3.windNow({ ts: W.ts, places: [{ name: "x", lat: 47, lon: 17, hourly: { wind_speed_120m: [null, null, null] } }] }, 47, 17, t) === null, "hiányzó (null) mérésből nincs sebesség");


console.log("[jelenet-nyilvántartás]");
const SC = T.scenes;
ok(T.has("wind") && !T.has("nincs-ilyen") && SC.wind && SC.wind.id === "wind", "a szélerőmű-jelenet regisztrálva van, ismeretlen azonosító nincs");
ok(typeof T.mount === "function" && T.mount({}, { scene: "nincs-ilyen" }) === null, "ismeretlen jelenetre a mount null-t ad, nem hibázik");
const ACC = /[áéíóöőúüűÁÉÍÓÖŐÚÜŰ]/;
const text = h => String(h).replace(/<[^>]*>/g, " ");

console.log("[szélerőmű: lépések, kamera, kiemelt elemek, mindkét kivitel és nyelv]");
function stepsFor(lang, variant, v) { ctx.GFI18n = { language: lang }; return SC.wind.steps({ v, variant, i: 0, paused: false }); }
for (const lang of ["hu", "en"]) for (const variant of ["gear", "direct"]) for (const v of [0, 3, 9, 14, 30]) {
  const S = stepsFor(lang, variant, v), svg = (ctx.GFI18n = { language: lang }, SC.wind.svg());
  const tag = `${lang}/${variant}/${v} m/s`;
  ok(S.length === 8, `8 lépés (${tag})`);
  const ids = new Set([...svg.matchAll(/data-p="([a-z]+)"/g)].map(m => m[1]));
  ok(S.every(st => st.on.every(id => ids.has(id))), `minden kiemelt elem létezik a rajzon (${tag})`);
  ok(S.every(st => SC.wind.cam[st.cam] && SC.wind.cam[st.cam].length === 4), `minden lépés kamerája létezik (${tag})`);
  ok(S.every(st => st.title && st.kick && st.text && st.calc), `nincs üres szövegmező (${tag})`);
  ok(S.filter(st => st.inset).map(st => st.inset).every(i => SC.wind.insets.some(o => o.id === i)), `az inset-hivatkozások léteznek (${tag})`);
  if (lang === "en") ok(![svg, ...S.flatMap(st => [st.title, st.kick, text(st.text), text(st.calc)]), ...SC.wind.insets.map(o => text(o.html({ v })))].some(t => ACC.test(t)), `az angol nézetben nincs magyar ékezetes betű (${tag})`);
}
ok(stepsFor("hu", "gear", 9)[3].id === "gear" && stepsFor("hu", "direct", 9)[3].id === "gear" && stepsFor("hu", "gear", 9)[3].cam !== stepsFor("hu", "direct", 9)[3].cam, "a 4. lépés a kivitelhez igazodik (hajtóműves / direkt)");
const hu = stepsFor("hu", "gear", 9), en = stepsFor("en", "gear", 9);
ok(hu.every((st, i) => st.title !== en[i].title && st.text !== en[i].text), "mindkét nyelven más a szöveg (nincs magyar maradék az angolban)");
ok(/6362 m²/.test(text(hu[0].calc)) && /ρ = 1,225/.test(text(hu[0].calc)), "magyar számformátum: tizedesvessző");
ok(/6,362 m²/.test(text(en[0].calc)) && /ρ = 1\.225/.test(text(en[0].calc)), "angol számformátum: tizedespont, ezres tagolás");
ok(/rpm/.test(text(en[2].calc)) && /1\/min/.test(text(hu[2].calc)), "a fordulatszám mértékegysége nyelvenként (rpm / 1/min)");
// a számolt érték a fizikából jön: névleges szél alatt a lapátszög 0°, fölötte a képlet szerinti érték
const p14 = T.windPhysics(14), c9 = text(stepsFor("en", "gear", 9)[1].calc), c14 = text(stepsFor("en", "gear", 14)[1].calc);
ok(T.windPhysics(9).pitch === 0 && /pitch angle is\s+0°/.test(c9), "9 m/s-nál (névleges alatt) a lapátszög 0°");
ok(p14.pitch > 0.05 && c14.includes(Math.round(p14.pitch) + "°") && /rated power/.test(c14), "14 m/s-nál a lapátszög a képlet szerinti érték");
ok(/stopped/.test(text(stepsFor("en", "gear", 30)[7].calc)) && /áll/.test(text(stepsFor("hu", "gear", 30)[7].calc)), "25 m/s felett a szabályozás-lépés leállást mutat, mindkét nyelven");
ctx.GFI18n = { language: "hu" };
ok(SC.wind.param.fmt(7.5).endsWith("m/s") && SC.wind.param.min === 0 && SC.wind.param.max === 30, "a csúszka 0–30 m/s, a kijelzés mértékegységgel");

console.log(fail ? `${fail} HIBA / ${n}` : `${n} ellenőrzés rendben.`);
process.exit(fail ? 1 : 0);
