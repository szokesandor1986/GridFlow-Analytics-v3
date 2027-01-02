// A vezetett jelenetek (assets/gftour.js): szélfizika, jelenet-nyilvántartás, magyar/angol szövegek, és az erőműhöz kötött szélsebesség (P3.windNow).
// Futtatás: node tests/test_gftour.js
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm");
const ROOT = path.resolve(__dirname, "..");
const ctx = { console, Math, Date, JSON, Object, Array, Number, String, Error, Intl, URLSearchParams }; ctx.window = ctx; ctx.globalThis = ctx;
ctx.GF = { esc: s => String(s), nf: x => String(x),
  numberFormatter: o => ({ format: v => new Intl.NumberFormat(ctx.GFI18n && ctx.GFI18n.language === "en" ? "en-GB" : "hu-HU", o).format(v) }) };
vm.createContext(ctx);
["assets/gfplants.js", "assets/gfmap-hu.js", "assets/gfmap.js", "assets/gfplants3.js", "assets/gftour.js", "assets/gftour-offshore.js", "assets/gftour-hvdc.js", "assets/gftour-csp.js", "assets/gftour-coal.js", "assets/gftour-wte.js", "assets/gftour-bio.js", "assets/gftour-h2.js", "assets/gftour-syn.js", "assets/gftour-pst.js", "assets/gftour-agr.js", "assets/gftour-laes.js", "assets/gftour-fly.js", "assets/gftour-heat.js", "assets/gftour-flow.js", "assets/gftour-smr.js", "assets/gftour-ccs.js", "assets/gftour-dual.js", "assets/gftour-inv.js", "assets/gftour-tidal.js", "assets/gftour-geo.js", "assets/gftour-ocgt.js", "assets/gftour-chp.js", "assets/gftour-solartrack.js", "assets/gftour-hydro.js", "assets/gftour-hydrores.js", "assets/gftour-phs.js", "assets/gftour-caes.js", "assets/gftour-ccgt.js", "assets/gftour-nuclear.js", "assets/gftour-reactors.js", "assets/gftour-solar.js", "assets/gftour-substation.js", "assets/gftour-battery.js", "assets/gftour-inertia.js", "assets/gfinertia.js"].forEach(f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), "utf8"), ctx, { filename: f }));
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
const ACC = { test: (t) => /[áéíóöőúüűÁÉÍÓÖŐÚÜŰ]/.test(String(t).replace(/Türkiye/g, "")) };          // az ország angol neve is ékezetes
const text = h => String(h).replace(/<[^>]*>/g, " ");

console.log("[minden jelenet: lépések, kamera, kiemelt elemek, kétnyelvűség]");
function samples(sc) { const P = sc.param, out = new Set([P.min, P.def, P.max, (P.min + P.max) / 2, P.min + P.step]); return [...out].map(v => Math.min(P.max, Math.max(P.min, v))); }
for (const id of Object.keys(SC)) {
  const sc = SC[id];
  ok(sc.camBase > 0 && sc.cam && sc.cam.all && typeof sc.svg === "function" && typeof sc.steps === "function" && typeof sc.apply === "function" && sc.param && sc.param.max > sc.param.min, `${id}: a jelenet minden kötelező mezője megvan`);
  const asp = sc.cam.all[2] / sc.cam.all[3];
  ok(Object.entries(sc.cam).every(([k, c]) => c.length === 4 && Math.abs(c[2] / c[3] - asp) < 0.01), `${id}: minden kamera azonos képarányú (nincs torzulás repülés közben)`);
  for (const lang of ["hu", "en"]) for (const variant of (sc.variants ? sc.variants.map(x => x.id) : [""])) for (const v of samples(sc)) {
    ctx.GFI18n = { language: lang };
    const S = sc.steps({ v, variant, i: 0, paused: false }), svg = sc.svg(), tag = `${id}/${lang}/${variant}/${v}`;
    const ids = new Set([...svg.matchAll(/data-p="([a-z]+)"/g)].map(m => m[1]));
    ok(S.length >= 6 && S.length <= 10, `${tag}: 6–10 lépés (${S.length})`);
    ok(S.every(st => st.on.length && st.on.every(i => ids.has(i))), `${tag}: minden kiemelt elem létezik a rajzon`);
    ok(S.every(st => sc.cam[st.cam]), `${tag}: minden lépés kamerája létezik`);
    ok(S.every(st => st.title && st.kick && st.text && st.calc), `${tag}: nincs üres szövegmező`);
    ok(S.every(st => !st.inset || (sc.insets || []).some(o => o.id === st.inset)), `${tag}: az inset-hivatkozások léteznek`);
    ok(S.every(st => !/NaN|undefined|Infinity/.test(st.title + st.text + st.calc)), `${tag}: nincs NaN / undefined a szövegben`);
    ok(new Set(S.map(st => st.title)).size === S.length, `${tag}: minden lépés címe egyedi`);
    if (lang === "en") ok(![svg, sc.aria(), sc.src(), ...S.flatMap(st => [st.title, st.kick, text(st.text), text(st.calc)]), ...(sc.insets || []).map(o => text(o.html({ v })))].some(t => ACC.test(String(t).replace(/Pécs/g, ""))), `${tag}: angolul nincs magyar ékezetes betű`);
  }
  ctx.GFI18n = { language: "hu" };
  const h = SC[id].steps({ v: SC[id].param.def, variant: sc.variants ? sc.variants[0].id : "" }), e = (ctx.GFI18n = { language: "en" }, SC[id].steps({ v: SC[id].param.def, variant: sc.variants ? sc.variants[0].id : "" }));
  ok(h.every((st, i) => st.title !== e[i].title && st.text !== e[i].text && st.kick !== e[i].kick), `${id}: mindkét nyelven más a szöveg`);
  ctx.GFI18n = { language: "hu" };
}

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

