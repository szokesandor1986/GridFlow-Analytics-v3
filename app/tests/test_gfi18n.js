const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const source = fs.readFileSync(path.join(__dirname, "../assets/gfi18n.js"), "utf8");
function i18n(lang) {
  const window = {};
  vm.runInNewContext(source, {
    window, URL, location: {href: "https://example.test/?lang=" + lang},
    localStorage: {getItem: () => null}, document: {readyState: "loading", addEventListener() {}}
  });
  return window.GFI18n;
}
const en = i18n("en"), hu = i18n("hu");
const pairs = [
  ["Erőművi térkép és egységadatok", "Power plant map and unit data"],
  ["Háztartási méretű kiserőművek (HMKE).", "Small household-scale generating systems (HMKE)."],
  ["DEMO tároló 42", "DEMO storage 42"],
  ["Fogyasztás, nap- és szélerőművi termelés, maradék terhelés. Demand: 12 MW", "Demand, solar and wind generation, residual load. Demand: 12 MW"],
  ["DEMO – szintetikus adat, nem valós mérés (Fraunhofer ISE) · 2026. nov. 23. 14:20", "DEMO – synthetic data, not an actual measurement (Fraunhofer ISE) · 23 Nov 2026 14:20"],
  ["Paksi Atomerőmű", "Paksi Atomerőmű"],
  // az elemzéskártyák időszaka és adatállása: egyszer rajzolódik magyarul, a fordítás és a visszaváltás a szótáré
  ["2020. 01. – 2026. 11.", "January 2020 – November 2026"],
  ["2025. 12. – 2026. 11.", "December 2025 – November 2026"]
];
for (const [original, translated] of pairs) {
  assert.equal(en.t(original), translated);
  assert.equal(hu.t(original), original);
  assert.equal(en.t(translated), translated);
}
const note = "Az időszakra egyáltalán nincs elég közölt adat: Ausztria, Románia. A maradék terhelés a közölt nap- és szélerőművi termelésből készül: ahol a zóna szélerőművi termelést nem közöl, csak a napenergiát vonjuk le (az esti rámpa ilyenkor nem teljesen összevethető), ahol napenergiát sem közöl, ott nem számítható.";
assert.match(en.t(note), /^Insufficient reported data for the period: Austria, Romania\./);
assert.equal(hu.t(note), note);
assert.equal(en.locale(), "en-GB");
assert.equal(hu.locale(), "hu-HU");
console.log("OK · technical notes, dynamic content, Hungarian preservation, locale and source names");
