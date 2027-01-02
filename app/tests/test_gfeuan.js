// Négy kérdés Európáról (E26, gfeuan.js) és a tárolási adat kiugró értékeinek szűrése (gfeuropa.js: credible).
// Kézzel felírt kis világon ismert eredménnyel, majd a mintafájlokon külön úton újraszámolva. Futtatás: node tests/test_gfeuan.js
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(typeof a === "number" && Math.abs(a - b) <= e, m + " (" + a + " helyett " + b + ")");
const EU = require("../assets/gfeuropa.js"), A = require("../assets/gfeuan.js"), read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
const H = 36e5, N = 9 * 24, hours = (day) => Array.from({ length: N }, (_, i) => new Date(Date.parse(day + "T00:00:00Z") + i * H).toISOString().replace(".000", "")); let ts = hours("2026-06-10"); const row = (f) => ts.map((_, i) => f(i, i % 24, Math.floor(i / 24)));
const zone = (load, gen, net, borders) => ({ load: { actual: row(load), forecast: null }, generation: Object.fromEntries(Object.keys(gen).map((k) => [k, row(gen[k])])), net_import_mw: net ? row(net) : null, net_borders: borders || [3, 3] });
const world = (zones, price, sto, X) => { const C = { hourly_ts: ts, zones }, E = { ts, zones: price || {}, flows: [] }, m = EU.model(C, E, X || null, Date.parse(ts[N - 1])); if (sto) EU.addStorage(m, { hourly_ts: ts, zones: sto }); return { m, C }; };
const bell = (c) => (h) => Math.max(0, 1 - Math.abs(h + 0.5 - c) / 5);                                   // c körül szimmetrikus napgörbe, 10 óra széles (téli nap)

console.log("[helyi idő]");
ok(A.local(Date.parse("2026-06-10T22:30:00Z"), "Europe/Budapest").day === "2026-06-11" && A.local(Date.parse("2026-06-10T22:30:00Z"), "Europe/Lisbon").h === 23, "a nap a helyi óra szerint vált");
{ const d = A.days(world({ AT: zone(() => 1000, { gas: () => 1000 }) }).m, "Europe/Budapest"); ok(d[0].at.length === 22 && d[1].at.length === 24 && d[1].at[0].h === 0 && d[1].at[0].i === 22, "nyári időben a budapesti nap 22 órakor (UTC) kezdődik"); }

