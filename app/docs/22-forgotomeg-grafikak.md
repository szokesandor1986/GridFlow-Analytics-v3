# Forgó tömeg: hőtérkép és zónasáv finomítása

Állapot: **megvalósítva, helyi tesztekkel ellenőrizve; nincs közzétéve.** Az ág külön fejlesztési ág, a közzétételhez tulajdonosi jóváhagyás kell.

## Mi változott

| Hely | Változás | Miért |
|---|---|---|
| `GFChart.heat` (`assets/gfchart.js`) | Opcionális `cellValues`: az érték a mezőben, a szövegszín a mező fénysűrűségéhez igazodik (fekete vagy fehér). Csak akkor, ha a mező legalább 40 × 17 px. | A színskálából nem olvasható le pontos érték. Keskeny kijelzőn nem jelenik meg (olvashatatlan lenne). |
| `GFChart.heat` | Opcionális `extremes` és `extremeLabels`: a legnagyobb mező tömör, a legkisebb szaggatott kerettel, a jelmagyarázatban magyarázattal. | A tengelyek metszéspontja nélkül is látszik a napszak–hónap szélsőérték. |
| `GFChart.heat` | Opcionális `nodataLabel`: a hiányzó mezőnek (pl. a még le nem zárt hónap) saját jelmagyarázata van. | Az üres oszlop eddig magyarázat nélkül maradt. |
| `forgotomeg.html` | A magyarázó szöveg: „az erősebb kék mező nagyobb forgó tömeget jelent”. | A korábbi „sötétebb mező” a sötét témában az ellenkezőjét állította. |
| `forgotomeg.html` | A zónasávban a magyar sor kiemelt, alatta a rangsorbeli helye. | Az olvasó számára ez a legfontosabb összehasonlítási pont. |

A közös diagramfüggvény többi használója (`historikus.html`, `nemzetkozi.html`) nem kapcsolja be az új opciókat, így a viselkedésük változatlan; a `test_historikus.py` ezt ellenőrzi.

## Adatkezelés

Az új értékek a már megjelenített, becsült (illusztráció nélküli) számok. A mezőbeli szám ugyanaz a becsült érték, amelyet a szín kódol; új számítás nem készült.

## Tesztek

- `tests/browser_forgotomeg_grafikak.py` (új, a `tests/suite.txt`-ben és a CI mátrixban): érték a mezőkben, két keret, jelmagyarázat, a témafüggő szó hiánya, a kiemelt magyar sor, HU/EN, sötét/világos, 1440 és 390 px, nincs túlcsordulás és oldalhiba.
- Lefuttatva helyben: `test_historikus.py`, a nyelvi tesztek (`test_gfi18n.js`, `test_i18n_realdata.js`, `test_language_coverage.js`, `test_language_switch.js`), `test_suite_manifest.py`.

## Nyitott

- Hosszú idősor (`cLong`): a jelenlegi ábra jó, nem módosítottam.
- A hőtérkép mobilon számok nélkül marad; ha kell, érintéses értékkiolvasás külön csomag.