console.log("[vízerőmű: fizika és szöveg]");
const h0 = T.hydroPhysics(0), h70 = T.hydroPhysics(70), h110 = T.hydroPhysics(110), h10 = T.hydroPhysics(10);
ok(T.has("hydro") && SC.hydro.id === "hydro", "a vízerőmű-jelenet regisztrálva van");
ok(h0.el === 0 && h0.hyd === 0 && h0.rpm === 0 && h0.off, "nulla vízhozam: nincs teljesítmény, a gép áll");
ok(h10.off && h10.el === 0 && h10.hyd > 0, "a legkisebb üzemi hozam alatt a gép áll, de a hidraulikus teljesítmény nem nulla");
const hyd70 = 1000 * 9.81 * 70 * 9 / 1e6;
ok(Math.abs(h70.hyd - hyd70) < 1e-9 && Math.abs(h70.el - 0.9 * hyd70) < 1e-9, "P = η · ρ · g · Q · H (70 m³/s, 9 m, η = 0,90)");
ok(Math.abs(h70.el + h70.loss - h70.hyd) < 1e-9 && h70.loss > 0, "a hidraulikus teljesítmény = villamos + veszteség");
ok(h70.el < h110.el && Math.abs(T.hydroPhysics(110).el / T.hydroPhysics(55).el - 2) < 1e-9, "a teljesítmény a vízhozammal egyenesen arányos");
ok(Math.abs(T.hydroPhysics(70, 12).el / h70.el - 12 / 9) < 1e-9, "a teljesítmény az eséssel egyenesen arányos");
ok(h70.rpm === 75 && Math.abs(h70.f - 50) < 1e-9, "a fordulatszám 75 1/min, 40 póluspár → 50 Hz (szinkron, a hozamtól független)");
ok(T.hydroPhysics(30).rpm === h110.rpm, "a fordulatszám nem függ a vízhozamtól");
ok(Math.abs(h70.eKJ - 88.29) < 0.01 && Math.abs(h70.eKWh - 88.29 / 3600) < 1e-6, "1 m³ víz 9 m esésen 88,29 kJ ≈ 0,0245 kWh");
ok(Math.abs(h70.iG / h70.iN - 120 / 6.3) < 1e-9, "az áram a feszültséggel fordítva arányos (6,3 kV ↔ 120 kV)");
ctx.GFI18n = { language: "hu" };
ok(/lassú|Lassú/.test(SC.hydro.steps({ v: 70 }).map(x => x.title).join(" ")) && /A gép áll/.test(text(SC.hydro.steps({ v: 5 })[2].calc)), "alacsony hozamnál a számolt érték a leállást mondja ki");
ctx.GFI18n = { language: "en" };
ok(/The unit is stopped/.test(text(SC.hydro.steps({ v: 5 })[2].calc)), "angolul is");
ctx.GFI18n = { language: "hu" };

