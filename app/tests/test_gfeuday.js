"use strict";
// „Európa egy nap mozgásban”: a jelenet adatrésze – teljes sorok, hiány ≠ 0, tárolók, viszonyítási alap, pontsűrűség, a nap helye.
const fs = require("fs"), path = require("path"), G = require("../assets/gfeuropa.js"), D = require("../assets/gfeuday.js");
let fail = 0; const check = (ok, name) => { console.log((ok ? "  OK   " : "  HIBA ") + name); if (!ok) fail++; };

// ---- kis, kézzel számolható modell: 30 óra, három ország
const n = 30, ts = Array.from({ length: n }, (_, i) => new Date(Date.UTC(2026, 11, 25, i)).toISOString()), full = (v) => ts.map((_, i) => (typeof v === "function" ? v(i) : v));
const model = (o) => Object.assign({ ts, now: 29, whole: 29, from: 6, to: 29, odd: {}, price: { AT: full(80), DE_LU: full(100), NO_1: full(20), NO: full(999) }, flows: [{ a: "AT", b: "HU", mw: full(-500) }, { a: "AT", b: "CZ", mw: full((i) => (i === 20 ? null : 300)) }],
  l: { AT: full(6000), HU: full(5000), FR: full(50000) }, g: { AT: { hydro: full(4000), wind: full((i) => i * 10) }, HU: { nuclear: full(1900), solar: full((i) => (i % 24 === 11 ? 900 : 0)) }, FR: { nuclear: full(40000), wind: full(7000) } } }, o);
let m = model(), F = D.frames(G, m);
check(F && F.list.length === 24 && F.to === 29 && F.from === 6 && F.list[23].ts === ts[29], "az utolsó 24 teljes óra a közölt „most”-ig");
check(F.list[23].load === 61000 && F.list[23].gen.nuclear === 41900 && F.list[23].gen.wind === 7290 && F.list[0].gen.wind === 7060, "az órák összegei kézzel számolva is ennyi");
check(F.list.every((f) => f.gen.gas === null && f.gen.coal === null) && F.gen.gas.set.length === 0, "senki által nem közölt erőműfajta: nincs adat, nem 0");
check(F.list[5].trade === 500 && F.borders === 1, "a hiányos határ nem számít bele a határokon átfolyó összegbe");
check(F.list[0].price.mid === 80 && F.list[0].price.n === 3 && F.list[0].price.hi === 100, "középső ár: a több zónás ország összevont sora nem számít külön piacnak");
check(F.sto === null && F.list.every((f) => f.sto === null), "tárolóadat nélkül nincs tárolóérték");

// ---- egyetlen hiányzó óra: az ország az egész sorból kimarad, különben az összeg hamisan esne
m = model(); m.g.FR.nuclear[15] = null; F = D.frames(G, m);
check(F.gen.nuclear.set.join() === "HU" && F.gen.nuclear.miss.join() === "FR" && F.list.every((f) => f.gen.nuclear === 1900), "hiányos sor: az ország kimarad, és meg is van nevezve");
m = model(); m.l.HU = full(null); F = D.frames(G, m); check(F.load.set.join() === "AT,FR" && F.list[3].load === 56000, "teljesen üres sor nem számít közlőnek");
// a legfrissebb órák még hiányosak: annyit lép vissza, amennyit a teljesebb kép megér (legfeljebb 12 órát)
m = model(); [28, 29].forEach((i) => { m.g.FR.nuclear[i] = null; m.l.FR[i] = null; }); F = D.frames(G, m);
check(F.to === 27 && F.list.length === 24 && F.load.set.includes("FR"), "ha az utolsó órák hiányosak, az utolsó teljes 24 óra látszik");
// egy nagy ország egyetlen sora (a fogyasztása) 7 órája késik: hosszú, 48 órás adaton visszalép; apró ország miatt nem; 12 óránál tovább soha
const long = Array.from({ length: 48 }, (_, i) => new Date(Date.UTC(2026, 11, 25, i)).toISOString()), run = (v) => long.map(() => v);
const late = (z, h) => { const M2 = { ts: long, now: 47, whole: 47, from: 24, to: 47, odd: {}, price: {}, flows: [], l: { DE_LU: run(50000), FR: run(60000), HR: run(500) }, g: { FR: {} } }; D.FUELS.forEach((k) => { M2.g.FR[k] = run(5000); }); for (let i = 48 - h; i < 48; i++) M2.l[z][i] = null; return D.frames(G, M2); };
check(late("DE_LU", 7).to === 40 && late("DE_LU", 7).load.set.length === 3, "késő nagy ország: az utolsó olyan nap látszik, amelyben a fogyasztása is teljes");
check(late("HR", 7).to === 47 && late("HR", 7).load.miss.join() === "HR", "apró ország késése miatt nem lesz régebbi a kép; az ország meg van nevezve");
check(late("DE_LU", 15).to === 47 && late("DE_LU", 15).load.miss.join() === "DE_LU", "12 óránál régebbre nem lép vissza");
check(D.frames(G, model({ now: 20 })) === null && D.frames(G, null) === null && D.frames(G, model({ g: {}, l: {} })) === null, "24 óránál rövidebb vagy üres adatból nincs jelenet");
// több zónás ország: a zónák összege; ha egy zóna hiányzik, az az óra hiány
m = model({ g: { NO_1: { hydro: full(1000) }, NO_2: { hydro: full(500) } }, l: { NO_1: full(900), NO_2: full(300) } });
check(D.fuel(G, m, "NO", "hydro", 5) === 1500 && D.fuel(G, m, "NO", "gas", 5) === undefined && D.demand(G, m, "NO", 5) === 1200, "zónás ország: a zónák összege");
m.g.NO_2.hydro[5] = null; m.l.NO_2[5] = null; check(D.fuel(G, m, "NO", "hydro", 5) === null && D.demand(G, m, "NO", 5) === null, "hiányzó zónánál az ország összege is hiány");

