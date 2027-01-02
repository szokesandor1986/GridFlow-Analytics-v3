// Európai rendszerállapot (assets/gfstate.js) böngésző nélkül: a frekvencia utolsó perce és 60 perces görbéje, a hat mutató összege, változása, lefedettsége, az ár súlyozása, hiány és nulla.
"use strict";
const S = require("../assets/gfstate.js"), G = require("../assets/gfeuropa.js");
let n = 0;
const check = (c, m) => { n++; if (!c) { console.error("HIBA:", m); process.exitCode = 1; } }, near = (a, b, m, e) => check(typeof a === "number" && Math.abs(a - b) < (e || 1e-6), m + " (" + a + " / " + b + ")");
const MIN = 6e4, H = 36e5;

// ---- frekvencia: 1440 perc; az utolsó két perc még nem érkezett meg, az utolsó órában egy háromperces kimaradás van
const t0 = Date.parse("2027-01-01T09:06:00Z"), mean = Array.from({ length: 1440 }, (_, i) => +(50 + 0.02 * Math.sin(i / 7)).toFixed(4)); mean[1439] = mean[1438] = null; mean[1400] = mean[1401] = mean[1402] = null; mean[1437] = 49.9837; mean[300] = 49.94;
const lo = mean.map((v) => (v == null ? null : +(v - 0.012).toFixed(3))), hi = mean.map((v) => (v == null ? null : +(v + 0.011).toFixed(3))); lo[200] = 49.871; hi[700] = 50.093;
const F = { generated_utc: "2027-01-02T09:06:38Z", minute: { t0: "2027-01-01T09:06:00Z", step: 60, mean, min: lo, max: hi } }, last = t0 + 1437 * MIN, f = S.freq(F, last + 20 * MIN);
check(f.f === 49.9837 && f.t === last, "a legutóbbi mért perc, nem az üres sorvég (" + new Date(f.t).toISOString() + ")");
near(f.dev, -16.3, "eltérés az 50 Hz-től, mHz"); check(f.band === "in" && f.state === "fresh", "normál sávban, friss");
check(f.hour.length === 60 && f.hour[59].t === last && f.hour[0].t === last - 59 * MIN, "60 perc, a legutóbbi méréssel a végén");
check(f.got === 57 && f.hour.filter((p) => p.v == null).length === 3 && f.hour.every((p) => p.v === null || p.v === mean[Math.round((p.t - t0) / MIN)]), "a görbe pontjai a mért percátlagok, a hiányzó perc hiány marad");
check(f.day.lo.v === 49.871 && f.day.lo.t === t0 + 200 * MIN && f.day.hi.v === 50.093 && f.day.hi.t === t0 + 700 * MIN, "a 24 óra másodperces szélső értékei és idejük"); check(f.day.out === 1 && f.day.n === 1435, "a ±50 mHz-en kívüli percek száma a mért percekből");
check(S.freq(F, last + 2 * H).state === "late" && S.freq(F, last + 4 * H).state === "old", "másfél óra után késleltetett, három óra után elavult");
check(S.freq(null) === null && S.freq({ minute: null }) === null && S.freq({ minute: { t0: F.minute.t0, step: 60, mean: [null, null] } }, 0) === null, "mérés nélkül nincs érték");
const off = (v) => S.freq({ minute: { t0: F.minute.t0, step: 60, mean: [v] } }, t0); check(off(49.95).band === "in" && off(49.94).band === "out" && off(50.06).band === "out" && off(49.79).band === "far", "a normál sáv (±50 mHz) és a ±200 mHz-es határ külön áll"); check(off(50).hour.length === 60 && off(50).got === 1, "egyetlen mért perc is 60 perces ablakban áll");
{ const T = S.trace(f.hour, 236, 80), parts = T.line.split("M").slice(1), pts = T.line.replace(/[ML]/g, " ").trim().split(/\s+/).map(Number);
  check(parts.length === 2, "a kimaradásnál a vonal megszakad"); check(pts.length === 2 * 57, "annyi pont, ahány mért perc");
  let j = 0, ok = true; f.hour.forEach((p, k) => { if (p.v == null) return; const x = pts[2 * j], y = pts[2 * j + 1]; j++; ok = ok && Math.abs(x - k / 59 * 236) < 0.006 && Math.abs(50 + (40 - y) / 40 * T.R / 1000 - p.v) < 0.0001; }); check(ok, "minden pont visszaszámolva a mért érték (0,1 mHz-en belül)");
  near(T.y(50), 40, "az 50 Hz a középvonal"); check(T.R === 60, "nyugodt órában ±60 mHz a lépték"); const w = f.hour.map((p) => Object.assign({}, p)); w[10].lo = 49.852; const q = S.trace(w, 236, 80); check(q.R === 160 && q.y(49.852) <= 80, "nagy kilengésnél a lépték nő, a szélső érték sem lóg ki (" + q.R + ")"); }

