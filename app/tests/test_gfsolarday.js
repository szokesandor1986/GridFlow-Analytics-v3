// A napszakos naperőmű-jelenet számításai (assets/gfsolarday.js): napállás, derült égbolti sugárzás, napok, modell, hiány ≠ nulla.
const assert = require("assert");
globalThis.window = globalThis;
const S = require("../assets/gfsolarday.js");
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; console.log("  ok  ", m); };
const near = (a, b, tol, m) => ok(Math.abs(a - b) <= tol, m + " (" + a.toFixed(2) + " ≈ " + b + " ±" + tol + ")");

// --- napállás: Budapest, napéjegyenlőség/napforduló délben (a helyi dél kb. 10:45 UTC nyáron, 11:00 UTC télen)
const noon = (iso) => { let best = null; for (let m = 0; m < 24 * 60; m += 2) { const t = Date.parse(iso + "T00:00:00Z") + m * 60000, p = S.sunPos(47.5, 19.04, t); if (!best || p.el > best.el) best = { ...p, t }; } return best; };
near(noon("2026-06-21").el, 90 - 47.5 + 23.44, 0.7, "nyári napforduló: a nap delelési magassága");
near(noon("2026-12-21").el, 90 - 47.5 - 23.44, 0.7, "téli napforduló: a nap delelési magassága");
near(noon("2026-03-20").el, 90 - 47.5, 1.0, "napéjegyenlőség: a nap delelési magassága");
near(noon("2026-06-21").az, 180, 3, "delelésnél a nap délen áll");
ok(S.sunPos(47.5, 19.04, Date.parse("2026-12-21T00:00:00Z")).el < 0, "éjfélkor a nap a horizont alatt van");
const am = S.sunPos(47.5, 19.04, Date.parse("2026-06-21T06:00:00Z")), pm = S.sunPos(47.5, 19.04, Date.parse("2026-06-21T15:00:00Z"));
ok(am.az < 180 && pm.az > 180, "délelőtt keleten, délután nyugaton");

// --- derült égbolti sugárzás
ok(S.clearSky(-5) === 0 && S.clearSky(0) === 0, "a horizont alatt 0 W/m²");
ok(S.clearSky(60) > S.clearSky(30) && S.clearSky(30) > S.clearSky(5), "a nap magasságával nő");
near(S.clearSky(90), 1098 * Math.exp(-0.057), 1, "zenitben a modell képlete");
ok(S.clearSky(66) > 900 && S.clearSky(66) < 1100, "nyári délben ~1000 W/m² nagyságrend");

// --- beesési szög
near(S.incidence(55, 180, 35), 0, 0.01, "a panelre merőlegesen érkező nap beesési szöge 0°");
ok(S.incidence(20, 180, 35) > S.incidence(55, 180, 35), "alacsony nap, nagyobb beesési szög");
ok(S.incidence(30, 90, 35) > S.incidence(30, 180, 35), "keleti nap rosszabb szögben éri a déli panelt");

// --- napok és DST
const hours = (startIso, count) => Array.from({ length: count }, (_, i) => new Date(Date.parse(startIso) + i * 3600000).toISOString().replace(".000Z", "Z"));
const days = S.days(hours("2026-11-20T00:00:00Z", 48));
ok(days.length >= 1 && days.every((d) => /^\d{4}-\d\d-\d\d$/.test(d)), "napok listája dátumformátumú");
ok(S.days(hours("2026-11-20T00:00:00Z", 10)).length === 0, "20 óránál rövidebb nap nincs a listában");

