/* Regression samples from the rendered market/borders/OVF audit.
   Examples deliberately vary the actual data values and station names. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../assets/gfi18n.js"), "utf8");
function translator(lang) {
  const window = {}, document = { readyState: "loading", addEventListener() {},
    documentElement: {getAttribute() { return null; }, setAttribute() {}, removeAttribute() {} } };
  vm.runInContext(source, vm.createContext({window,document,URL,
    location:{href:"https://example.test/?lang="+lang},localStorage:{getItem:()=>null}}));
  return window.GFI18n.t;
}
const en=translator("en"), hu=translator("hu");
const pairs = [
  ["Day-ahead árak Európában","Day-ahead prices in Europe"],
  ["Nettó, MW","Net, MW"],
  ["Európai térkép, nagyítható","European map, zoomable"],
  ["Egyesült Királyság: 21.3 €/MWh","United Kingdom: 21.3 €/MWh"],
  ["Norvégia NO4 (észak): −17 €/MWh","Norway NO4 (north): −17 €/MWh"],
  ["Olaszország – közép-dél: 98 €/MWh","Italy – centre-south: 98 €/MWh"],
  ["Szerbia: nincs adat","Serbia: no data"],
  ["Ehhez a mutatóhoz nincs érték a legutóbbi gyűjtésben: Ukrajna, Szerbia.","No value for this indicator in the latest collection: Ukraine, Serbia."],
  ["Kimaradt vagy üres lekérdezések (3): ár RS; áramlás HU->UA; ár UA","Missing or empty queries (3): price RS; flow HU->UA; price UA"],
  ["2024. január – 2025. március","January 2024 – March 2025"],
  ["az előző 12 hónaphoz képest −12.5 €/MWh","compared with the preceding 12 months: −12.5 €/MWh"],
  ["Nettó import, 72 óra, óránként (MW)","Net import, 72 hours, hourly (MW)"],
  ["24 ó átlag: export 1,408 MW","24 h average: export 1,408 MW"],
  ["termelés 6,789 MW · fogyasztás 5,123 MW","generation 6,789 MW · demand 5,123 MW"],
  ["Demó állomás 87","Demo station 87"],
  ["Talajnedvesség 75 cm (V/V %) – mért","Soil moisture 75 cm (V/V %) – measured"],
  ["Vízhiány 80 cm (mm) – számított (OVF)","Water deficit 80 cm (mm) – calculated (OVF)"],
  ["friss (legfeljebb 4 órás)","current (at most 4 hours old)"],
  ["ötvösi állomás – talajhőmérséklet mélységek szerint (napi átlag) (billentyűzettel a nyílgombokkal bejárható)",
    "ötvösi állomás – soil temperature by depth (daily mean) (navigate using the arrow keys)"],
  ["Demó állomás 19 – napi csapadék","Demo station 19 – daily precipitation"],
  ["Demó állomás 42 eltávolítása az összevetésből","Remove Demo station 42 from comparison"],
  ["Talajnedvesség 30 cm – állomások összevetése (napi)","Soil moisture 30 cm – station comparison (daily)"],
  ["15 / 30 napra van adat","data for 15 / 30 days"],
  ["2026-03-08 napi átlag (archívum)","2026-03-08 daily average (archive)"],
  ["Day-ahead ár a kiválasztott időablakban.","Day-ahead price for the selected time window."],
  ["Demó állomás 87 – talajnedvesség mélységek szerint (óránként) (V/V %)","Demo station 87 – soil moisture by depth (hourly) (V/V %)"],
  ["Talajszelvény, Kőbánya. 10 cm: 25.1 V/V % nedvesség; 20 cm: nincs nedvességadat. 10 cm: 4.1 °C.","Soil profile, Kőbánya. 10 cm: 25.1 V/V % moisture; 20 cm: no moisture data. 10 cm: 4.1 °C."],
  ["3 állomásnak nincs adata a lekért időszakban: Demó állomás 01, Kötegyán, Pécs","3 stations have no data for the queried period: Demo station 01, Kötegyán, Pécs"],
];
for (const [raw, translated] of pairs) {
  assert.equal(en(raw), translated, raw);
  assert.equal(hu(raw),raw,"HU changed: "+raw);
}
// Unknown identifiers, actual station names, and free text remain intact.
for (const raw of ["Pécs", "Győr", "Kötegyán", "OVF-27", "Pécs: 15 MW", "Ismeretlen forrásjelzés: 123"]) {
  assert.equal(en(raw),raw);
}
console.log("OK · market, border, OVF dynamic labels, missing data and proper-name preservation ("+pairs.length+" pairs)");
