"use strict";
const D = require("../assets/gfday.js").GFDay;
globalThis.document = globalThis.document || {}; // a megjelenítő függvények DOM nélkül is hívhatók
require("../assets/gfpulse.js");
const P = globalThis.GFPulse;
let fail = 0;
const check = (ok, name) => { console.log((ok ? "  OK   " : "  HIBA ") + name); if (!ok) fail++; };

const gen = [{ key: "nuclear", label: "Atomenergia", mw: 1500 }, { key: "gas", label: "Földgáz", mw: 500 }, { key: "solar", label: "Napenergia", mw: 0 },
  { key: "wind", label: "Szélenergia", mw: null }];
const model = { ts: "2026-12-16T10:00:00Z", gen, genN: 3, genComplete: false, netComplete: true, net: 2000, load: 4000 };

let x = P.mix(model);
check(x.parts.map(p => p.key).join() === "import,nuclear,gas" || x.parts.map(p => p.key).join() === "nuclear,gas,import", "nulla és hiányzó termelés nem kap szeletet");
check(Math.abs(x.parts.reduce((s, p) => s + p.share, 0) - 100) < 1e-9, "a részarányok 100%-ot adnak");
check(P.mix({ ...model, netComplete: false }).parts.every(p => p.key !== "import"), "hiányos határadatnál nincs behozatali szelet");
check(P.mix({ ...model, net: -300 }).exportMw === 300, "kivitel külön jelölve");
check(P.mix(null) === null && P.mix({ ...model, genN: 0 }) === null, "adat nélkül nincs sáv");

check(P.dayHours("2026-12-16", D.localDate).length === 24, "téli nap: 24 óra");
check(P.dayHours("2026-03-29", D.localDate).length === 23, "tavaszi óraátállítás: 23 óra");
check(P.dayHours("2026-10-25", D.localDate).length === 25, "őszi óraátállítás: 25 óra");
check(P.dayHours("2026-12-16", D.localDate)[0] === "2026-12-15T23:00:00Z", "a nap budapesti éjfélkor kezdődik");

check(JSON.stringify(P.window([5, 1, 1, 1, 9, 9, 9], 3, true)) === JSON.stringify({ from: 1, n: 3, mean: 1 }), "legolcsóbb ablak");
check(P.window([5, 1, 1, 1, 9, 9, 9], 3, false).from === 4, "legdrágább ablak");
check(P.window([1, null, 1, null], 2, true) === null, "hiányzó órán át nincs ablak");

const c = P.classify([-5, 10, 50, 90, null]);
check(c[0] === "neg" && c[4] === null && c[1] === "low" && c[3] === "high", "harmadok, negatív és hiány");
check(P.classify([7, 7, 7]).every(k => k === "mid"), "azonos áraknál mind átlagos");

const prev = { ts: "2026-12-16T09:00:00Z", load: 3900, genComplete: true, genTotal: 1900, netComplete: true, net: 2100 };
const d = P.delta({ ...model, genComplete: true, genTotal: 2000 }, prev);
check(d.load === 100 && d.gen === 100 && d.net === -100, "változás az előző órához");
check(P.delta(model, prev).gen === null, "eltérő lefedettségnél nincs termelésváltozás");
check(P.delta(model, { ...prev, ts: "2026-12-16T07:00:00Z" }).load === null, "nem szomszédos órából nincs változás");

const today = { values: Array.from({ length: 24 }, (_, i) => i) };
const f = P.facts({ ...model, genComplete: true }, { v: 23 }, today);
check(f.importPct === 50 && f.rank === "high" && f.top.key === "nuclear", "a mondat tényei");
check(P.facts({ ...model, netComplete: false }, null, null).importPct === null, "hiányos határadatból nincs behozatali arány");
check(P.facts(null, { v: 1 }, { values: [1, 2] }).rank === null, "hiányos napból nincs rangsorolás");

const series = { prices: { ts: [], zones: { HU: [] } } };
for (let t = Date.parse("2026-12-14T23:00:00Z"); t < Date.parse("2026-12-16T11:00:00Z"); t += 36e5) {
  series.prices.ts.push(new Date(t).toISOString().replace(".000Z", "Z")); series.prices.zones.HU.push(t < Date.parse("2026-12-15T23:00:00Z") ? 100 : -1);
}
const cal = P.calendar(series, D.localDate, D.hourlyPrice);
check(cal.length === 2 && cal[0].mean === 100 && cal[0].negative === 0, "teljes nap átlaga");
check(cal[1].mean === null && cal[1].negative === 12, "hiányos napnak nincs átlaga, a negatív órák látszanak");

