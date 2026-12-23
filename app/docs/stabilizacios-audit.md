# GridFlow Analytics v3 — Kötelező stabilizációs és adatminőségi audit

**Tulajdonosi feladatátadás Claude Code / Codex számára** · 2026. december 23., este (CET)  
**Repository:** `szokesandor1986/GridFlow-Analytics-v3`  
**Auditált éles állapot:** `3694fffc`, közzététel: [51431173181](https://github.com/szokesandor1986/GridFlow-Analytics-v3/actions/runs/51431173181)  
**Dokumentációs átadás alapja:** `14e697979b1569ac16ba31afa29a3cc23750a3c2` (PR #49 már beolvasztva az átadáskor).

## 1. Elsődleges feladat és munkasorrend

A folyamatban lévő munka lezárása után az új funkciók fejlesztését **függeszd fel**. A következő munkaszakasz kizárólag stabilizáció, adatminőségi audit, tényleges hibajavítás, regressziós ellenőrzés és dokumentálás. Ne állj meg pusztán az elemzés, egy PR vagy egy zöld teszt elkészítésénél.

1. Olvasd el a gyökér és az `app/` AGENTS.md instrukcióit, a fejlesztési koncepciót, a vonatkozó dokumentumokat és teszteket.
2. Ellenőrizd a friss main állapotot, a folyamatban lévő PR-eket, az éles Pages állapotot és a data ág állapotát. Az alábbi megállapítások pillanatképek, nem változatlan igazságok. Ne javíts újra olyan hibát, amelyet azóta bizonyíthatóan megoldottak.
3. Készíts prioritásos hibajegyzéket, reprodukciós lépéseket és kiinduló adatlefedettségi méréseket.
4. Menj végig a P0, majd P1, végül P2 feladatokon. Minden megoldható hibát ténylegesen javíts, tesztelj, és igazold valós adatokkal. Külső blokkoló hiba esetén dokumentáld az okot, majd haladj tovább.
5. Egymásra épülő, áttekinthető commitokban dolgozz a tulajdonos által engedélyezett fejlesztői ágon. A dokumentációs átadási ág nem a fejlesztési ág. Az esetleg folyamatban lévő munkát ne írd felül; integráció előtt egyeztess az aktuális ággal.
6. Az esti munkavégzés végéig ne kezdd el a funkcióbővítést. Az eredményeket a következő munkaszakasz előtt a tulajdonos felülvizsgálja.

## 2. Nem tárgyalható követelmények

- **Éles felületen és éles adatfolyamban kizárólag ellenőrizhető, valós forrásból származó adatok és ezek dokumentált számításai/becslései jelenhetnek meg.** Semmilyen automatikus demo- vagy szintetikus fallback, kitalált mérés, véletlen szám, hamis idősor vagy hiányzó érték nullára cserélése nem megengedett.
- Az izolált egységtesztek használhatnak szintetikus fixture-t; ez soha nem helyettesíti a valós adatokkal végzett ellenőrzést. A demóállományok és demó-UI legyenek egyértelműen elkülönítve az éles buildtől; vizsgáld, hogy ténylegesen kizárhatók-e az éles csomagból a fejlesztői előnézet sérülése nélkül.
- Hiányzó ≠ nulla; elavult ≠ aktuális; előrejelzett ≠ mért; fizikai határáramlás ≠ kereskedelmi menetrend; megfigyelés ≠ okság. A mért/közölt/számított/becsült/előrejelzett/hiányzó adat, forrás, időszak, frissesség, lefedettség és mértékegység legyen következetesen jelölve.
- A hibás, üres, kevésbé teljes vagy elavult lekérdezés ne írjon felül korábbi érvényes adatot. A megőrzött adat idejét és eredetét ne változtasd meg. Adatmegőrzés, visszaállíthatóság, forráseredet és ellenőrzött összefésülés kötelező.
- Ne lazíts teszteket vagy lefedettségi feltételeket, ne rejtsd el a hibákat, és ne jeleníts meg hamis zöld állapotot. Ha nincs elég adat, korrekt hiányállapot legyen, ne hamis grafikon.
- A v2 kizárólag olvasási referencia és archivált adatok forrása. Tilos módosítani, új gyűjtést vagy publikálást indítani rajta.
- Őrizd meg a működő archívumokat, API-kapcsolatokat, feldolgozó pipeline-okat, professzionális vizualizációkat, animációkat, térképeket és műszaki sémákat. Nincs újraírás vagy nagy arculatváltás.
- A main merge, Pages telepítés, éles data ág írása, konfiguráció/jogosultság módosítása és destruktív migráció a meglévő tulajdonosi jóváhagyási szabályok alá esik. Készíts ellenőrizhető javítást és helyreállítási tervet; ne töröld vagy építsd újra engedély nélkül az archívumot. Ne indíts szükségtelen tömeges API-lekérdezéseket; ne fedj fel titkokat.

## 3. P0 – Kritikus adatminőségi és stabilitási hibák

### P0/1 – Historikus termelési adatvesztés és lezárt évek

Az auditban a data ág `history.json` fájljában 2020 mind a 12 havi `gen` rekordja üres volt; az év mégis `years_complete` listában szerepelt. A korábbi sikertelen lekérdezés üres adatot írt a jó helyére.

**Frissítés az átadás pillanatában:** [PR #49](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/49) már beolvadt (`14e69797`, 21:46 CET), de az újra ellenőrzött adatállomány (`generated_utc: 2026-12-23T19:45:16Z`) továbbra is 12 üres 2020-as hónapot tartalmaz. A kódjavítás tehát még nem igazolja az adat tényleges helyreállítását.

- Elsősorban ellenőrzött korábbi v3/v2 snapshotokból állítsd helyre a valós adatot; csak igazoltan hiányzó mezőkre tervezz célzott pótlást, jogosult forrásból.
- Vizsgáld át minden év, hónap és kategória teljességét; a teljesen hiányzó hónap, részben üres objektum, hiányzó kategória és inkonzisztens lezárási jelölés se maradjon észrevétlen.
- A `year_holes`, `years_todo`, `carry_over`, `merge_parts` és a teljes feldolgozási lánc legyen konzisztens. Ellenőrizd, hogy a lezárt jelölés megszűnik, ha az adatkör hiányos, és a következő eredmény ne írjon felül jobb adatot.
- A teljesen hiányzó hónapokat és a határ-, ár- és egyéb kategóriák lyukait is vizsgáld; a #49 önmagában nem igazolja minden lyuk felismerését.
- Tesztek: meglévő érvényes adat megőrzése, hibás válasz, időtúllépés, régi futás/újabb mentés sorrendje, részleges korrekció, teljes hónap hiánya, lezárt év újrapróbálása.
- **Elfogadás:** helyreállítás előtt/után év-hónap-kategória lefedettség, valós forrásazonosító, snapshot/commit; a 2020-as helyreállítást csak a tényleges valós adat ellenőrzése után nevezd késznek.

### P0/2 – Historikus import/export és energiamérleg

Az auditált `history.json` 96 havi rekordja közül az alábbi számú hónapban volt nem null `imp_gwh` (2026 december folyó hónap, nem lezárt):

| Év | Nem null országos nettóimport-hónap |
|---|---:|
| 2019 | 0 |
| 2020 | 0 |
| 2021 | 0 |
| 2022 | 6 |
| 2023 | 0 |
| 2024 | 0 |
| 2025 | 12 |
| 2026 | 0 |

2026 rekordjaiból a HR és SI határ hiányzott az auditált állapotban; a `border_ok` jel nem bizonyít teljes országos lefedettséget. Az éles importfüggőségi elemzés nem volt kiszámítható. Kapcsolódó: #44, #47, [history.py](https://github.com/szokesandor1986/GridFlow-Analytics-v3/blob/main/app/history.py).

- Auditálj minden fizikai határt és mindkét irányt évenként, óránként/havonta, valamint az időablakot, előjelet és mértékegységet.
- Ellenőrizd az egyes összeköttetések üzembe helyezésének történeti időpontját; külön kezeld a nem létező kapcsolatot, az aktív kapcsolat valódi nulláját, és a hiányzó közlést. A teljes országos értékhez az adott időszakban releváns határok értelmezett teljes lefedettsége szükséges.
- Vizsgáld meg a forrás, az éves lekérdezési időablak, a feldolgozás és az aggregálás hibáit. A korábban ellenőrzött archívumokból célzottan pótolj, a forrásdefiníciókat betartva.
- Teszteld a nettó import/export, pozitív/negatív előjel, valódi nulla, külön irány, határlefedettség, DST és havi MWh/GWh aggregálást.
- Az importfüggőség, Sankey és energiamérleg elemzések azonos időablakot és lefedettséget használjanak; a mérlegeltérés nem mért hálózati veszteség.
- **Elfogadás:** hónap × határ × irány mátrix; teljes/hiányos rekordok elkülönítése; igazolt új vagy helyreállított adat és a megjelenítés ellenőrzése. Hiányt ne tölts ki kitalált értékkel.

### P0/3 – Forgó tömeg / tehetetlenség, CE és NORD

Az éles CE becslés utolsó érvényes órája 2026. november 4. 08:00, az auditkor 49 napos elmaradás. Az archívum december 23-án frissült, de az érvényességi feltétel miatt a teljes becslés nem aktualizálódott. A DK_1 késése szerepelt a felületen, és a PR #23 ENTSO-E diagnosztikája DK1/DK2 esetében `NoMatchingDataError`-t, 0/72 órát mutatott. Ez tünet és diagnosztikai adat, nem a teljes forráshiba okának bizonyítéka.

- Ellenőrizd az összes zóna egyedi forrását, kódját, időablakát, natív felbontását, minőségi kritériumát és aktualitását. Döntsd el bizonyítékkal, hogy szolgáltatói, lekérdezési, historikus vagy feldolgozási hiba áll-e fenn.
- Vizsgáld az Energinet és más hivatalos alternatívák tényleges adatdefinícióját, módszerváltásait, lefedettségét, revízióit, licencét. Ne használj automatikus helyettesítőt igazolatlanul; a termelési adat nem közvetlen tehetetlenségi mérés.
- Hiányzó törzszónát ne hagyj el csendben a teljes szinkronterületi összegből. A részleges, megfigyelt/becsült és a teljes területi érték legyen egyértelműen elkülönítve; az utolsó érvényes becslés ideje jelenjen meg.
- RoCoF: ellenőrizd képleteket, előjeleket, energiaegységet (GWs), teljesítményt (MW), frekvenciát (Hz), csillapítatlan kezdeti változást, paramétereket/érzékenységi sávot, adathiánykezelést.
- **Elfogadás:** forrásonkénti/zónánkénti lefedettségi bizonyíték, tényleges frissesség, korrekt hiányállapot, nincs hamis teljes területi becslés. A jó forgótömeg-ábrákat és animációkat őrizd meg.

### P0/4 – Adatgyűjtési lánc, archiválás, hibatűrés

A december 23-i `history.json` hibái HTTP 599/527, 90 másodperces ReadTimeout, sikertelen termelési, ár- és határáramlási hívások. Ne tekintsd ezeket automatikusan az API túlterhelésének; ellenőrizd a tényleges okot.

Auditálandó: ENTSO-E, MAVIR, HUPX, JAO, Energy-Charts, GIE AGSI+/ALSI, ENTSOG, Open-Meteo, OVF és minden meglévő forrás. A MAVIR esetében csak dokumentáltan engedélyezett adatátvételi módot használj, ne tekints egy kézi exportot automatikusan használható API-nak.

- Kérésparaméter, időablak, API-kvóta, időtúllépés, párhuzamosság, korlátozott backoff/újrapróbálkozás, forrásfrissülési ütem, gyorsítótárazás, idempotencia és mentés ellenőrzése.
- Minden mentés előtt validáció: sémaverzió, időintervallum, forrás, tartomány/mértékegység, lefedettség, üres/hibás adat, korábbi érvényes rekord megőrzése, konkurens futások.
- A produktív data ág archiválási és mentési védelmét dokumentáld; ne tölts le újra szükségtelenül teljes évtizedeket vagy írj destruktívan éles adatot.
- A forráslicenceket, hozzáférési feltételeket és titkok biztonságát meg kell őrizni.

## 4. P1 – Adatminőség és funkcionális regresszió

### P1/1 – Kiegyenlítőenergia, tartalékok

Az éles felület 541 decemberi vizsgált órából 0 közölt aktivált aFRR/mFRR órát jelzett; aFRR fel ajánlott 539/541, le 541/541. A mediános összevetés 0 páros mintát mutatott, mivel a `gfreg.js` szándékosan ugyanazon órában mindkét (ajánlott, aktivált) értéket megköveteli. A nulla pár így indokolt; nem bizonyított illesztési bug.

- Vizsgáld meg az ENTSO-E/MAVIR adatközlést, MARI/PICASSO váltást, termékdefiníciókat, irányokat, nyers adatok lefedettségét és időbeli illesztését.
- Lekötött tartalék, energiaajánlat és aktivált ajánlat, ténylegesen leadott teljesítmény külön fogalom és külön adat.
- Az ajánlatok külön elemezhetők, megfelelő módszertani jelöléssel; hiányzó aktiválás esetén ne jeleníts meg fiktív páros összehasonlítást, kihasználtsági arányt vagy maradéktartalékot.
- **Elfogadás:** valódi óránkénti forráslefedettség és helyes, indokolt üres állapot; ha javítható, az eredmény tényleges megjelenése.

### P1/2 – Frekvenciaarchívum

A [51431173181](https://github.com/szokesandor1986/GridFlow-Analytics-v3/actions/runs/51431173181) adatgyűjtő napló szerint 310 nap még hiányzott a visszamenőleges sorozatból, egy 2026-09-24-i Energy-Charts lekérés HTTP 404 hibát adott.

- Ellenőrizd az adatforrás tényleges történeti elérhetőségét, a kéréseket és a hiányzó dátumokat.
- A forrásból ténylegesen elérhető adatok célzott, kvótakímélő pótlására készíts tervet. A nem hozzáférhető időszakot jelöld korrektül; nincs hamis mért frekvencia vagy interpoláció.
- Ellenőrizd az összesítéseket (átlag, szélsőérték, lefedettség), UTC/CET/CEST megjelenítést.

### P1/3 – Valós adat tesztelés és telepítési minőségkapuk

A `v3-review-tests.yml` tesztjeinek jelentős része szintetikus demo-fixture-ön fut. A `gyujto-update.yml` több adatgyűjtési modulja `continue-on-error: true` beállítású; a sikeres közzététel nem azonos a sikeres adatgyűjtéssel. A cél nem minden külső hiba esetén leállítani a közzétételt, hanem a hibás adatot megakadályozni és a státuszt őszintén megjeleníteni.

Külön ellenőrzési szintek:
1. egység- és integrációs tesztek izolált fixture-ökkel;
2. valós, rögzített, ellenőrizhető archivált adatokkal futó regresszió (hiányos, valódi nulla, negatív ár, időzóna, DST, részleges és hibás forrás);
3. sémák, érvényesség, adatlefedettség, frissesség és adatvesztés-ellenes ellenőrzés;
4. read-only éles Pages smoke teszt: valódi JSON és a felület összevetése, 404/hibás JSON/konzolhiba, valós adatelérhetőség;
5. HU/EN, világos/sötét, 320/390/1440 px, zoom/pinch/kattintás, billentyűzet;
6. vizuális ellenőrzés: képernyőképek tényleges megtekintése és hibák javítása.

Az adatforrásonkénti FRISS/MEGŐRZÖTT/HIÁNYOS/NINCS ADAT/HIBA állapot és időbélyeg legyen nyomon követhető. A közzétételi státuszt ne használd az adatfrissülés bizonyítékaként. Teljesítéshez a teszt konkrét, visszakereshető futási azonosítója szükséges; a helyi fixture-eredményt ne nevezd éles validációnak.

### P1/4 – Magyar–angol teljes audit

Éles angol nézetben magyar maradt több dinamikus szöveg: európai áramlási térkép fókuszmondata; forgótömeg-vezetett animáció bevezető szövege; importfüggőség adathiányüzenete; ár- és energiamérleg-kártyák összefoglalói.

- Ellenőrizd a teljes statikus és dinamikus UI-t, SVG, chart, tooltip, aria-label, jelmagyarázat, hibaüzenet, dátum és számformátum, lazily betöltött fejezet, generált publikáció, exportált kép szövege.
- Tényleges böngészős HU → EN → HU ellenőrzés, mobil és asztali nézetben; URL, mélylink és kiválasztások megtartása.
- Az angol fordítás hiányát ne rejtsd el. A részleges fordítás jelzése csak teljes audit után vehető le.

### P1/5 – Egységes kiadásazonosítás

Az éles oldal láblécében az audit során még 2026-12-12-i verziódátum volt, miközben az alkalmazás december 23-i kódot futtatott. Vezess be valódi buildazonosítót (alkalmazás SHA és rövid hash, build idő, forrás/adat snapshot), és jelenítsd meg a legfontosabb adatcsomagok külön frissességét. Az alkalmazás kiadási ideje nem azonos az adat időszakával.

## 5. P2 – Felületi stabilitás, deduplikáció és teljesítmény

Az auditált élő desktop nézetben 11 fő navigációs pont, a lazy fejezetek megnyitása után kb. 60 062 px teljes oldalmagasság és kb. 24 462 DOM-elem szerepelt; az `assets` könyvtárban 104 fájl, közel 3,7 MB összméret. Ezek diagnosztikai értékek, nem univerzális teljesítmény-benchmark. Az Európa és Forgó tömeg nézet betöltött, az angol váltó reagált; az audit során nem volt igazolt alkalmazásszintű konzolhiba (a böngészőbővítmény saját hibaüzenete nem alkalmazáshiba).

- Mérj tényleges desktop/mobil betöltést, renderelést és interakciós teljesítményt. Ellenőrizd a láthatatlan animációk, fölösleges DOM, ismételt mount és eseménykezelők, párhuzamos JSON-betöltések és fordítási observer erőforrásigényét.
- Tartsd meg a felhasználó által jóváhagyott jelenlegi navigációt, a meglévő funkciókat, mélylinkeket, animációkat és műszaki ábrákat. A duplikált tartalom és redundáns magyarázat csökkenthető, de önkényes menüátszervezés, elrejtés és vizuális minőségromlás nem megengedett.
- Térképeken ellenőrizd a jelmagyarázatot, rétegeket, nagyítást, érintéses kezelést, alállomás/vezeték/erőmű kijelölést, időablakot, fizikai előjeleket, forrásfeliratokat; JAO RAM/Fmax nem tényleges vezetéki terhelés.
- Az összes fő diagramot, technológiai sémát, animációt, megosztást és exportot ellenőrizd. Az egyszerűsítés csak akkor indokolt, ha nem rontja a mérnöki értéket és a vizuális minőséget.
- Új vizualizációk és UI feature-ök: csak a stabilizáció után.

## 6. Kötelező átfogó mérnöki ellenőrzés

Minden jelenlegi fejezet: áttekintés/részletes rendszerállapot; hálózat és fizikai áramlások; erőművek egyedi/típus szerinti termelése, beépített teljesítmény és kapacitáskihasználtság; Piac és határok; Európa és ajánlati zónák; forgó tömeg; időjárás; gáz és tárolók; elemzések; adattár; módszertan; megosztás és export.

Ellenőrizd a MW/MWh/GWh, kV, Hz, MVAr, €/MWh, GWs, gCO₂/kWh egységeket, UTC–Budapest időazonosságot, 23/25 órás DST napot, negatív árakat, negyedórás lefedettséget (4 intervallum hiánytalanul az órás átlaghoz), energiaösszegeket, százalékos nevezőket, mért/becsült jelzést. Ne állíts kitalált csomóponti feszültséget, meddő teljesítményt, vezetéki terhelést, kapcsolási állapotot.

A hiányos adatot és a modell feltételezéseit mindenütt egyértelműen jelöld. Módszertanból levezethető, tényleges alapadatokra épülő becslés megengedett; hamis vagy demo adatsor nem.

## 7. Elvárt zárójelentés és átadás

- Megtalált gyökérokok, reprodukció, javítás és státusz (javítva/ellenőrzött, vár jóváhagyásra, vagy külső akadály).
- Fájlok, commitok, PR-ek és valós CI futások hivatkozásai.
- Minden kritikus adatkör előtt/után mérhető lefedettsége és frissessége, helyreállítási bizonyítékok és források.
- Éles valós adatok ellenőrzése, HU/EN és mobil/desktop teszt eredményei, vizuális audit.
- Ismert megmaradt problémák és külön külső adatforrás-korlátok; nincs „kész” állítás pusztán fixture vagy zöld közzététel alapján.
- Újabb bővítést csak tulajdonosi felülvizsgálat után tervezz.

**A cél nem egy hibátlannak látszó, hanem egy ténylegesen megbízható, ellenőrizhető, professzionális villamosenergia-rendszerelemző alkalmazás. Az este a stabilizációé.**

## Források és kiindulópontok

- [Éles GridFlow v3](https://szokesandor1986.github.io/GridFlow-Analytics-v3/)
- [Adatgyűjtés és deploy 51431173181](https://github.com/szokesandor1986/GridFlow-Analytics-v3/actions/runs/51431173181)
- [Historikus data ág, history.json](https://github.com/szokesandor1986/GridFlow-Analytics-v3/blob/data/history.json)
- [#49 – lezárt, lyukas év](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/49)
- [#44 – historikus adatok megőrzése](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/44)
- [#47 – energiamérleg és határ-import adatjavítás](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/47)
- [#23 – Energinet/DK diagnosztika](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/23)
- [history.py](https://github.com/szokesandor1986/GridFlow-Analytics-v3/blob/main/app/history.py)
- [gfreg.js](https://github.com/szokesandor1986/GridFlow-Analytics-v3/blob/main/app/assets/gfreg.js)
- [gyujto-update.yml](https://github.com/szokesandor1986/GridFlow-Analytics-v3/blob/main/.github/workflows/gyujto-update.yml)
- [v3-review-tests.yml](https://github.com/szokesandor1986/GridFlow-Analytics-v3/blob/main/.github/workflows/v3-review-tests.yml)

A független audit olvasási célú volt, desktop böngészővel, GitHub Actions naplókkal és forrás-/adatsnapshotokkal. Nem történt teljes mobilos vizuális audit vagy független tömeges ENTSO-E újralekérdezés. Ezek a mostani munka ellenőrzési feladatai.