console.log("[gázturbinás erőmű: fizika és szöveg]");
const c0 = T.ccgtPhysics(0), c39 = T.ccgtPhysics(39), c40 = T.ccgtPhysics(40), c80 = T.ccgtPhysics(80), c100 = T.ccgtPhysics(100);
ok(T.has("ccgt") && SC.ccgt.id === "ccgt", "a gázturbinás jelenet regisztrálva van");
ok(c0.off && c0.P === 0 && c0.F === 0 && c0.rpm === 0 && c39.off && c39.P === 0 && !c40.off, "40 % alatt a blokk áll, 40 %-nál üzemel");
ok(Math.abs(c100.P - 420) < 1e-9 && Math.abs(c80.P - 336) < 1e-9, "a teljesítmény a terhelés és a névleges 420 MW szorzata");
ok(Math.abs(c80.Pgt + c80.Pst - c80.P) < 1e-9 && Math.abs(c80.Pgt / c80.Pst - 2) < 1e-9, "a gáz- és a gőzturbina teljesítménye 2 : 1, együtt a blokk teljesítménye");
ok(Math.abs(c100.eta - 0.58) < 1e-9 && Math.abs(c100.F - 420 / 0.58) < 1e-9, "teljes terhelésen η = 58 %, F = P / η");
ok(Math.abs(c80.F - (c80.P + c80.Qcond + c80.Qstack + c80.Qloss)) < 1e-9, "energiamérleg: tüzelőanyag = villamos + kondenzátor + kémény + egyéb veszteség");
ok(Math.abs(c80.Qrec - c80.Pst - 0.010 * c80.F - c80.Qcond) < 1e-9, "a hasznosított hő = gőzturbina + gőzköri veszteség + kondenzátorhő");
let mono = true, below = true; for (let l = 40; l < 100; l += 5) { mono = mono && T.ccgtPhysics(l + 5).eta > T.ccgtPhysics(l).eta; below = below && T.ccgtPhysics(l).etaGT < T.ccgtPhysics(l).eta; }
ok(mono && below, "a hatásfok a terheléssel nő, és a kombinált ciklus mindig a gázturbina egyedül fölött van");
ok(c40.eta > 0.5 && c40.eta < c100.eta, "részterhelésen a hatásfok kisebb, de nem omlik össze");
ok(Math.abs(c100.Qcond * 1e6 / (1000 * 4186 * 7) - c100.dT) < 1e-9 && c100.dT > 5 && c100.dT < 12, "a hűtővíz felmelegedése ΔT = Q / (ρ · c · V̇), a szokásos 5–12 K között");
ok(c100.rpm === 3000 && Math.abs(c100.f - 50) < 1e-9, "kétpólusú generátor: 3000 1/min → 50 Hz");
ok(Math.abs(c80.gas / 3600 * 34 - c80.F) < 1e-9, "a földgáz térfogatárama × 34 MJ/m³ = tüzelőanyag-teljesítmény");
ok(Math.abs(c100.iBus / c100.iNet - 400 / 15.75) < 1e-9, "az áram a feszültséggel fordítva arányos (15,75 kV ↔ 400 kV)");
ok(c100.air > c40.air && c100.air === 650 && Math.abs(c80.Wcomp - c80.Pgt) < 1e-9, "a légáram a terheléssel nő; a kompresszor a turbinamunka felét viszi el");
ctx.GFI18n = { language: "hu" };
ok(/A blokk áll/.test(text(SC.ccgt.steps({ v: 10 })[4].calc)) && /A blokk áll/.test(text(SC.ccgt.steps({ v: 0 })[0].calc)), "40 % alatt a számolt érték a leállást mondja ki");
ok(/villamos energi/.test(text(SC.ccgt.steps({ v: 80 })[0].text)) && !/áramrendszer|áramot termel/.test(SC.ccgt.steps({ v: 80 }).map(x => text(x.text) + text(x.calc)).join(" ")), "a szöveg „villamos energia” szóhasználatot követ");
ctx.GFI18n = { language: "en" };
ok(/The unit is stopped/.test(text(SC.ccgt.steps({ v: 10 })[4].calc)), "angolul is");
ctx.GFI18n = { language: "hu" };
ok(SC.ccgt.param.min === 0 && SC.ccgt.param.max === 100 && SC.ccgt.param.fmt(80).endsWith("%"), "a csúszka 0–100 %, a kijelzés mértékegységgel");

console.log("[atomerőmű: fizika és szöveg]");
const n0 = T.nuclearPhysics(0), n25 = T.nuclearPhysics(25), n30 = T.nuclearPhysics(30), n65 = T.nuclearPhysics(65), n100 = T.nuclearPhysics(100);
ok(T.has("nuclear") && SC.nuclear.id === "nuclear", "az atomerőművi jelenet regisztrálva van");
ok(n0.off && n0.th === 0 && n0.rpm === 0 && n25.off && n25.el === 0 && !n30.off, "30 % alatt a blokk áll, 30 %-nál üzemel");
ok(Math.abs(n100.th - 1485) < 1e-9 && Math.abs(n65.th - 965.25) < 1e-9 && Math.abs(n100.el - 504.9) < 1e-9, "P_th = névleges × százalék, P_el = 0,34 · P_th (505 MW)");
ok(Math.abs(n65.th - n65.el - n65.waste) < 1e-9 && Math.abs(n100.waste - 980.1) < 1e-9, "a hulladékhő = hőteljesítmény − villamos teljesítmény (980 MW)");
ok(Math.abs(n100.fiss * 3.204e-11 / 1e6 - 1485) < 1e-6 && n100.fiss > 4.5e19 && n100.fiss < 4.7e19, "a hasadások száma × 200 MeV = hőteljesítmény (kb. 4,6 · 10¹⁹ / s)");
ok(n100.kgDay > 1.3 && n100.kgDay < 1.7 && Math.abs(n65.kgDay / n100.kgDay - 0.65) < 1e-9, "kb. 1,5 kg hasadó anyag naponta, a teljesítménnyel arányosan");
ok(Math.abs(n100.dTcore - 31.84) < 0.05 && Math.abs(n65.dTcore / n100.dTcore - 0.65) < 1e-9 && Math.abs(n100.tHot - n100.tCold - n100.dTcore) < 1e-9, "a primer víz felmelegedése 32 K teljes teljesítményen, arányos, a forró ág = hideg ág + ΔT");
let safeMargin = true; for (let q = 30; q <= 100; q += 5) safeMargin = safeMargin && T.nuclearPhysics(q).margin > 20;
ok(safeMargin, "a primer víz minden üzemi pontban messze a telítési hőmérséklet alatt marad");
ok(Math.abs(n100.steam - 1485e3 / 1830) < 1e-9 && n100.steam > 780 && n100.steam < 840, "gőzmennyiség = P_th / Δh (kb. 811 kg/s)");
ok(Math.abs(n100.dTcond - 980.1e6 / (1000 * 4186 * 25)) < 1e-9 && n100.dTcond > 8 && n100.dTcond < 10, "a hűtővíz felmelegedése ΔT = Q / (ρ · c · V̇), kb. 9 K");
ok(n100.decay0 > n100.decay1h && n100.decay1h > n100.decay1d && Math.abs(n100.decay0 - 96.525) < 1e-9 && Math.abs(T.nuclearPhysics(50).decay0 / n100.decay0 - 0.5) < 1e-9, "a maradékhő idővel csökken, és a leállítás előtti teljesítménnyel arányos");
ok(n100.rpm === 3000 && Math.abs(n100.f - 50) < 1e-9, "3000 1/min → 50 Hz");
ctx.GFI18n = { language: "hu" };
ok(/A blokk áll/.test(text(SC.nuclear.steps({ v: 10 })[4].calc)) && /áll, de/.test(text(SC.nuclear.steps({ v: 10 })[7].calc)), "30 % alatt a számolt érték a leállást mondja ki, a biztonság-lépés a maradékhőt");
ok(!/áramrendszer|áramot termel/.test(SC.nuclear.steps({ v: 80 }).map(x => text(x.text) + text(x.calc)).join(" ")), "nincs „áramrendszer” / „áramot termel” szóhasználat");
ctx.GFI18n = { language: "en" };
ok(/The unit is stopped/.test(text(SC.nuclear.steps({ v: 10 })[4].calc)) && /still needs cooling/.test(text(SC.nuclear.steps({ v: 10 })[7].calc)), "angolul is");
ctx.GFI18n = { language: "hu" };
ok(SC.nuclear.param.min === 0 && SC.nuclear.param.max === 100 && SC.nuclear.param.fmt(100).endsWith("%"), "a csúszka 0–100 %, a kijelzés mértékegységgel");

