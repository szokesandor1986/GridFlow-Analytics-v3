# GridFlow Analytics – hosszú távú fejlesztési koncepció

*Rögzítve: 2026-12-22 · Szerző: Szőke Sándor (a ChatGPT-vel közösen kidolgozott koncepció) · Közös hivatkozási alap a Claude-, ChatGPT- és Codex-fejlesztésekhez.*

> **Érvényesség (2026-12-25):** a munkasort és a munkarendet az [európai koncepció](34-europai-koncepcio.md) váltotta fel. Az itteni nyitott csomagok ott folytatódnak: 05 → E20, 06 → E24, 07 → E24, 08 → E25, 09 → E30. Az „egyszerre egy csomag, utána tulajdonosi átnézés” szabály helyett hullámonként egy jóváhagyás van (D4), az egyetlen hosszú oldal helyett több rövid (D2). A többi elv (hiteles adat, kétnyelvűség, a jó ábrák megtartása) változatlan.

**Állapot (2026-12-24):** az 01. csomag lezárult, a 02. csomag nagyrészt kész (képmegosztás), a 03. csomag elkészült (PR 53), a 04/A audit átnézésre vár, a 04/B–09. csomag a backlogban. Egyszerre csak egy csomag készül; az eredményt közösen ellenőrizzük, és a következőt külön indítjuk.

| Csomag | Téma | Állapot |
|---|---|---|
| 01 | Vizuális audit és készítői megjelenés | kész, részletek: [20-01-vizualis-audit.md](20-01-vizualis-audit.md) |
| 02 | LinkedIn-megosztás és publikációs rendszer | nagyrészt kész: kamera- és megosztás-gomb, [25-kep-es-megosztas.md](25-kep-es-megosztas.md); hátra: oldalszintű Open Graph előnézet (a vizuális látványterv az 01. csomag része: [21-megosztas-latvanyterv.html](21-megosztas-latvanyterv.html)) |
| 03 | Az energetikai elemzések vizuális fejlesztése | elkészült (PR 53), [27-elemzesek-ar-europaban.md](27-elemzesek-ar-europaban.md), [28-elemzesek-energiamerleg-es-nap.md](28-elemzesek-energiamerleg-es-nap.md) |
| 04/A | Adatforrások felkutatása és auditja | audit elkészült, átnézésre vár: [29-adatforras-matrix.md](29-adatforras-matrix.md) |
| 04/B | Teljes földgázmérleg | backlog |
| 05 | Kapcsolt hő- és villamosenergia-termelés, hulladékhő | backlog |
| 06 | Moduláris mérnöki tudásbázis | backlog (a felépítést megvalósítás előtt egyeztetni kell) |
| 07 | Transzformátor interaktív bemutatása | backlog (külön szakmai specifikáció) |
| 08 | Petersen-tekercs interaktív bemutatása | backlog (külön szakmai specifikáció) |
| 09 | Teljes integrációs és minőségi audit | backlog |

**Megjegyzés a 04/A csomaghoz:** a kapott szöveg a forrásokról azt írja, hogy „a részletes hivatkozásokat a csatolt dokumentum tartalmazza”, de a kapott szövegben a hivatkozások nem szerepeltek. A csomag indításakor a forráslistát a tulajdonostól kell kérni; a `docs/09-adatforras-leltar.md` a jelenlegi forrásokat tartalmazza.

---

## A koncepció dokumentum (a kapott szöveg)

A GridFlow hosszú távú célja egy adatvezérelt, kétnyelvű energetikai és erősáramú mérnöki platform létrehozása, nem csupán egy villamosenergia-monitoring dashboard.

A fejlesztéseket az alábbi önálló csomagokra bontjuk.

## 01 – Vizuális audit és készítői megjelenés

- A jelenlegi v3 teljes vizuális áttekintése.
- A tipográfia, kontrasztok, információs hierarchia, kártyák és diagramok felülvizsgálata.
- A fölösleges tartalmi ismétlődések azonosítása.
- Szőke Sándor nevének és LinkedIn-profiljának elegáns megjelenítése.
- A Rólunk és lábléc kétnyelvű kiegészítése.
- A későbbi publikációs és megosztási funkció vizuális látványtervének elkészítése.

A navigációt még ne alakítsd át radikálisan. A meglévő jó minőségű műszaki ábrákat ne rajzold újra.

