// További kérdések Európáról (E27, gfeuan2.js): árak együttmozgása, CO₂-intenzitás, forgó tömeg.
// Kézzel felírt kis világon ismert eredménnyel, majd a mintafájlokon külön úton újraszámolva. Futtatás: node tests/test_gfeuan2.js
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(typeof a === "number" && Math.abs(a - b) <= e, m + " (" + a + " helyett " + b + ")");
const EU = require("../assets/gfeuropa.js"), A = require("../assets/gfeuan.js"), B = require("../assets/gfeuan2.js"), read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
const H = 36e5, sum = (a) => a.reduce((s, v) => s + v, 0), mean = (a) => sum(a) / a.length, months = (a, k) => Array.from({ length: k }, (_, i) => { const q = a[1] - 1 + i; return a[0] + Math.floor(q / 12) + "-" + String(q % 12 + 1).padStart(2, "0"); });

console.log("[A6: árak]");
{
  const keys = months([2024, 1], 26), M = {}; keys.forEach((k, i) => {
    M[k] = { partial: i === 25, z: { HU: { avg: 100 }, AT: { avg: 90, corr: 0.9, same: 20 }, FI: { avg: 40, corr: i < 12 ? 0.6 : 0.2, same: 0 }, IT_NORD: { avg: 120, corr: i < 12 ? 0.5 : 0.8 }, SK: { avg: 95 }, UA: i % 2 ? { avg: 80, corr: 0.7 } : {} } };
  }); M["2025-06"].z.FI = { avg: 40 };
  const Q = B.prices({ months: M }), r = (z) => Q.rows.find((x) => x.z === z);
  ok(Q.keys.length === 25 && Q.last.length === 12 && Q.last[11] === "2026-01", "a folyó hónap kimarad: " + Q.last[11]); ok(Q.rows.map((x) => x.z).join() === "AT,IT_NORD,FI" && Q.out.join() === "UA", "sorrend az együttmozgás szerint; kevés hónapnál kimarad: " + Q.rows.map((x) => x.z) + " | " + Q.out);
  near(r("AT").corr, 0.9, 1e-12, "átlagos korreláció"); near(r("FI").corr, 0.2, 1e-12, "csak az utolsó tizenkét hónap számít"); near(r("FI").was, 0.6, 1e-12, "az első év átlaga"); ok(r("FI").n === 11 && r("FI").cells[17] === null, "a hiányzó hónap hiány, nem nulla");
  near(r("IT_NORD").gap, -20, 1e-9, "a magyar ár olcsóbb volt"); near(Q.gap, 10, 1e-9, "középső eltérés"); ok(Q.dearer === 2 && Q.priced === 3 && r("IT_NORD").same === null, "hány zónánál drágább a magyar ár"); near(r("AT").same, 20, 1e-12, "azonos árú órák");
  const t = B.answer("prices", Q, false); ok(/Ausztria \(0,90\).*Finnország \(0,20\)/.test(t.a) && /2024 óta .*Észak-Olaszország, 0,50 → 0,80/.test(t.p.join(" ")) && /3 árzónából 2 áránál/.test(t.p.join(" ")), "a válasz: " + t.a + " " + t.p.join(" "));
  const h = {}; Object.keys(M).forEach((k) => { h[k] = JSON.parse(JSON.stringify(M[k])); if (k < "2025") Object.keys(h[k].z).forEach((z) => { delete h[k].z[z].corr; }); }); const G = B.prices({ months: h }); ok(G.hole.join() === "2024" && /2024/.test(B.answer("prices", G, false).meta.map((x) => x[1]).join(" ")) && !Q.hole.length, "a hiányos évet a lap kiírja");
  ok(B.prices(null).rows.length === 0 && B.answer("prices", B.prices({}), true) === null, "adat nélkül nincs válasz");
}

