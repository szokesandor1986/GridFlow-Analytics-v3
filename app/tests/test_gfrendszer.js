// A Rendszerkép (assets/gfrendszer.js) tiszta részeinek tesztje Node-ban: órafeliratok, 23 és 25 órás nap, visszajátszható órák,
// negatív és nulla ár, hiányzó ≠ nulla, import/export előjel, szeletek, állapotjelzők, angol szövegek.
// Futtatás:  node tests/test_gfrendszer.js
"use strict";
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
const ROOT = path.resolve(__dirname, "..");
const ctx = { console, Math, Date, JSON, Object, Array, Number, String, Error, Intl, isFinite, Map, Set };
ctx.window = ctx; vm.createContext(ctx);
for (const f of ["gfday.js", "gfsystem.js", "gfrendszer.js"]) vm.runInContext(fs.readFileSync(path.join(ROOT, "assets", f), "utf8"), ctx);
const R = ctx.GFRendszer, S = ctx.GFSystem;
let n = 0;
const ok = (c, m) => { assert.ok(c, m); n++; console.log("  ok   " + m); };
const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m + " (" + JSON.stringify(a) + " vs " + JSON.stringify(b) + ")"); n++; console.log("  ok   " + m); };
const ACCENT = /[áéíóöőúüűÁÉÍÓÖŐÚÜŰ]/;

// Fixture: óránkénti UTC rács, minden sorozat állandó; a gyártó felülírhatja.
function make(startIso, hours, over) {
  const t0 = Date.parse(startIso), ts = Array.from({ length: hours }, (_, i) => new Date(t0 + i * 3600e3).toISOString());
  const ser = (v) => ts.map(() => v);
  const E = {
    hourly_ts: ts, load: { actual: ser(5000), forecast: ser(5100) },
    generation: { nuclear: ser(1500), gas: ser(1800), coal: ser(200), solar: ser(300), wind: ser(70), bio: ser(220), hydro: ser(17), other: ser(90) },
    installed_mw: { nuclear: 2000 },
    flows: { SK: { phys_net: ser(100) }, AT: { phys_net: ser(200) }, RO: { phys_net: ser(-50) }, HR: { phys_net: ser(-30) }, RS: { phys_net: ser(20) }, SI: { phys_net: ser(10) }, UA: { phys_net: ts.map(() => null) } }
  };
  return over ? over(E) || E : E;
}

// ---- órafelirat, budapesti idő
eq(R.hourLabel("2026-11-23T10:00:00Z"), "11:00–12:00", "téli idő: UTC+1");
eq(R.hourLabel("2026-07-01T10:00:00Z"), "12:00–13:00", "nyári idő: UTC+2");
eq(R.hourLabel("nem-ido"), "nincs adat", "érvénytelen időbélyeg: nincs adat");
ok(R.hourLabel("2026-10-25T00:00:00Z", true).includes("+2") && R.hourLabel("2026-10-25T01:00:00Z", true).includes("+1"), "ismétlődő falióra: az eltolás megkülönbözteti");
eq(R.dayKey(Date.parse("2026-11-23T23:30:00Z")), "2026-11-24", "a napkulcs budapesti helyi nap");

// ---- 23 órás nap (2026-03-29) és 25 órás nap (2026-10-25)
const spring = make("2026-03-27T23:00:00Z", 24 * 4), fall = make("2026-10-23T22:00:00Z", 24 * 4);
const cnt = (E, day) => E.hourly_ts.filter((t) => R.dayKey(Date.parse(t)) === day).length;
eq(cnt(spring, "2026-03-28"), 24, "tavaszi nap előtt: 24 óra");
eq(cnt(spring, "2026-03-29"), 23, "óraátállítás tavasszal: 23 órás nap");
eq(cnt(fall, "2026-10-25"), 25, "óraátállítás ősszel: 25 órás nap");
const fIdx = fall.hourly_ts.map((_, i) => i), dup = R.ambiguousSet(fall, fIdx);
eq(Object.keys(dup).length, 1, "az őszi napon pontosan egy falióra-óra ismétlődik");
const amb = fIdx.filter((i) => R.isAmbiguous(fall, i, dup));
eq(amb.length, 2, "az ismétlődő falióra két valódi órát jelöl");
const l1 = R.hourLabel(fall.hourly_ts[amb[0]], true), l2 = R.hourLabel(fall.hourly_ts[amb[1]], true);
ok(l1 !== l2, "a két 02:00–03:00 óra felirata különbözik: " + l1 + " | " + l2);
eq(Object.keys(R.ambiguousSet(spring, spring.hourly_ts.map((_, i) => i))).length, 0, "tavasszal nincs ismétlődő falióra");

