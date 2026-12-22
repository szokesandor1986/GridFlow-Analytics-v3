// 10/A.10: a valós (nem DEMO) nézetben 2026-12-17-én talált mondatok angol fordítása, más számokkal is.
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm"), assert = require("node:assert");
const window = { addEventListener() {} };
const document = { readyState: "complete", getElementById: () => null, addEventListener() {}, documentElement: {} };
const location = { href: "http://x/?lang=en" };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../assets/gfi18n.js"), "utf8"),
  { window, document, location, URL, Intl, Object, Date, localStorage: { getItem: () => null } });
const t = window.GFI18n.t;
assert.strictEqual(window.GFI18n.language, "en");

const cases = [
  "(Imax 2,170 A) – a legnagyobb megengedett terhelés.",
  "– a legnagyobb megengedett terhelés.",
  "ugyanerről az erőműről:",
  "további 16 közlés ugyanerről az erőműről:",
  "7 közlés összevonva",
  "az ENTSO-E közlései szerint, 1 közlés; a HUPX 253 MW-ot közöl (részben ugyanazt, ezért nem adjuk össze)",
  "az ENTSO-E közlései szerint, 3 közlés",
  "a HUPX REMIT-közlései szerint, 2 közlés",
  "nem elérhető, 28 Nov – 29 Dec (más bontásban közli, nem adjuk össze)",
  "ugyanerről az erőműről: 28 Nov – 29 Dec (más bontásban közli, nem adjuk össze)",
  "+ 4 további közlés nem fér ki az ábrára.",
  "Egyenes vonal köti össze az elem két végpontját, a színe a RAM/Fmax aránya szerint szűk, közepes vagy tágabb; a szaggatott vonal a kiválasztott meghibásodási eset kiesett eleme. Nem rajzolható (a végpont helye nem biztos): X.",
  "ENTSO-E egység",
  "nincs hozzá erőmű a nyilvántartásban",
  "Hibák: időkeret (240 s) lejárt, kihagyott lekérdezések: 101",
  "Forrás: ENTSO-E Transparency Platform (nem valós idejű)",
  "Valós adat, frissítve 79 perce",
  "Valós adat, frissítve 10.7 órája",
  "Késő forrásadat, a forrás 4.5 óra késéssel közöl",
  "Nem közölt rész 58 MW (számított)",
  "Nem közölt rész (számított): 58 MW (számított különbözet)",
  "nem közölt rész = fogyasztás − közölt termelés − nettó import (kis termelők, háztartási napelemek, veszteség)",
  "nettó +2,032 MW import",
  "▨ esti rámpa +335 MW / 3 óra",
  "A kiválasztott napon a mért fogyasztás legnagyobb óránkénti átlaga 6,894 MW (16:00); a day-ahead ár óránkénti átlaga 277.6 €/MWh, legalacsonyabb 181.8, legmagasabb 410.0 €/MWh (24 óra).",
  "A kiválasztott napon mért fogyasztás nincs.",
  "Az esti nettó terhelés-emelkedés 900 MW 14:00 és 17:00 között (átlag 300 MW/h), nagyobb, mint az előző 6 teljes nap bármelyikén.",
  "A napenergia részaránya 12:00-kor 41 % a jelentett termelésben, ez magasabb, mint az előző 6 napon.",
  "A nettó import iránya 3 alkalommal vált; 15:00-tól import irányú.",
  "Napi terhelés, termelés és ár, 12. 17.: a mért fogyasztás legnagyobb óránkénti átlaga 6,894 MW; esti rámpa 335 MW három óra alatt (számított).",
  "A rangsor Magyarországot, a szomszédokat és a nagy rendszereket mutatja (33 további zóna az országválasztóval nézhető meg). Az átlag a kiválasztott időablak azon óráiból készül, amelyekre az adott országnál a termelés minden közölt típusa megvan, a termelés szerint súlyozva. A tényezők mindenhol ugyanazok; az import hatása nincs benne.",
  "mFRR: az ENTSO-E erre az időszakra nem közölt aktivált teljesítményt (GL EB 12.3.E aggregált ajánlatok).",
  "aFRR: az aktivált energia ára nem érhető el (17.1.F).",
  "Italy, Ukraine. Ezek nem nullával szerepelnek, hanem hiányoznak; ha törzszóna hiányzik, a területi érték is üres marad.",
  "Kiskunhalas – régi",
  "Tiszaroff tározó 5 – nincs adat",
  "17 Dec 2026, 13:00 (a gyűjtéskor 6 órája) ·",
  "17 Dec 2026, 22:14 (5 perce)",
  "1 ismeretlen állomásazonosító az adatokban (nincs a getstations listában), kihagyva.",
  "nem elérhető a(z) 19,153 GWh-ból · 11 Dec – 1 Apr · Ok: Dear Partners,\nthe availability is decided yearly",
  "nem elérhető a(z) 224 MW-ból · 17 Dec – 18 Dec, kb. 16 óra múlva véget ér ·",
  "nem elérhető a(z) 39 MW-ból · 30 Nov – 31 Dec, kb. 14 nap múlva véget ér ·",
  "Részben hiányos adat",
  "A nyári esti rámpa 2020 és 2026 között 311 MW/h-ról 1,585 MW/h-ra nőtt. Az elemzés együtt mutatja a naperőművi termelést, a maradék terhelést, a negatív árú órákat és az importot.",
];
// Tulajdonnév maradhat magyarul; magyar mondatrész nem.
const hungarian = /(múlva|véget|nem |nincs|adat|órá|perce|között|terhelés|forrás|rámpa|közöl|erőmű|egység|végpont|állomás|Hibák|Ezek|össze)/;
const bad = cases.filter((c) => hungarian.test(t(c).replace(/Tiszaroff tározó \d+/, "")) || t(c) === c);
assert.deepStrictEqual(bad.map((c) => c + " => " + t(c)), []);
assert.strictEqual(t("Valós adat, frissítve 10.7 órája"), "Live data, updated 10.7 h ago");
assert.strictEqual(t("nettó +2,032 MW import"), "net +2,032 MW import");
assert.ok(t("Napi terhelés, termelés és ár, 12. 17.: mért fogyasztás nincs.").startsWith("Daily load, generation and price, 17 Dec: "));
console.log("MINDEN OK: " + cases.length + " mondat");
