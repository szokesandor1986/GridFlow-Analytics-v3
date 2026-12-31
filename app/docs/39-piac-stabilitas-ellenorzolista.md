# 39 – Árak, határok, évek és stabilitás: ellenőrző lista

Az E54 csomag (2026-12-31) megszüntette a füleket: ami a régi oldalon nyitva látszott, az itt is kattintás nélkül látszik.
A listát a `tests/test_piac_browser.py` soronként végigjárja: megnyitja a megadott oldalt, és megnézi, hogy az elem látszik-e, és nem üres-e.
Ha egy funkció elköltözik, itt kell átírni. A Piac és hálózat téma európai oldala (`piac.html`) csak Európáról szól.

- **Oldal**: ahol a funkció ma van.
- **Lenyíló**: ha a tartalom egy lenyitható részben van, annak a kijelölője. Csak olyan rész lehet lenyíló, amely a régi oldalon is az volt.

## Európai árak

| Funkció | Régen | Oldal | Lenyíló | Elem |
| --- | --- | --- | --- | --- |
| Zónaárak térképe | nyitva | `piac.html` | – | `#pmMap svg` |
| Ár és fizikai áramlás választó | nyitva | `piac.html` | – | `#prHost [data-t="flow"]` |
| A térkép órájának állítása, lejátszás | nyitva | `piac.html` | – | `#pmRange` |
| A választott zóna árgörbéje | nyitva | `piac.html` | – | `#pmChart svg` |
| A választott zóna adatai | nyitva | `piac.html` | – | `#pmSel` |
| Országok ár szerinti rangsora | nyitva | `piac.html` | – | `#pmRank` |

## Európa

| Funkció | Régen | Oldal | Lenyíló | Elem |
| --- | --- | --- | --- | --- |
| Európai áramlási térkép | nyitva | `piac.html` | – | `#europa #fmChart svg` |
| Az áramlási térkép órája, értékek és mozgás kapcsolója | nyitva | `piac.html` | – | `#europa #fmSlider` |
| Európai másnapi árak: fő számok | nyitva | `piac.html` | – | `#europa #cEu` |
| Árak zónánként és óránként (hőtérkép) | nyitva | `piac.html` | – | `#europa #heat svg` |
| Az aktuális óra ára minden zónában (táblázat) | lenyíló | `piac.html` | `#europa #cEu details:has(#euTable)` | `#europa #euTable` |
| Zónák térképe, választható mutatókkal | nyitva | `piac.html` | – | `#europa #mapChart svg` |
| A választott zóna adatai | nyitva | `piac.html` | – | `#europa #mapPanel` |
| Zónák havi átlagára, választható zónákkal | nyitva | `piac.html` | – | `#europa #zAvg svg` |
| Negatív árú órák havonta | nyitva | `piac.html` | – | `#europa #zNeg svg` |
| Időszakválasztó az összevetéshez | nyitva | `piac.html` | – | `#europa #cWin` |

## Magyar piac és határok

| Funkció | Régen | Oldal | Lenyíló | Elem |
| --- | --- | --- | --- | --- |
| Magyar határáramlások térképe, óránként állítható | zárt lenyíló | `magyar-halozat.html` | – | `#hatarok #mapWrap svg` |
| Határonkénti áramlás | zárt lenyíló | `magyar-halozat.html` | – | `#hatarok #bordersWrap` |
| Nettó import, 48 óra | zárt lenyíló | `magyar-halozat.html` | – | `#hatarok #netChart svg` |
| Zónaárak térképe | nyitva | `magyar-piac.html` | – | `#pmMap svg` |
| Ár, eltérés a magyar ártól, fizikai áramlás választó | nyitva | `magyar-piac.html` | – | `#prHuHost [data-t="delta"]` |
| A térkép órájának állítása, lejátszás | nyitva | `magyar-piac.html` | – | `#pmRange` |
| A választott zóna árgörbéje | nyitva | `magyar-piac.html` | – | `#pmChart svg` |
| A választott zóna adatai | nyitva | `magyar-piac.html` | – | `#pmSel` |
| Országok ár szerinti rangsora | nyitva | `magyar-piac.html` | – | `#pmRank` |
| Árnaptár | hiányzott (az oldalak szétbontása óta nem töltötte ki semmi) | `magyar-piac.html` | – | `#gfPriceCal .gfcal-grid` |
| Lekötött kiegyenlítő tartalékok | nyitva | `magyar-piac.html` | – | `#gfOutlook .ol-tiles` |
| Tartalékok mennyisége és ára | nyitva | `magyar-piac.html` | – | `#olResMw svg` |
| Fogyasztás-előrejelzés | nyitva | `magyar-piac.html` | – | `#olLoad svg` |
| Másnapi termelési előrejelzés | nyitva | `magyar-piac.html` | – | `#olGen svg` |
| A rendszer egyensúlya | nyitva | `magyar-piac.html` | – | `#olBal svg` |

## Magyarország az évek alatt

