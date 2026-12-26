// A lélegző tározó (E15, L4, gftarozo.js) és a közös adatréteg tárolási része (gfeuropa.js: addStorage, store; gftech.js: storage).
// Kézzel számolt kis mintán: igazítás, készlet, hiány ≠ 0, súlyozott átlagár, megállapítások. Futtatás: node tests/test_gftarozo.js
"use strict";
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
let n = 0, bad = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log("  HIBA " + m); } }, near = (a, b, e, m) => ok(typeof a === "number" && Math.abs(a - b) <= e, m + " (" + a + " helyett " + b + ")");
const EU = require("../assets/gfeuropa.js"), T = require("../assets/gftech.js"), R = require("../assets/gftarozo.js"), read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), "utf8"));
const H = 36e5, T0 = Date.parse("2026-01-10T00:00:00Z"), stamp = (i) => new Date(T0 + i * H).toISOString().replace(".000", ""), hrs = (a, b) => Array.from({ length: b - a }, (_, i) => stamp(a + i));
/** 72 órás modell; ár az utolsó 48 órára és a következő napra; a tárolási fájl 6 órával előbb kezdődik. */
function make(zones, price) {
  const ts = hrs(0, 84), m = { ts, g: {}, l: {}, price: { AA: ts.map((_, i) => (i < 24 ? null : price(i))) }, flows: [], odd: {}, now: 71 };
  const S = { hourly_ts: hrs(-6, 72), zones: {} }; Object.keys(zones).forEach((z) => { S.zones[z] = { gen: zones[z].gen && S.hourly_ts.map((_, k) => zones[z].gen(k - 6)), pump: zones[z].pump && S.hourly_ts.map((_, k) => zones[z].pump(k - 6)) }; });
  return EU.addStorage(m, S);
}
const night = (i) => i % 24 < 8, eve = (i) => i % 24 >= 17 && i % 24 < 21, price = (i) => (night(i) ? 40 : eve(i) ? 120 : 80);

console.log("[igazítás és ablak]");
const m = make({ AA: { gen: (i) => (eve(i) ? 900 : 0), pump: (i) => (night(i) ? 500 : 0) } }, price), D = R.series(m, "AA");
ok(m.sto.AA.gen.length === m.ts.length && m.sto.AA.gen[17] === 900 && m.sto.AA.pump[0] === 500 && m.sto.AA.gen[80] === null, "a tárolási sor a modell óráira igazítva; ahol nincs adat, ott null");
ok(D.hours.length === 48 && D.hours[0].i === 24 && D.hours[47].i === 71, "az ablak az első árnál kezdődik, és az utolsó tárolási adatnál ér véget");
near(D.pump, 2 * 8 * 500, 1e-6, "felvett energia"); near(D.gen, 2 * 4 * 900, 1e-6, "visszaadott energia"); near(D.buy, 40, 1e-9, "a szivattyúzás átlagára"); near(D.sell, 120, 1e-9, "a termelés átlagára");
near(D.hours[7].level, 8 * 500 * 0.88, 1e-6, "készlet a szivattyúzás végén"); near(D.hours[47].level, 2 * (8 * 500 * 0.88 - 4 * 900 / 0.9), 1e-6, "készlet a végén"); near(R.fill(D, D.hours[7]), 1, 1e-9, "a legnagyobb készletnél a kép tele"); ok(D.run === 48 && D.miss === 0, "megszakítás nélküli szakasz");
{ const m2 = make({ AA: { gen: (i) => (i % 24 === 18 ? 100 : i % 24 === 2 ? 100 : 0), pump: null } }, price), d = R.series(m2, "AA"); near(d.sell, (120 + 40) / 2, 1e-9, "az átlagár az energiával súlyozott"); ok(!d.both && d.pump === null && d.buy === null && d.run === 0 && d.hours.every((h) => h.level === null && h.pump === null), "nem közölt irány: null, nem nulla, és készlet sincs"); ok(R.fill(d, d.hours[5]) === null, "készlet nélkül nincs vízszint"); ok(!R.findings(d, false).some((f) => f.id === "energy" || f.id === "price"), "egy irányból nincs mérleg- és ármegállapítás"); const o = R.findings(d, false).find((f) => f.id === "one"); ok(o && /átlagosan 80/.test(o.title) && /nem közli/.test(o.text), "a közölt irány átlagára, és hogy a másik hiányzik"); }