## 02 – LinkedIn-megosztás és publikációs rendszer

- Újrahasználható megosztási komponens létrehozása.
- LinkedIn-megosztás elsődleges lehetőségként.
- Reddit-megosztás másodlagos lehetőségként.
- Közvetlen modulhivatkozás másolása.
- Magyar és angol szakmai posztszöveg másolása.
- Professzionális PNG- és SVG-export.
- GridFlow-arculat, készítő neve, adatforrás és időszak feltüntetése az exportált grafikákon.
- Open Graph metaadatok és közösségi előnézetek megfelelő kezelése.
- Az aktuális elemzés időpontjának és kiválasztott állapotának megőrzése.

Ne legyen automatikus publikálás. A felhasználó maga dönthessen a megosztásról.

## 03 – Az energetikai elemzések vizuális fejlesztése

Az Elemzések kapjon nagyobb hangsúlyt.

- Az érdekes energetikai összefüggések kiemelése.
- Interaktív grafikonok és értelmezhető összefoglalók.
- Historikus összehasonlítások.
- Szórásdiagramok, hőtérképek, energiaáramlási diagramok és más indokolt vizualizációk.
- Módszertani magyarázatok és adatminőségi jelzések.
- Megosztási és exportálási lehetőség a publikálásra érdemes eredményeknél.

A cél nem újabb diagramok tömeges létrehozása, hanem valódi szakmai megállapítások bemutatása.

## 04/A – Adatforrások felkutatása és auditja

A meglévő adatforrások vizsgálata mellett ellenőrizd az alábbiak integrálhatóságát:

- MAVIR.
- MEKH.
- FGSZ.
- KSH.
- HUPX és CEEGEX.
- Eurostat.
- ENTSO-E és ENTSOG.
- GIE AGSI+ és ALSI.
- HungaroMet.
- OVF.
- Open-Meteo és ERA5.
- Energy-Charts.
- JAO.
- Távhőszolgáltatók és erőmű-üzemeltetők nyilvános szakmai jelentései.

A részletes hivatkozásokat a csatolt dokumentum tartalmazza.

Készíts forrásmátrixot, amely bemutatja:

- Milyen adatok érhetők el?
- Milyen időbeli felbontásban?
- Milyen historikus lefedettséggel?
- Van-e támogatott API vagy letölthető adatállomány?
- Automatizálható-e az adatgyűjtés?
- Milyen licenc és újraközlési feltételek érvényesek?
- Milyen új elemzéseket lehet az adatokból létrehozni?

Ebben a csomagban még ne írj át indokolatlanul működő adatgyűjtési pipeline-okat.

## 04/B – Teljes földgázmérleg és komplex energetikai összefüggések

A jelenlegi gáztároló–időjárás–gázerőmű kapcsolatot bővítsd teljesebb országos földgázrendszer-elemzéssé.

Vizsgáld és szemléltesd:

- Import és export.
- Hazai földgázkitermelés.
- Tárolói besajtolás és kitermelés.
- Teljes hazai gázfogyasztás.
- Lakossági és ipari fogyasztás.
- Szolgáltatások energiafelhasználása.
- Fűtési és távhőigény.
- Erőművi és fűtőművi földgázfelhasználás.
- Nem energetikai célú földgázfelhasználás.
- Hőmérséklet és fűtési foknapok.
- Évszakos összefüggések.

Készíts professzionális energiaáramlási vizualizációkat és historikus elemzéseket.

Ne keverd össze a gáztárolói kitermelést a teljes hazai gázfogyasztással. A gázerőművek villamosenergia-termelése nem egyezik meg a felhasznált földgáz energiatartalmával.

A különböző adatfelbontásokat és rendszerhatárokat kezeld szigorúan.

## 05 – Kapcsolt hő- és villamosenergia-termelés, hulladékhő-hasznosítás

Az erőművi tartalom jelenleg túlzottan villamosenergia-központú.

Készíts új, professzionális, animált és interaktív vektoros műszaki modulokat az alábbiak bemutatására:

- Kapcsolt energiatermelés (CHP).
- Kondenzációs és fűtési üzem.
- Gőzelvételes gőzturbinák.
- Távhőhőcserélők.
- Gázmotorok hőhasznosítása.
- Hulladékhő-hasznosítás.
- Hőtárolók.
- Trigeneráció.

