/* Nyílt ciklusú gázturbina (E21a): az indítási menet, az energiamérleg, a két géptípus és a lépések szövege. node tests/test_gfocgt_tour.js */
"use strict";
const assert = require("assert");
globalThis.GFI18n = { language: "hu" }; globalThis.GF = { esc: String, numberFormatter: (o) => ({ format: (v) => new Intl.NumberFormat(globalThis.GFI18n.language === "en" ? "en-GB" : "hu-HU", o).format(v) }) };
require("../assets/gftour.js"); require("../assets/gftour-ocgt.js");
const T = global.GFTour, P = T.ocgtPhysics, C = T.OCGT, D = C.D, S = T.scenes.ocgt;
let n = 0; const ok = (c, m) => { assert(c, m); n++; }, near = (a, b, e, m) => ok(Math.abs(a - b) <= e, m + ": " + a + " ≠ " + b);

// 1. közölt sarokadatok: litéri géptípus, sajószögedi indítási idő, hajtóműves gép
ok(D.frame.P === 120 && D.frame.full === 12.5, "ipari gép: 120 MW, 12,5 perc"); near(D.frame.e, 3600 / 10650, 0.0005, "a hatásfok a közölt 10 650 kJ/kWh-ból");
ok(D.aero.P === 34 && D.aero.e === 0.395 && D.aero.full === 5, "hajtóműves gép: 34 MW, 39,5 %, 5 perc");
near(C.EDF.TWh * 1e6 / C.EDF.MW / 24, 8.1, 0.05, "a francia gépek évi termelése napokban"); near(C.EDF.TWh * 1e6 / C.EDF.starts / (C.EDF.MW / C.EDF.n), 2.75, 0.05, "egy indítás teljes terhelésű órákban"); near(C.CAP / 24, 62.5, 1e-9, "1500 óra napokban");

for (const k of ["frame", "aero"]) {
  const d = D[k], z = P(0, k), f = P(15, k);
  // 2. álló helyzet
  ok(z.off && z.P === 0 && z.fuel === 0 && z.s === 0 && z.gen === 0 && z.phase === "off", k + ": 0 percnél minden áll");
  // 3. teljes terhelés
  near(f.P, d.P, 1e-9, k + " teljes teljesítmény"); near(f.eta, d.e, 1e-9, k + " hatásfok"); near(f.P + f.exh + f.loss, f.fuel, 1e-6, k + " energiamérleg"); near(f.wt, f.P + f.wc, 1e-9, k + " a turbina hajtja a kompresszort és a generátort");
  ok(f.wc / f.wt > 0.5 && f.wc / f.wt < 0.62, k + ": a kompresszoré a nagyobb fele, " + (f.wc / f.wt).toFixed(3)); ok(f.t4 > 480 && f.t4 < 580, k + " kipufogó: " + f.t4.toFixed(0) + " °C"); ok(f.t3 > 1000 && f.t3 < 1350, k + " turbina előtt: " + f.t3.toFixed(0) + " °C"); ok(f.t2 > 340 && f.t2 < 540, k + " sűrítés után: " + f.t2.toFixed(0) + " °C");
  near(f.perMWh, C.CO2 * 3.6 / d.e, 0.5, k + " szén-dioxid");
  // 4. az indítás menete: a fordulat és a teljesítmény nem csökken, a szakaszok sorban jönnek
  const order = ["off", "crank", "fire", "run", "sync", "load", "full"]; let prev = P(0, k);
  for (let v = 0.1; v <= 15.0001; v += 0.1) {
    const p = P(v, k); ok(p.s >= prev.s - 1e-9 && p.P >= prev.P - 1e-9 && p.gen >= prev.gen - 1e-9 && order.indexOf(p.phase) >= order.indexOf(prev.phase), k + " " + v.toFixed(1) + ". perc: egyenletes felfutás");
    ok(p.s >= 0 && p.s <= 1 && p.l >= 0 && p.l <= 1 && p.fuel >= -1e-9 && p.exh >= -1e-9 && isFinite(p.t4) && isFinite(p.t3), k + " " + v.toFixed(1) + ". perc: értelmes értékek");
    ok(p.P === 0 || p.gen === 1, k + ": csak teljes fordulaton termel"); ok(p.fuel === 0 || v >= d.ig - 1e-9, k + ": gyújtás előtt nincs tüzelő"); prev = p;
  }
  near(P(d.full, k).P, d.P, 1e-6, k + " a közölt percre teljes terhelés"); ok(P(d.full - 0.5, k).P < d.P, k + " előtte még nem");
}
near((D.frame.full - D.frame.sync) * 20, 100, 1e-9, "a felterhelés percenként 20 %, mint a dán adatlapon");
ok(P(1, "frame").gen > 0 && P(0.8, "aero").gen === 0 && P(0.8, "aero").s > 0, "az ipari gépnél a generátor forgat, a hajtóműnél csak a mag pörög");
ok(P(5, "aero").l === 1 && P(5, "frame").P === 0, "öt percnél a hajtóműves már teljes terhelésen van, az ipari még nem termel");
near(C.CC, 0.59, 1e-9, "a kombinált ciklus összehasonlítási hatásfoka");