console.log("[A1: tározók]");
const pr = (h) => (h < 6 ? 40 : h >= 17 && h < 21 ? 120 : 80), night = (h) => h < 6, eve = (h) => h >= 17 && h < 21;
{
  const { m } = world({ AT: zone(() => 1000, { gas: () => 1000 }) }, { AT: row((i, h) => pr(h)), BE: row((i, h) => pr(h)), CH: row(() => 50), PL: row((i, h) => pr(h)) },
    { AT: { gen: row((i, h) => (eve(h) ? 400 : 0)), pump: row((i, h) => (night(h) ? 300 : 0)) }, BE: { gen: row((i, h) => (night(h) ? 100 : 0)), pump: row((i, h) => (eve(h) ? 200 : 0)) }, CH: { gen: row(() => 50), pump: null }, PL: { gen: row((i, h) => (eve(h) && i < 24 ? 10 : 0)), pump: row((i, h) => (night(h) ? 300 : 0)) } });
  const Q = A.pumped(m), a = Q.rows.find((r) => r.z === "AT"), b = Q.rows.find((r) => r.z === "BE");
  ok(Q.rows.map((r) => r.z).join() === "AT,BE" && Q.out.slice().sort().join() === "CH,PL", "csak ahol mindkét irányban legalább 500 MWh és ár is van; a többi kiírva: " + Q.out);
  near(a.diff, 80, 1e-9, "árkülönbség"); near(b.diff, -80, 1e-9, "aki drágán tölt, annál negatív"); near(Q.diff, 0, 1e-9, "a sorok középső értéke"); ok(a.pays && !b.pays && Q.pays === 1, "megtérülés: legalább 1/(0,90·0,88)-szoros ár"); near(A.NEED, 1 / (0.9 * 0.88), 1e-12, "a szükséges arány a példagépé");
  near(a.net[(2 + 2) % 24], -300, 1e-9, "éjszaka szivattyúz (budapesti óra szerint)"); near(a.net[(18 + 2) % 24], 400, 1e-9, "este termel"); near(a.net[14], 0, 1e-9, "délben áll");
  ok(Q.inTop.h >= 2 && Q.inTop.h < 8 && Q.outTop.h >= 19 && Q.outTop.h < 23, "a közös csúcsórák: " + Q.inTop.h + ", " + Q.outTop.h);
}
{ // aki óránként csak egy irányt közöl; hiányzó óra
  const { m } = world({ AT: zone(() => 1, { gas: () => 1 }) }, { SK: row((i, h) => pr(h)), CZ: row((i, h) => pr(h)) }, { SK: { gen: row((i, h) => (eve(h) ? 400 : null)), pump: row((i, h) => (night(h) ? 300 : null)) }, CZ: { gen: row((i, h) => (h === 10 ? null : eve(h) ? 400 : 0)), pump: row((i, h) => (night(h) ? 300 : 0)) } });
  const Q = A.pumped(m), s = Q.rows.find((r) => r.z === "SK"), c = Q.rows.find((r) => r.z === "CZ"); near(s.net[4], -300, 1e-9, "egyirányú közlésnél a közölt irány számít"); ok(s.net[14] === null && c.net[12] === null && c.net[14] === 0, "ahol nincs adat, ott nincs érték, nem nulla");
}
{ // lehetetlenül nagy érték
  const put = (v, at) => row((i, h) => (i === at ? v : night(h) ? 300 : 0)), one = (v) => world({ AT: zone(() => 1, { gas: () => 1 }) }, { AT: row((i, h) => pr(h)) }, { AT: { gen: row((i, h) => (eve(h) ? 400 : 0)), pump: put(v, 100) } }).m;
  const m = one(60060.7); ok(m.sto.AT.pump[100] === null && m.spike.AT[100] === 60060.7 && m.sto.AT.pump[99] === 300 && m.sto.AT.pump[101] === 300, "a 60 061 MW-os óra hiánynak számít, a szomszédai maradnak");
  ok(one(1600).sto.AT.pump[100] === null && one(1400).sto.AT.pump[100] === 1400 && !one(1400).spike.AT, "a szokásos nagy érték ötszöröséig valódinak vesszük"); ok(one(900).sto.AT.pump[100] === 900, "1000 MW alatt nem szűrünk");
  const big = world({ AT: zone(() => 1, { gas: () => 1 }) }, {}, { DE_LU: { gen: row((i, h) => (eve(h) ? 8000 : 0)), pump: row((i, h) => (night(h) ? 9000 : 0)) } }).m; ok(big.sto.DE_LU.pump[2] === 9000 && !big.spike.DE_LU, "a valódi nagy tározók értéke megmarad");
  const Q = A.pumped(m); near(Q.rows[0].buy, 40, 1e-9, "a kiugró óra nem torzítja az átlagárat"); ok(Q.spikes.length === 1 && Q.spikes[0].z === "AT" && Q.spikes[0].v === 60060.7 && /60.061.MW/.test(A.answer("pumped", Object.assign({}, Q, { rows: Q.rows.concat(Q.rows) }), false).meta.map((x) => x[1]).join(" ")), "a lap kiírja a kiszűrt értéket");
}

