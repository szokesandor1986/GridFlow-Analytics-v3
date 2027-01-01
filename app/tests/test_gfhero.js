// A szakaszfejléc-ábrák (assets/gfhero.js) tiszta részeinek tesztje Node-ban: zónaár, kihasználtság, maradék terhelés, adatfájlok kora,
// gáz- és időjárásadat, hiányzó ≠ nulla, angol szövegek (nincs magyar ékezet), és hogy minden ábra ad szöveges megfelelőt.
// Futtatás:  node tests/test_gfhero.js
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const ROOT = path.resolve(__dirname, "..");
const ctx = { console, Math, Date, JSON, Object, Array, Number, String, Error, Intl, isFinite, Map, Set };
ctx.window = ctx; vm.createContext(ctx);
for (const f of ["gfday.js", "gfsystem.js", "gfquality.js", "gfcap.js", "gfhero.js"]) vm.runInContext(fs.readFileSync(path.join(ROOT, "assets", f), "utf8"), ctx);
const H = ctx.GFHero;
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; console.log("  ok   " + m); };
const eq = (a, b, m) => { assert.deepStrictEqual(JSON.parse(JSON.stringify(a === undefined ? null : a)), JSON.parse(JSON.stringify(b)), m + " (" + JSON.stringify(a) + " vs " + JSON.stringify(b) + ")"); n++; console.log("  ok   " + m); };
const ACCENT = /[áéíóöőúüűÁÉÍÓÖŐÚÜŰ]/;
const J = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));

// ---- zonePrice: negyedórás rács, csak négy negyedórából
const t0 = "2026-11-23T10:00:00Z", q = (i) => new Date(Date.parse(t0) + i * 900e3).toISOString();
const D = { prices: { ts: [0, 1, 2, 3, 4, 5, 6, 7].map(q), zones: { HU: [10, 10, 10, 10, 0, 0, 0, 0], AT: [20, 30, 40, 50, -4, -4, null, -4], SK: [5, 5, 5, 5, 5, 5, 5, 5] } } };
eq(H.zonePrice(D, "AT", t0), 35, "négy negyedóra átlaga");
eq(H.zonePrice(D, "AT", "2026-11-23T11:00:00Z"), null, "hiányzó negyedóra: null, nem 0");
eq(H.zonePrice(D, "HU", "2026-11-23T11:00:00Z"), 0, "a közölt 0 ár valódi nulla");
eq(H.zonePrice(D, "UA", t0), null, "ismeretlen zóna: null");
eq(H.zonePrice(null, "HU", t0), null, "nincs adatfájl: null");

// ---- kihasználtság
eq(H.utilisation(500, 2000), 0.25, "kihasználtság = teljesítmény / beépített");
eq(H.utilisation(0, 2000), 0, "a 0 MW kihasználtsága 0, nem hiány");
eq(H.utilisation(null, 2000), null, "hiányzó teljesítmény: null");
eq(H.utilisation(100, 0), null, "nulla beépített teljesítmény: null");
eq(H.utilisation(100, undefined), null, "hiányzó beépített teljesítmény: null");
ok(H.utilisation(2500, 2000) > 1, "a beépítettnél nagyobb érték nincs levágva az adatban");

// ---- maradék terhelés
const hrs = 6, ts = Array.from({ length: hrs }, (_, i) => new Date(Date.parse(t0) + i * 3600e3).toISOString());
const E = { hourly_ts: ts, load: { actual: [5000, 5200, 5400, 5000, null, 4800] }, generation: { solar: [0, 1000, 2000, 500, 300, 0], wind: [100, 100, null, 100, 100, 100] } };
const s = H.residualSeries(E, 5, 6);
eq(s.res, [4900, 4100, null, 4400, null, 4700], "maradék = fogyasztás − nap − szél; hiányzó összetevő → null");
eq(s.vre, [100, 1100, null, 600, 400, 100], "nap + szél, hiányzó szél → null");
eq(H.residualSeries(E, 1, 6).idx, [0, 1], "az adat előtti órák kimaradnak");
const f = H.duckFacts(s);
eq([f.lo, f.hi], [1, 0], "mélypont és csúcs (a hiányzó órák kimaradnak)");
eq(f.rise && [f.rise.from, f.rise.to, f.rise.mw], [1, 5, 600], "emelkedés a mélypont után a későbbi csúcsig");
eq(H.duckFacts({ res: [null, null] }), { lo: -1, hi: -1, rise: null, known: 0, n: 2 }, "csupa hiány: nincs mélypont, nincs csúcs");
eq(H.duckFacts({ res: [3, 2, 1] }).rise, null, "ha a mélypont az utolsó, nincs emelkedés");