console.log("[hiányzó órák]");
{ const g = make({ AA: { gen: (i) => (i === 40 ? null : eve(i) ? 900 : 0), pump: (i) => (night(i) ? 500 : 0) } }, price), d = R.series(g, "AA"); ok(d.miss === 1 && d.hours[16].gen === null, "a hiányzó óra hiány marad"); ok(d.run === 31 && d.hours.slice(0, 17).every((h) => h.level === null) && d.hours[17].level !== null, "a készlet a hiány utáni, legalább 24 órás szakaszon indul újra"); ok(!R.findings(d, false).some((f) => f.id === "energy"), "hiányos időszakra nincs energiamérleg"); }
{ const d = R.series(make({ AA: { gen: (i) => (i === 60 ? null : 0), pump: () => 100 } }, price), "AA"); ok(d.run === 36 && d.hours[0].level !== null && d.hours[40].level === null, "ha a hiány utáni rész rövid, a leghosszabb szakasz számít"); }
{ const d = R.series(make({ AA: { gen: (i) => (i % 10 ? 0 : null), pump: () => 100 } }, price), "AA"); ok(d.run === 0 && d.lo === null, "24 óránál rövidebb szakaszokból nincs készlet"); }
{ const d = R.series(make({ BB: { gen: () => 10, pump: () => 0 } }, price), "BB"); ok(d.hours.length === 72 && !d.priced && d.buy === null, "ár nélkül az utolsó 72 óra látszik, átlagár nélkül"); }
ok(R.series(m, "XX") === null && R.series({ ts: [], price: {} }, "AA") === null && R.zones({ ts: [], price: {} }).length === 0, "ismeretlen ország, hiányzó fájl: nincs adat, nincs hiba");
ok(EU.addStorage({ ts: hrs(0, 5) }, null).sto && Object.keys(EU.addStorage({ ts: hrs(0, 5) }, { hourly_ts: hrs(0, 5), zones: { AA: { gen: null, pump: [null, null, null, null, null] } } }).sto).length === 0, "üres vagy csupa hiányzó sor nem kerül be");

console.log("[megállapítások]");
const F = (d, en) => Object.fromEntries(R.findings(d, en).map((f) => [f.id, f]));
{ const f = F(D, false); ok(/átlagosan 40, termeléskor 120/.test(f.price.title) && /legalább 51/.test(f.price.text), "ár: 40-ről 120-ra, a fedezeti ár 40 / 0,792 = 51"); ok(/8,0.GWh-t vett fel, 7,2.GWh-t/.test(f.energy.title) && /több, mint amennyi/.test(f.energy.text), "90 % több, mint amennyi a felvettből visszajöhet: ezt kimondja"); ok(/00:00|01:00/.test(f.peak.title), "csúcsórák budapesti idő szerint"); }
{ const f = F(R.series(make({ AA: { gen: (i) => (night(i) ? 300 : 0), pump: (i) => (eve(i) ? 900 : 0) } }, price), "AA"), false); ok(/nem az olcsó órákban/.test(f.price.text), "ha drágán szivattyúz, azt mondja"); }
{ const f = F(R.series(make({ AA: { gen: (i) => (eve(i) ? 600 : 0), pump: (i) => (night(i) ? 500 : 0) } }, (i) => (eve(i) ? 45 : 40)), "AA"), false); ok(/kisebb, mint a tárolás vesztesége/.test(f.price.text) && /tárolás vesztesége/.test(f.energy.text), "kis árkülönbség: nem fedezi a veszteséget; 60 % visszaadott energia"); }
{ const f = F(R.series(make({ AA: { gen: (i) => (eve(i) ? 600 : 0), pump: (i) => (night(i) ? 500 : 0) } }, (i) => (eve(i) ? 45 : -5)), "AA"), false); ok(!/legalább|kellett volna/.test(f.price.text), "negatív áron szivattyúzva nincs fedezeti ár"); }
// óránként csak az egyik irány (így közöl Szlovákia, Belgium, Norvégia, az olasz zónák): nem hiányos óra, de nem is nulla
{ const m = make({ AA: { gen: (i) => (night(i) ? null : eve(i) ? 600 : 2), pump: (i) => (night(i) ? 500 : null) } }, price), d = R.series(m, "AA"), f = F(d, false);
  ok(EU.oneWay(m, "AA") && d.alt && d.miss === 0, "óránként egy irány: felismeri, és nem tekinti hiánynak"); ok(d.run === 0 && d.hours.every((h) => h.level === null), "készletet így nem számol"); ok(d.hours.some((h) => h.gen === null) && f.energy && f.price, "a másik irány nem lesz nulla; a két ár és a két közölt összeg megvan"); }
{ const d = R.series(make({ AA: { gen: (i) => (night(i) || i === 40 ? null : 5), pump: (i) => (night(i) ? 500 : null) } }, price), "AA"); ok(d.alt && d.miss === 1, "ahol egyik irány sincs meg, az hiányzó óra"); }
{ const d = R.series(make({ AA: { gen: (i) => (i < 6 ? 300 : null), pump: (i) => (i < 6 ? null : 400) } }, price), "AA"), f = F(d, false); ok(d.alt && d.gen === null && !f.energy && !f.price && /termelést nem közölt/.test(f.one.text), "ha az időszakban csak szivattyúzást közölt, nem állít 0 GWh termelést"); }
{ const m = make({ AA: { gen: (i) => (i === 30 ? null : 100), pump: () => 200 } }, price), d = R.series(m, "AA"); ok(!EU.oneWay(m, "AA") && !d.alt && d.miss === 1 && d.since > 0, "aki mindkét irányt közli, annál a kimaradt óra hiány marad, és a készlet onnan indul újra"); ok(!EU.oneWay(m, "XX") && !EU.oneWay(null, "AA"), "ismeretlen országnál nincs hiba"); }
const ACC = /[áéíóöőúüű]/i; ok(R.findings(D, true).every((f) => !ACC.test(f.title + f.text)) && R.findings(D, true).length === R.findings(D, false).length, "angolul is, magyar betű nélkül");