console.log("[A2: naphullám]");
ts = hours("2026-12-10");                                                                           // nyáron a nappali nullát a közös modell hibás adatnak venné
{
  const g = (c, top) => { const f = bell(c); return (i, h) => top * f(h); }, w = { GR: [10.3, 1000], HU: [10.6, 1000], PT: [12.75, 600], SI: [11, 50] }, zs = {}, price = {};
  Object.keys(w).forEach((z) => { const f = g(w[z][0], w[z][1]); zs[z] = zone(() => 2000, { solar: f, gas: (i, h) => 2000 - f(i, h) }); price[z] = row((i, h) => (h >= 9 && h < 15 ? 50 : 100)); });
  zs.BG = zone(() => 2000, { solar: (i, h) => (h >= 20 || h < 2 ? 300 : 500 * bell(10.5)(h)), gas: () => 1000 });
  zs.RO = zone(() => 2000, { solar: (i, h) => (h === 10 ? null : 1000 * bell(10.4)(h)), gas: () => 1000 });
  const Q = A.wave(world(zs, price).m), r = (z) => Q.rows.find((x) => x.z === z);
  ok(Q.rows.map((x) => x.z).join() === "GR,HU,PT", "keletről nyugatra; a kis csúcsú és a hiányos ország kimarad: " + Q.rows.map((x) => x.z)); ok(Q.out.indexOf("SI") >= 0 && Q.out.indexOf("RO") >= 0 && Q.dim.join() === "BG", "ahol nappali óra hiányzik, ott nincs közép; ahol sötétben is sok a naptermelés, ott nem mérhető");
  near(r("GR").mid, 10.3, 0.05, "a szimmetrikus napgörbe közepe"); near(r("PT").mid, 12.75, 0.05, "Portugália közepe"); ok(Q.first.z === "GR" && Q.end.z === "PT", "az első és az utolsó ország"); ok(r("HU").days === 9, "minden teljes nap számít");
  const f = bell(10.6), core = [9, 10, 11].map((h) => f(h)), day = (6 * 50 + 18 * 100) / 24; near(r("HU").drop, 50 - day, 1e-9, "a déli három óra ára mínusz a napi átlag"); near(r("HU").share, 100 * 1000 * (core[0] + core[1] + core[2]) / 6000, 1e-9, "a napenergia aránya délben");
  // a delelés: független képlettel (az időegyenlet rövid alakja), a hosszúságból fokonként 4 perc
  const eot = (doy) => { const B = 2 * Math.PI * (doy - 81) / 364; return 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B); };
  ["GR", "HU", "PT"].forEach((z) => near(A.noon(z, Date.parse("2026-06-18T00:00:00Z")), 12 - EU.CENTER[z].lon / 15 - eot(169) / 60, 0.03, z + ": a delelés ideje")); near(A.noon("HU", Date.parse("2026-12-26T00:00:00Z")), 12 - EU.CENTER.HU.lon / 15 - eot(360) / 60, 0.03, "a delelés télen");
  ok(Q.hi.n + Q.lo.n === 3 && Q.both === 3, "minden ország az egyik csoportban"); const t = A.answer("wave", Q, false), min = Math.round((r("PT").mid - r("GR").mid) * 60); ok(t.a.indexOf(Math.floor(min / 60) + " óra " + (min % 60) + " perc") > 0 && min >= 144 && min <= 150 && /Görögország, 11:1[789]/.test(t.p[0]) && /Portugália, 13:4[2-6]/.test(t.p[0]), "a válasz budapesti téli időben: " + t.a + " " + t.p[0]);
  // a súlypont energiával súlyozott átlag, nem medián: ferde napgörbén a kettő eltér (E75)
  const skew = [[6, 100], [7, 900], [8, 300], [9, 150], [10, 100], [11, 100], [12, 100], [13, 100], [14, 100]], all = skew.reduce((a, x) => a + x[1], 0), sk = (i, h) => { const q = skew.find((x) => x[0] === h); return q ? q[1] : 0; }, S = A.wave(world({ HU: zone(() => 2000, { solar: sk, gas: () => 1000 }), AT: zone(() => 2000, { solar: sk, gas: () => 1000 }) }, {}).m);
  near(S.rows[0].mid, skew.reduce((a, x) => a + (x[0] + 0.5) * x[1], 0) / all, 1e-9, "a súlypont: az órák energiával súlyozott átlaga"); ok(S.rows[0].mid - (7 + (all / 2 - 100) / 900) > 0.5, "ferde napgörbén ez nem a fele-fele időpont");
  const how = (e) => A.answer("wave", Q, e).meta.map((x) => x[1]).join(" "); ok(/energiával súlyozott átlaga/.test(how(false)) && /energy-weighted average/.test(how(true)) && !/kiegyenlíti/.test(how(false)), "a magyar és az angol leírás ugyanazt a képletet írja le");
  // a mérési időszak az utolsó nappali órával ér véget, nem a következő nap első órájában
  const lastDay = ts.filter((x) => x.slice(11, 13) === "23").pop().slice(0, 10), end = A.local(Q.to - 1, "Europe/Budapest"); ok(end.day === lastDay && end.h < 19, "az időszak vége az utolsó teljes nap délutánja: " + JSON.stringify(end));
}

