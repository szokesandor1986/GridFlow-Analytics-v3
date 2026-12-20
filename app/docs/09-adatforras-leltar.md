# Adatforrás-leltár: licenc, attribúció, korlátok, újrafelhasználás

Készült: 2026. december 12. Alapelv: egy adat nem szabad attól, hogy nyilvános, vagy hogy egy referenciaoldal feltünteti. A feltételeket a szolgáltató saját oldalán ellenőriztük, ahol ez ebben a körben sikerült; ahol nem, ott ezt kimondjuk. Nem vagyunk jogászok: ez tájékoztató leltár, nem jogi vélemény.

**Jelölések.** ✅ egyértelműen megengedett, a megadott feltétellel · ⚠️ feltételes vagy bizonytalan, döntés kell · ❔ ebben a körben nem sikerült ellenőrizni, ezért nem javasolt beépítésre.

## 0. A legfontosabb: az ENTSO-E adatok közzététele (döntés kell)

**Mit tesz most az oldal.** A `collector.py` az ENTSO-E-ből gyűjti a day-ahead árat (10 zóna), a mért fogyasztást, a típusonkénti és a blokkszintű termelést, a beépített teljesítményt egységenként, a határkeresztező áramlásokat, a kapacitásokat, a kiesési közleményeket és a kiegyenlítő energia adatait. A feldolgozott adat a nyilvános repóban és a `hist/` történeti tárban van (2019-től, óránként), a Historikus adatok oldalról pedig CSV-ként letölthető.

**Mit találtunk.** Az ENTSO-E hivatalos jogi oldala szerint a „List of Data Available for Free Re-use" elemei az elsődleges adattulajdonos előzetes hozzájárulása nélkül újrafelhasználhatók (CC BY 4.0); a legutóbbi lista 2023. október 18-i. A listán kívüli adat újraközléséhez az adat elsődleges tulajdonosának egyetértése kell. Több egybehangzó másodlagos forrás szerint a **day-ahead ár, a mért összes fogyasztás, a termelés (típusonként és egységenként) és a termelőegységek kiesései nincsenek a listán**; a listán többek közt a terhelés-előrejelzés, a határkeresztező áramlás, az átviteli kapacitás, valamint a kiegyenlítési és eltérési adatok szerepelnek. **Magát a lista PDF-jét ebben a körben nem sikerült megnyitni**, ezért ez a besorolás még nem hivatalos megerősítés.

**Mit jelent ez.** Ha a másodlagos források pontosak, akkor az oldal árral, fogyasztással és termeléssel kapcsolatos része (és főleg a letölthető CSV és a nyilvános adattár) olyan adatot tesz közzé, amelyhez a MAVIR (fogyasztás, termelés) és a tőzsde (HUPX mint a magyar NEMO; az ár) hozzájárulása kell. Az ábrák és az elemzés (származtatott, feldolgozott mutatók) kisebb kockázatot hordoznak, mint a nyers idősor újraközlése, de erről sem tudunk jogi véleményt adni.

**Teendő és lehetőségek:**
1. Megnyitni az ENTSO-E hivatalos listát (transparency.entsoe.eu → Terms and Conditions → List of Data available for Free Re-use) és tételenként ellenőrizni.
2. A listán kívüli tételekre írásos engedélyt kérni a MAVIR-tól (fogyasztás, termelés) és a HUPX-tól (ár), nem kereskedelmi, forrásmegjelölő közzétételre.
3. Addig a nyers idősor letöltését (CSV) és a nyilvános adattárat a listán kívüli tételekre felfüggeszteni, az ábrák maradhatnak. Ez a legóvatosabb, de leginkább a Historikus oldalt érintő változás; ehhez a te döntésed kell.

## 1. A GridFlow jelenlegi forrásai