// ---- órafeliratok: 23 és 25 órás nap
const mkTs = (iso, h) => Array.from({ length: h }, (_, i) => new Date(Date.parse(iso) + i * 3600e3).toISOString());
const lw = H.hourLabels(mkTs("2026-11-23T10:00:00Z", 24));
eq([lw[0], lw[23]], ["11:00", "10:00"], "téli napi órafeliratok (UTC+1)");
eq(new Set(lw).size, 24, "normál napon minden felirat egyedi");
const lf = H.hourLabels(mkTs("2026-10-24T22:00:00Z", 24));
eq(new Set(lf).size, 24, "a 25 órás nap 24 órás ablakában is minden felirat egyedi");
ok(lf.filter((x) => /^02:00 \(GMT\+2\)$/.test(x)).length === 1 && lf.filter((x) => /^02:00 \(GMT\+1\)$/.test(x)).length === 1, "az ismétlődő 02:00 egyszer GMT+2, egyszer GMT+1 eltolást kap");
ok(lf.filter((x) => /GMT/.test(x)).length === 2, "csak az ismétlődő falióra kap eltolást, a többi egyszerű hh:mm");
const ls = H.hourLabels(mkTs("2026-03-28T23:00:00Z", 23));
eq(new Set(ls).size, 23, "a 23 órás napon nincs ismétlődő felirat");
ok(!ls.includes("02:00") && ls.includes("01:00") && ls.includes("03:00"), "a 23 órás napon a 02:00–03:00 óra nem létezik");

// ---- óra-címke: dátum, ha nem a mai nap; megőrzött mérés jelzése
const nowM = Date.parse("2026-12-17T08:00:00Z");
const chMod = (ts, E) => H.hourChip({ ts, nowMs: nowM, E });
let hc = chMod("2026-12-17T07:00:00Z", {});
ok(hc.k === "ok" && !/dec|Dec/.test(hc.t) && /08:00–09:00/.test(hc.t), "mai óra: nincs dátum, nincs figyelmeztetés");
hc = chMod("2026-12-16T14:00:00Z", { filled: { load: {}, generation: {} } });
ok(hc.k === "warn" && /dec/i.test(hc.t) && /15:00–16:00/.test(hc.t) && /megőrzött/.test(hc.t), "tegnapi, pótolt óra: dátum + megőrzött mérés + figyelmeztetés");
hc = chMod("2026-12-16T14:00:00Z", {});
ok(hc.k === "warn" && /dec/i.test(hc.t) && !/megőrzött/.test(hc.t), "tegnapi, nem pótolt óra: dátum, de nem állítja, hogy pótolt");
hc = chMod("2026-12-17T07:00:00Z", { filled: { load: {} } });
ok(hc.k === "warn" && /megőrzött/.test(hc.t), "mai óra is lehet pótolt");
ctx.GFI18n = { language: "en" };
hc = chMod("2026-12-16T14:00:00Z", { filled: { generation: {} } });
ok(/Hour shown: 16 Dec 15:00–16:00/.test(hc.t) && /previously stored measurement/.test(hc.t) && !ACCENT.test(hc.t), "angol címke: dátum és megőrzött mérés, ékezet nélkül (" + hc.t + ")");
ctx.GFI18n = { language: "hu" };
eq(H.dayKey(Date.parse("2026-12-16T23:30:00Z")), "2026-12-17", "a budapesti nap éjfélkor vált (UTC+1)");
eq(H.dayKey(Date.parse("2026-07-16T22:30:00Z")), "2026-07-17", "nyáron UTC+2");
hc = H.hourChip({ ts: null, nowMs: nowM });
eq(hc, null, "óra nélkül nincs címke");