ts = hours("2026-06-10");
console.log("[A3: nettó import]");
{
  const zs = { AT: zone(() => 1000, { gas: () => 800, wind: () => 0 }, () => 200), CZ: zone(() => 1000, { gas: () => 1250, wind: () => 0 }, () => -250),
    SK: zone(() => 1000, { gas: () => 900, wind: () => 0 }, (i) => (i >= 94 && i < 118 ? 900 : 100)), BA: zone(() => 1000, { gas: () => 1000, wind: () => 0 }, () => 600), RO: zone(() => 1000, { gas: () => 900, wind: () => 0 }, () => 100, [4, 5]),
    PL: zone(() => 1000, { gas: () => 1000, wind: () => 0 }, (i, h, d) => (d % 2 ? null : 0)) };
  const X = { hourly_ts: ts, load: { actual: row(() => 1000) }, generation: { gas: row(() => 700), wind: row(() => 0) } }, home = { hourly_ts: ts, net_import_mw: row((i, h, d) => (d === 3 && h === 5 ? 5000 : 300)), complete: row((i, h, d) => !(d === 3 && h === 5)) };
  const { m, C } = world(zs, {}, null, X), Q = A.trade(m, C, home), r = (z) => Q.rows.find((x) => x.z === z);
  ok(Q.rows.map((x) => x.z).join() === "HU,AT,SK,CZ", "sorrend az arány szerint: " + Q.rows.map((x) => x.z)); near(r("HU").v, 30, 1e-9, "Magyarország: a data.json nettó importja, a hiányos óra napja nélkül"); near(r("AT").v, 20, 1e-9, "Ausztria"); near(r("CZ").v, -25, 1e-9, "az export negatív");
  ok(Q.n === 7 && r("AT").n === 7 && r("HU").n === 6, "az utolsó hét teljes nap: " + Q.n + ", " + r("HU").n); ok(r("SK").n === 6, "a nap, amelyen a mérleg 80 %-kal nyitott, kimarad"); near(r("SK").v, 100 * r("SK").net / r("SK").load, 1e-9, "az arány a megbízható napoké"); near(r("SK").hi, 10, 1e-9, "a hibás nap nem lesz szélsőérték");
  ok(Q.open.join() === "BA" && Q.out.indexOf("RO") >= 0 && Q.out.indexOf("PL") >= 0, "nyitott mérleg, hiányzó határ és hiányos sor külön: " + Q.open + " | " + Q.out); ok(Q.imp === 3 && /4 országból 3 importált, 1 exportált/.test(A.answer("trade", Q, false).p.join(" ")), "az importőrök száma");
}

console.log("[A4: esti rámpa]");
{
  // helyi 17 és 20 óra között 1000-ről 1300 MW-ra nő a maradék terhelés; a szélerőmű végig 100 MW
  const up = (off) => (i, h) => { const l = (h + off) % 24; return 1100 + (l <= 17 ? 0 : l >= 20 && l < 23 ? 300 : l < 20 ? 100 * (l - 17) : 0); }, w = { wind: () => 100, gas: () => 1000 };
  const zs = { AT: zone(up(2), w), PT: zone(up(1), w), GR: zone(up(3), w), CZ: zone(up(2), { gas: () => 1000 }), SK: zone((i, h, d) => (h === 16 && d > 1 ? null : up(2)(i, h)), w), CH: zone(up(2), { solar: (i, h) => (h === 17 ? null : 500 * bell(11)(h)), gas: () => 1000 }) };
  const { m } = world(zs), Q = A.ramps(m), r = (z) => Q.rows.find((x) => x.z === z), avg = 1100 + (100 + 200 + 300 * 3) / 24;
  ok(Q.rows.length === 3 && ["AT", "PT", "GR"].every((z) => r(z)), "ahol a maradék terhelés nem ismert, az ország kimarad: " + Q.rows.map((x) => x.z)); ok(["CZ", "SK", "CH"].every((z) => Q.out.indexOf(z) >= 0), "a kimaradók kiírva: " + Q.out);
  ["AT", "PT", "GR"].forEach((z) => { near(r(z).mw, 300, 1e-9, z + ": háromórás növekedés"); near(r(z).pct, 100 * 300 / avg, 1e-9, z + ": a napi átlagfogyasztáshoz képest"); ok(r(z).h === 17, z + ": helyi 17 órakor kezdődik"); });
  ok(r("AT").days.length === 8, "a két csonka szélső nap közül egyik sem számít teljesnek"); ok(A.rest(m, "CZ", 5) === null && A.rest(m, "AT", 0) === m.l.AT[0] - 100, "maradék terhelés: fogyasztás mínusz nap és szél");
}

