"use strict";
require("../assets/gfoutlook.js");
const O = globalThis.GFOutlook;
let fail = 0;
const check = (ok, name) => { console.log((ok ? "  OK   " : "  HIBA ") + name); if (!ok) fail++; };

const g = O.grid([{ ts: "2026-12-16T00:00Z", v: 5 }, { ts: "2026-12-16T02:00Z", v: 7 }], 36e5);
check(JSON.stringify(g.v) === "[5,null,7]", "a hiányzó óra null, nem nulla");
check(O.grid([], 36e5).ts.length === 0, "üres sorozat");

const p = { rows: [
  { ts: "2026-12-16T00:00Z", dir: "up", mw: 1 }, { ts: "2026-12-16T01:00Z", dir: "up", mw: 2 },
  { ts: "2026-12-16T05:00Z", dir: "up", mw: 9 }, { ts: "2026-12-16T00:00Z", dir: "down", mw: 3 } ] };
const l = O.latestReserve(p, Date.parse("2026-12-16T02:00Z"));
check(l.up.mw === 2 && l.down.mw === 3, "irányonként az utolsó, nem jövőbeli óra");
check(Object.keys(O.latestReserve(undefined, 0)).length === 0, "hiányzó termék");

// ---- időtengely, rács és kitöltés
const H = 36e5;
const rows = [{ ts: "2026-12-16T00:00Z", dir: "up", mw: 5, price: 1.5 }, { ts: "2026-12-16T03:00Z", dir: "up", mw: 7, price: null }, { ts: "2026-12-16T01:00Z", dir: "down", mw: 2, price: 0.5 }];
const ax = O.axis(rows, H);
check(ax.length === 4 && ax[3] - ax[0] === 3 * H, "az időtengely a legkorábbi és a legkésőbbi sor között egyenletes");
check(JSON.stringify(O.fill(rows, ax, "mw", "up")) === "[5,null,null,7]", "irányonként: ahol nincs sor, ott null (nem 0)");
check(JSON.stringify(O.fill(rows, ax, "price", "up")) === "[1.5,null,null,null]", "a közölt null ár null marad");
check(O.axis([], H).length === 0, "üres sorokból üres tengely");

// ---- helyi idő, jelölők (Europe/Budapest, télen UTC+1, nyáron UTC+2)
const p1 = O.parts(Date.parse("2026-12-16T23:00Z"));
check(p1.d === 17 && p1.h === 0 && p1.min === 0, "télen 23:00Z = másnap 00:00 helyi");
const p2 = O.parts(Date.parse("2026-07-15T22:00Z"));
check(p2.d === 16 && p2.h === 0, "nyáron 22:00Z = másnap 00:00 helyi");
const hours = []; for (let i = 0; i < 48; i++) hours.push(Date.parse("2026-12-16T00:00Z") + i * H);
const t12 = O.tickIdx(hours, 12);
check(t12.length === 4 && t12.map((k) => k.h).join() === "12,0,12,0", "12 óránkénti jelölők: helyi dél és éjfél (a 00:00Z helyi 01:00, ezért kimarad)");
check(O.tickIdx(hours, 24).every((k) => k.h === 0), "24 óránkénti jelölő csak helyi éjfélnél");
const dst = []; for (let i = 0; i < 25; i++) dst.push(Date.parse("2026-10-24T22:00Z") + i * H);   // 2026-10-25: a téli időszámításra váltás napja, 25 órás nap (helyi 00:00–23:59)
check(O.tickIdx(dst, 24).length === 1 && O.tickIdx(dst, 1).length === 25, "a 25 órás napon egy éjféli jelölő és 25 óra-jelölő (a kétszer előforduló 02:00 is)");
check(O.tickIdx(dst.concat([dst[24] + H]), 24).length === 2, "a következő nap éjfele új jelölő");
const weeks = []; for (let i = 0; i < 52; i++) weeks.push(Date.parse("2025-12-31T23:00Z") + i * 7 * 864e5);
const mt = O.monthTicks(weeks);
check(mt.length === 12 && mt[0].i === 0, "éves heti sorozat: 12 hónap, az első a helyi január 1.");
check(O.periodDays("P7D") === 7 && O.periodDays("P1D") === 1 && O.periodDays(undefined) === 1 && O.periodDays("PT1H") === 1, "időszak hossza napban, ismeretlennél 1");