// ---- az órás modell: 60 óra, a 43. (19:00) a „most”; a naperőművek nappal termelnek
const N = 60, NOW = 43, sun = (i) => (i % 24 >= 6 && i % 24 <= 16 ? 1000 : 0), ts = Array.from({ length: N }, (_, h) => new Date(Date.UTC(2026, 11, 20, h)).toISOString().replace(".000Z", "Z")), fill = (v) => Array.from({ length: N }, (_, i) => (i > NOW ? null : typeof v === "function" ? v(i) : v)), all = (v) => Array.from({ length: N }, (_, i) => (typeof v === "function" ? v(i) : v));
const C = { hourly_ts: ts, co2: { factors: { nuclear: 12, gas: 490, coal: 820, solar: 48, wind: 11, bio: 230, hydro: 24, other: 700 } }, zones: {
  FR: { generation: { nuclear: fill(40000), wind: fill((i) => 5000 + 100 * i), solar: fill(sun) }, load: { actual: fill((i) => 50000 + 10 * i) } },
  PL: { generation: { coal: fill(10000), wind: fill(2000), solar: fill(sun) }, load: { actual: fill((i) => (i === NOW - 1 ? null : 15000)) } },
  GR: { generation: { gas: fill((i) => (i === NOW - 1 ? null : 3000)), wind: fill(500), solar: fill(sun) }, load: { actual: fill(4000) } },
  NO_1: { generation: { hydro: fill(4000) }, load: { actual: fill(3000) } }, NO_2: { generation: { hydro: fill(5000) }, load: { actual: fill(2000) } }, NO_3: { generation: { hydro: fill(1000) }, load: { actual: fill(1000) } }, NO_4: { generation: { hydro: fill(1000) }, load: { actual: fill(1000) } }, NO_5: { generation: { hydro: fill(1000) }, load: { actual: fill(1000) } },
  LV: { generation: { hydro: fill(200) }, load: { actual: fill(0) } } } };
