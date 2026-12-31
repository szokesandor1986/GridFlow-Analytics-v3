/* Regression samples from the bilingual audit, with variable values rather than fixture constants. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assets = name => fs.readFileSync(path.join(__dirname, "../assets", name), "utf8");
function context(lang) {
  const window = {}, document = { readyState: "loading", addEventListener() {},
    documentElement: {getAttribute() { return null; }, setAttribute() {}, removeAttribute() {} } };
  const ctx = vm.createContext({ window, document, URL, location: {href: "https://example.test/?lang=" + lang},
    localStorage: {getItem: () => null} });
  for (const file of ["gf.js","gfi18n.js","gfplants.js","gfplant-en.js","gfplant-i18n.js"]) vm.runInContext(assets(file), ctx);
  return window;
}
const en = context("en"), hu = context("hu");
const pairs = [
  ["alállomás, elosztóhálózat", "substation, distribution network"],
  ["120 kV és alatta, mérés nem közölt", "120 kV and below, measurement not reported"],
  ["392 MW névleges, 8 akkumulátoros tároló", "392 MW nameplate, 8 battery storage units"],
  ["a töltés és kisütés nem mért", "charging and discharging not measured"],
  ["2,780 (11 erőmű)", "2,780 (11 plants)"],
  ["2,000 (1 erőmű)", "2,000 (1 plant)"],
  ["1 erőmű a térképen", "1 mapped plant"],
  ["6 erőmű a térképen", "6 mapped plants"],
  ["a HUPX REMIT-közlései szerint, 1 közlés", "according to HUPX REMIT notices, 1 notice"],
  ["1 határ korlátozása (kiemelt vonal; a határ összes vezetéke). Vidd az egeret a jelre vagy a vonalra az adatokért; erőműre kattintva az erőműnézet nyílik. A tervezett és a nem tervezett eltérő színű.",
    "1 restricted border (highlighted lines: all lines at the border). Hover over a marker or line for details; click a plant to open its view. Planned and unplanned outages use different colours."],
  ["7. lépés: Zavar: nő a fogyasztás vagy kiesik egy erőmű", "Step 7: Disturbance: demand rises or a plant trips"],
  ["Névtelen naperőmű (OSM w123). No unit measurement.", "Unnamed solar plant (OSM w123). No unit measurement."],
  ["N−1: kiesik a(z) Paks elem (MAVIR)", "N−1: outage of Paks (MAVIR)"],
  ["Naperőmű: nincs azonosítható egyedi erőmű", "Solar power plant: no identifiable individual plant"],
  ["Ez a rész most nem érhető el.", "This section is currently unavailable."],
  ["Alapelvek", "Principles"],
  ["fel", "up"],
  ["tegnap", "yesterday"], ["ma", "today"], ["holnap · Tuesday", "tomorrow · Tuesday"], ["tegnap · vasárnap", "yesterday · Sunday"],
  ["le", "down"],
  ["fizikai", "physical"],
  ["menetrend", "schedule"],
  ["magyar villamosenergia-rendszer", "Hungarian electricity system"],
  ["Demo adat", "Demo data"],
  ["FCR · AUTOMATIKUS", "FCR · AUTOMATIC"],
  ["Magyar elemek (15)", "Hungarian elements (15)"],
  ["ebből 8 magyar (MAVIR); összesen 19,278 figyelt elemből", "of which 8 Hungarian (MAVIR); out of 19,278 monitored elements in total"],
  ["23 Nov 2026, 13:20 (helyi idő)", "23 Nov 2026, 13:20 (local time)"],
  ["Ok (a közlés szerint): Planned maintenance", "Reason (as reported): Planned maintenance"],
  ["DEMO egység 19 – Földgáz, nem tervezett: 86 MW nem elérhető, nov. 13. 13:20 – határozatlan ideig (HUPX)",
    "DEMO unit 19 – Natural gas, unplanned: 86 MW unavailable, 13 Nov 13:20 – open-ended (HUPX)"],
];
for (const [original, expected] of pairs) {
  assert.equal(en.GFI18n.t(original), expected, original);
  assert.equal(hu.GFI18n.t(original), original);
  assert.doesNotMatch(expected, /[áéíóöőúüűÁÉÍÓÖŐÚÜŰ]/);
}
const categoryLabels = [
  ["Solar", "Napenergia", "Solar"],
  ["Nuclear", "Atomenergia", "Nuclear"],
  ["Fossil Gas", "Fosszilis földgáz", "Fossil gas"],
  ["Fossil Brown coal/Lignite", "Fosszilis barnaszén/lignit", "Fossil brown coal/lignite"],
  ["Fossil hard coal", "Fosszilis feketekőszén", "Fossil hard coal"],
  ["Wind onshore", "Szárazföldi szélenergia", "Wind onshore"],
  ["Hydro Run-of-River", "Átfolyásos vízenergia", "Hydro Run-of-River"],
  ["Hydro Run-of-River and pondage", "Átfolyásos és duzzasztós vízenergia", "Hydro run-of-river and pondage"],
];
for (const [source, canonical, localized] of categoryLabels) {
  const raw = {type: source, group:"other", id:"untouched"};
  const label = hu.GFPlants.sourceTypeLabel(raw.type,raw.group);
  assert.equal(label,canonical,source);
  assert.equal(hu.GFI18n.t(label),canonical,source);
  assert.equal(en.GFI18n.t(label),localized,source);
  assert.equal(raw.type,source); assert.equal(raw.id,"untouched");
}
assert.equal(hu.GFPlants.sourceTypeLabel("unknown source category","gas"),"unknown source category");
assert.equal(hu.GFPlants.sourceTypeLabel("","gas"),"Földgáz");
assert.equal(hu.GFPlants.sourceTypeLabel(null,null),"nincs adat");
assert.equal(hu.GFPlants.sourceTypeLabel("__proto__"),"__proto__");
for (const name of ["Gönyű", "Paksi Atomerőmű", "MVM Mátra Energia Zrt.", "Kecskemét"]) assert.equal(en.GFI18n.t(name), name);
const locks = [
  ["Áll: a típus most nem termel (a mért érték 0,25 MW vagy kisebb)", "Stopped: this technology is not generating (reported output is 0.25 MW or less)"],
  ["Áll: a mért termelés 1 234,5 MW", "Stopped: reported generation is 1,234.5 MW"],
  ["Nincs élő mérés: a séma áll", "No current measurement: the schematic is stationary"],
];
for (const [original, expected] of locks) {
  assert.equal(en.GFPlantI18n.tr(original), expected);
  assert.equal(hu.GFPlantI18n.tr(original), original);
}
const fmt = en.GF.numberFormatter({minimumFractionDigits: 1});
assert.equal(fmt.format(12345.5), "12,345.5");
assert.equal(hu.GF.numberFormatter({minimumFractionDigits: 1}).format(12345.5), "12\u00a0345,5");
const date = new Date(Date.UTC(2026, 10, 23));
assert.equal(en.GF.dateFormatter({month:"long", timeZone:"UTC"}).format(date), "November");
assert.equal(hu.GF.dateFormatter({month:"long", timeZone:"UTC"}).format(date), "november");
// A cached formatter must follow changes to the current language.
en.GFI18n = hu.GFI18n;
assert.equal(fmt.format(12345.5), "12\u00a0345,5");
console.log("OK · bilingual regression samples, motion locks, proper names and locale formatting");