console.log("[szövegek]");
{
  const J = (f) => read("demo-" + f + ".json"), C = J("countries"), m = EU.model(C, J("europe"), J("engineer"), Date.parse("2026-11-23T12:00:00Z")); EU.addStorage(m, J("storage"));
  const Q = { pumped: A.pumped(m), wave: A.wave(m), trade: A.trade(m, C, J("data")), ramps: A.ramps(m) };
  Object.keys(Q).forEach((k) => [false, true].forEach((en) => {
    const t = A.answer(k, Q[k], en), all = [t.q, t.a].concat(t.p, t.meta.map((x) => x.join(": "))).join("\n"); ok(!/NaN|undefined|null|Infinity|\[object/.test(all), k + ": nincs hibás érték a szövegben"); ok(!/ (?:MW|GW|GWh|€\/MWh)(?![a-z])/.test(all), k + ": a szám és a mértékegysége egy sorban marad");
    const names = Object.values(EU.NAMES).map((x) => x[1]); let bare = all; names.forEach((x) => { bare = bare.split(x).join(""); }); if (en) ok(!/[áéíóöőúüűÁÉÍÓÖŐÚÜŰ]/.test(bare), k + ": az angol szövegben nincs magyar betű: " + (bare.match(/.{0,20}[áéíóöőúüű].{0,20}/) || "")); else ok(!/\báram/i.test(all), k + ": nem „áram”");
    ok(t.meta.length >= 3 && t.meta.every((x) => x[0] && x[1].length > 5), k + ": időszak, lefedettség és számítás is van");
  }));
  ok(A.answer("trade", { rows: [] }, false) === null && A.answer("wave", null, true) === null, "adat nélkül nincs válasz"); ok(/nem bizonyít okot/.test(A.answer("wave", Q.wave, false).p.join(" ")), "az együttmozgás nem ok");
  // külön úton: a nyers fájlból, a modell nélkül
  const z = "AL", R = C.zones[z], tz = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Budapest", dateStyle: "short" }), by = {}; C.hourly_ts.forEach((t, i) => { const d = tz.format(Date.parse(t)); (by[d] = by[d] || []).push(i); });
  let L = 0, I = 0; Q.trade.rows.find((r) => r.z === z).day.forEach((d) => { if (d) by[d.day].forEach((i) => { L += R.load.actual[i]; I += R.net_import_mw[i]; }); }); near(Q.trade.rows.find((r) => r.z === z).v, 100 * I / L, 1e-6, z + ": a nettó import aránya a nyers fájlból is ennyi");
  const w = Q.ramps.rows.find((r) => r.z === "AT"), A2 = C.zones.AT; w.days.forEach((d) => { const ix = by[d.day], rest = ix.map((i) => A2.load.actual[i] - (A2.generation.solar ? A2.generation.solar[i] : 0) - A2.generation.wind[i]); let top = -Infinity; for (let h = 14; h <= 19; h++) top = Math.max(top, rest[h + 3] - rest[h]); near(d.mw, top, 1e-6, "Ausztria, " + d.day + ": a rámpa a nyers fájlból is ennyi"); });
}

console.log("[lista és tengely]");
{
  const rows = Array.from({ length: 31 }, (_, i) => ({ z: i === 20 ? "HU" : "Z" + i })), id = (a) => a.map((r) => r.z).join();
  ok(id(A.cut(rows, 3, "head")) === "Z0,Z1,Z2,HU" && A.cut(rows, 4, "ends").length === 5 && id(A.cut(rows, 4, "ends")) === "Z0,Z1,HU,Z29,Z30", "a rövid listában mindig ott van Magyarország, a sorrend marad"); ok(id(A.cut(rows, 4, "even")) === "Z0,Z10,HU,Z30" && A.cut(rows.slice(0, 5), 4, "head").length === 5, "egyenletes ritkítás a két szélsővel; egy-két sort nem rejt el");
  [[-36, 62], [0, 200], [-130.9, 11.2], [-14, 75], [0, 1], [3, 189]].forEach(([a, b]) => { const s = A.scale(a, b); ok(s.lo <= a && s.hi >= b && s.ticks.length >= 3 && s.ticks.length <= 7 && s.at(s.lo) === 0 && s.at(s.hi) === 100 && s.ticks[0] === s.lo, "tengely " + a + "…" + b + ": " + s.ticks); });
}
console.log((bad ? "HIBÁS: " + bad + " / " : "gfeuan: ") + n + " ellenőrzés" + (bad ? "" : " rendben")); process.exit(bad ? 1 : 0);