// ---- fájl kora
eq(H.fileAge("2026-11-23T12:00:00Z", Date.parse("2026-11-23T12:20:00Z")), 20, "20 perces fájl");
ok(H.fileAge("2026-11-24T00:00:00Z", Date.parse("2026-11-23T12:20:00Z")) < 0, "későbbi időbélyeg negatív kor (demo)");
eq(H.fileAge(undefined, 1), null, "nincs időbélyeg: null");

// ---- gáz
const G = J("demo-gas.json"), gl = H.gasLatest(G);
ok(gl && gl.full > 0 && gl.full <= 100 && gl.day === G.agsi.dates[gl.i], "legutóbbi tároló-töltöttség és napja");
ok(gl.entry.n >= 1 && gl.exit.n >= 1 && gl.entry.known <= gl.entry.n, "belépő és kilépő határpontok darabszáma");
const G2 = JSON.parse(JSON.stringify(G)); G2.agsi.series.HU.full[G2.agsi.series.HU.full.length - 1] = null;
ok(H.gasLatest(G2).i === gl.i - 1, "a hiányzó utolsó nap kimarad, nem 0 %");
const G3 = JSON.parse(JSON.stringify(G)); const dayN = G3.flows.days.length - 1; G3.flows.points[0].gwh[dayN] = null;
const gl3 = H.gasLatest(G3); ok(gl3.entry.known < gl3.entry.n || gl3.exit.known < gl3.exit.n, "hiányzó pont: a közölt darabszám kisebb, az összeg nem tölti ki nullával");
eq(H.gasLatest(null), null, "nincs gázfájl: null");
eq(H.gasLatest({ agsi: { series: {} } }), null, "nincs magyar sorozat: null");

// ---- éves gázmérleg fogyasztónként (kitalált számok)
const AY = { y: "2001", total: 1000, sources: { production: 200, other: 10, imports: 900, exports: 100, stock_draw: -50 },
  sectors: { households: 400, power: 300, heat: null, industry: 100, feedstock: 0, services: 50, hydrogen: null, energy: 20, losses: 10, agriculture: 5, transport: 5 } };
const U = H.gasUse({ annual: { years: [{ y: "2000", total: 1, sectors: {} }, AY] }, months: [{ t: "2001-10", power: 30 }, { t: "2001-11", power: null }] });
eq([U.y, U.total], ["2001", 1000], "a legfrissebb év");
eq([U.users[0].k, U.users[1].k, U.users[U.users.length - 1].k], ["households", "power", "other"], "fogyasztók nagyság szerint, az egyéb a végén");
eq(U.users.find((u) => u.k === "heat").v, null, "a hiányzó fogyasztó nem nulla");
eq(U.users.find((u) => u.k === "other").v, 110, "egyéb = összes − közölt fogyasztók");
eq(U.injected, 50, "betárolásos évben a tároló a felhasználói oldalon van");
ok(!U.sources.some((x) => x.k === "storage") && U.sources.find((x) => x.k === "imports").v === 800, "nettó behozatal; betárolásnál nincs tárolói forrás");
eq(U.sources.find((x) => x.k === "statdiff").v, 40, "a források és a felhasználás eltérése külön tétel");
eq(U.month, { t: "2001-10", v: 30 }, "a legutóbbi hónap, amelyre van erőművi gázadat");
eq([H.gasUse(null), H.gasUse({ months: [] })], [null, null], "éves adat nélkül nincs bontás");

