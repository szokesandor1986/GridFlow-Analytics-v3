// A megtermelt energia számai (assets/gfeuenergy.js, E65): node tests/test_gfeuenergy.js
"use strict";
const fs = require("fs"), path = require("path"), at = (f) => path.join(__dirname, "..", f);
global.GFEuMap = require(at("assets/gfeumap.js"));
const E = require(at("assets/gfeuenergy.js")), EU = require(at("assets/gfeuropa.js")), Day = require(at("assets/gfeuday.js"));
let n = 0; const check = (ok, what) => { n++; if (!ok) { process.exitCode = 1; console.error("HIBA", what); } }, near = (a, b, e) => Math.abs(a - b) <= (e || 1e-6), nf = (v, d) => Number(v).toFixed(d || 0);

// ---- kis minta: két tagállam és egy EU-n kívüli ország, 36 hónap
const P = Array.from({ length: 36 }, (_, i) => 2020 + Math.floor(i / 12) + "-" + String(i % 12 + 1).padStart(2, "0")), fill = (v) => P.map(() => v), zero = fill(0);
const land = (o) => Object.assign({ total: fill(0), nuclear: zero, wind: zero, solar: zero, hydro: zero, gas: zero, coal: zero, bio: zero }, o), plus = (...r) => P.map((_, i) => r.reduce((s, a) => s + (a[i] || 0), 0));
const sample = (edit) => {
  const AA = land({ total: fill(100), wind: fill(40), gas: fill(50) }), BB = land({ total: fill(60), solar: fill(20), gas: fill(30) }), CC = land({ total: fill(10), coal: fill(9) }); if (edit) edit(AA, BB, CC);
  const EU27 = {}; Object.keys(AA).forEach((k) => { EU27[k] = plus(AA[k], BB[k]); }); return { dataset: "x", eu27: ["AA", "BB"], periods: P, data: { EU27, AA, BB, CC } };
};
{
  const D = sample(), s = E.span(D, "roll"), M = E.mix(D, s), v = (k) => M.parts.find((p) => p.k === k).v;
  check(s.join() === "24,35" && E.span(D, "year", 2021).join() === "12,23" && E.span(D, "month", 5).join() === "5,5" && E.span(D, "year", 2019) === null && E.years(D).join() === "2020,2021,2022", "időszakok");
  check(M.total === 1920 && v("gas") === 960 && v("wind") === 480 && v("solar") === 240 && v("other") === 1920 - 960 - 480 - 240, "az „egyéb” az összes és a nevesített források különbsége");
  check(near(M.parts.reduce((a, p) => a + p.v, 0), M.total) && near(M.parts.reduce((a, p) => a + p.share, 0), 100), "a részek kiadják az egészet");
  check(M.change === 0 && M.parts.find((p) => p.k === "gas").change === 0 && M.parts.find((p) => p.k === "other").change === null && E.mix(D, E.span(D, "year", 2020)).change === null, "változás: az első évre nincs, az „egyéb”-re nincs");
  const R = E.ranking(D, "gas", s); check(R.rows.map((r) => r.c + r.v + r.eu).join() === "AA600true,BB360true,CC0false" && !R.none.length, "országok nagyság szerint, az EU-n kívüli megjelölve");
}
{ // BB az első két évben nem bontja a gázt: az EU-összegből hiányzik
  const D = sample((a, b) => { b.gas = b.gas.map((v, i) => (i < 24 ? null : v)); }), y = (k) => E.sum(D, "EU27", "gas", ...E.span(D, "year", k));
  check(y(2020).v === 600 && y(2020).miss.BB === 12 && y(2022).v === 960 && !Object.keys(y(2022).miss).length, "a hiányzó ország megnevezve, az értéke nem nulla és nem becsült");
  check(E.mix(D, E.span(D, "year", 2022)).parts.find((p) => p.k === "gas").change === 0, "a változás csak a mindkét évre közlő országokból: nincs látszólagos ugrás");
  check(E.mix(D, E.span(D, "year", 2020)).parts.find((p) => p.k === "other").v === E.mix(D, E.span(D, "year", 2022)).parts.find((p) => p.k === "other").v + 360, "a le nem bontott termelés az „egyéb” részben van");
  const r = E.rolling(D, "gas"); check(r[10] === null && r[11].state === "out" && r[23].state === "out" && r[24].state === "mix" && r[34].state === "mix" && r[35].state === "full" && r[11].without.join() === "BB", "gördülő összeg: végig hiányzó, menet közben belépő, teljes");
  const H = E.holes(D); check(H.length === 1 && H[0].c === "BB" && H[0].from === 0 && H[0].to === 23 && H[0].src.join() === "gas", "a hosszú hiány időszaka és forrása");
  const f = E.facts(D, false, nf, (i) => P[i], (c) => c); check(f.every((x) => !/földgáz/.test(x.title)), "a belépés nem számít növekedésnek");
}
{ // bizalmas érték: BB nem közöl, de az EU-összeg tartalmazza
  const D = sample(); D.data.BB.gas = D.data.BB.gas.map((v, i) => (i === 7 ? null : v)); const x = E.sum(D, "EU27", "gas", 0, 11); check(x.v === 960 && !Object.keys(x.miss).length, "amit az EU-összeg tartalmaz, az nem hiány");
  const K = sample(); K.data.BB.gas = D.data.BB.gas; K.data.EU27.gas = K.data.EU27.gas.map((v, i) => (i === 7 ? null : v)); const y = E.sum(K, "EU27", "gas", 0, 11); check(y.v === 930 && y.miss.BB === 1, "hiányzó EU-összeg helyett a közölt tagállamok összege");
  check(E.ranking(D, "gas", [0, 11]).none.join() === "BB", "hiányos ország nem kerül a rangsorba");
}
// ---- a közzétett fájl
{
  const D = JSON.parse(fs.readFileSync(at("eu-energy.json"), "utf8")), last = D.periods.length - 1;
  for (const s of [E.span(D, "roll"), E.span(D, "month", last), E.span(D, "year", 2019), E.span(D, "year", 2025)]) { const M = E.mix(D, s); check(M.total > 1e5 && M.parts.every((p) => p.v > 0) && near(M.parts.reduce((a, p) => a + p.v, 0), M.total, 1), "a források kiadják az összeset: " + s); }
  const H = E.holes(D); check(H.length === 1 && H[0].c === "IT" && D.periods[H[0].from] === "2017-01" && D.periods[H[0].to] === "2021-12" && H[0].src.join() === "gas,coal,bio", "Olaszország 2017–2021 között nem bontotta az égetéses termelést: " + JSON.stringify(H));
  const g = E.rolling(D, "gas"), i = D.periods.indexOf("2022-06"); check(g[11].state === "out" && g[i].state === "mix" && g[last].state === "full", "a gáz vonala az olasz adat belépésekor megszakad");
  check(["nuclear", "wind", "solar", "hydro"].every((k) => E.rolling(D, k).slice(11).every((q) => q.state === "full")), "a többi forrás végig összevethető");
  for (const en of [false, true]) { const f = E.facts(D, en, nf, (j) => D.periods[j], (c) => c); check(f.length === 3 && f.map((x) => x.id).join() === "up,down,record" && /napenergia|solar/.test(f[0].title) && /szén|coal/.test(f[1].title) && /IT/.test(f[1].text) && f.every((x) => !/undefined|NaN|null/.test(x.title + x.text)), "a három megállapítás: " + JSON.stringify(f)); }
  check(E.SRC.slice().sort().join() === E.STACK.slice().sort().join() && E.SRC.every((k) => E.NAME[k].length === 2), "a lista és az oszlop ugyanazokat a forrásokat mutatja");
}
// ---- órák: csak a közölt óra számít bele
{
  const ts = Array.from({ length: 72 }, (_, i) => new Date(Date.UTC(2026, 0, 5, i)).toISOString()), day = (i) => i % 24 >= 6 && i % 24 < 17;
  const C = { hourly_ts: ts, zones: { AT: { generation: { solar: ts.map((_, i) => (day(i) ? 1000 : 0)), gas: ts.map(() => 500) }, load: { actual: ts.map(() => 1400) } }, BE: { generation: { wind: ts.map(() => 2000), solar: ts.map((_, i) => (i >= 48 && day(i) ? null : day(i) ? 3000 : 0)) }, load: { actual: ts.map(() => 2100) } } } };
  const m = EU.model(C, null, null, Date.parse(ts[71])), X = E.hours(EU, Day, m, 71, 24), p = (k) => X.parts.find((q) => q.k === k);
  check(p("gas").v === 12000 && p("wind").v === 48000 && p("nuclear").v === null, "MW óránként = MWh; aki nem közöl, annak nincs értéke");
  check(p("solar").v === 11000 && p("solar").miss.join() === "BE" && near(p("solar").have, 11000 / 44000, 0.001), "a nappali hiány nem bújik el az éjszakai nullák mögé: " + p("solar").have);
  check(X.total === 71000 && X.countries === 2 && X.hour.wind.every((v) => v === 2000) && X.hour.nuclear.every((v) => v === null), "összeg és órák");
}
if (!process.exitCode) console.log("gfeuenergy: " + n + " ellenőrzés rendben");
