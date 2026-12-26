"use strict";
// Lefedettségi táblázat (assets/gfcoverage.js): szövegek, összesítés, rajz; böngésző nélkül, a demó fájlon (E07).
const fs = require("fs"), path = require("path");
const C = require("../assets/gfcoverage.js");
const D = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "demo-coverage.json"), "utf8"));
let fails = 0;
const ok = (c, m) => { console.log((c ? "  ok   " : "  HIBA ") + m); if (!c) fails++; };
const is = (a, b, m) => ok(a === b, m + (a === b ? "" : " – kapott: " + a));

is(C.describe("load", { s: "ok", l: "2026-12-24T19:00Z", p: 100 }, false), "Friss, utolsó adat: dec. 24. 20:00.", "budapesti idő, magyarul");
is(C.describe("load", { s: "ok", l: "2026-12-24T19:00Z", p: 100 }, true), "Fresh, latest: 24 Dec, 20:00.", "angolul");
is(C.describe("flow", { s: "part", l: "2026-12-24T19:00Z", p: 60, have: 5, all: 7, unit: "border" }, false), "Hiányos (5/7 határ; az utolsó 48 óra 60 %-a van meg), utolsó adat: dec. 24. 20:00.", "hiányos: ok és arány");
is(C.describe("flow", { s: "part", have: 2, unit: "border" }, false), "Hiányos (2 határ).", "ismeretlen összes: nem ír törtet");
is(C.describe("hist", { s: "ok", l: "2019" }, false), "Friss, 2019 óta.", "többéves adat");
ok(/forgó|összes termelés/.test(C.describe("hist", { s: "part", l: "2019", unit: "inv" }, false)), "csak a forgó tömeghez gyűjtött zóna");
is(C.describe("stat", { s: "ok", l: "2026-09" }, false), "Friss, utolsó adat: 2026. szeptember.", "hónap");
is(C.describe("stat", { s: "off" }, true), "Not collected yet.", "még nem gyűjtjük");
is(C.describe("plants", { s: "ok", n: 1 }, true), "1 power plant.", "egyes szám");
ok(/kimaradt/.test(C.describe("fc", { s: "miss" }, false)) && /Missed/.test(C.describe("fc", { s: "miss" }, true)) && !/közöl/.test(C.describe("fc", { s: "miss" }, false)), "a kimaradt lekérdezés nem a forrás hiánya");
ok(["price", "load", "hist", "plants"].every((k) => !/0/.test(C.describe(k, { s: "none" }, false).replace("100", ""))), "a hiányból nem lesz nulla");

const all = C.rows(D, false, false), eu = C.rows(D, true, false);
ok(all.length === 42 && eu.length === 27, "42 ország, szűrve az EU-27");
ok(all[0].hu === "Albánia" && C.rows(D, false, true)[0].en === "Albania" && all.findIndex((c) => c.c === "SK") > all.findIndex((c) => c.c === "RS"), "ábécérend a nyelv szerint (sz, szl)");
const sum = C.totals(D, all);
ok(D.kinds.every((k) => sum[k.id].ok <= sum[k.id].of && sum[k.id].of <= 42) && sum.storage.of < 42, "összesítés; a nem értelmezhető nem számít bele");

for (const en of [false, true]) {
  const h = C.html(D, { eu: false, open: "PL" }, en, Date.parse(D.generated_utc));
  ok((h.match(/<tr class="r">/g) || []).length === 42 && (h.match(/<td title=/g) || []).length === 42 * D.kinds.length, (en ? "angol" : "magyar") + ": minden ország minden cellája megvan");
  ok((h.match(/<dt>/g) || []).length === D.kinds.length && h.includes('aria-expanded="true" aria-controls="cov-PL"') && h.includes('id="cov-PL"'), "a megnyitott ország részletei");
  if (en) ok(!/[őűŐŰ]|Ország|friss|hiányos|utolsó/.test(h), "az angol táblázatban nincs magyar szöveg");
}
const evil = JSON.parse(JSON.stringify(D)); evil.countries[0].hu = "<img src=x>";
ok(!C.html(evil, { eu: false, open: null }, false, 0).includes("<img"), "a nevek HTML-escape-elve");
const real = Object.assign({}, D, { demo: false });
ok(C.html(real, { eu: false, open: null }, false, Date.parse(D.generated_utc) + 7 * 36e5).includes("(régi)"), "hat óránál régebbi táblázat jelölve");
console.log(fails ? fails + " hiba" : "minden ellenőrzés rendben");
process.exit(fails ? 1 : 0);