| Funkció | Régen | Oldal | Lenyíló | Elem |
| --- | --- | --- | --- | --- |
| A magyar havi átlagár a választott zónák mellett | nyitva | `magyar-evek.html` | – | `#magyar-evek #zAvg svg` |
| Azonos árú órák a magyar zónával | nyitva | `magyar-evek.html` | – | `#magyar-evek #zSame svg` |
| Déli és esti ár („kacsagörbe”) | nyitva | `magyar-evek.html` | – | `#magyar-evek #duckPrice svg` |
| Maradék terhelés déli minimuma | nyitva | `magyar-evek.html` | – | `#magyar-evek #resMin svg` |
| Esti rámpa | nyitva | `magyar-evek.html` | – | `#magyar-evek #ramp svg` |
| Magyar termelés típusonként, havonta | nyitva | `magyar-evek.html` | – | `#magyar-evek #mixChart svg` |
| A nap részaránya | nyitva | `magyar-evek.html` | – | `#magyar-evek #solShare svg` |
| Napelemes csúcs és beépített teljesítmény | nyitva | `magyar-evek.html` | – | `#magyar-evek #solPeak svg` |
| Évi terhelési tartamgörbe | nyitva | `magyar-evek.html` | – | `#magyar-evek #ldc svg` |
| Havi fogyasztási csúcs és minimum | nyitva | `magyar-evek.html` | – | `#magyar-evek #loadPm svg` |
| Időszakválasztó a termeléshez | nyitva | `magyar-evek.html` | – | `#magyar-evek #cWin` |
| Az elmúlt 12 lezárt hónap | nyitva | `magyar-evek.html` | – | `#magyar-evek #cKey` |
| Import és export határonként | nyitva | `magyar-evek.html` | – | `#magyar-evek #impChart svg` |
| Nettó import a fogyasztás százalékában | nyitva | `magyar-evek.html` | – | `#magyar-evek #impPct svg` |
| Éves összefoglaló | nyitva | `magyar-evek.html` | – | `#magyar-evek #cYear table` |
| Olcsó és drága órák | nyitva | `magyar-piac.html` | – | `#nowPriceClock` |

## Forgó tömeg

| Funkció | Régen | Oldal | Lenyíló | Elem |
| --- | --- | --- | --- | --- |
| Terület, időszak és feltételezett kiesés választása | nyitva | `stabilitas.html` | – | `#forgotomeg #cWin` |
| A legutóbbi érvényes óra fő számai | nyitva | `stabilitas.html` | – | `#forgotomeg #cNow` |
| Vezetett bemutató nyolc lépésben | nyitva | `stabilitas.html` | – | `#forgotomeg #tourHost .tr-svg` |
| Az első másodpercek animációja | nyitva | `stabilitas.html` | – | `#forgotomeg #chAnim svg` |
| Becsült forgó tömeg idősora, letöltéssel | nyitva | `stabilitas.html` | – | `#forgotomeg #chE svg` |
| Forgó tömeg erőműtípusonként | nyitva | `stabilitas.html` | – | `#forgotomeg #chMix svg` |
| Kezdeti frekvenciaváltozási sebesség | nyitva | `stabilitas.html` | – | `#forgotomeg #chRoc svg` |
| Azonos termelés, eltérő tehetetlenség | nyitva | `stabilitas.html` | – | `#forgotomeg #pairPlot svg` |
| Nap- és szélarány összevetése a forgó tömeggel | nyitva | `stabilitas.html` | – | `#forgotomeg #chInv svg` |
| Négy technológia kártyája | nyitva | `stabilitas.html` | – | `#forgotomeg #supportTech` |
| Gyors teljesítménypótlás szimulációja | nyitva | `stabilitas.html` | – | `#forgotomeg #supportPlot svg` |
| Hosszabb távú alakulás | nyitva | `stabilitas.html` | – | `#forgotomeg #chLong svg` |
| Napszak és hónap szerinti hőtérkép | nyitva | `stabilitas.html` | – | `#forgotomeg #chHeat svg` |
| Zónák hozzájárulása | nyitva | `stabilitas.html` | – | `#forgotomeg #zoneBody` |
| Számítási módszer és korlátok | nyitva | `stabilitas.html` | – | `#forgotomeg #cHow` |
| Ellenőrzés az északi rendszerüzemeltető becslésével | nyitva | `stabilitas.html` | – | `#forgotomeg #chRef svg` |

## Kiegyenlítő energia

| Funkció | Régen | Oldal | Lenyíló | Elem |
| --- | --- | --- | --- | --- |
| Nap és időszak választása | zárt lenyíló | `kiegyenlites.html` | – | `#kiegyenlites #st_cWin` |
| Stresszradar mutatói | zárt lenyíló | `kiegyenlites.html` | – | `#kiegyenlites #st_cNow` |
| A választott mutató idősora | zárt lenyíló | `kiegyenlites.html` | – | `#kiegyenlites #chDet svg` |
| Óránkénti részlet, 7 nap | zárt lenyíló | `kiegyenlites.html` | – | `#kiegyenlites #chHr svg` |
| Összefoglaló táblázat | zárt lenyíló | `kiegyenlites.html` | – | `#kiegyenlites #tbl table` |
| Számítási módszer és korlátok | zárt lenyíló | `kiegyenlites.html` | – | `#kiegyenlites #st_cHow` |