console.log("[naperőmű: fizika és szöveg]");
const s0 = T.solarPhysics(0), s10 = T.solarPhysics(10), s20 = T.solarPhysics(20), s200 = T.solarPhysics(200), s800 = T.solarPhysics(800), s1000 = T.solarPhysics(1000), s1100 = T.solarPhysics(1100);
ok(T.has("solar") && SC.solar.id === "solar", "a naperőművi jelenet regisztrálva van");
ok(s0.off && s10.off && s0.ac === 0 && s10.dc === 0 && s10.pStr === 0 && !s20.off && s20.ac > 0, "20 W/m² alatt az erőmű áll, 20 W/m²-től termel");
ok(Math.abs(s800.tm - 50) < 1e-9 && Math.abs(s1000.tm - 56.25) < 1e-9, "T_modul = 25 °C + G · 25 / 800");
ok(Math.abs(s800.ac - 5 * 0.8 * (1 - 0.0035 * 25) * 0.96 * 0.98) < 1e-9 && Math.abs(s1000.ac - 5 * (1 - 0.0035 * 31.25) * 0.96 * 0.98) < 1e-9, "P_AC = P_n · G/1000 · (1 − 0,0035 · (T − 25)) · 0,96 · 0,98");
ok(Math.abs(s800.dcM - s800.dc - s800.lossSys) < 1e-9 && Math.abs(s800.dc - s800.ac - s800.lossInv) < 1e-9 && Math.abs(s800.lossSys / s800.dcM - 0.04) < 1e-9 && Math.abs(s800.lossInv / s800.dc - 0.02) < 1e-9, "energiamérleg: modul = inverter-bemenet + 4 % rendszerveszteség, inverter-bemenet = kimenet + 2 % veszteség");
ok(Math.abs(s800.tempPct - (-0.35 * 25)) < 1e-9 && Math.abs(s800.share - s800.ac / 5) < 1e-12, "a hőmérséklet hatása −0,35 %/K, a névleges teljesítmény hányada P_AC / P_n");
let monoP = true, prevP = -1; for (let g = 50; g <= 1100; g += 50) { const q = T.solarPhysics(g); monoP = monoP && q.ac > prevP; prevP = q.ac; }
ok(monoP, "a teljesítmény a besugárzással nő (a melegedés mellett is)");
ok(s800.nStr === 325 && Math.abs(s800.pStr - 28 * 0.55 * 0.73) < 1e-9, "kb. 325 string, egy string 28 · 550 W_p · relatív teljesítmény");
ok(Math.abs(s800.uMpp * s800.iMpp - s800.pStr * 1000) < 1e-6 && s800.iSc > s800.iMpp && s800.uOc > s800.uMpp, "U_mpp · I_mpp = a string teljesítménye, I_sc > I_mpp, U_oc > U_mpp");
let uOk = true, uCellOk = true; for (let g = 20; g <= 1100; g += 20) { const q = T.solarPhysics(g); uOk = uOk && q.uOc < 1500 && q.uOc > q.uMpp && q.uMpp > 800; uCellOk = uCellOk && q.uCellMpp > 0.4 && q.uCellMpp < 0.65 && q.uCellOc > q.uCellMpp; }
ok(uOk && uCellOk, "a nyitott feszültség minden üzemi pontban a 1500 V-os határ alatt, a cellafeszültség 0,4–0,65 V");
ok(Math.abs(s800.iDC * s800.uMpp - s800.dc * 1e6) < 1e-3, "I_DC = P_DC / U");
ok(Math.abs(s800.iLV / s800.iMV - 20000 / 690) < 1e-9 && Math.abs(s800.iMV - s800.ac * 1e6 / (Math.sqrt(3) * 20000)) < 1e-9, "áramarány 20000 / 690, I = P / (√3 · U)");
ok(s800.pr > 0.8 && s800.pr < 0.9 && Math.abs(s800.pr - s800.ac / (5 * 0.8)) < 1e-12, "teljesítményarány: P_AC / (P_n · G / 1000), kb. 86 %");
ok(s800.pu.length === 49 && s800.pu0.length === 49 && Math.abs(Math.max(...s800.pu.map(q => q[1])) - s800.pStr) < 1e-9 && Math.abs(Math.max(...s800.pu0.map(q => q[1])) - 15.4) < 1e-9, "a P–U görbe csúcsa a számolt (és a STC-beli 15,4 kW) teljesítmény");
ok(Math.abs(s1100.G - 1100) < 1e-9 && T.solarPhysics(5000).G === 1100 && T.solarPhysics(-3).G === 0, "a besugárzás 0–1100 W/m² közé szorítva");
ctx.GFI18n = { language: "hu" };
ok(/A naperőmű áll/.test(text(SC.solar.steps({ v: 10 })[4].calc)) && /A naperőmű áll/.test(text(SC.solar.steps({ v: 0 })[0].calc)), "20 W/m² alatt a számolt érték a leállást mondja ki");
ok(!/áramrendszer|áramot termel/.test(SC.solar.steps({ v: 800 }).map(x => text(x.text) + text(x.calc)).join(" ")) && /villamosenergia-rendszer/.test(SC.solar.steps({ v: 800 })[5].text), "nincs „áramrendszer” / „áramot termel”, a „villamosenergia-rendszer” szerepel");
ctx.GFI18n = { language: "en" };
ok(/The plant is stopped/.test(text(SC.solar.steps({ v: 10 })[4].calc)), "angolul is");
ctx.GFI18n = { language: "hu" };
ok(SC.solar.param.min === 0 && SC.solar.param.max === 1100 && SC.solar.param.def === 800 && SC.solar.param.fmt(800).endsWith("W/m²"), "a csúszka 0–1100 W/m², kijelzés mértékegységgel");

