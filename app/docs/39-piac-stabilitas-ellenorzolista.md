# 39 – Piac és Stabilitás oldal: ellenőrző lista

Az E12 csomagban a Piac és hálózat oldal 19, a Stabilitás oldal 14 képernyőről 8 alá rövidült. A fejezetek fülekre bomlottak, tartalom nem maradt ki.
Ez a lista tételesen megmutatja, melyik régi funkció hol van most. A listát a `tests/test_piac_browser.py` soronként végigjárja:
megnyitja a megadott fület, és megnézi, hogy az elem látszik-e, és nem üres-e. Ha egy funkció elköltözik, itt kell átírni.

Az E44 óta a Piac és hálózat oldal csak Európáról szól (`piac.html`); a magyar határok, az árnaptár, az előretekintés és a több éves magyar
ábrák a Magyar piac és határok oldalon vannak (`magyar-piac.html`), a magyar ártól való eltéréssel együtt.

- **Fül**: a fülgomb azonosítója; „–” esetén a tartalom fül nélkül, azonnal látszik.
- **Lenyíló**: ha a tartalom egy lenyitható részben van, annak a kijelölője.

## Európai árak

| Funkció | Régen | Fül | Lenyíló | Elem |
| --- | --- | --- | --- | --- |
| Zónaárak térképe | nyitva | – | – | `#pmMap svg` |
| Ár és fizikai áramlás választó | nyitva | – | – | `#prHost [data-t="flow"]` |
| A térkép órájának állítása, lejátszás | nyitva | – | – | `#pmRange` |
| A választott zóna árgörbéje | nyitva | – | – | `#pmChart svg` |
| A választott zóna adatai | nyitva | – | – | `#pmSel` |
| Országok ár szerinti rangsora | nyitva | – | – | `#pmRank` |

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
| Időszakválasztó az összevetéshez | nyitva | `tEuCmp` | – | `#europa #pEuCmp #cWin` |

## Magyar piac és határok

| Funkció | Régen | Fül | Lenyíló | Elem |
| --- | --- | --- | --- | --- |
| Magyar határáramlások térképe, óránként állítható | zárt lenyíló | `tPrFlow` | – | `#hatarok #mapWrap svg` |
| Határonkénti áramlás | zárt lenyíló | `tPrFlow` | – | `#hatarok #bordersWrap` |
| Nettó import, 48 óra | zárt lenyíló | `tPrFlow` | – | `#hatarok #netChart svg` |
| Zónaárak térképe | nyitva | `tPrMap` | – | `#pmMap svg` |
| Ár, eltérés a magyar ártól, fizikai áramlás választó | nyitva | `tPrMap` | – | `#prHuHost [data-t="delta"]` |
| A térkép órájának állítása, lejátszás | nyitva | `tPrMap` | – | `#pmRange` |
| A választott zóna árgörbéje | nyitva | `tPrMap` | – | `#pmChart svg` |
| A választott zóna adatai | nyitva | `tPrMap` | – | `#pmSel` |
| Országok ár szerinti rangsora | nyitva | `tPrMap` | – | `#pmRank` |
| Árnaptár | hiányzott (az oldalak szétbontása óta nem töltötte ki semmi) | `tPrCal` | – | `#gfPriceCal .gfcal-grid` |
| Lekötött kiegyenlítő tartalékok | nyitva | `tPrOut` | – | `#gfOutlook .ol-tiles` |
| Tartalékok mennyisége és ára | nyitva | `tPrOut` | – | `#olResMw svg` |
| Fogyasztás-előrejelzés | nyitva | `tPrOut` | – | `#olLoad svg` |
| Másnapi termelési előrejelzés | nyitva | `tPrOut` | – | `#olGen svg` |
| A rendszer egyensúlya | nyitva | `tPrOut` | – | `#olBal svg` |

## Magyarország az évek alatt

| Funkció | Régen | Fül | Lenyíló | Elem |
| --- | --- | --- | --- | --- |
| A magyar havi átlagár a választott zónák mellett | nyitva | `tHuCmp` | – | `#magyar-evek #zAvg svg` |
| Azonos árú órák a magyar zónával | nyitva | `tHuCmp` | – | `#magyar-evek #zSame svg` |
| Déli és esti ár („kacsagörbe”) | nyitva | `tHuDuck` | – | `#magyar-evek #duckPrice svg` |
| Maradék terhelés déli minimuma | nyitva | `tHuDuck` | – | `#magyar-evek #resMin svg` |
| Esti rámpa | nyitva | `tHuDuck` | – | `#magyar-evek #ramp svg` |
| Magyar termelés típusonként, havonta | nyitva | `tEuGen` | – | `#magyar-evek #mixChart svg` |
| A nap részaránya | nyitva | `tEuGen` | – | `#magyar-evek #solShare svg` |
| Napelemes csúcs és beépített teljesítmény | nyitva | `tEuGen` | – | `#magyar-evek #solPeak svg` |
| Évi terhelési tartamgörbe | nyitva | `tHuLoad` | – | `#magyar-evek #ldc svg` |
| Havi fogyasztási csúcs és minimum | nyitva | `tHuLoad` | – | `#magyar-evek #loadPm svg` |
| Időszakválasztó a termeléshez | nyitva | `tEuGen` | – | `#magyar-evek #pEuGen #cWin` |
| Az elmúlt 12 lezárt hónap | nyitva | `tEuGen` | – | `#magyar-evek #cKey` |
| Import és export határonként | nyitva | `tEuYear` | – | `#magyar-evek #impChart svg` |
| Nettó import a fogyasztás százalékában | nyitva | `tEuYear` | – | `#magyar-evek #impPct svg` |
| Éves összefoglaló | nyitva | `tEuYear` | – | `#magyar-evek #cYear table` |
| Napi mozgás és olcsó órák | nyitva | – | – | `#magyar-nap #nowPriceClock` |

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
| Nap és időszak választása | zárt lenyíló | – | – | `#kiegyenlites #st_cWin` |
| Stresszradar mutatói | zárt lenyíló | `tStNow` | – | `#kiegyenlites #st_cNow` |
| A választott mutató idősora | zárt lenyíló | `tStNow` | – | `#kiegyenlites #chDet svg` |
| Óránkénti részlet, 7 nap | zárt lenyíló | `tStHr` | – | `#kiegyenlites #chHr svg` |
| Összefoglaló táblázat | zárt lenyíló | `tStTbl` | – | `#kiegyenlites #tbl table` |
| Számítási módszer és korlátok | zárt lenyíló | `tStHow` | – | `#kiegyenlites #st_cHow` |