console.log("[A7: CO₂]");
const N = 9 * 24, ts = Array.from({ length: N }, (_, i) => new Date(Date.parse("2026-11-10T00:00:00Z") + i * H).toISOString().replace(".000", "")), row = (f) => ts.map((_, i) => (typeof f === "function" ? f(i) : f));
const zone = (load, gen, net) => ({ load: { actual: row(load) }, generation: Object.fromEntries(Object.keys(gen).map((k) => [k, row(gen[k])])), net_import_mw: net == null ? null : row(net), net_borders: [2, 2] });
{
  const F = { nuclear: 12, gas: 490, coal: 820, solar: 48, wind: 11, bio: 230, hydro: 24, other: 700 }, C = { hourly_ts: ts, co2: { factors: F }, zones: {
    PL: zone(1000, { coal: 750, gas: 250 }, 0), NO: zone(1000, { hydro: 1000 }, 0), FR: zone(1000, { nuclear: 900, gas: 200 }, -100), NL: zone(1000, { gas: 700, wind: 10 }, 0), AT: zone(1000, { hydro: (i) => (i % 2 ? 500 : -100), gas: 500 }), CZ: zone(1000, { coal: (i) => (i % 5 ? 100 : null), gas: 900 }, 0) } };
  const m = EU.model(C, { ts, zones: {}, flows: [] }, { hourly_ts: ts, generation: { nuclear: row(500), gas: row(100) }, load: { actual: row(1000) } }, Date.parse(ts[N - 1])), home = { hourly_ts: ts, net_import_mw: row(400), complete: row(true) }, Q = B.carbon(m, C, home), r = (z) => Q.rows.find((x) => x.z === z);
  ok(Q.rows.map((x) => x.z).join() === "PL,AT,FR,HU,NO", "sorrend: " + Q.rows.map((x) => x.z)); ok(Q.short.join() === "NL" && Q.out.join() === "CZ", "hiányos termelés és hiányos sor külön: " + Q.short + " | " + Q.out);
  near(r("PL").v, 0.75 * 820 + 0.25 * 490, 1e-9, "Lengyelország"); near(r("PL").parts.coal, 615, 1e-9, "a szén része"); near(r("AT").v, (12 * 500 * 24 + 24 * 500 * 490) / (12 * 500 + 24 * 500), 1e-9, "a negatív (szivattyúzó) óra nem számít bele"); near(r("HU").v, (500 * 12 + 100 * 490) / 600, 1e-9, "Magyarország");
  ok(Q.rows.every((x) => Math.abs(sum(Object.values(x.parts)) - x.v) < 1e-9), "a részek összege az intenzitás"); near(sum(Object.values(Q.why)), 1, 1e-9, "a különbség magyarázatai 100 %-ot adnak"); ok(Q.lead === "coal" && r("PL").top === "coal" && r("NO").top === "hydro", "a fő ok és a sorok fő forrása");
  const day = { PL: [1000, r("PL").v], AT: [750, r("AT").v], FR: [1100, r("FR").v], HU: [600, r("HU").v], NO: [1000, r("NO").v] }, g = sum(Object.values(day).map((x) => x[0])); near(Q.avg, sum(Object.values(day).map((x) => x[0] * x[1])) / g, 1e-6, "a közös átlag a termeléssel súlyozott"); ok(r("AT").checked === false && r("HU").checked && r("PL").checked, "ahol nincs importadat, a teljesség nem ellenőrizhető");
  const t = B.answer("carbon", Q, false), w = t.meta.map((x) => x.join(": ")).join("\n"); ok(/Lengyelország, 738\sg\/kWh.*Norvégia, 24\sg\/kWh/.test(t.a) && /magyarázza: szén/.test(t.p[0]) && /Nem ellenőrizhető: Ausztria/.test(w) && /Hiányos termelés: Hollandia/.test(w), "a válasz és a lefedettség: " + t.a);
}