// 5. lépések, két nyelven, mindkét géppel
const txt = (s) => s.replace(/<[^>]+>/g, " ");
for (const lang of ["hu", "en"]) for (const k of ["frame", "aero"]) {
  globalThis.GFI18n.language = lang;
  const at = (v) => S.steps({ v, variant: k }), L = at(15), Z = at(0), id = lang + " " + k;
  ok(L.length === 9, id + ": kilenc lépés"); ok(new Set(L.map((s) => s.title)).size === 9, id + ": egyedi címek");
  L.forEach((s, i) => { ok(s.kick && s.title && s.text && s.calc && S.cam[s.cam] && s.set > 0 && s.set <= 15, id + " " + (i + 1) + ". lépés teljes"); ok(!/NaN|undefined|Infinity/.test(s.title + s.text + s.calc), id + " " + (i + 1) + ": nincs hibás szám"); if (lang === "en") ok(!/[áéíóöőúüűÁÉÍÓÖŐÚÜŰ]/.test(txt(s.title + s.text + s.calc)), id + " " + (i + 1) + ": nincs magyar betű"); });
  ok((lang === "hu" ? /áll/ : /stands still/).test(Z[4].calc), id + ": 0 percnél áll"); ok(L[4].calc !== at(L[4].set)[4].calc && L[4].set < 15, id + ": az indítás szövege a csúszkával változik");
  ok((lang === "hu" ? /12,5|\b5 perc/ : /12\.5|\b5 minutes/).test(txt(L[6].calc)), id + ": a közölt indítási idő szerepel"); ok(/2,7|2\.7/.test(txt(L[8].calc)), id + ": egy indítás átlagos hossza");
  const svg = S.svg({ variant: k, v: 15 }); ok((svg.match(/<g/g) || []).length === (svg.match(/<\/g>/g) || []).length, id + ": lezárt csoportok"); ok(!/NaN|undefined/.test(svg), id + ": hibátlan rajz");
  const parts = new Set([...svg.matchAll(/data-p="([^"]+)"/g)].map((m) => m[1])); [...parts].forEach((p) => ok(/^[a-z]+$/.test(p), "részazonosító: " + p)); L.forEach((s) => (s.on || []).forEach((p) => ok(parts.has(p), id + ": a(z) " + p + " rész létezik")));
  ok((lang === "en") === /^Animated/.test(S.aria()), id + ": felolvasott leírás");
}
Object.values(S.cam).forEach((c) => near(c[2] / c[3], 1000 / 620, 0.004, "kameraarány"));
ok(S.param.min === 0 && S.param.max === 15 && S.param.def === 15 && S.variants.length === 2, "csúszka: 0–15 perc; két géptípus");
console.log("gfocgt_tour: " + n + " ellenőrzés rendben");
