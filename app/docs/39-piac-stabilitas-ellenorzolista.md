# 39 – Piac és Stabilitás oldal: ellenőrző lista

Az E12 csomagban a Piac és hálózat oldal 19, a Stabilitás oldal 14 képernyőről 8 alá rövidült. A fejezetek fülekre bomlottak, tartalom nem maradt ki.
Ez a lista tételesen megmutatja, melyik régi funkció hol van most. A listát a `tests/test_piac_browser.py` soronként végigjárja:
megnyitja a megadott fület, és megnézi, hogy az elem látszik-e, és nem üres-e. Ha egy funkció elköltözik, itt kell átírni.

- **Fül**: a fülgomb azonosítója; „–” esetén a tartalom fül nélkül, azonnal látszik.
- **Lenyíló**: ha a tartalom egy lenyitható részben van, annak a kijelölője.

## Piac és határok

| Funkció | Régen | Fül | Lenyíló | Elem |
| --- | --- | --- | --- | --- |
| Zónaárak térképe | nyitva | `tPrMap` | – | `#pmMap svg` |
| Ár, eltérés a magyar ártól, fizikai áramlás választó | nyitva | `tPrMap` | – | `#prHost [data-t="delta"]` |
| A térkép órájának állítása, lejátszás | nyitva | `tPrMap` | – | `#pmRange` |
| A választott zóna árgörbéje | nyitva | `tPrMap` | – | `#pmChart svg` |
| A választott zóna adatai | nyitva | `tPrMap` | – | `#pmSel` |
| Országok ár szerinti rangsora | nyitva | `tPrMap` | – | `#pmRank` |
| Árnaptár | hiányzott (az oldalak szétbontása óta nem töltötte ki semmi) | `tPrCal` | – | `#gfPriceCal .gfcal-grid` |
| Magyar határáramlások térképe, óránként állítható | zárt lenyíló | `tPrFlow` | – | `#hatarok #mapWrap svg` |
| Határonkénti áramlás | zárt lenyíló | `tPrFlow` | – | `#hatarok #bordersWrap` |
| Nettó import, 48 óra | zárt lenyíló | `tPrFlow` | – | `#hatarok #netChart svg` |
| Lekötött kiegyenlítő tartalékok | nyitva | `tPrOut` | – | `#gfOutlook .ol-tiles` |
| Tartalékok mennyisége és ára | nyitva | `tPrOut` | – | `#olResMw svg` |
| Fogyasztás-előrejelzés | nyitva | `tPrOut` | – | `#olLoad svg` |
| Másnapi termelési előrejelzés | nyitva | `tPrOut` | – | `#olGen svg` |
| A rendszer egyensúlya | nyitva | `tPrOut` | – | `#olBal svg` |

## Európa

| Funkció | Régen | Fül | Lenyíló | Elem |
| --- | --- | --- | --- | --- |
| Európai áramlási térkép | nyitva | `tEuFlow` | – | `#europa #fmChart svg` |
| Az áramlási térkép órája, értékek és mozgás kapcsolója | nyitva | `tEuFlow` | – | `#europa #fmSlider` |
| Európai másnapi árak: fő számok | nyitva | `tEuPrice` | – | `#europa #cEu` |
| Árak zónánként és óránként (hőtérkép) | nyitva | `tEuPrice` | – | `#europa #heat svg` |
| Az aktuális óra ára minden zónában (táblázat) | lenyíló | `tEuPrice` | `#europa #cEu details:has(#euTable)` | `#europa #euTable` |
| Zónák térképe, választható mutatókkal | nyitva | `tEuMap` | – | `#europa #mapChart svg` |
| A választott zóna adatai | nyitva | `tEuMap` | – | `#europa #mapPanel` |
| Zónák havi átlagára, választható zónákkal | nyitva | `tEuCmp` | – | `#europa #zAvg svg` |
| Negatív árú órák havonta | nyitva | `tEuCmp` | – | `#europa #zNeg svg` |
| Azonos árú órák a magyar zónával | nyitva | `tEuCmp` | – | `#europa #zSame svg` |
| Déli és esti ár („kacsagörbe”) | nyitva | `tEuCmp` | – | `#europa #duckPrice svg` |
| Maradék terhelés déli minimuma | nyitva | `tEuCmp` | – | `#europa #resMin svg` |
| Esti rámpa | nyitva | `tEuCmp` | – | `#europa #ramp svg` |
| Időszakválasztó az összevetéshez | nyitva | `tEuCmp` | – | `#europa #pEuCmp #cWin` |
| Magyar termelés típusonként, havonta | nyitva | `tEuGen` | – | `#europa #mixChart svg` |
| A nap részaránya | nyitva | `tEuGen` | – | `#europa #solShare svg` |
| Napelemes csúcs és beépített teljesítmény | nyitva | `tEuGen` | – | `#europa #solPeak svg` |
| Évi terhelési tartamgörbe | nyitva | `tEuGen` | – | `#europa #ldc svg` |
| Havi fogyasztási csúcs és minimum | nyitva | `tEuGen` | – | `#europa #loadPm svg` |
| Időszakválasztó a termeléshez | nyitva | `tEuGen` | – | `#europa #pEuGen #cWin` |
| Az elmúlt 12 lezárt hónap | nyitva | `tEuYear` | – | `#europa #cKey` |
| Import és export határonként | nyitva | `tEuYear` | – | `#europa #impChart svg` |
| Nettó import a fogyasztás százalékában | nyitva | `tEuYear` | – | `#europa #impPct svg` |
| Éves összefoglaló | nyitva | `tEuYear` | – | `#europa #cYear table` |