// ---- látvány: arány, pontok, napállás
F = D.frames(G, model()); const P = D.peaks(G, model(), F);
check(P.cap.wind === 7290 && P.load === 61000 && P.cap.gas === 1, "viszonyítási alap: a legnagyobb óra; adat nélkül sem oszt nullával");
check(D.share(3645, 7290) === 0.5 && D.share(null, 10) === 0 && D.share(20, 10) === 1, "arány 0 és 1 között");
check(D.dots(80000) === 20 && D.dots(40) === 0 && D.dots(700) === 1 && D.dots(null) === 0 && D.dots(-15000) === 4 && D.dots(1e6) === 30, "nagyjából 4 GW-onként egy pont");
const at = (h) => D.sunX(G.sun(Date.UTC(2026, 11, 26, h)).l); check(at(6) > at(9) && at(9) > at(12) && at(12) > at(15), "a nap a képen keletről nyugatra halad");

// ---- a videóra is rákerülő, lényeges hiányok
m = model(); m.g.FR.wind[15] = null; m.g.AT.hydro[15] = null; F = D.frames(G, m); const gaps = Object.fromEntries(D.holes(G, F).map((x) => [x.key, x.zones.join()]));
check(gaps.wind === "FR" && gaps.hydro === "AT" && Object.keys(gaps).length === 2 && F.list[3].gen.hydro === null, "nagy széltermelő hiánya és az egyetlen közlő hiánya: mindkettő meg van nevezve");
m = model(); m.g.FR.wind = m.g.FR.wind.map(() => 100000); m.g.HU.wind = m.g.FR.wind.map((_, i) => (i === 15 ? null : 50)); check(D.holes(G, D.frames(G, m)).length === 0, "kis rész hiánya nem kap csillagot (az oldal szövege azt is felsorolja)");
m = model(); m.g.HU.solar[15] = null; m.g.AT.solar = m.g.HU.solar.map(() => 50); F = D.frames(G, m); check(D.holes(G, F).some((x) => x.key === "solar" && x.zones.join() === "HU"), "a sor nagyobb részét adó ország hiánya akkor is, ha nem a nagy termelők egyike");
check(D.holes(G, D.frames(G, model())).length === 0, "teljes adatnál nincs csillag");

// ---- a mintafájlokkal is összeáll, és minden összeg a kihagyott országok nélkül értendő
const read = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, "..", f), "utf8")), M = G.model(read("demo-countries.json"), read("demo-europe.json"), read("demo-engineer.json")); G.addStorage(M, read("demo-storage.json"));
F = D.frames(G, M); check(F && F.list.length === 24 && F.load.set.length >= 5, "a mintaadatból 24 óra áll össze (" + (F && F.load.set.length) + " ország fogyasztása)");
check(F && D.FUELS.every((k) => F.gen[k].set.every((z) => F.list.every((f) => D.fuel(G, M, z, k, f.i) != null))), "egy sorban csak olyan ország van, amelynek mind a 24 órája megvan");
check(F && F.list.every((f) => !f.sto || (f.sto.level >= 0 && f.sto.level <= 1)), "a tározó rajzolt vízszintje 0 és 1 között marad");
process.exit(fail ? 1 : 0);