function weather(startIso, count, f) {
  const ts = hours(startIso, count);
  const arr = (g) => ts.map((t, i) => g(i, Date.parse(t)));
  return { ts, hu: { shortwave_radiation: arr((i, ms) => f.ghi(i, ms)), cloud_cover: arr((i) => f.cloud(i)) } };
}
const sunGhi = (i, ms) => Math.max(0, Math.round(S.clearSky(S.sunPos(47.2, 19.4, ms - 1800000).el) * 0.6));
const W = weather("2026-06-20T22:00:00Z", 72, { ghi: sunGhi, cloud: () => 40 });
const day = "2026-06-21";
const E = { hourly_ts: hours("2026-06-20T00:00:00Z", 120), generation: { solar: hours("2026-06-20T00:00:00Z", 120).map((t, i) => Math.round(sunGhi(i, Date.parse(t) + 3600000) * 6)) }, solar_wind_forecast: { solar: hours("2026-06-20T00:00:00Z", 120).map(() => 1000) } };
const M = S.build({ W, E, day, nowMs: Date.parse("2026-06-21T10:30:00Z") });
ok(M.rows.length === 24, "nyári nap: 24 sor");
ok(M.rows.every((r) => S.localDate(r.start) === day), "minden sor ablaka a helyi napon kezdődik");
ok(M.rows[0].h === 0 && M.rows[23].h === 23, "helyi órák 0–23");
ok(M.rows.filter((r) => r.past).length > 0 && M.rows.filter((r) => !r.past).length > 0, "múlt és jövő órák szétválnak");
ok(M.rows.every((r) => r.ghi !== null && r.gen !== null), "minden órára van sugárzás és termelés");
ok(M.ghiSum !== null && M.ghiSum > 3 && M.ghiSum < 9, "napi összes sugárzás kWh/m² nagyságrendje: " + (M.ghiSum && M.ghiSum.toFixed(2)));
ok(M.genSum !== null && M.genSum > 0, "napi termelés összege számolható, ha minden óra megvan");
ok(M.sunrise !== null && M.sunset !== null && S.localHour(M.sunrise) <= 5 && S.localHour(M.sunset) >= 20, "nyári napfelkelte/napnyugta helyi ideje");
const best = M.rows.reduce((a, b) => (b.cs > a.cs ? b : a));
ok(best.h >= 12 && best.h <= 14, "a derült égbolti csúcs délben van (helyi óra " + best.h + ")");
ok(M.rows.every((r) => r.k === null || (r.k > 0 && r.k < 1.3)), "az átjutó rész értelmes tartományban van");

// --- hiány ≠ nulla
const W2 = JSON.parse(JSON.stringify(W)); const missIdx = W2.ts.findIndex((t) => S.localDate(Date.parse(t)) === day && S.localHour(Date.parse(t) - 3600000) === 12 && S.localDate(Date.parse(t) - 3600000) === day);
W2.hu.shortwave_radiation[missIdx] = null; W2.hu.cloud_cover[missIdx] = null;
const E2 = JSON.parse(JSON.stringify(E)); const ei = E2.hourly_ts.findIndex((t) => Date.parse(t) === Date.parse(W2.ts[missIdx]) - 3600000); E2.generation.solar[ei] = null;
const M2 = S.build({ W: W2, E: E2, day, nowMs: Date.parse("2026-06-22T00:00:00Z") });
const hole = M2.rows.find((r) => r.h === 12);
ok(hole.ghi === null && hole.cloud === null && hole.gen === null && hole.k === null, "a hiányzó óra értéke null, nem 0");
ok(M2.ghiSum === null && M2.genSum === null, "hiányos óránál a napi összeg sem számolódik");
ok(M2.ghiMissing === 1 && M2.genMissing === 1, "a hiányzó órák száma látszik");
const M3 = S.build({ W, E: null, day, nowMs: 0 });
ok(M3.rows.length === 24 && M3.rows.every((r) => r.gen === null && r.fc === null) && M3.genSum === null && !M3.hasGen, "termelési adat nélkül a termelés hiányzik, nem nulla");
ok(S.build({ W: null, E, day, nowMs: 0 }).rows.length === 0, "időjárási adat nélkül üres a modell");

// --- óraillesztés: a termelés az óra elejétől, a sugárzás az óra végén címkézett
const ri = M.rows.find((r) => r.h === 12); const ge = E.generation.solar[E.hourly_ts.findIndex((t) => Date.parse(t) === ri.start)];
ok(ri.gen === ge, "a termelés az azonos órás ablakhoz illeszkedik (start = ts − 1 óra)");

// --- 23 és 25 órás nap
const wsp = weather("2026-03-28T22:00:00Z", 60, { ghi: () => 0, cloud: () => 0 });
ok(S.build({ W: wsp, E: null, day: "2026-03-29", nowMs: 0 }).rows.length === 23, "tavaszi óraátállítás napja: 23 sor");
const wau = weather("2026-10-24T21:00:00Z", 60, { ghi: () => 0, cloud: () => 0 });
ok(S.build({ W: wau, E: null, day: "2026-10-25", nowMs: 0 }).rows.length === 25, "őszi óraátállítás napja: 25 sor");

console.log("\n" + n + " ellenőrzés rendben");