Legyen szemléltethető az energetikai mérleg, a tüzelőanyag-bevitel, a villamos és hasznos hőteljesítmény, a veszteségek és az összhatásfok kapcsolata.

A tényleges erőművi adatok és a szemléltető szimulációk egyértelműen különüljenek el.

A már elkészült jó minőségű CCGT, atomerőművi és egyéb műszaki sémákat őrizd meg.

## 06 – Moduláris mérnöki tudásbázis kialakítása

Olyan bővíthető struktúrát kell létrehozni, amelyben hosszú távon számos új mérnöki modul elhelyezhető.

A modulok közös elemei lehetnek:

- Vektoros berendezésnézet.
- Animált működési séma.
- Interaktív magyarázat.
- Kattintható alkatrészek.
- Helyettesítő kapcsolási rajz.
- Fázorábra.
- Fizikai modell.
- Paraméterezhető szimulátor.
- Dokumentált számítások és források.

A navigáció legyen alkalmas több tucat későbbi modul befogadására.

A felépítést a megvalósítás előtt egyeztetni kell.

## 07 – Transzformátor működésének interaktív bemutatása

Külön műszaki modul, amely többek között bemutatja:

- Elektromágneses indukció.
- Mágneses fluxus.
- Primer és szekunder tekercselés.
- Áttétel.
- Üresjárási és terhelési állapot.
- Helyettesítő kapcsolás.
- Vas- és rézveszteségek.
- Hatásfok.
- Feszültségesés.
- Később kapcsolási csoportok és fokozatkapcsolás.

A modul legyen vizuálisan kiemelkedő, animált, interaktív és mérnöki szempontból helyes.

A pontos szakmai modellhez külön specifikáció készül.

## 08 – Petersen-tekercs interaktív bemutatása

Külön műszaki modul az alábbiak szemléltetésére:

- A hálózat csillagpontkezelése.
- Földzárlat kialakulása.
- Kapacitív földzárlati áram.
- A Petersen-tekercs működése.
- Induktív kompenzálás.
- Rezonancia.
- Túl- és alulkompenzálás.
- Fázorábrák.
- Hasonlítás szigetelt és kompenzált csillagpontú hálózathoz.

Legyen interaktív szimulátor és animált hálózati séma. A szakmai számításokhoz külön specifikáció készül.

## 09 – Teljes integrációs és minőségi audit

- Magyar és angol nyelvi ellenőrzés.
- Asztali és mobilfelület tesztelése.
- Sötét és világos téma.
- Térképek és interaktív elemek.
- Grafikonok és animációk.
- Adatforrások és historikus lefedettség.
- Megosztás és export.
- Teljesítményoptimalizálás.
- GitHub Actions és regressziós tesztek.

## Közös fejlesztési előírások

1. Ellenőrizd a repository aktuális állapotát és olvasd el az AGENTS.md fájlokat.
2. A legfrissebb elfogadott fejlesztési alapból indulj külön fejlesztői ágon.
3. Ne törölj működő adatbázist, API-integrációt, historikus adatot vagy jól működő vizualizációt.
4. A meglévő magas minőségű ábrákat őrizd meg. Az újakat hasonló vagy magasabb színvonalon készítsd el.
5. Minden új funkció legyen HU/EN kétnyelvű.
6. Az animációk segítsék a megértést, ne legyenek öncélúak.
7. Különböztesd meg a mért, számított, becsült, előrejelzett és szemléltető adatokat.
8. Ne jeleníts meg fiktív adatot valós mérésként.
9. Minden fejlesztési csomagot külön tesztelj és dokumentálj.
10. Nagy navigációs vagy architekturális átalakítás előtt kérj jóváhagyást.
11. Ne merge-elj és ne publikálj előzetes jóváhagyás nélkül.
12. Minden csomag végén adj átadási összefoglalót, commit- és előnézeti hivatkozást, valamint teszteredményeket.

## Aktuális végrehajtási utasítás

A teljes dokumentum a hosszú távú fejlesztési tervet tartalmazza.

**Most kizárólag a 01. fejlesztési csomagot hajtsd végre.**

A többi csomagot rögzítsd a backlogban, de még ne kezdj hozzájuk. Az első csomag elkészülte után közösen ellenőrizzük az eredményt, és külön indítjuk a következőt.

A cél nem minél több félig elkészült funkció, hanem professzionális, szakmailag hiteles, ellenőrzött és hosszú távon továbbfejleszthető modulok létrehozása.