console.log("[ország: a zónák összege, mennyit termel most]");
{ const g = make({ IT_NORD: { gen: () => 100, pump: () => 10 }, IT_SUD: { gen: (i) => (i === 5 ? null : 20), pump: null } }, price); ok(EU.store(g, "IT", 4).gen === 120 && EU.store(g, "IT", 4).pump === 10, "Olaszország a zónák összege"); ok(EU.store(g, "IT", 5).gen === null, "ha egy zóna órája hiányzik, az összeg sem ismert"); ok(EU.store(g, "HU", 4) === null, "ahol nincs ilyen adat, ott null");
  const s = T.storage(EU, g, 4); ok(s.rows.length === 1 && s.rows[0].z === "IT" && s.gen === 120 && s.pump === 10 && s.any, "országlista egy órára"); ok(T.storage(EU, g, 5).rows[0].gen === null && T.storage(EU, g, 80).none.join() === "IT", "a hiány nem lesz nulla"); ok(!T.storage(EU, { sto: {} }, 1).any && !T.storage(EU, null, 1).any, "fájl nélkül üres"); }
{ const g = make({ AT: { gen: () => 0, pump: () => 0 }, PL: { gen: () => 0, pump: null } }, price), s = T.storage(EU, g, 4); ok(s.zero.join() === "AT" && s.none.join() === "PL", "„állt” csak akkor, ha mindkét irány közölt nulla"); }

console.log("[a mintafájlon]");
{ const d = EU.addStorage(EU.model(read("demo-countries.json"), read("demo-europe.json"), read("demo-engineer.json")), read("demo-storage.json")), S = read("demo-storage.json"), list = R.zones(d);
  ok(list.length === Object.keys(S.zones).length, "minden közölt ország választható"); ok(list[0].full && list.findIndex((o) => !o.full) === list.filter((o) => o.full).length, "elöl a teljes adatú országok"); ok(list.every((o) => o.D.hours.every((h) => (h.gen == null || h.gen >= 0) && (h.pump == null || h.pump >= 0))), "egyik irány sem negatív");
  const z = list[0], k = z.D.hours.length - 1, t = d.ts[z.D.hours[k].i]; ok(z.D.hours[k].gen === S.zones[z.z].gen[S.hourly_ts.indexOf(t)], "az utolsó óra értéke a nyers fájlé"); }
console.log(n + " ellenőrzés, " + bad + " hiba"); process.exit(bad ? 1 : 0);