## Forgó tömeg

| Funkció | Régen | Fül | Lenyíló | Elem |
| --- | --- | --- | --- | --- |
| Terület, időszak és feltételezett kiesés választása | nyitva | – | – | `#forgotomeg #cWin` |
| A legutóbbi érvényes óra fő számai | nyitva | – | – | `#forgotomeg #cNow` |
| Vezetett bemutató nyolc lépésben | nyitva | `tInTour` | – | `#forgotomeg #tourHost .tr-svg` |
| Az első másodpercek animációja | nyitva | `tInTour` | – | `#forgotomeg #chAnim svg` |
| Becsült forgó tömeg idősora, letöltéssel | nyitva | `tInNow` | – | `#forgotomeg #chE svg` |
| Forgó tömeg erőműtípusonként | nyitva | `tInNow` | – | `#forgotomeg #chMix svg` |
| Kezdeti frekvenciaváltozási sebesség | nyitva | `tInNow` | – | `#forgotomeg #chRoc svg` |
| Azonos termelés, eltérő tehetetlenség | nyitva | `tInRes` | – | `#forgotomeg #pairPlot svg` |
| Nap- és szélarány összevetése a forgó tömeggel | nyitva | `tInRes` | – | `#forgotomeg #chInv svg` |
| Négy technológia kártyája | nyitva | `tInRes` | – | `#forgotomeg #supportTech` |
| Gyors teljesítménypótlás szimulációja | nyitva | `tInRes` | – | `#forgotomeg #supportPlot svg` |
| Hosszabb távú alakulás | nyitva | `tInLong` | – | `#forgotomeg #chLong svg` |
| Napszak és hónap szerinti hőtérkép | nyitva | `tInLong` | – | `#forgotomeg #chHeat svg` |
| Zónák hozzájárulása | nyitva | `tInZone` | – | `#forgotomeg #zoneBody` |
| Számítási módszer és korlátok | nyitva | `tInHow` | – | `#forgotomeg #cHow` |
| Ellenőrzés az északi rendszerüzemeltető becslésével | nyitva | `tInHow` | – | `#forgotomeg #chRef svg` |

## Kiegyenlítő energia

| Funkció | Régen | Fül | Lenyíló | Elem |
| --- | --- | --- | --- | --- |
| Nap és időszak választása | zárt lenyíló | – | – | `#kiegyenlites #cWin` |
| Stresszradar mutatói | zárt lenyíló | `tStNow` | – | `#kiegyenlites #cNow` |
| A választott mutató idősora | zárt lenyíló | `tStNow` | – | `#kiegyenlites #chDet svg` |
| Óránkénti részlet, 7 nap | zárt lenyíló | `tStHr` | – | `#kiegyenlites #chHr svg` |
| Összefoglaló táblázat | zárt lenyíló | `tStTbl` | – | `#kiegyenlites #tbl table` |
| Számítási módszer és korlátok | zárt lenyíló | `tStHow` | – | `#kiegyenlites #cHow` |