console.log("[alállomás: fizika és szöveg]");
const b0 = T.subPhysics(0), b3 = T.subPhysics(3), b10 = T.subPhysics(10), b70 = T.subPhysics(70), b100 = T.subPhysics(100), b120 = T.subPhysics(120);
ok(T.has("substation") && SC.substation.id === "substation", "az alállomási jelenet regisztrálva van");
ok(b0.off && b3.off && !b10.off && b70.s === 28 && Math.abs(b100.s - 40) < 1e-9, "5 % alatt üresjárás; S = névleges × terhelés (70 % → 28 MVA)");
ok(Math.abs(b70.p - 28 * 0.95) < 1e-9 && Math.abs(b70.q - 28 * Math.sqrt(1 - 0.95 * 0.95)) < 1e-9, "P = S · cos φ, Q = S · sin φ");
ok(Math.abs(b70.iH - 28e6 / (Math.sqrt(3) * 120e3)) < 1e-9 && Math.abs(b70.iL / b70.iH - 6) < 1e-9, "I = S / (√3 · U); az áramarány 120 / 20 = 6");
ok(Math.abs(b70.uPh - 120 / Math.sqrt(3)) < 1e-9 && Math.abs(b70.iCT - b70.iH / 300) < 1e-12, "fázisfeszültség = U / √3; az áramváltó másodlagos árama = I / 300");
ok(Math.abs(b70.p0 - 25) < 1e-9 && Math.abs(b70.pcu - 150 * 0.49) < 1e-9 && Math.abs(b70.ploss - (25 + 150 * 0.49)) < 1e-9, "veszteség = üresjárási 25 kW + 150 kW · terhelés²");
ok(Math.abs(b70.eta - b70.p / (b70.p + b70.ploss / 1000)) < 1e-12 && b70.eta > 0.99 && b70.eta < 1, "hatásfok = P / (P + veszteség), 99 % felett");
ok(b0.ploss === 25 && b0.pcu === 0 && b0.eta === 0, "üresjárásban csak az állandó veszteség marad, hatásfokot nem számolunk");
ok(Math.abs(b0.top - 20 - 55 * Math.pow(1 / 7, 0.8)) < 1e-9 && Math.abs(b100.top - 75) < 1e-9, "az olaj tetejének hőmérséklete: 20 + 55 · ((1 + 6 · K²) / 7)^0,8 (névleges terhelésnél 75 °C)");
let monoT = true, prevT = -1; for (let q = 0; q <= 120; q += 10) { const w = T.subPhysics(q); monoT = monoT && w.top > prevT; prevT = w.top; }
ok(monoT, "az olajhőmérséklet a terheléssel nő");
const ux = Math.sqrt(144 - (100 * 0.15 / 40) ** 2);
ok(Math.abs(b70.dU - 0.7 * ((100 * 0.15 / 40) * 0.95 + ux * Math.sqrt(1 - 0.95 * 0.95))) < 1e-9, "ΔU ≈ K · (u_r · cos φ + u_x · sin φ)");
ok(b70.steps === Math.round(b70.dU / 1.25) && b100.steps === Math.min(10, Math.round(b100.dU / 1.25)) && b120.steps <= 10 && b0.steps === 0, "a fokozatkapcsoló lépésszáma = ΔU / 1,25 %, legfeljebb 10");
ok(Math.abs(b70.uReg - 20 * (1 - b70.dU / 100 + b70.steps * 1.25 / 100)) < 1e-9 && Math.abs(b70.uReg - 20) < Math.abs(b70.uNoTap - 20) && b70.tapPos === 11 + b70.steps, "a szabályozás a sín feszültségét a névleges felé viszi; a 21 állás közepe a 11.");
ok(Math.abs(b70.iFeed * 6 - b70.iL) < 1e-9 && Math.abs(b70.pFeed * 6 - b70.p) < 1e-9, "6 egyforma leágazás: az áram és a teljesítmény hatodolva");
ok(T.subPhysics(500).pct === 120 && T.subPhysics(-4).pct === 0, "a terhelés 0–120 % közé szorítva");
ctx.GFI18n = { language: "hu" };
ok(/áll/.test(text(SC.substation.steps({ v: 0 })[4].calc)) && /áll/.test(text(SC.substation.steps({ v: 3 })[0].calc)), "5 % alatt a számolt érték az üresjárást mondja ki");
ok(!/áramrendszer|áramot termel/.test(SC.substation.steps({ v: 70 }).map(x => text(x.text) + text(x.calc)).join(" ")) && /villamos energi/.test(SC.substation.steps({ v: 70 })[0].text), "nincs „áramrendszer” / „áramot termel”, a „villamos energia” szerepel");
ok(!/zárlati áram[^.]*\d+ kA/.test(SC.substation.steps({ v: 70 }).map(x => text(x.calc)).join(" ")), "zárlati áram értéket nem találunk ki");
ctx.GFI18n = { language: "en" };
ok(/stands idle/.test(text(SC.substation.steps({ v: 0 })[4].calc)), "angolul is");
ctx.GFI18n = { language: "hu" };
ok(SC.substation.param.min === 0 && SC.substation.param.max === 120 && SC.substation.param.def === 70 && SC.substation.param.fmt(70).endsWith("%"), "a csúszka 0–120 %, kijelzés mértékegységgel");