| Forrás | Mit vesz át az oldal | Licenc / feltétel (ellenőrzött) | Kötelező attribúció | Frissítés / API-korlát | Újrafelhasználás és közzététel | Állapot |
|---|---|---|---|---|---|---|
| **ENTSO-E: a nyílt listán lévő adatok** (másodlagos források szerint: határkeresztező áramlás, átviteli kapacitás, kiegyenlítési és eltérési adat) | határáramlások, NTC, Stresszradar | CC BY 4.0 az ENTSO-E Terms of Use szerint | „ENTSO-E Transparency Platform" | API-token kell; lekérdezésenként időszakkorlát | Szabad, forrásjelöléssel | ✅ (a lista megnyitása után véglegesíthető) |
| **ENTSO-E: listán kívüli adatok** (másodlagos források szerint: day-ahead ár, fogyasztás, termelés, egységszintű termelés, kiesések) | ár, fogyasztás, termelés, erőművi térkép, kiesések, historikus tár és CSV | az elsődleges tulajdonos hozzájárulása kell az újraközléshez; az ENTSO-E jogai nem adhatók tovább | „ENTSO-E Transparency Platform" legalább | – | **Lásd a 0. pontot.** | ⚠️ **döntés kell** |
| **Energy-Charts (Fraunhofer ISE)** | hálózati frekvencia, magyar beépített teljesítmény | A referenciaoldalak CC BY 4.0-t jelölnek; **a hivatalos oldalon (kezdőlap, API-kezdőlap) nem találtunk licencet vagy feltételt**; a kezdőlap csak a szerzői jogot (Fraunhofer ISE) mutatja | A Módszertan szerint „energy-charts.info" | API-korlát nincs közölve | A licenc megerősítésre vár | ⚠️ |
| **Open-Meteo** | óránkénti időjárás, Historical Weather API | Az adat CC BY 4.0. Az ingyenes API **csak nem kereskedelmi** célra használható (nincs hirdetés vagy előfizetés); kereskedelmi célra fizetős előfizetés kell | CC BY 4.0 szerinti jelölés, link az Open-Meteóra | Naponta < 10 000, óránként 5 000, percenként 600 hívás; havonta 300 000 | Megengedett, amíg az oldal nem kereskedelmi | ✅ (feltétel: nem kereskedelmi marad) |
| **JAO Publication Tool (Core)** | flow-based kapacitás, korlátozó elemek | A JAO saját feltételei az oldalukon olvashatók (ebben a körben nem nyitottuk meg); az ENTSO-E szerint a JAO platformon közölt, listán lévő adatai korlátozás nélkül újrafelhasználhatók. Engedélykérő levél elment, válasz nem jött | „JAO" | Kulcs nélkül elérhető | Dokumentált döntés: ha a JAO nem kéri a levételt, marad. A levél másolatát és dátumát meg kell őrizni | ⚠️ (dokumentált döntés) |
| **GIE AGSI+ és ALSI** | gáztárolók, LNG | A GIE saját közlése szerint az AGSI és ALSI minden adata felhasználható és átcsomagolható, **a GIE mint forrás egyértelmű megjelölése kötelező** | „GIE" / „AGSI" / „ALSI" | Ingyenes API, regisztráció és kulcs kell | Megengedett, forrásjelöléssel | ✅ |
| **ENTSOG Transparency Platform** | magyar határpontok gázáramlása | Saját Terms and Conditions of Use van; kifejezett újraközlési jogot nem találtunk | – | Kulcs nélkül elérhető | A feltételek elolvasása kell | ⚠️ |
| **HUPX Inside Information Platform (REMIT-közlemények)** | kiesési közlemények | A HUPX adatszolgáltatási oldala szerint ha harmadik fél az adatot terméke vagy szolgáltatása részévé teszi, szerződést kell kötnie; a közlemények (UMM) újrahasznosítási feltételét külön nem találtuk | – | Kulcs szükséges | A kulcs kiadásához elfogadott feltételek elolvasása kell | ⚠️ |
| **Fingrid Open Data** | északi rendszer mozgási energiája | CC BY 4.0; a Fingrid saját közlése szerint a jelölés szövege: „Source Fingrid / data.fingrid.fi, license CC 4.0 BY" és link a licencre | A fenti szöveg | 1 hívás / 2 s, legfeljebb 10 000 hívás naponta, API-kulcs | Megengedett | ✅ |
| **OVF Aszálymonitoring** | talaj- és aszálymutatók | Az OVF közlése szerint (a Módszertan idézi): a forrás megjelölésével, módosítás nélkül közölhető; a nyers adat értékesítése és továbbadása tilos; az oldal szerint a használatot az OVF engedélyezte. Az írásos engedélyt ebben a körben nem néztük újra | „Országos Vízügyi Főigazgatóság (OVF)…" | Kulcs nélkül elérhető; 3 óránként frissül | Feltételekkel (nem módosított közlés, származtatás jelölve) | ✅ a Módszertanban rögzített feltételekkel |
| **OpenStreetMap (erőművek, vezetékek)** | `plants3.json`, hálózati és gázvezeték-rétegek | ODbL 1.0 (OSM Wiki és az OSMF közlése); megosztás-azonos feltétel az átdolgozott adatbázisra. Az openstreetmap.org/copyright oldalt ebben a körben nem sikerült megnyitni | „© OpenStreetMap contributors", látható helyen | Az Overpass kíméletes használatot kér | A `plants3.json` az OSM-ből származó adatbázis, nyilvános közzététele az ODbL hatálya alá esik | ⚠️ intézkedés: ODbL-jelölés a fájlra, és a LICENSE-ben külön említés, hogy nem MIT/CC BY |
| **Wikidata** | azonosító a hivatkozáshoz | Strukturált adat: CC0 (Wikidata:Licensing) | Nem kötelező | – | Szabad | ✅ |
| **Natural Earth** | határok, tavak, folyók | Közkincs (közismert; a hivatalos felhasználási oldalt ebben a körben nem sikerült megnyitni) | Nem kötelező, megadjuk | – | Szabad | ✅ (hivatalos oldal megerősítése még hátravan) |
| **WRI Global Power Plant Database** | `plants.json` | CC BY 4.0 (WRI saját GitHub- és adatportál-oldala) | Forrásjelölés | – | Megengedett | ✅ |
| **JRC Hydropower database** | `plants.json` | EU-s újrafelhasználási szabály vagy CC BY 4.0 (ebben a körben külön nem ellenőriztük) | Forrásjelölés | – | – | ❔ ellenőrizendő |