// ---- időjárás
const W = J("demo-weather.json"), wa = H.weatherAt(W, W.ts[10]);
ok(wa && typeof wa.wind === "number" && typeof wa.rad === "number" && typeof wa.temp === "number", "időjárás az órára");
eq(H.weatherAt(W, "2030-01-01T00:00:00Z"), null, "ismeretlen óra: null");
const W2 = JSON.parse(JSON.stringify(W)); W2.hu.wind_speed_120m[10] = null;
eq(H.weatherAt(W2, W2.ts[10]).wind, null, "hiányzó szélérték: null, nem 0");

// ---- az ábrák: demo-fájlokból, HU és EN
const Dd = J("demo-data.json"), Ed = J("demo-engineer.json"), Fd = J("demo-frequency.json");
const S = { D: Dd, E: Ed, F: Fd, H: J("demo-history.json"), X: J("demo-hupx.json"), P: null, demo: true, nowMs: Date.parse(Dd.generated_utc) };
const X = { gas: G, weather: W, gasBalance: J("demo-gazmerleg.json") };
// 100 % fölött az első nézetben jelzés; kis kihasználtság tizedessel (E75)
for (const lang of ["hu", "en"]) {
  ctx.GFI18n = { language: lang };
  const c = H.context(S, X); c.m.gen.forEach((t) => { if (t.key === "nuclear") t.mw = 1956; if (t.key === "solar") t.mw = 44; }); c.E = Object.assign({}, c.E, { installed_mw: Object.assign({}, c.E.installed_mw, { nuclear: 1916, solar: 9004 }) });
  const sp = H.SPECS.eromuvek(c), row = (t) => sp.rows.find((r) => t.test(r[0]))[1], w = sp.chips.filter((x) => x.k === "warn");
  ok(/102\s?%/.test(row(/Atom|Nuclear/)) && /0[.,]5\s?%/.test(row(/Nap|Solar/)), lang + " · 1956/1916 MW: 102 %, 44/9004 MW: 0,5 %");
  ok(w.length === 1 && /1\D?956.*1\D?916/.test(w[0].t) && sp.warn.length > 40, lang + " · 100 % fölött jelzés és magyarázat: " + (w[0] || {}).t);
}
for (const lang of ["hu", "en"]) {
  ctx.GFI18n = { language: lang };
  for (const id of H.IDS) {
    const spec = H.SPECS[id](H.context(S, X));
    ok(spec.ttl && spec.sub && spec.key && spec.rows.length >= 3, `${lang} · ${id}: cím, leírás, olvasási kulcs, ≥3 sor a szöveges megfelelőben`);
    if (lang === "en") {
      const txt = [spec.ttl, spec.sub, spec.key].concat(spec.chips.map((c) => c.t), spec.rows.reduce((a, r) => a.concat(r), [])).join(" ");
      const bad = txt.split(/\s+/).filter((w) => ACCENT.test(w));
      ok(!bad.length, `en · ${id}: nincs magyar ékezetes szó (${bad.slice(0, 4).join(", ")})`);
    }
  }
}
ctx.GFI18n = { language: "hu" };
// hiányzó adat az ábrákon (10/K.3: a Piac hero kikerült; a hiányzó zónaár ≠ 0 az árképen van tesztelve)
const gs = H.SPECS.gaz(H.context(S, { gas: null, weather: W }));
ok(gs.rows.some((r) => /tárolók töltöttsége/.test(r[0]) && /nincs adat/.test(r[1])), "gázfájl nélkül: tárolótöltöttség nincs adat");
const ws = H.SPECS.idojaras(H.context(S, { gas: G, weather: null }));
ok(ws.chips.some((c) => /Nincs időjárási adat/.test(c.t)) && ws.rows.every((r) => /nincs adat/.test(r[1].split("→")[0])), "időjárásfájl nélkül: az időjárási oldal nincs adat, nem 0");
const nm = H.SPECS.eromuvek(H.context({ ...S, E: { ...Ed, installed_mw: {} } }, X));
ok(nm.rows.slice(0, 8).every((r) => /beépített teljesítmény: nincs adat/.test(r[1])), "beépített teljesítmény nélkül nincs kihasználtság-százalék");

console.log(n + " ellenőrzés OK");