console.log("[akkumulátoros tároló: fizika és szöveg]");
const q0 = T.batteryPhysics(0, "dis"), q60 = T.batteryPhysics(60, "dis"), q100 = T.batteryPhysics(100, "dis"), bc60 = T.batteryPhysics(60, "chg"), bc100 = T.batteryPhysics(100, "chg");
ok(T.has("battery") && SC.battery.id === "battery", "az akkumulátoros jelenet regisztrálva van");
ok(q0.off && q0.pMv === 0 && q0.loss === 0 && q0.tMin === null && !q60.off && q60.chg === false && bc60.chg === true, "0 % = készenlét (nincs teljesítmény, nincs időbecslés); az üzemmód a „chg” változattól függ");
ok(Math.abs(q100.pMv - 20) < 1e-9 && Math.abs(q60.pMv - 12) < 1e-9, "a teljesítmény a névleges 20 MW százaléka");
const bETR = 0.995, bEPCS = 0.985, bEtaB1 = 0.96;
ok(Math.abs(q100.pAc - 20 / bETR) < 1e-9 && Math.abs(q100.pDc - 20 / bETR / bEPCS) < 1e-9 && Math.abs(q100.pChem - 20 / bETR / bEPCS / bEtaB1) < 1e-9, "kisütés: a cellák a hálózati teljesítménynél többet adnak (trafó, inverter, cella veszteség)");
ok(Math.abs(bc100.pAc - 20 * bETR) < 1e-9 && Math.abs(bc100.pDc - 20 * bETR * bEPCS) < 1e-9 && Math.abs(bc100.pChem - 20 * bETR * bEPCS * bEtaB1) < 1e-9, "töltés: a cellákba a hálózati teljesítménynél kevesebb jut");
ok(Math.abs((q60.pChem - q60.pMv) - q60.loss) < 1e-9 && Math.abs((bc60.pMv - bc60.pChem) - bc60.loss) < 1e-9, "energiamérleg: a hálózati és a cellateljesítmény különbsége = trafó + inverter + cella veszteség");
ok(Math.abs(q100.loss - (q100.lossTr + q100.lossPcs + q100.lossBat)) < 1e-12 && q100.lossBat > q100.lossPcs && q100.lossPcs > q100.lossTr, "a veszteség három tagból áll; a cellák vesztesége a legnagyobb");
ok(Math.abs(q100.rt - Math.pow(bETR * bEPCS * bEtaB1, 2)) < 1e-12 && q100.rt > 0.85 && q100.rt < 0.92 && T.batteryPhysics(30, "dis").rt > q100.rt, "a körfolyamat-hatásfok (η_trafó · η_inverter · η_cella)², kisebb teljesítménynél jobb");
ok(Math.abs(q100.iDc * 1331.2 - q100.pDc * 1e6) < 1e-3 && Math.abs(q100.iStr * 110 - q100.iDc) < 1e-9, "I_DC = P_DC / 1331,2 V; rackenként 110 egyenlő rész");
ok(Math.abs(q100.cRate - q100.pDc / 41.0) < 0.01 && Math.abs(q100.pCell - q100.iStr * 3.2) < 1e-9, "C-ráta = P_DC / E (kb. 0,5 C); egy cella teljesítménye = I · 3,2 V");
ok(Math.abs(q100.iMv - 20e6 / (Math.sqrt(3) * 20e3)) < 1e-6 && Math.abs(q100.iMvUnit * 4 - q100.iMv) < 1e-9 && Math.abs(q100.iAcUnit - q100.pAc / 4 * 1e6 / (Math.sqrt(3) * 690)) < 1e-6, "I = P / (√3 · U) a 20 kV-os és a 0,69 kV-os oldalon, 4 egységre osztva");
ok(Math.abs(q60.tMin - (0.60 - 0.10) * 41.0 * 60 / q60.pChem) < 0.5 && Math.abs(bc60.tMin - (0.90 - 0.60) * 41.0 * 60 / bc60.pChem) < 0.5, "a hátralévő idő = ΔSoC · E / P_cella (kisütés: 60 → 10 %, töltés: 60 → 90 %)");
ok(Math.abs(q100.tCell - 33) < 1e-9 && q0.tCell === 25 && Math.abs(q100.pAux - (0.05 + q100.qBat / 3)) < 1e-12, "a cellamag hőmérséklete 25 °C + 8 K · terhelés²; a segédüzem 0,05 MW + hő / 3");
let monoB = true, prevB = -1; for (let q = 0; q <= 100; q += 10) { const w = T.batteryPhysics(q, "dis"); monoB = monoB && w.pChem > prevB; prevB = w.pChem; }
ok(monoB && T.batteryPhysics(500, "dis").pct === 100 && T.batteryPhysics(-4, "chg").pct === 0, "a teljesítmény 0–100 % közé szorítva, a cellateljesítmény a beállítással nő");
ctx.GFI18n = { language: "hu" };
ok(/áll/.test(text(SC.battery.steps({ v: 0, variant: "dis" })[4].calc)) && /áll/.test(text(SC.battery.steps({ v: 0, variant: "chg" })[0].calc)), "0 %-nál a számolt érték a készenlétet mondja ki");
const hDis = SC.battery.steps({ v: 60, variant: "dis" }).map(x => text(x.text) + text(x.calc)).join(" "), hChg = SC.battery.steps({ v: 60, variant: "chg" }).map(x => text(x.text) + text(x.calc)).join(" ");
ok(/ad a hálózatnak/.test(hDis) && /vesz fel a hálózatból/.test(hChg) && hDis !== hChg, "a kisütés és a töltés szövege eltér");
ok(!/áramrendszer|áramot termel|áramot tárol/.test(hDis + hChg) && /villamosenergia-rendszer/.test(SC.battery.steps({ v: 60, variant: "dis" })[0].text), "nincs „áramrendszer” / „áramot termel”, a „villamosenergia-rendszer” szerepel");
ctx.GFI18n = { language: "en" };
ok(/stands by/.test(text(SC.battery.steps({ v: 0, variant: "dis" })[4].calc)) && /feeds into the grid/.test(text(SC.battery.steps({ v: 60, variant: "dis" })[0].calc)) && /takes from the grid/.test(text(SC.battery.steps({ v: 60, variant: "chg" })[0].calc)), "angolul is");
ctx.GFI18n = { language: "hu" };
ok(SC.battery.param.min === 0 && SC.battery.param.max === 100 && SC.battery.param.def === 60 && SC.battery.param.fmt(60).endsWith("%") && SC.battery.variants.length === 2 && SC.battery.variants[0].id === "dis", "a csúszka 0–100 %, kijelzés mértékegységgel; két üzemmód (kisütés az alapértelmezett)");

