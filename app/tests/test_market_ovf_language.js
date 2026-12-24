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
  ["1 állomásnak nincs adata a lekért időszakban: Pécs","1 station has no data for the queried period: Pécs"],
  // A.7: az Aszály modul összetett mondatai (a mérési audit az EN nézetben magyarul találta őket)
  ["Forrás: DEMO – szintetikus adat, nem valós mérés (az OVF Aszálymonitoring adatainak szerkezetét utánzó, kitalált értékek)",
    "Source: DEMO – synthetic data, not actual measurements (fabricated values following the structure of OVF drought monitoring data)"],
  ["Lefedettség (napok, amelyekre van érték): Demó állomás 01: 29 / 30 nap, Kötegyán: 12 / 30 nap. A talajparaméterek, a hőmérséklet és a csapadék napi értékét a gyűjtés az óraadatból számolja (saját számítás, legalább 18 órás napokra); a korábbi napok az egyszeri visszatöltéssel vagy a gyűjtés előrehaladtával pótlódnak.",
    "Coverage (days with a value): Demo station 01: 29 / 30 days, Kötegyán: 12 / 30 days. Daily soil parameters, temperature and precipitation are calculated from hourly data by EuroPhase (days with at least 18 hours of data); earlier days are added through the one-off backfill or as collection progresses."],
  ["Lefedettség (napok, amelyekre van érték): 10 cm: 7 / 30 nap.","Coverage (days with a value): 10 cm: 7 / 30 days."],
  ["Időszak: 2026-08-26 – 2026-11-22, 89 nap (az OVF napi sora 90 napot tart). Az OVF állomásainak egyszerű átlaga, nem népességgel súlyozott; az ENTSO-E napi átlagos fogyasztása MW-ban. Pearson r = −0.58 (n = 89).",
    "Period: 2026-08-26 – 2026-11-22, 89 days (the OVF daily series covers 90 days). Simple average of the OVF stations, not population-weighted; ENTSO-E daily mean electricity demand in MW. Pearson r = −0.58 (n = 89)."],
  ["Időszak: 2026-09-01 – 2026-09-12, 12 nap (az OVF napi sora 90 napot tart). Az OVF állomásainak egyszerű átlaga, nem népességgel súlyozott; az ENTSO-E napi átlagos fogyasztása MW-ban. Pearson r: nincs (n = 12, legalább 20 kell).",
    "Period: 2026-09-01 – 2026-09-12, 12 days (the OVF daily series covers 90 days). Simple average of the OVF stations, not population-weighted; ENTSO-E daily mean electricity demand in MW. Pearson r: not available (n = 12, at least 20 required)."],
  ["A 25 és 0 °C saját, tájékoztató küszöb, nem hivatalos hőségriasztási fokozat. A vizsgált 90 napban nem volt hőségnap, ezért ilyen napokra nincs összevetés. A vizsgált 90 napban nem volt fagyos nap. Kevés nap (n < 5) esetén a medián csak tájékoztató.",
    "The 25 and 0 °C limits are EuroPhase's own indicative thresholds, not an official heat-alert level. There was no hot day in the 90 days examined, so there is no comparison for such days. There was no frost day in the 90 days examined. With few days (n < 5) the median is indicative only."],
  ["↔ A térkép szélesebb a kijelzőnél: húzd oldalra a teljes képhez.","↔ The map is wider than the screen: drag sideways to see the whole picture."],
  ["Nedvesség (V/V %)","Moisture (V/V %)"],
  ["Hőmérséklet (°C)","Temperature (°C)"],
  ["Mentés képként (PNG)","Save as image (PNG)"],
  ["A 25 és 0 °C saját, tájékoztató küszöb, nem hivatalos hőségriasztási fokozat. Kevés nap (n < 5) esetén a medián csak tájékoztató.",
    "The 25 and 0 °C limits are EuroPhase's own indicative thresholds, not an official heat-alert level. With few days (n < 5) the median is indicative only."],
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