// ---- visszajátszható órák
const now = Date.parse("2026-11-23T13:20:00Z");
let E = make("2026-11-21T00:00:00Z", 24 * 4);       // 2026-11-21 .. 11-24
let fr = R.frames(E, now, 48);
ok(fr.length === 48 && fr.every((v, i) => i === 0 || v > fr[i - 1]), "legfeljebb 48 óra, növekvő sorrendben");
ok(Date.parse(E.hourly_ts[fr[fr.length - 1]]) <= now + 3600e3, "jövőbeli óra nem szerepel");
E = make("2026-11-22T00:00:00Z", 48, (e) => { e.load.actual[10] = null; });
ok(!R.frames(E, now, 48).includes(10), "fogyasztás nélküli óra nem visszajátszható");

// ---- pillanatkép és állapot
E = make("2026-11-23T00:00:00Z", 24);
const o = { E, nowMs: Date.parse("2026-11-23T13:20:00Z"), demo: false };
const latestIdx = S.pickIdx(E, o.nowMs);
let v = R.snapshot(o, latestIdx);
ok(v.latest && !v.newer, "a pickIdx órája a legutóbbi teljes óra");
eq(R.snapshot(o, latestIdx - 3).latest, false, "korábbi óra nem legutóbbi");
const newer = R.snapshot(o, latestIdx + 1);
ok(newer && newer.newer === true && newer.latest === false, "újabb óra: newer jelölés, nem legutóbbi");
eq(v.age, Math.floor((o.nowMs - (Date.parse(v.m.ts) + 3600e3)) / 60000), "az óra kora percben");
ok(R.ageText(80).includes("1 ó 20") && R.ageText(-5).includes("folyamatban") && R.ageText(null).includes("nem állapítható"), "kor szövege: óra/perc, folyamatban, ismeretlen");

// ---- ár: negatív, nulla, hiányzó, hiányos negyedórák
const price = (vals, step) => ({ prices: { ts: vals.map((_, i) => new Date(Date.parse("2026-11-23T10:00:00Z") + i * step).toISOString()), zones: { HU: vals } } });
eq(R.priceAt(price([-4.4, 12.5, 0], 3600e3), "2026-11-23T10:00:00Z"), -4.4, "negatív ár megmarad");
eq(R.priceAt(price([-4.4, 12.5, 0], 3600e3), "2026-11-23T12:00:00Z"), 0, "a 0 ár valódi érték, nem hiány");
eq(R.priceAt(price([null, 12.5], 3600e3), "2026-11-23T10:00:00Z"), null, "hiányzó ár: null");
eq(R.priceAt(price([1, 2], 3600e3), "2026-11-23T20:00:00Z"), null, "az ár nem található ehhez az órához: null");
eq(R.priceAt(null, "2026-11-23T10:00:00Z"), null, "nincs árszerkezet: null");
const qh = price([10, 20, 30, 40], 900e3); qh.prices.ts = qh.prices.ts.map((t, i) => new Date(Date.parse("2026-11-23T10:00:00Z") + i * 900e3).toISOString());
eq(R.priceAt(qh, "2026-11-23T10:00:00Z"), 25, "négy negyedóra átlaga az órás ár");
qh.prices.zones.HU[2] = null;
eq(R.priceAt(qh, "2026-11-23T10:00:00Z"), null, "hiányzó negyedóra: nincs órás átlag (nem 3 negyedóra átlaga)");