console.log("[rendszer-tehetetlenség jelenet]");
const GIN = ctx.GFInertia;
ok(SC.inertia && SC.inertia.steps({ v: 1500, variant: "now" }).length === 8, "az inertia jelenet regisztrálva, 8 lépéssel");
const ip = T.inertiaPhysics(1428, 3000);
ok(Math.abs(ip.rocof - 3 * 50 / (2 * 1428)) < 1e-12 && Math.abs(ip.at(2) - (50 - 2 * ip.rocof)) < 1e-12, "RoCoF = ΔP · f0 / (2 · E); f(t) = f0 − RoCoF · t");
ok(Math.abs(ip.tFcr - 0.2 / ip.rocof) < 1e-12 && Math.abs(ip.tMax - 0.8 / ip.rocof) < 1e-12 && Math.abs(ip.mwh - 1428 * 1000 / 3600) < 1e-9, "a 49,8 és 49,2 Hz eléréséhez szükséges idő, az energia MWh-ban");
ok(Math.abs(ip.rocof - GIN.rocof(1428, 3000)) < 1e-12, "ugyanazt a RoCoF-ot adja, mint a Forgó tömeg oldal GFInertia.rocof függvénye");
ok(T.inertiaPhysics(0, 1000) === null && T.inertiaPhysics(NaN, 1000) === null && T.inertiaPhysics(1000, -1) === null, "érvénytelen bemenetre null, nem kitalált érték");
ok(T.inertiaPhysics(2000, 1500).rocof < T.inertiaPhysics(1000, 1500).rocof && T.inertiaPhysics(1000, 3000).rocof > T.inertiaPhysics(1000, 1500).rocof, "nagyobb forgó tömegnél kisebb, nagyobb kiesésnél nagyobb a RoCoF");
[[1428, 3000, 1500, 0.2, 0.5, 2], [900, 1000, 250, 0.1, 0.5, 1.3], [636, 3000, 3000, 0.3, 0.5, 0.2]].forEach(a => {
  const x = T.inertiaSupport.apply(null, a), y = GIN.supportAt.apply(null, a);
  ok(x && y && Math.abs(x.frequency - y.frequency) < 1e-12 && Math.abs(x.baseline - y.baseline) < 1e-12 && Math.abs(x.power - y.power) < 1e-9, "a pótlásos modell megegyezik a GFInertia.supportAt eredményével " + a.join("/"));
});
ok(T.inertiaSupport(1000, 1000, 2000, 0.2, 0.5, 1) === null, "a pótlás nem haladhatja meg a kiesést");
const ictx = { E: 1428, Emin: 998, cls: { gas: 553, nuclear: 372, coal: 242, hydro: 148, bio: 70, other: 42 }, stamp: "2026. 12. 21. 10:00", area: "CE" };
const iHu = SC.inertia.steps({ v: 3000, variant: "now", ctx: ictx }), iMin = SC.inertia.steps({ v: 3000, variant: "min", ctx: ictx }), iEx = SC.inertia.steps({ v: 1500, variant: "now" });
ok(iHu.every(x => x.title && x.kick && x.text && SC.inertia.cam[x.cam] && x.on.length), "minden lépésnek van címe, szövege, kamerája és kiemelt eleme");
ok(/1428 GWs/.test(text(iHu[0].calc)) && /998 GWs/.test(text(iMin[0].calc)) && text(iHu[3].calc) !== text(iMin[3].calc), "a változat (legutóbbi óra / legkisebb érték) átváltja az E-t és a RoCoF-ot");
ok(/Példaérték/.test(text(iEx[0].calc)) && /Becsült érték/.test(text(iHu[0].calc)), "adat nélkül példaérték, adattal becsült érték jelölés");
ok(/−0,053 Hz\/s/.test(text(iHu[3].calc)) && /Földgáz 39 %/.test(text(iHu[7].calc)), "a RoCoF és az osztályonkénti részarány a számolt érték");
ok(!/áramrendszer|áramot termel|áramot tárol/.test(iHu.map(x => text(x.text) + text(x.calc)).join(" ")), "nincs „áramrendszer” / „áramot termel” a szövegben");
ctx.GFI18n = { language: "en" };
const iEn = SC.inertia.steps({ v: 3000, variant: "now", ctx: ictx }), enAll = iEn.map(x => x.title + " " + x.kick + " " + text(x.text) + " " + text(x.calc)).join(" ");
ok(!/[áéíóöőúüű]/i.test(enAll.replace(/Hz|GWs/g, "")) && /RoCoF = −0\.053 Hz\/s/.test(text(iEn[3].calc)), "az angol szövegben nincs magyar maradék, tizedespont");
ctx.GFI18n = { language: "hu" };
ok(SC.inertia.variants.length === 2 && SC.inertia.param.min === 500 && SC.inertia.param.max === 3000 && SC.inertia.param.fmt(1500).endsWith("MW") && SC.inertia.insets.length === 3, "változatok, csúszka és beszúrt ábrák");
const svgIn = SC.inertia.svg();
ok(["gas", "trip", "hyd", "pv", "gfm", "syn", "bus", "load", "freq"].every(id => svgIn.includes('data-p="' + id + '"')) && iHu.every(x => x.on.every(id => svgIn.includes('data-p="' + id + '"'))), "a lépések által kiemelt elemek mind szerepelnek a rajzban");
ok(SC.inertia.insets.every(i => typeof i.html({ v: 3000, variant: "now", ctx: ictx, i: 0 }) === "string") && /Földgáz/.test(SC.inertia.insets[2].html({ v: 3000, ctx: ictx })), "a beszúrt ábrák szöveget adnak, az osztályábra a részarányokat");

console.log("[az álló sémarajz teljes]");
{ const css = require("fs").readFileSync(require("path").join(__dirname, "../assets/gftour.css"), "utf8"), hid = new Set(); [...css.matchAll(/([^{}]*)\{[^}]*opacity:0[^}]*\}/g)].forEach(m => [...m[1].matchAll(/:not\(\.has-focus\) \[data-p="?([a-z0-9]+)/g)].forEach(x => hid.add(x[1])));
  ok(hid.has("near"), "a stíluslapból kiolvasható, melyik rész rejtett az álló rajzon");
  for (const id of Object.keys(SC)) { let st = null; try { st = SC[id].steps({ v: SC[id].param ? SC[id].param.def : 0, variant: undefined, ctx: ictx, i: 0 })[0]; } catch (e) { continue; } ok(!st.on.some(p => hid.has(p)), id + ": az első lépés részei az álló sémarajzon is látszanak"); } }

console.log(fail ? `${fail} HIBA / ${n}` : `${n} ellenőrzés rendben.`);
process.exit(fail ? 1 : 0);