console.log("[A8: forgó tömeg]");
{
  const keys = months([2025, 1], 24), tab = (f, id) => { const v = keys.map(f); return { keys, h: keys.map(() => 720), series: { [id]: { avg: v, n: v.map((x) => (x == null ? 0 : 720)) } } }; }, T = {}, put = (z, e, g) => { T[z] = { e: tab(e, "total"), g: tab(g, "gen") }; };
  put("AT", (k, i) => (i >= 12 && i < 18 ? 1.5 : 4), () => 1000); put("HU", () => 5, () => 1000); put("LT", (k, i) => (i === 20 ? null : 2.1), () => 1000); put("ES", (k, i) => (i > 14 ? 5 : null), () => 1000); put("NL", () => 1, () => 1000);
  ["NO_1", "NO_2", "NO_3", "NO_4", "NO_5"].forEach((z, j) => put(z, () => 1 + j, () => 1000)); T.AT.e.series.total.n[13] = 100;
  const cat = {}; Object.keys(T).concat(["CE", "NORD"]).forEach((z) => { cat[z] = { cats: { inertia: {}, inv_gen: {} } }; }); cat.SE_1 = cat.CE; cat.UA = { cats: { load: {} } }; const map = B.massZones(cat);
  ok(Object.keys(map).sort().join() === "AT,ES,HU,LT,NL,NO" && map.NO.length === 5, "az összegzett területek, a félbemaradt Svédország és a termelés nélküli zóna nem külön sor: " + Object.keys(map)); 
  const Q = B.mass(T, map, Date.parse("2026-12-20T00:00:00Z"), ["NL"]), r = (z) => Q.rows.find((x) => x.z === z);
  ok(Q.keys.length === 23 && Q.last[0] === "2025-12" && Q.last[11] === "2026-11", "a folyó hónap kimarad: " + Q.last[0] + "…" + Q.last[11]); ok(Q.rows.map((x) => x.z).join() === "AT,LT,NO,HU" && Q.out.join() === "ES" && Q.short.join() === "NL", "sorrend; kevés hónap és hiányos termelés kimarad: " + Q.rows.map((x) => x.z));
  near(r("NO").v, 3, 1e-9, "Norvégia: az öt terület energiája osztva az összes termeléssel"); ok(r("AT").low === 5 && r("AT").n === 11 && r("AT").cells[13] === null, "a 70 %-nál hiányosabb hónap nem számít: " + r("AT").low + " / " + r("AT").n); near(r("AT").lo, 1.5, 1e-9, "a legkisebb hónap"); ok(r("AT").when === "2026-06", "mikor volt utoljára a legkisebb: " + r("AT").when);
  ok(r("LT").low === 0 && r("LT").least === 0 && r("LT").most === 11, "a 2,1 s a bizonytalansági sávval a határ alá is eshet: " + r("LT").least + "–" + r("LT").most); ok(Q.hit === 1 && Q.few === 1 && Q.many === 2, "hány helyen: " + [Q.hit, Q.few, Q.many]);
  const G = require("../assets/gfinertia.js"), b = G.band(2.1, B.SENS); near(B.SENS, G.SENS, 0, "ugyanaz az érzékenység, mint a Forgó tömeg oldalon"); ok(b[0] < 2 && G.band(5, B.SENS)[0] > 2, "a sáv a közös képlettel is ezt adja");
  const t = B.answer("mass", Q, false); ok(/Ausztria, az utolsó 11 hónapból 5 hónapban/.test(t.a) && /4 országból 1 helyen/.test(t.p.join(" ")) && /5,0\ss/.test(t.p.join(" ")), "a válasz: " + t.a); const z0 = B.mass({ HU: T.HU, NO_1: T.NO_4 }, { HU: ["HU"], NO: ["NO_1"] }, Date.parse("2026-12-20T00:00:00Z")); ok(/egyik országban sem/.test(B.answer("mass", z0, false).a), "ha sehol nincs a határ alatt, azt mondja");
}