check(P.isNight(0, 22) && !P.isNight(0, 12) && !P.isNight(null, 22) && !P.isNight(500, 7) && P.isNight(28, 19), "éjszaka csak alig mérhető, közölt naptermelésnél");

// ---- árállapotok: teljes, részleges, holnapi-csak, hiányzó magyar ár, nincs ársor (a 2026-12-18/19-i preview-hibák reprodukciója)
const NOW = Date.parse("2026-12-19T00:42:00Z"); // 01:42 budapesti idő: a helyi nap 2026-12-19
function mk(fill) { // negyedórás rács 12-18 – 12-20 helyi napokra, HU értékét a fill(ts) adja; AT mindig teljes
  const o = { prices: { ts: [], zones: { HU: [], AT: [] } } };
  for (let t = Date.parse("2026-12-17T23:00:00Z"); t < Date.parse("2026-12-20T23:00:00Z"); t += 9e5) {
    const ts = new Date(t).toISOString().replace(".000Z", "Z"); o.prices.ts.push(ts); o.prices.zones.HU.push(fill(t)); o.prices.zones.AT.push(50);
  }
  return o;
}
const dayOf = t => D.localDate(new Date(t).toISOString());
const st = (data, now = NOW) => P.priceState(data, now, D.localDate, D.hourlyPrice);
check(st(mk(() => 80)).state === "full" && st(mk(() => 80)).missing === 0, "teljes mai ár: full");
check(st(mk(t => dayOf(t) === "2026-12-19" && new Date(t).getUTCHours() === 5 ? null : 80)).state === "partial", "egy hiányzó óra: partial");
check(st(mk(t => dayOf(t) === "2026-12-19" && new Date(t).getUTCHours() === 5 ? null : 80)).missing === 1, "a hiányzó órák száma pontos");
check(st(mk(t => dayOf(t) === "2026-12-19" ? null : 80)).state === "tomorrow", "mára nincs, holnapra van: tomorrow");
const noneData = mk(t => dayOf(t) === "2026-12-19" || dayOf(t) === "2026-12-20" ? null : 80);
check(st(noneData).state === "none" && st(noneData).missing === 24, "se mára, se holnapra: none, 24 hiányzó óra");
const noHu = mk(() => 80); delete noHu.prices.zones.HU;
check(st(noHu).state === "none", "hiányzó HU zóna (más zónák megvannak): none, nem nulla");
check(st({}).state === "nosource" && st(null).state === "nosource" && st({ prices: { ts: [], zones: {} } }).state === "nosource", "ársor nélkül: nosource");
check(st(mk(() => 80), NaN).state === "nosource", "érvénytelen idő: nosource");
check(st(mk(() => 80), Date.parse("2026-12-18T21:14:00Z")).today.day === "2026-12-18", "a „ma” budapesti nap (2026-12-18 22:14)");
// a hiányzó nem nulla: sehol nem lesz 0 ár
check(st(noneData).today.values.every(v => v === null), "hiányzó ár null marad");

// ---- a megjelenítés (document nélkül is hívható): mindig van magyarázat, hiányban nincs rács
const E = state => { const r = st(state.data); return P.clockHtml({ today: r.today, tomorrow: r.tomorrow, nowMs: NOW }); };
const hFull = E({ data: mk(() => 80) });
check((hFull.match(/class="pc-grid"/g) || []).length === 2 && !hFull.includes("pc-nd\">Mára"), "teljes ár: mai és holnapi rács");
const hPart = E({ data: mk(t => dayOf(t) === "2026-12-19" && new Date(t).getUTCHours() === 5 ? null : 80) });
check(hPart.includes("pc-nd") && hPart.includes("1 órának nincs ára"), "részleges nap: üres óra és kimondott hiány");
const hTom = E({ data: mk(t => dayOf(t) === "2026-12-19" ? null : 80) });
check((hTom.match(/class="pc-grid"/g) || []).length === 1 && hTom.includes("Mára még nincs közzétett magyar másnapi ár"), "mára nincs, holnapra van: magyarázat + holnapi rács");
const hNone = E({ data: noneData });
check(!hNone.includes("pc-grid") && hNone.includes("Mára még nincs közzétett magyar másnapi ár") && hNone.includes("A holnapi árak még nem jelentek meg"), "ár nélkül: nincs rács, de van magyarázat");
check(!/>0<\/span><span class="vh"/.test(hNone) && !hNone.includes("0 €/MWh"), "a hiány nem jelenik meg nullaként");
const hNoSrc = P.clockHtml({ today: null, tomorrow: null, nowMs: NOW });
check(hNoSrc.includes("nincs másnapi ársor") && !hNoSrc.includes("pc-grid"), "ársor nélkül: kimondja, hogy nincs");

process.exit(fail ? 1 : 0);