const E = { ts, flow_ts: ts, flows: [], zones: { FR: all((i) => (i === NOW + 6 ? 100 : 50)), PL: all(200), GR: all((i) => (i > NOW + 2 ? null : 300)), NO_1: all(-10), SK: all(70) } };
const m = G.model(C, E, null), at = Date.parse(ts[NOW]) + H + 90 * MIN, M = S.model(G, m, at);
check(m.ts[m.now] === ts[NOW] && M.load.state === "fresh" && M.load.from === Date.parse(ts[NOW]) && M.load.end - M.load.from === H, "a mutatók a „most” óráján állnak, saját időszakkal");
near(M.load.v, 50430 + 15000 + 4000 + 8000, "fogyasztás: Norvégia az árzónáiból"); check(M.load.n === 4 && M.load.zones.indexOf("LV") < 0, "a 0 MW fogyasztás nem valódi: Lettország hiányzik, nem nullával szerepel");
check(M.load.delta === null, "ha a 15 GW-os ország előző órája hiányzik, a változás nem számolható (80 %)"); check(M.load.line === null || M.load.lineN === 3, "a 24 órás vonal csak a végig közlő országokból áll");
near(M.gen.v, 40000 + 9300 + 12000 + 3500 + 12000 + 200, "termelés"); near(M.gen.delta, 100, "a változásban csak a mindkét órára közlő ország szerepel: Görögország hiánya nem „csökkenés”");
check(M.gen.lineN === 4 && M.gen.line.length === 24, "a vonalhoz a hiányos Görögország kimarad (" + M.gen.lineN + ")"); near(M.gen.line[23] - M.gen.line[22], 100, "a vonal utolsó lépése a valódi változás");
near(M.wind.v, 9300 + 2000 + 500, "szél"); near(M.wind.share, 100 * 11800 / (49300 + 12000 + 3500), "a szél aránya ugyanabból a körből, mint a térkép nap- és szélaránya"); check(M.solar.v === 0 && M.solar.share === 0 && M.solar.state === "fresh", "éjszaka a 0 GW naptermelés valódi nulla, nem hiány");
near(M.co2.v, (40000 * 12 + 9300 * 11 + 10000 * 820 + 2000 * 11 + 3000 * 490 + 500 * 11 + 12000 * 24 + 200 * 24) / (49300 + 12000 + 3500 + 12000 + 200), "CO₂-intenzitás a termeléssel súlyozva");
{ const i = NOW + 2, w = (z) => { const a = m.l[z].filter((v) => v > 0); return a.reduce((s, v) => s + v, 0) / a.length; }, P = S.market(G, m, Date.parse(ts[i]) + 30 * MIN), W = { FR: w("FR"), PL: w("PL"), GR: w("GR"), NO_1: w("NO_1") }, sum = Object.values(W).reduce((a, b) => a + b, 0);
  check(P.i === i, "az ár a most érvényes óráé, nem a termelésé"); near(P.v, (50 * W.FR + 200 * W.PL + 300 * W.GR - 10 * W.NO_1) / sum, "fogyasztással súlyozott átlag, a negatív ár is benne van"); check(P.n === 4 && P.zones === 5, "Szlovákia fogyasztás nélkül nem súlyozható, de az ára közölt (" + P.n + "/" + P.zones + ")");
  near(P.delta, 0, "változatlan árnál nincs változás"); const Q = S.market(G, m, Date.parse(ts[NOW + 6]) + 5 * MIN); near(Q.delta, 50 * W.FR / (W.FR + W.PL + W.NO_1), "a változásban csak a mindkét órára árazott zónák vannak"); check(Q.n === 3, "akinek a mostani órára nincs ára, kimarad"); }
check(S.market(G, m, Date.parse(ts[0]) - H) === null && S.model(G, null, at) === null, "adat nélkül nincs ár és nincs modell");
{ const q = S.model(G, m, Date.parse(ts[N - 1]) + 9 * H); check(q.price.state === "old" && q.load.state === "old", "régi adat: elavult"); const c = JSON.parse(JSON.stringify(C)); c.zones.DE_LU = { generation: { gas: Array.from({ length: N }, (_, i) => (i < 20 ? 60000 : null)) } }; const r = S.model(G, G.model(c, E, null), at); check(r.gen.state === "part", "nagy ország hiányában hiányos, nem friss"); }
check(S.state("gen", null, 0) === "none" && ["freq", "gen", "flow", "price", "gas"].every((k) => S.LIMIT[k][0] <= S.LIMIT[k][1]) && Object.keys(S.STATES).every((k) => S.STATES[k].length === 2), "az állapotok és a küszöbök teljesek, két nyelven");
{ const X = G.model(null, E, { hourly_ts: ts, generation: { gas: fill(2000) }, load: { actual: fill(4500) } }), q = S.model(G, X, at); check(q && q.gen === null && q.wind === null && q.co2 === null, "az európai fájl nélkül a magyar termelés nem európai összeg"); }
{ const s = S.spark([1, 2, 3], 100, 24, false), z = S.spark([5, 5, 5], 100, 24, true); check(!/NaN/.test(s + z), "az állandó sor sem ad hibás rajzot"); }
console.log("gfstate: " + n + " ellenőrzés");