console.log("[mintafájl és szövegek]");
{
  const J = (f) => read("demo-" + f + ".json"), C = J("countries"), m = EU.model(C, J("europe"), J("engineer"), Date.parse("2026-11-23T12:00:00Z")), Hy = J("history"), P = B.prices(Hy), K = B.carbon(m, C, J("data")), man = read("demo-hist/manifest.json"), map = B.massZones(man.zones), T = {};
  [].concat(...Object.values(map)).forEach((p) => { T[p] = { e: read("demo-hist/m/" + p + "/inertia.json"), g: read("demo-hist/m/" + p + "/inv_gen.json") }; }); const W = B.mass(T, map, Date.parse(man.generated_utc), K.short), Q = { prices: P, carbon: K, mass: W };
  ok(P.rows.length > 5 && K.rows.length > 10 && W.rows.length > 10 && W.rows.find((r) => r.z === "HU"), "a mintaadattal mindhárom kérdésre van válasz: " + [P.rows.length, K.rows.length, W.rows.length]);
  { const r = P.rows[0], v = P.last.map((k) => (Hy.months[k].z[r.z] || {}).corr).filter((x) => x != null); near(r.corr, mean(v), 1e-12, r.z + ": a nyers fájlból is ennyi"); }
  { const g = C.zones.PL.generation, tz = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Budapest", dateStyle: "short" }), by = {}; C.hourly_ts.forEach((t, i) => { const d = tz.format(Date.parse(t)); (by[d] = by[d] || []).push(i); }); const days = Object.keys(by).sort().filter((d) => by[d].length > 22 && by[d].every((i) => Object.keys(g).every((f) => g[f][i] != null))).slice(-7), ix = [].concat(...days.map((d) => by[d])), F = C.co2 && C.co2.factors || m.factors; let a = 0, b = 0; ix.forEach((i) => Object.keys(g).forEach((f) => { a += Math.max(0, g[f][i]) * F[f]; b += Math.max(0, g[f][i]); })); near(K.rows.find((r) => r.z === "PL").v, a / b, 1e-6, "Lengyelország intenzitása a nyers fájlból is ennyi"); }
  { const e = T.HU.e, g = T.HU.g, r = W.rows.find((x) => x.z === "HU"), v = W.last.map((k) => { const i = e.keys.indexOf(k), j = g.keys.indexOf(k); return i < 0 || e.series.total.avg[i] == null ? null : 1000 * e.series.total.avg[i] / g.series.gen.avg[j]; }).filter((x) => x != null); near(r.v, mean(v), 1e-9, "Magyarország forgó tömege a nyers táblából is ennyi"); }
  Object.keys(Q).forEach((k) => [false, true].forEach((en) => {
    const t = B.answer(k, Q[k], en), all = [t.q, t.a].concat(t.p, t.meta.map((x) => x.join(": "))).join("\n"); ok(!/NaN|undefined|null|Infinity|\[object|Invalid/.test(all), k + ": nincs hibás érték a szövegben"); ok(!/\d (?:MW|GWs|g\/kWh|s|€\/MWh)(?![a-záéíóöőúüű])/.test(all), k + ": a szám és a mértékegysége egy sorban marad: " + (all.match(/.{12}\d (?:MW|GWs|g\/kWh|s|€\/MWh)(?![a-záéíóöőúüű]).{6}/) || ""));
    let bare = all; Object.values(EU.NAMES).forEach((x) => { bare = bare.split(x[1]).join(""); }); if (en) ok(!/[áéíóöőúüűÁÉÍÓÖŐÚÜŰ]/.test(bare), k + ": az angol szövegben nincs magyar betű: " + (bare.match(/.{0,20}[áéíóöőúüű].{0,20}/) || "")); else ok(!/\báram/i.test(all), k + ": nem „áram”");
    ok(t.meta.length >= 3 && t.meta.every((x) => x[0] && x[1].length > 5), k + ": időszak, lefedettség és számítás is van"); if (k !== "prices") ok(en ? /estimate/i.test(all) : /becsl/i.test(all), k + ": becslésként jelölve");
  }));
  ok(A.more.length === 1 && B.FUELS.slice().sort().join() === Object.keys(EU.FUEL).sort().join(), "minden erőműfajta szerepel az ábrában");
}
console.log((bad ? "HIBÁS: " + bad + " / " : "gfeuan2: ") + n + " ellenőrzés" + (bad ? "" : " rendben")); process.exit(bad ? 1 : 0);
