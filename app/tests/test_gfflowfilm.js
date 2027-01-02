"use strict";
// Az európai áramlási térkép videója (E70): az adatrész – teljes sorok, hiány ≠ 0, kimaradó határok megnevezése, a nap helye, a záró kép számai.
const EU = require("../assets/gfeuropa.js"), F = require("../assets/gfflowfilm.js");
let fail = 0; const check = (ok, name) => { console.log((ok ? "  OK   " : "  HIBA ") + name); if (!ok) fail++; };
const ts = Array.from({ length: 48 }, (_, i) => new Date(Date.UTC(2026, 11, 25, i)).toISOString()), run = (v) => ts.map((_, i) => (typeof v === "function" ? v(i) : v)), flow = (a, b, v) => ({ a, b, key: a + "-" + b, mw: run(v) });
const model = (flows, o) => Object.assign({ ts, now: 47, flows }, o);

// ---- kézzel számolható nap: FR → ES 1000 MW (a 30. órában 3000), az AT–HU iránya megfordul
let D = F.day(EU, model([flow("FR", "ES", (i) => (i === 30 ? 3000 : 1000)), flow("AT", "HU", (i) => (i < 36 ? 400 : -600))]));
check(D.frames.length === 24 && D.from === 24 && D.to === 47 && D.frames[0].ts === ts[24] && D.frames[23].ts === ts[47], "az utolsó 24 egymást követő óra");
check(D.frames[6].gen.flow === 3400 && D.frames[23].gen.flow === 1600, "összes áramlás: a határok nagysága összeadva, az iránytól függetlenül");
check(D.frames[6].net.FR === -3000 && D.frames[6].net.ES === 3000 && D.frames[23].net.AT === 600 && D.frames[23].net.HU === -600, "egyenleg: a kivitel negatív, a behozatal pozitív, mint az oldalon");
let T = F.tops(D); check(T.one.v === 3000 && T.one.from === "FR" && T.one.to === "ES" && T.one.sign === 1 && T.out.z === "FR" && T.out.v === 3000, "záró kép: a legnagyobb egyetlen áramlás és a legnagyobb kivitel");
D = F.day(EU, model([flow("FR", "ES", (i) => (i === 30 ? -5000 : 1000))])); T = F.tops(D);
check(T.one.from === "ES" && T.one.to === "FR" && D.frames[6].mw[T.one.key] * T.one.sign === 5000, "fordított irányú csúcs: a felirat is fordul, a szám pozitív");

// ---- hiány: a határ az egész napból kimarad, meg van nevezve, és az ország nem kap „legnagyobb kivitel” helyet
const gap = (a, b, v, at) => { const f = flow(a, b, v); at.forEach((i) => { f.mw[i] = null; }); return f; };
D = F.day(EU, model([flow("FR", "ES", 1000), flow("DE_LU", "AT", 2000), gap("GB", "FR", 900, [30]), gap("GB", "IE", 50, [31])]));
check(D.pairs.length === 2 && D.frames.every((f) => f.gen.flow === 3000 && !("GB-FR" in f.mw)), "hiányos határ: nem 0, hanem kimarad minden órából");
check(JSON.stringify(D.left) === '[["GB","FR"]]', "a jelentős kimaradt határ meg van nevezve, az apró nem");
check(D.whole.indexOf("FR") < 0 && D.whole.indexOf("ES") >= 0 && D.lands.indexOf("GB") < 0, "akinek egy határa kimaradt, annak az egyenlege nem teljes; akinek egy sincs, az „nincs adat” színű");
check(F.tops(F.day(EU, model([flow("FR", "ES", 9000), flow("DE_LU", "AT", 2000), gap("GB", "FR", 900, [30])]))).out.z === "DE_LU", "a legnagyobb kivitel csak teljes adatú országé lehet");

// ---- a nap helye
const late = (h) => { const f = flow("FR", "ES", 5000); for (let i = 48 - h; i < 48; i++) f.mw[i] = null; return [f, flow("AT", "HU", 1000)]; };
check(F.day(EU, model(late(1))).to === 46 && F.day(EU, model(late(5))).to === 42, "ha az utolsó órák még hiányoznak, az utolsó teljes nap látszik");
check(F.day(EU, model(late(14))) === null, "12 óránál régebbre nem lép vissza; ha a forgalom fele sem teljes, nincs videó");
check(F.day(EU, model([flow("FR", "ES", 5000)], { now: 20 })) === null && F.day(EU, model([])) === null && F.day(EU, null) === null && F.day(EU, model([flow("FR", "ES", null)])) === null, "24 óránál rövidebb vagy üres adatból nincs videó");
check(F.day(EU, model([flow("FR", "ES", 0), flow("AT", "HU", 10)])).frames[0].mw["FR-ES"] === 0, "a közölt nulla nulla marad");
process.exit(fail ? 1 : 0);