// ---- a "most" helye
check(O.nowIndex(hours, hours[0] - 1) === null, "a tartomány előtt nincs jelölő");
check(O.nowIndex(hours, hours[10] + H / 2) === 10.5, "órán belüli hely tört indexszel");
check(O.nowIndex(hours, hours[47] + H / 2, H) === 47.5, "az utolsó időszakon belül is van jelölő");
check(O.nowIndex(hours, hours[47] + 2 * H, H) === null, "az utolsó időszak után nincs jelölő");
check(O.nowIndex([], 5) === null && O.nowIndex(hours, NaN) === null, "üres tengely vagy érvénytelen idő: nincs jelölő");

// ---- tartalék: szimmetrikus és irányos termék
const sym = O.reserveSeries({ rows: [{ ts: "2026-12-16T00:00Z", dir: "symmetric", mw: 10, price: 3 }, { ts: "2026-12-16T02:00Z", dir: "symmetric", mw: 12, price: 3.5 }] });
check(sym.dirs.join() === "symmetric" && JSON.stringify(sym.mw.symmetric) === "[10,null,12]", "szimmetrikus termék: egy sorozat, a hiányzó óra null");
const dir2 = O.reserveSeries({ rows: [{ ts: "2026-12-16T00:00Z", dir: "down", mw: 1, price: 2 }, { ts: "2026-12-16T00:00Z", dir: "up", mw: 3, price: 4 }] });
check(dir2.dirs.join() === "up,down" && dir2.price.up[0] === 4 && dir2.price.down[0] === 2, "az irányok fix sorrendben (fel, le), az árak irányonként");
check(O.reserveSeries(undefined).ts.length === 0 && O.reserveSeries(undefined).dirs.length === 0, "hiányzó termék: üres");

// ---- egyensúlyi állapot: fel pozitív, le negatív, hiányzó negyedóra null
const b = O.balancingSeries([
  { ts: "2026-12-16T00:00Z", dir: "up", mw: 10, n: 15 }, { ts: "2026-12-16T00:15Z", dir: "down", mw: 20, n: 8 }, { ts: "2026-12-16T00:45Z", dir: "up", mw: 0, n: 15 }]);
check(b.ts.length === 4 && JSON.stringify(b.up) === "[10,null,null,0]" && JSON.stringify(b.down) === "[null,-20,null,null]", "fel pozitív, le negatív; a közöletlen negyedóra null; a közölt 0 MW marad 0");
check(b.maxN === 15 && b.n[1] === 8 && b.n[2] === null, "a hiányos negyedóra pontszáma látszik, a hiányzóé null");
check(O.balancingSeries([]).ts.length === 0 && O.balancingSeries(undefined).maxN === 0, "üres egyensúlyi sorok");

// ---- állapot: megőrzött és hiányzó modulok
const st = O.status({ data: { margin: { mw: 1 }, reserve_fcr: { rows: [] } }, held: { reserve_fcr: "2026-12-16T17:30Z", reserve_afrr: "x" } });
check(st.held.length === 1 && st.held[0].key === "reserve_fcr", "csak az adattal bíró megőrzött modul számít megőrzöttnek");
check(st.missing.indexOf("margin") < 0 && st.missing.indexOf("balancing_state") >= 0 && st.missing.length === 7, "a hiányzó modulok listája");
check(O.status({}).held.length === 0 && O.status(null).missing.length === 9, "üres fájl: minden hiányzik, semmi sincs megőrizve");

process.exit(fail ? 1 : 0);