**A MAVIR-ról.** Az oldal közvetlen MAVIR-forrást nem használ (a README is így mondja); a MAVIR az ENTSO-E-n át közölt magyar fogyasztási és termelési adatok elsődleges tulajdonosa. Saját újrafelhasználási feltételt nem találtunk.

## 2. A referenciaoldalakon feltüntetett további források

| Forrás | URL | Licenc / feltétel (ellenőrzött) | Attribúció | Korlát | Beépíthető? | Állapot |
|---|---|---|---|---|---|---|
| **PVGIS (JRC)** | joint-research-centre.ec.europa.eu → PVGIS | A JRC szerint az információ szabad, korlátozás nélkül használható; a letölthető adat forrásjelöléssel szabad („PVGIS © European Communities, 2001–2026"); a PVGIS 6 adatkészlet CC BY 4.0 | Kötelező forrásjelölés | – | Igen, forrásjelöléssel | ✅ |
| **Eurostat** | ec.europa.eu/eurostat | Az újrafelhasználás forrásmegjelöléssel szabad (2011/833/EU határozat); a szerkesztői tartalom CC BY 4.0; módosítást jelezni kell; **harmadik fél forrásából vagy nem EU/EFTA-országokra vonatkozó adat kereskedelmi újrafelhasználása korlátozott** | Eurostat, módosítás jelzése | – | Igen, nem kereskedelmi célra; az adatkészlet jelölését nézni | ✅ |
| **Ember** | ember-energy.org | Az összes tartalom CC BY 4.0 | Ember megjelölése | Félhavonta frissül | Igen | ✅ |
| **ECB euro-referenciaárfolyamok** | ecb.europa.eu/stats | Az ECB szerzői jogú; az újraközlés pontos legyen, az ECB-t forrásként meg kell nevezni, módosítást jelezni kell; csak tájékoztató | „Forrás: ECB" | Naponta kb. 16:00 CET | Igen, jelöléssel | ✅ |
| **KSH (STADAT, népszámlálás)** | ksh.hu | Adatkészletenként külön feltétel: a többszörözés a KSH mint szerző feltüntetésével engedett; haszonszerzési célú értékesítés nem. Előírt jelölés: „Forrás: Központi Statisztikai Hivatal" | Kötelező | – | Nem kereskedelmi célra igen, a konkrét adatkészlet feltételének átnézése után | ⚠️ |
| **geoBoundaries** | geoboundaries.org | **Határonként eltérő licenc** (CC BY, ODbL, CC BY-SA, nemzeti licencek, közkincs); a „minden CC BY 4.0" feltételezés téves lehet | geoBoundaries és az eredeti forrás | – | A magyar határállomány metaadatának átnézése után | ⚠️ |
| **HydroSHEDS / HydroBASINS** | hydrosheds.org | Saját licencszerződés: tudományos, oktatási és kereskedelmi célra szabad, forrásjelöléssel és a módosítás jelzésével; **nem CC BY 4.0**, ellentétben azzal, ahogy az egyik referenciaoldal jelöli (a HydroATLAS viszont CC BY 4.0) | Előírt hivatkozás | – | A szerződés elolvasása után | ⚠️ |
| **SMARD (Bundesnetzagentur)** | smard.de/en/datennutzung | CC BY 4.0 csak a „Marktdaten-Visualisierungen" hosszabb időszakos letöltéseire; **a nagykereskedelmi árak licencét felülvizsgálják**; API-t vagy lekérés-korlátot az oldal nem említ | „Bundesnetzagentur \| SMARD.de" | – | Árra nem, amíg a felülvizsgálat nem zárul | ⚠️ |
| **HUPX napi árak** | hupx.hu | Díjas adatcsomagok (pl. évi díj); ha harmadik fél az adatot terméke vagy szolgáltatása részévé teszi, szerződés kell | – | – | Nem, engedély nélkül | ⚠️ (nem javasolt) |
| **Open-Meteo Air Quality (Copernicus CAMS)** | open-meteo.com | Az Open-Meteo feltételei szerint (lásd 1.); a Copernicus-adat külön feltételét nem ellenőriztük | Open-Meteo és Copernicus | Mint az 1. táblában | Az Open-Meteo-feltétellel igen; CAMS-feltétel ellenőrizendő | ⚠️ |
| **Lechner Tudásközpont (naperőmű-telephelyek)** | data.lechnerkozpont.hu | Referenciaoldal szerint CC BY 4.0; a hivatalos feltételt nem találtuk | – | – | Nem, amíg nincs hivatalos licenc | ❔ |
| **Sensor.Community** | sensor.community | Referenciaoldal szerint ODbL 1.0 és DbCL 1.0; hivatalos oldalon nem ellenőriztük; az ODbL megosztás-azonos | – | – | Nem, amíg nincs ellenőrizve | ❔ |
| **MAVIR adatexport és PDF-ek, MEKH, HungaroMet, FGSZ, MFGT/HEXUM, MSZKSZ, SZTFH (BATER), vizugy.hu, Hotmaps, TABULA/EPISCOPE, NREL ATB, ERA5/Copernicus** | – | A referenciaoldalak nem közölnek licencet; ebben a körben nem ellenőriztük | – | – | Nem | ❔ |
| **Magyar Wikipedia (erőműlisták)** | hu.wikipedia.org | Általánosan CC BY-SA (megosztás-azonos); ebben a körben nem ellenőriztük | Szerzők és licenc | – | Nem javasolt | ❔ |
| **NOAA napkalkulátor (Meeus-algoritmus)** | – | Az algoritmus ismert képlet; adat nem kell, böngészőben, saját kóddal számolható | Forráshivatkozás | – | Saját implementációval igen | ✅ |

## 3. Döntések, amelyeket te hozol meg

1. **ENTSO-E listán kívüli adatok (0. pont).** Melyik utat válasszuk: (a) először megnyitom és tételenként ellenőrzöm az ENTSO-E hivatalos listát, majd írásos engedélyt kérünk a MAVIR-tól és a HUPX-tól; (b) addig a nyers idősor CSV-letöltését és a nyilvános adattárat felfüggesztjük a listán kívüli tételekre; (c) mindkettő.
2. **Energy-Charts.** Mivel a hivatalos oldalon licencet nem találtunk, elfogadod, hogy az impresszumban, az adatkezelési és az API-oldalon is megnézem, és ha ott sincs, írunk a Fraunhofer ISE-nek?
3. **OpenStreetMap-adatbázis.** Hozzáadhatom a `plants3.json` mellé az ODbL-jelölést, és a LICENSE fájlba külön sort arról, hogy ez a fájl nem MIT/CC BY?
4. **JAO.** Marad a döntés: válasz nélkül elfogadottnak vesszük, a levelet és a dátumot megőrizzük. Meg tudod adni a levél dátumát?
5. **Nem kereskedelmi státusz.** Az Open-Meteo és más források feltétele a nem kereskedelmi jelleg. Ha később hirdetés vagy előfizetés kerül az oldalra, a leltárt újra át kell nézni. Ezt rögzítsük a Rólunk oldalon?
6. **Új források.** Azonnal beépíthetők (forrásjelöléssel): PVGIS, Eurostat, Ember, ECB. A ⚠️ és ❔ jelzésűekhez előbb a hivatalos feltétel kell. Szólj, melyiket nézzem meg elsőként.
