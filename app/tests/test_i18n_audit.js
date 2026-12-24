// 2026-12-24 nyelvi audit: az angol nézetben valós adattal magyarul maradt mondatok, más számokkal is.
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm"), assert = require("node:assert");
const window = { addEventListener() {} };
const document = { readyState: "complete", getElementById: () => null, addEventListener() {}, documentElement: {} };
const location = { href: "http://x/?lang=en" };
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../assets/gfi18n.js"), "utf8"),
  { window, document, location, URL, Intl, Object, Date, localStorage: { getItem: () => null } });
const t = window.GFI18n.t;
const HU = /[őűáéíóöúü]/i;

const cases = [
  "Elavult adat.", "Csúszik a gyűjtés.", "Utolsó, MW",
  "Az európai ár-pillanatkép utoljára 4.8 órája frissült, az értékek nem a legfrissebb állapotot mutatják.",
  "A havi adatok utoljára 46 perce frissült, az értékek nem a legfrissebb állapotot mutatják.",
  "Az adatfájl 2.9 órája frissült, pedig kb. 20 percenként kellene; az ütemezett futások késnek vagy kimaradtak, ezért az értékek régebbiek a szokásosnál.",
  "A legutóbbi közölt adat 2026. dec. 23. 21:00 kezdetű órára vonatkozik; a gyűjtéskor az óra vége már 3.6 órája volt, tehát a forrás (az ENTSO-E vagy a rendszerirányító jelentése) késik. Az adatfájl 12 perce frissült; az értékek nem a mostani állapotot mutatják.",
  "(az óra vége 3.6 órája volt)",
  "többlet ≈ 200 MW", "hiány ≈ 570 MW az 50 Hz-hez, az egész európai szinkronrendszerre (nem csak Magyarországra)",
  "előzetes, 4 órával ezelőtti", "határkeresztező mért áramlásokból, 5 órával ezelőtti", "3 napja nem frissült",
  "Fogyasztás, nap- és szélerőművi termelés, maradék terhelés (MW)",
  "Végigvezetve: mi történik, ha kiesik egy blokk?",
  "Nyolc lépésben a forgórészektől a frekvenciamérőig. A számok a kiválasztott terület legutóbbi érvényes órájának becslésére épülnek; a csúszkával a kiesett teljesítmény állítható.",
  "Az utolsó 12 lezárt hónapban a magyar day-ahead átlagár 149 €/MWh volt; a vizsgált 23 zóna közül 21-ban volt olcsóbb a villamos energia.",
  "Az utolsó 12 lezárt hónapban 239 órában volt negatív a magyar day-ahead ár. Az elemzés a 12 hónapos energiamérleget és a napelemes termelés összefüggését mutatja.",
  "A magyar day-ahead felár zónánként, utolsó 12 hónap (€/MWh)", "Magyar felár (magyar mínusz zóna)", "239 óra",
  "A közölt mértékegység („nincs”) nem ismert, ezért az értékeket nem váltjuk át és nem vetjük össze.",
  "Ádánd (számított, OVF)",
];
for (const c of cases) {
  const out = t(c);
  assert.notStrictEqual(out, c, "lefordítatlan: " + c);
  assert.ok(!HU.test(out.replace(/Ádánd/g, "")), "magyar maradt: " + out);
}
assert.strictEqual(t("Paksi Atomerőmű · 0 / 240 MW · nem tervezett | 22 Dec 2026"), "Paksi Atomerőmű · 0 / 240 MW · unplanned | 22 Dec 2026", "a név megmarad");
assert.strictEqual(t("Hibák: áramlás CZ->PL: ReadTimeout; ár SK: HTTPError; időkeret (420 s) lejárt, kihagyott lekérdezések: 9"),
  "Errors: flow CZ→PL: ReadTimeout; price SK: HTTPError; time limit (420 s) reached, queries skipped: 9");
assert.strictEqual(t("nem elérhető a(z) 400 MW-ból · nov. 22. – nyitott, a vége nem ismert ·"), "unavailable out of 400 MW · 22 Nov – open, end not known ·", "nyitott végű kiesés");
assert.strictEqual(t("nem elérhető a(z) 400 MW-ból · 22 Nov – nyitott, a vége nem ismert ·"), "unavailable out of 400 MW · 22 Nov – open, end not known ·", "nyitott végű kiesés, már angol dátummal");
for (const c of ["Az óránkénti adat betöltése…", "Az óránkénti adatfájl (aszaly-oras.json) nem érhető el, ezért a 3 napos nézet nincs; a napi nézetek működnek.", "Az óránkénti adatfájl nem érhető el; válassz napi időszakot."]) assert.ok(t(c) !== c && !HU.test(t(c)), "magyar maradt: " + t(c));
assert.strictEqual(window.GFI18n.country("Észak-Olaszország"), "Northern Italy");
assert.strictEqual(window.GFI18n.country("Magyarország"), "Hungary");
window.GFI18n.set && assert.ok(typeof window.GFI18n.country === "function");
console.log("test_i18n_audit: " + (cases.length + 9) + " ellenőrzés OK");