// ---- mozgásszint és szeletek
eq([null, 0, -3, 100, 800, 3000].map(R.speedLevel), [0, 0, 0, 1, 2, 3], "sebességszint: hiányzó és nulla nem mozog");
E = make("2026-11-23T00:00:00Z", 24, (e) => { e.generation.wind[20] = null; e.generation.solar[20] = 0; });
v = R.snapshot({ E, nowMs: Date.parse("2026-11-23T21:00:00Z") }, 20);
const segs = R.supplySegments(v.m);
eq(segs.length, 10, "10 szelet: 8 technológia, import, nem közölt rész");
eq(segs.find((s) => s.k === "wind").v, null, "hiányzó szélenergia: nincs szelet (null)");
eq(segs.find((s) => s.k === "solar").v, null, "nulla napenergia: nincs szelet");
ok(Math.abs(segs.reduce((a, s) => a + s.f, 0) - 1) < 1e-9, "a szeletarányok összege 1");
eq(segs.find((s) => s.k === "imp").v, 250, "pozitív nettó import szeletet kap");
const rows = Object.fromEntries(R.rows(v));
eq(rows["Napenergia"], "0 MW (0 %)", "a közölt 0 MW „0 MW”, nem hiány");
eq(rows["Szélenergia"], "nincs adat", "a hiányzó érték „nincs adat”");
eq(rows["Ukrajna, fizikai nettó áramlás"], "nincs adat", "néma határ: nincs adat");
eq(rows["Szlovákia, fizikai nettó áramlás"], "+100 MW (import)", "import: + előjel és felirat");
eq(rows["Románia, fizikai nettó áramlás"], "−50 MW (export)", "export: − előjel (U+2212) és felirat");
eq(rows["Közölt termelés összesen"], "legalább " + (1500 + 1800 + 200 + 0 + 220 + 17 + 90) + " MW", "hiányzó csoport mellett az összeg alsó érték („legalább”)");
eq(rows["Fogyasztás"], "5000 MW (day-ahead előrejelzés 5100 MW)", "fogyasztás és előrejelzés a szöveges megfelelőben");

// ---- állapotjelzők
let chips = R.statusChips(Object.assign({}, v, { demo: true }));
ok(chips.some((c) => c.k === "demo" && /DEMO/.test(c.t)), "demo állapot jelölt");
ok(chips.some((c) => c.k === "gap" && /Ukrajna/.test(c.t) && /hiányzó ≠ nulla/.test(c.t)), "hiányzó határ névvel és figyelmeztetéssel");
ok(chips.some((c) => /7\/7|6\/7/.test(c.t)), "lefedettség a számlálóval és a nevezővel");
const stale = R.statusChips(Object.assign({}, v, { latest: true, newer: false, age: 400 }));
ok(stale.some((c) => c.k === "lag"), "késő adat: lag jelzés");
ok(R.statusChips(Object.assign({}, v, { latest: false, newer: true })).some((c) => /hiányos/.test(c.t)), "újabb, hiányos óra külön jelölt");

// ---- negatív ár a szöveges megfelelőben
const vneg = Object.assign({}, v, { price: -6.91 }), vzero = Object.assign({}, v, { price: 0 }), vnull = Object.assign({}, v, { price: null });
const pr = (x) => Object.fromEntries(R.rows(x))["Day-ahead ár (HU, az óra átlaga)"];
ok(/−6,91 €\/MWh \(negatív ár\)/.test(pr(vneg)), "negatív ár: −6,91 és felirat: " + pr(vneg));
eq(pr(vzero), "0,00 €/MWh", "nulla ár: 0,00, nem hiány");
eq(pr(vnull), "nincs adat", "hiányzó ár: nincs adat");

// ---- angol szövegek
ctx.GFI18n = { language: "en" };
const en = R.rows(Object.assign({}, v, { price: -6.91 })), enChips = R.statusChips(Object.assign({}, v, { demo: true }));
ok(en.every((r) => !ACCENT.test(r[0] + r[1])), "az angol sorokban nincs magyar ékezetes betű");
ok(enChips.every((c) => !ACCENT.test(c.t)), "az angol állapotjelzőkben nincs magyar ékezetes betű");
ok(!ACCENT.test(R.hourLabel("2026-11-23T10:00:00Z") + R.dateLabel("2026-11-23T10:00:00Z")), "az angol dátum és óra felirat magyar betű nélkül");
ok(R.dateLabel("2026-11-23T10:00:00Z").includes("Monday") && R.hourLabel("2026-11-23T10:00:00Z") === "11:00–12:00", "a nyelvváltás nem változtatja az órát: 11:00–12:00");
ok(Object.fromEntries(en)["Slovakia, physical net flow"] === "+100 MW (import)", "angol határnév és irány");
ok(Object.fromEntries(en)["Day-ahead price (HU, hourly average)"].includes("negative price"), "angol negatív ár felirat");
ctx.GFI18n = { language: "hu" };

console.log("\n" + n + " ellenőrzés OK");
