# 35 – Haladási napló: európai átépítés

A terv: [34-europai-koncepcio.md](34-europai-koncepcio.md). Ide kerül minden csomag rövid terve, eredménye, mérése és nyitott
pontja. Ami itt „ellenőrizve”, azt lefuttattuk vagy megnéztük; ami nem, azt külön jelöljük.

## Döntésre vár

| # | Mi | Hol | Mi függ tőle |
|---|---|---|---|
| 2 | Az Eurostat-gyűjtő indítása (E06): hetente egy lekérés, mentés a `data` ágra | [#88](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/88) a gyűjtőágba kerül, magától nem indul | az országoldal statisztikája, az A3 és az A5 elemzés |
| 3 | Az élő gyűjtő időkerete: az országadatok végéről minden alkalommal kimaradnak lekérdezések (E07 napló) | külön javítás a `main`-re, ha kéred | a külföldi nap- és szél-előrejelzés az országoldalakon |
| 4 | A hamis nullák kezelése az élő gyűjtőben és az archívumban (E14a napló) | külön javítás a `main`-re, ha kéred | a mostani oldal ábrái és a havi összegek; az új oldalakon már megoldva |

## Állapot

| Csomag | Állapot | Pull request |
|---|---|---|
| E00 Két hiba | **él** (2026-12-26), a gyűjtőágban is benne van | [#82](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/82) |
| E01 Szabályok | kész, a gyűjtőágban | [#83](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/83) |
| E01a Előnézet a `/uj/` címen | **él** (2026-12-26): [europhase.eu/uj](https://europhase.eu/uj/) | [#84](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/84) |
| E02 Többoldalas váz | kész, a gyűjtőágban | [#85](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/85), javítás: [#89](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/89) |
| E03 Látványterv | kész, a tulajdonos elfogadta (2026-12-26), a gyűjtőágban | [#87](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/87) |
| E04 Európai erőműlista | kész, a gyűjtőágban; 16 nem igazolt pont a jelentésben | [#90](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/90) |
| E05 Tárolás külön mezőben | kész, a gyűjtőágban; az élő gyűjtés **bekapcsolva** (2026-12-26, tulajdonosi jóváhagyással) | [#86](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/86), élesítés: [#101](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/101) |
| E06 Eurostat-gyűjtő | kész, a gyűjtőágban; az ütemezett indítás jóváhagyásra vár | [#88](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/88) |
| E07 Lefedettségi táblázat | kész, a gyűjtőágban | [#91](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/91) |
| E08 Közös animációs készlet | kész, a gyűjtőágban | [#92](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/92) |
| E09 Főoldal | kész, a gyűjtőágban | [#93](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/93) |
| E10 Országoldal | kész, a gyűjtőágban | [#94](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/94) |
| E11 Magyarország oldal | kész, a gyűjtőágban | [#95](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/95) |
| E12 Piac és Stabilitás | kész, a gyűjtőágban | [#96](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/96) |
| E13 Erőművek | kész, a gyűjtőágban | [#97](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/97) |
| E14 Európa egy napja | kész, a gyűjtőágban | [#98](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/98) |
| E14a Hamis nullák | kész, a gyűjtőágban | [#99](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/99), utójavítás: [#100](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/100) |
| E15 Szivattyús tározó és a lélegző tározó | kész, a gyűjtőágban | [#103](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/103) |
| E15a Olvasható feliratok mobilon | kész, a gyűjtőágban | [#104](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/104) |
| E16 Sűrített levegős tározó | kész, a gyűjtőágban | [#105](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/105) |
| E17 Tengeri szél, rögzített és úszó | kész, a gyűjtőágban | [#106](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/106) |
| E18 Egyenáramú átalakító és tenger alatti kábel | kész, a gyűjtőágban | [#107](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/107) |
| E19 Naphőerőmű sóolvadékos tárolóval | kész, a gyűjtőágban | [#108](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/108) |
| E19a Napkövető és kétoldalas napelem | kész, a gyűjtőágban | [#109](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/109) |
| E20 Kapcsolt termelés | kész, a gyűjtőágban | [#110](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/110) |
| E21 Szén- és lignitblokk | kész, a gyűjtőágban | [#111](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/111) |
| E21a Nyílt ciklusú gázturbina | kész, a gyűjtőágban | [#112](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/112) |
| E22 Tározós vízerőmű: Francis és Pelton | kész, a gyűjtőágban | [#113](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/113) |
| E23 Atomerőmű-család: EPR, forralóvizes, CANDU | kész, a gyűjtőágban | [#114](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/114) |
| E26 A1–A4 elemzés | kész, a gyűjtőágban; az A3 évek közti része a 2. döntésre vár | [#115](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/115) |
| E27 A6–A8 elemzés | kész, a gyűjtőágban; az A5 és az L6 a 2. döntésre vár | [#116](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/116) |
| E28a Hulladékhasznosító mű | kész, a gyűjtőágban | [#117](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/117) |
| E28b Árapály-erőmű | kész, a gyűjtőágban | [120](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/120) |
| E28c Geotermikus erőmű | kész, a gyűjtőágban | [121](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/121) |
| E28d Biomassza-erőmű és biogáz | kész, a gyűjtőágban | [122](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/122) |
| E28e Rövid adatlapok: egyéb gáz, olaj, olajpala | kész, a gyűjtőágban | [123](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/123) |
| E28f Hidrogénlánc: elektrolizáló, sókaverna, gázturbina | kész, a gyűjtőágban | [124](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/124) |
| E28g Szinkronkompenzátor és STATCOM | kész, a gyűjtőágban | [125](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/125) |
| E28h Fázistoló transzformátor | kész, a gyűjtőágban | [126](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/126) |
| E28i Gázhűtésű reaktor (AGR) | kész, a gyűjtőágban | [127](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/127) |
| E28j Folyékonylevegős tároló | kész, a gyűjtőágban | [128](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/128) |
| E28k Lendkerekes tároló | kész, a gyűjtőágban | [129](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/129) |
| E28l Hőtároló kőtorony | kész, a gyűjtőágban | [130](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/130) |
| E28m Folyadékáramos akkumulátor | kész, a gyűjtőágban | [131](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/131) |
| E28n Kis moduláris reaktor (tervezett) | kész, a gyűjtőágban | [132](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/132) |
| E28o CO₂-leválasztás és -tárolás (fejlesztés alatt) | kész, a gyűjtőágban | [133](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/133) |
| E28p Úszó naperőmű és agrár-napelem | kész, a gyűjtőágban | [134](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/134) |
| E28q Hálózatkövető és hálózatképző inverter | kész, a gyűjtőágban | [135](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/135) |
| E29 Külön angol oldalcímek | kész, a gyűjtőágban | [#118](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/118) |
| E30 Teljes ellenőrzés | kész, a gyűjtőágban | [#119](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/119) |
| E31 Karbantartás: telefonos feliratok, leírások, tesztek | kész, a gyűjtőágban | [136](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/136) |
| E32 A magyar rendszer mozgó rajza újra látható | kész, a gyűjtőágban | [137](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/137) |
| E33 Az erőművek mozgó rajzai elsőre láthatóan | kész, a gyűjtőágban | [138](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/138) |
| E34 A szén-, gázturbina-, geotermikus és biomassza-rajz angolul | kész, a gyűjtőágban | [139](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/139) |
| E35 Villamos egyvonalas rajz minden erőműnél, gombnyomás nélkül | kész, a gyűjtőágban | [140](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/140) |
| E36 Gomb a működési és a villamos rajzokhoz az oldal tetején | kész, a gyűjtőágban | [141](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/141) |
| E37 Országok menü: legördülő országlista | kész, a gyűjtőágban | [142](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/142) |
| E38 Villamos rajz minden európai erőműhöz | kész, a gyűjtőágban | [143](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/143) |
| E39 Európa oldal csak európai tartalommal, Európa egy nap mozgásban | kész, a gyűjtőágban | [144](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/144) |
| E40 Nagyobb Európa-térkép, jól látható áramlás | kész, a gyűjtőágban | [145](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/145) |
| E41 Az áramlás a legfrissebb teljes órán nyílik | kész, a gyűjtőágban | [146](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/146) |
| E42 Erőművek csak az Erőművek fejezetben, villamos rajz a nézetváltóban | kész, a gyűjtőágban | [147](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/147) |
| E43 Az Erőművek réteg vissza a főoldali térképre | kész, a gyűjtőágban | [148](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/148) |
| E44 Négy nézet minden európai erőműhöz; külön magyar menüpont | kész, a gyűjtőágban | [149](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/149) |
| E45 Európai földgázoldal megtelő térképpel; a magyar gáz a Magyarország alatt | kész, a gyűjtőágban | [150](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/150) |
| E47 Kezdőlap: szél és nap, valamint gáztárolók két mozgó térképen | kész, a gyűjtőágban | [151](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/151) |
| E48 Elemzések átgondolva: árak 2019 óta mozgó térképen, akkumulátor, kérdéskártyák; magyar elemzések külön | kész, a gyűjtőágban | [152](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/152) |
| E51 Navigációs audit: teljes funkcionális leltár és új menüterv | kész, a terv jóváhagyva (hét téma) | [155](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/155) |
| E52 Alapozás: talált hibák javítása, minden fülnek és ábrának saját címe, funkciólista-próba | kész, a gyűjtőágban | [156](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/156) |
| E53 Új menükeret: hét téma, menüpanel, telefonos menü, témasáv, Európa–Magyarország váltó | kész, a gyűjtőágban | [157](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/157) |
| E54 Kinyitás: nincs fül, hét új oldal | kész, a gyűjtőágban | [159](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/159) |
| E55 Navigációs javítás az E53 visszajelzése után: két sor, rövid panelek, három új oldal | kész, a gyűjtőágban | [160](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/160) |
| E57 Tudásbázis: a technológiai katalógus új helye, az egyensúly saját oldala | kész, a gyűjtőágban | [161](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/161) |
| E63 Energiatárolás: egy oldal a tárolásról | kész, a gyűjtőágban | [162](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/162) |
| E61 Ismétlődések rendezése: egy ábra, egy fő hely | kész, a gyűjtőágban | [163](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/163) |
| E62 Záró ellenőrzés: az új oldal tételes összevetése az élővel | kész, a gyűjtőágban | [166](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/166) |
| E64 Európa-térkép: erőművek az alapértelmezett, új Hálózat réteg, új áramlási térkép, kék árskála | kész, a gyűjtőágban | [167](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/167) |
| E65 Mennyi villamos energiát termel Európa: 24 óra, hét, hónap, év, forrásonként és országonként | kész, a gyűjtőágban | [168](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/168) |
| E66 Hamis nulla szél és nap a Piac oldal térképén és a CO₂-rangsorban | kész, a gyűjtőágban | [169](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/169) |
| E67 Hamis nulla szél és nap felismerése előrejelzés nélkül is | kész, a gyűjtőágban | [170](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/170) |
| E68 Videó mentése (MP4): Európa és Magyarország egy nap mozgásban | kész, a gyűjtőágban | [171](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/171) |
| E69 Európa egy napja: nagy ország késő adata miatt ne maradjon ki az országa | kész, a gyűjtőágban | [172](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/172) |
| E70 Videó mentése (MP4): erőművi rajzok (végigvezetett, 3D, villamos) és az európai áramlási térkép | kész, a gyűjtőágban | [173](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/173) |
| E71 ENTSOG–GIE kapacitástérkép: beolvasó, ellenőrzési jelentés, magyar regressziós teszt (az adat csak helyben) | kész, a gyűjtőágban | [174](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/174) |
| E72 Szél- és napenergia-térkép újratervezve: nagyítható elemzőtérkép hat réteggel, idővonallal, valódi időjárási modellel | kész, a gyűjtőágban | [175](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/175) |
| E73 Gáztárolói térkép újratervezve: hat réteg, egy évvel korábbi érték, valódi helyű tárolók és LNG-terminálok | kész, a gyűjtőágban | [176](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/176) |
| E74 Európai gázhálózat: vezetékek, határpontok, magyar kapcsolatok, mért áramlás, rendezhető táblázat (a kapacitásréteg csak helyben) | kész, a gyűjtőágban | [177](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/177) |
| E75 Adatminőség az audit szerint: kihasználtság, EU-27 / Európa területválasztó, naphullám képlete, egységes adatfrissesség | kész, a gyűjtőágban | [178](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/178) |
| E76 Telefonos használat (ismétlődés, húzható sorok, nagyítás ujjal, koppintós útmutatók, előnézeti jelzés) és záró ellenőrzés | kész, a gyűjtőágban | [179](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/179) |
| E77 Tartósan hiányzó országok jelzése (kezdőlap, szél- és naptérkép), a kihasználtság nevezője, üres gázrészek | kész, a gyűjtőágban | [180](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/180) |
| E78 Pótló gyűjtés: német (Energy-Charts) és dán (Energinet) termelés külön fájlba (`potlas.json`) | kész, a `main` ágba jóváhagyva | [181](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/181) |
| E79 Előnézet: a hiányzó német és dán termelés pótlása a `potlas.json`-ból, forrásjelöléssel | kész, a gyűjtőágban | [182](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/182) |
| E80 Kezdőlap: európai rendszerállapot-sáv, benne a frekvencia az utolsó 60 perc görbéjével | kész, a gyűjtőágban | [183](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/183) |
| E83 Kezdőlap: a nyitótérkép jobb oldali panelje a réteghez és a kijelölt országhoz igazodik | kész, a gyűjtőágban | [184](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/184) |
| E82 Kezdőlap: „Mi a különös ma?” a térkép alatt, tizenöt figyelt jelenségből a három legnagyobb eltérés | kész, a gyűjtőágban | [185](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/185) |
| E81 Kezdőlap: változó „Kezdd egy kérdéssel”, 66 kérdés, „Összes kérdés” oldal témaszűrővel és kereséssel | kész, a gyűjtőágban | [186](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/186) |
| E84 Országok egy táblázatban: legfrissebb értékek és összehasonlítható állapot; közös jelzések és küszöbök | kész, a gyűjtőágban | [187](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/187) |
| E85 A kezdőlap új tartalmi sorrendje, rövidebb források, további elemzések | kész, a gyűjtőágban | [188](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/188) |
| E86 Kereső az egész oldalhoz: erőművek, országok, fogalmak, rajzok, ábrák, kérdések | kész, a gyűjtőágban | [189](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/189) |
| E87 Vizuális és mobilos finomhangolás: egységes fejlécgombok, átfedések megszüntetése, telefonos első képernyő | kész, a gyűjtőágban | [190](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/190) |
| E88 Tesztelés és teljesítmény: E80–E88 zárása, gyorsabb kezdőlap, előtte–utána összevetés | kész, a gyűjtőágban | [191](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/191) |
| E89 Átállás: az új oldal a főcímen | élesítve 2027. január 2-án, a tulajdonos kérésére | [192](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/192) |

## Visszaállás

**2027. január 2. óta az új oldal van a főcímen.** Az átállás előtti `main`: `c44dbacf`, külön ágon is megvan: `backup/pre-foldal-atallas-2027-01-02-v3-main`.
Az átállás egyetlen összeolvasztás (`18f6e581`; a közzététel javítása, `fe8a1a0f`, maradhat), a visszavonása (`git revert -m 1 18f6e581`, majd küldés a `main`-re) a régi oldalt teszi vissza; gyűjtött adat nem vész el vele.

Korábbi élesítések:

Az élesítés előtti `main`: `eaa6bcb` (2026-12-26). Minden élesített csomag külön összeolvasztás, ezért külön is visszavonható:
E00 = `84fdf2e`, E01a = `1a8b68e`, E05b (tározógyűjtés) = `f7416ff`. A visszavonás egy új commit (`git revert -m 1 <azonosító>`), adat nem vész el vele, és a `main`-re küldése
azonnal közzétesz. Az új oldal a gyűjtőágban készült, a régi főoldalt az átállásig nem írta felül.

## Napló

### E00 – Két hiba (2026-12-25)

**Terv:** a menü töréspontjainak összehangolása; a 0,1-es ugráshatár teljesítése minden mobil szélességen; mindkettőre teszt.

- A menügomb 980 px-ig, a rejtett menü 1100 px-ig tartott, köztük egyik sem látszott. Most mindkettő 1100 px-ig tart.
- A mobil jelzősáv és a betöltés alatti helyfoglalás 600 helyett 1100 px-ig érvényes, a D5 döntés szerint. A „Mozgás” gomb
  helye már a HTML-ben megvan, a menü az első megjelenés előtt illeszkedik.
- Mérés (demó adat, lassított hálózat, magyarul): 320 px 0,13 → 0,001; 820 px 0,83 → 0,002; 1024 px 0,83 → 0,001.
- **Nem teljesül:** 1440 px-en 0,38 marad, mert jelzéskor a Figyelő korábbi tulajdonosi döntés szerint a lap tetejére kerül;
  angolul 1024 px-en 0,41, a szótáras fordítás miatt. Mindkettő a mostani főoldalé, az újon nem lesz ilyen elem.
- Teszt: `tests/test_menu_browser.py` (új), `tests/test_perf_browser.py` (a határ 0,25 → 0,1).
- **Él** (2026-12-26 07:42 UTC). Az élő oldalon 1040 és 1090 px-en látszik a Menü gomb; az ugrás 390 px-en 0, 820 px-en 0,002, 1040 px-en 0,009.

### E01 – Szabályok (2026-12-25)

**Terv:** a jóváhagyott döntések az `app/AGENTS.md`-be; a szabályt adó régi leírásoknál jelzés, melyik érvényes; napló.

- Ellentmondást négy helyen találtunk: `app/AGENTS.md` (egy összefüggő oldal, csomagonkénti átnézés), a hosszú távú koncepció
  (csomagsorrend), a 16-os (menüsorrend) és az `app/README.md` (egyoldalas szerkezet). Az első javítva, a többi érvényességi
  jelzést kapott, mert a mostani élő oldalra még igazak.
- A történeti naplók (18, stabilizációs napló, átadások) változatlanok: az akkori állapotot rögzítik.

### E01a – Előnézet a /uj/ címen (2026-12-25)

**Terv:** a közzététel az `epites/europa` ágat is kiteszi, úgy, hogy az új oldal hibája a mostanit ne állíthassa meg.

- Az új oldal a főoldal adatfájljait olvassa (`../data.json` stb.), saját gyűjtése nincs. `noindex`, és nincs az oldaltérképben.
- Ha az ág hiányzik, hibás vagy túl nagy, a `/uj/` kimarad vagy a korábbi marad, a mostani oldal ettől függetlenül kimegy. Erre teszt van.
- A teljes tesztsor zöld a pull requesten.
- **Él** (2026-12-26 07:52 UTC): az élő `https://europhase.eu/uj/` mind a kilenc oldala hiba nélkül betölt valódi adattal, a mostani főoldal változatlan.
  Egyetlen hiányzó fájl a `coverage.json`, mert azt a `main` még nem számolja (E07).

### E02 – Többoldalas váz (2026-12-25)

**Terv:** (1) a kilenc oldal, a menü és a régi horgonyok célja egy táblázatban (`scripts/build_pages.py`); (2) az oldalakat egy sablon és
oldalankénti tartalomfájl adja, hogy a fejléc, a menü és a lábléc sehol ne térhessen el; (3) a mostani fejezetek változtatás nélkül költöznek;
(4) oldalanként csak a szükséges szkriptek; (5) teszt minden régi hivatkozásra és az oldalhosszra; (6) a teljes régi tesztsor az új oldalakon.

- **Kész:** Európa, Országok, Magyarország, Erőművek, Piac és hálózat, Stabilitás, Elemzések, Tudásbázis, Adatok. A menü hét pont és két alpont.
- **Régi hivatkozások:** minden korábbi horgony és mind a 18 modul-cím a megfelelő új helyre visz, a nyelv és a többi beállítás megmarad.
- **Gyorsabb:** a kezdőoldal 672 KB szkriptet tölt be 2600 helyett, a legnagyobb oldal (Erőművek) 1800-at.
- **Betöltés közbeni ugrás** 390 px-en, lassított hálózaton: mind a kilenc oldalon 0,06 alatt (a határ 0,1).
- **Oldalhossz** képernyőben (1440×900 / 390×844), demó adattal:

| Oldal | Asztali | Határ | Mobil | Állapot |
|---|---|---|---|---|
| Európa | 3,0 | 4 | 4,2 | rendben |
| Országok | 4,8 | 6 | 6,7 | rendben |
| Magyarország | 18,8 → 7,9 | 8 | 30,9 → 14,0 | rendben (E11) |
| Erőművek | 6,5 | 6 | 10,6 | E13 rövidíti |
| Piac és hálózat | 18,7 | 8* | 23,1 | E12 rövidíti |
| Stabilitás | 13,9 | 8* | 21,4 | E12 rövidíti |
| Elemzések | 6,1 | 8* | 11,8 | rendben |
| Tudásbázis | 2,7 | 8* | 3,1 | rendben |
| Adatok | 3,4 | 8* | 5,2 | rendben |

  \* A koncepció ezekre nem ad számot; a legnagyobb megadott határt (8) vettük. A négy túl hosszú oldal a teszt név szerinti listáján van:
  a mostani hosszánál nem nőhet, és ha a csomagja elkészül, a kivételt törölni kell.
- **A tesztek:** egyik állítás sem lett enyhébb; ami a régi egyetlen oldalra vonatkozott, az új helyén méri ugyanazt. Új: `test_oldalak.py`,
  `test_oldalak.js`, `test_oldalak_browser.py`.
- **Döntéseink:** a működési ábrák közül az egyensúlyé a Tudásbázisba került; a Magyarország oldalon telefonon a rendkívüli jelzés a lap legtetején van;
  a forgó tömeg hosszú ugrósora telefonon egy sor lett (eddig egy egész képernyőt foglalt).
- **Nyitva:** a kezdőoldal még csak ártérkép és oldalkártyák: a végleges az E09, a látványterve az E03. A Magyarország oldalon 1440 px-en a
  Figyelő doboz jelzéskor továbbra is ugrik egyet (korábbi tulajdonosi döntés); az E11 rendezte.
- A pull request első futása két hibát talált, mindkettő javítva, teszttel rögzítve: a Rendszerkép két hivatkozása puszta horgony
  volt; angol induláskor a lassan érkező nyelvi szkript előtt elkészült szöveg magyar maradt. Öt adatforrás-felirat angolul is megvan.
- **Utólagos javítás (2026-12-26):** a `#nowMapBox` hivatkozás néha a doboz fölé ugrott. A dobozt a kód teszi ki, így a lap első ugrásakor még nincs meg.
  Most a lap megvárja és a helyén tartja, de ha az olvasó közben görget, nem rántja vissza. Teszt: `test_oldalak_browser.py`.

### E03 – Látványterv (2026-12-26)

**Terv:** (1) egy valódi nap kivonata a `data` ágból; (2) három működő mintaoldal, a mostani színekkel és rajzokkal; (3) kevés adatú ország is;
(4) képernyőképek 1440, 390 és 320 px-en, sötétben és világosban; (5) mérés a 2. fejezet határaihoz.

- **Kész:** [37-latvanyterv.md](37-latvanyterv.md), a mintaoldalak a `docs/latvanyterv/` mappában (nem kerülnek ki az éles oldalra).
- Minden kép meg lett nézve. Javítva: kicsi térkép, azonos kék a vízenergián és a fogyasztáson, egymásra csúszó feliratok, eltűnő fejléc világosban.
- A minta korlátai a 37-es leírásban: órás ár kilenc országra, határáramlás csak a magyar határokra.
- Az `europe-geo.json` vetülete nem volt leírva; az ismert határokra illesztve területtartó azimutális (55° é. sz., 14° k. h.), 0,6 képpont középső eltéréssel.
  Az E09 és az E13 ezt használhatja az erőművek elhelyezéséhez.
- **A tulajdonos elfogadta** 2026-12-26-án. A főoldal a Termelés réteggel nyílik, a javaslat szerint.

### E04 – Európai erőműlista (2026-12-25)

**Terv:** (1) a forrásfájl egy rögzített változatából dolgozunk, ellenőrzőösszeggel; (2) ami általános hiba, azt szabály javítja; (3) ami egyedi, az a
`plants-eu-fixes.json`-ba kerül, indoklással és forrással; (4) minden kihagyott, összevont és nem igazolt tétel egy jelentésbe kerül; (5) teszt egy kis,
valódi mintán és a kész fájlon; (6) országonkénti összevetés az Eurostattal.

- **Kész:** `plants-eu.json`: 1821 erőmű 35 országból, 236 KB. A részletek: [36-europai-eromulista.md](36-europai-eromulista.md).
- **A nyers fájlban a koncepcióban leírtnál több hiba volt:**
  - A lezárási év nem megbízható: egyetlen blokk leállása az egész erőművet lezártnak mutatja (Opole, Turów, Koszovó). 17 erőművet hoztunk vissza, ebből három tartalékban áll.
  - A már leállított blokkok teljesítménye sokszor benne maradt (Neurath 4211 helyett 2120 MW).
  - Vízerőműveknél az 1970-es indulási év a hiány jele; nálunk ilyenkor nincs évszám.
  - Az észt olajpala-erőművek teljesen hiányoztak.
  - A német tengeri szélparkok toronyként szerepeltek; parkonként összevontuk őket.
  - Öt nagy szélpark és egy gázerőmű még csak részben üzemel; ezek jelölést kaptak.
- **Kihagytuk** azt a 30 tételt, amely csak a JRC tárolóleltárából ismert, mert annak a felhasználási joga tisztázatlan.
- **Összevetés az Eurostattal** (rögzített kapacitásadat: `data-src/eurostat-kapacitas.json`): csoportonként atom, tüzelőanyag, víz, szél és nap, az
  utolsó közölt évben. Az eltérések okkal együtt a jelentésben vannak; ahol nem találtuk az okot, ott „nem tisztázott” áll (Norvégia, Szerbia, részben Dánia és Szlovákia).
  Svájcról, Nagy-Britanniáról, Ukrajnáról és Koszovóról nincs Eurostat-kapacitás.
- **Az összevetés hét hibát talált a listában, mind javítva, forrással:** két még épülő szélpark (Albánia, Észak-Macedónia), egy 2020-ban bezárt ír
  tőzegerőmű, a leállított fiumei erőmű, a šoštanji bezárt blokkok, a még próbaüzemi Mochovce 4, és Moneypoint, amely ma már csak tartalék.
- Az atomerőművek teljesítménye a listában bruttó, az Eurostaté nettó; ez magyarázza a francia és a finn többletet.
- **Nyitva:** 16 pont, amit nem tudtunk igazolni, a jelentésben név szerint.

### E05 – Tárolás külön mezőben (2026-12-26)

**Terv:** (1) a szivattyús tározó termelése és szivattyúzása külön fájlba (`storage.json`), külön lekérdezésből; (2) a régi „hydro” mező számítását nem
érintjük; (3) az irányt a forrás dokumentumából olvassuk, nem a számok előjeléből; (4) teszt az előjelre, a hiányra és a régi mezőre; (5) alapból
kikapcsolva, mert új élő gyűjtés jóváhagyás nélkül nem indulhat.

- **Kész:** `storage.py`, a gyűjtőben a `--storage` kapcsoló, demó adat, teszt (`tests/test_storage.py`).
- **Előjel:** mindkét irány pozitív szám; a nettó = termelés − szivattyúzás, és csak akkor van értéke, ha mindkettő ismert.
- **Hiány ≠ 0:** a kimaradt óra `null`; ha egy ország csak az egyik irányt közli, a másik „nincs közölve”; a hibás lekérés külön szerepel, nem „nincs adat”.
- **A régi mező:** az országadat a módosítás előtt és után bájtra azonos (57 zóna, 168 óra).
- **Terhelés:** bekapcsolva futásonként 36 rövid kérés, legfeljebb kétóránként; a percenkénti korlátba belefér.
- **Nem ellenőrizve:** valódi ENTSO-E válaszon, mert ahhoz a kulcs kell. A teszt mintája kitalált, de a valódi dokumentum alakját követi.
- **Később:** a többéves visszatöltés tömeges letöltés lenne, ezért csak az elemzéshez (A1), külön jóváhagyással.

### E06 – Eurostat villamosenergia-gyűjtő (2026-12-26)

**Terv:** (1) `eurostat_el.py` az `eurostat_gas.py` mintájára, egy fájlba hat készlet: havi termelés, éves kapacitás, megújuló arány,
importfüggőség, lakossági és vállalati ár; (2) saját országkódjaink (Görögország `EL` → `GR`, Egyesült Királyság `UK` → `GB`); (3) a hiányzó érték
null, részösszeg nincs; (4) teszt kitalált mintán, hálózat nélkül; (5) az ütemezett indítás jóváhagyásra vár.

- **Kész:** a program és a tesztje (mértékegység, országkód, hiány, kiesés). Más mértékegységnél az egész készlet kimarad.
- **Önellenőrzés:** a program minden kód jelentését összeveti az Eurostat válaszában kapott címkével. Ha nem egyezik, a sor kimarad, és a fájl leírja.
- Ha egy készlet nem jön meg, a tárolt példánya marad, jelölve; teljes kiesésnél a jó fájl nem íródik felül.
- **Felhasználás:** az [Eurostat szabálya](https://ec.europa.eu/eurostat/help/copyright-notice) szerint az EU, az EFTA és a hivatalos tagjelöltek adata
  forrásmegjelöléssel szabadon használható. Nálunk csak az Egyesült Királyság és Koszovó marad ki ebből: nem kereskedelmi célra. Ez pontosabb és
  enyhébb a koncepció 6. fejezeténél, amely minden nem EU- és nem EFTA-országot ide sorolt.
- **Valódi válaszon ellenőrizve** (2026-12-26): mind a hat készlet megjön. Havi termelés 40 országról és az EU-27-ről, a legtöbbről 2026 októberéig;
  kapacitás 2024-ig vagy 2025-ig. A fájl 700 KB, tömörítve 156 KB. Néhány kód eltért a vártól, ezeket az első éles lekérés alapján javítottuk.
- **A forrás hibái, amelyeket kezelünk:** Ukrajna és mások a hiányzó bontás helyére 0-t írnak: ha az egész nem 0, a csupa 0 bontás nálunk hiány.
  A német kapacitás közölt összege 2021-ben 33 %-kal kisebb a részek összegénél; az adatot nem írjuk át, a fájl jelzi. Svájc nem közöl összeset, kimarad.
  Moldova szélerőműveit az Eurostat tengeriként adja meg, pedig az országnak nincs tengere: a megjelenítéskor csak az összes szél használható.
- **Régi adatok:** Nagy-Britannia 2020, Ukrajna 2022 eleje, Izland 2024 vége óta nem közöl havi termelést.
- **Jóváhagyásra vár:** az ütemezett lekérés és a mentés a `data` ágra (új gyűjtő indítása).

### E07 – Lefedettségi táblázat (2026-12-26)

**Terv:** (1) `coverage.py`: a közzététel végén, a már kész fájlokból számol, új lekérés nélkül; (2) 42 ország, kilenc adatfajta, hét állapot;
(3) az Adatok oldal első szakasza lesz, magyarul és angolul; (4) teszt minden állapotra és a többi listával való egyezésre; (5) képek három méretben.

- **Kész:** ár, fogyasztás, termelés, határáramlás, előrejelzés, tározók, többéves adat, statisztika, erőművek. Az országra kattintva látszik az utolsó
  adat ideje, a hiány oka és a forrás. Szűrő: csak EU-27.
- **Állapotok:** friss, hiányos, késik, nincs adat, most kimaradt, még nem gyűjtjük, nem értelmezhető. Az alak is jelzi őket, nem csak a szín.
- **Szabályok:** tényadat tizenkét órán túl késik; hiányos, ha az utolsó 48 óra kevesebb mint 90 %-a van meg, vagy hiányzik egy zóna vagy határ.
- **Mérés:** a szakasz 1440 px-en 1,8, 390 px-en 2,6 képernyő; a legkisebb felirat 13 px; 320 px-en sem lóg ki. Az Adatok oldal így 5,3 képernyő asztalin és 7,9 telefonon.
- **A pull request első futása két hibát talált,** mindkettő javítva: a `test_spa.py` még a régi szakaszlistát várta, és a táblázat fejléce szélesebb betűtípusnál
  kilógott. Táblagépen (821–1100 px) ez a rendes betűvel is így volt. Most 1280 px alatt a fejléc elforgatva áll, és a teszt köztes szélességeken is mér.
- **Az élő oldal adatain ellenőrizve** (2026-12-26, a nyilvános fájlokból): másnapi ár 34, fogyasztás 31, termelés 32, határáramlás 28, Eurostat 36 országnál
  friss. Ez két hibát mutatott meg, mindkettő javítva, teszttel: a kimaradt lekérdezés nem „nincs adat”, és a forgó tömeghez gyűjtött részleges
  történeti sorok is látszanak. A közzétételben még nem futott; az első éles futás a gyűjtőág élesítésével jön.
- **Hiba az élő gyűjtőben:** az országadatok lekérése minden alkalommal kifut a 420 másodperces időkeretből (2026-12-25 16:56 és 12-26 04:31 UTC között
  hatból hatszor, 90–325 kimaradt lekérdezés). Ami a sor végén áll, az marad ki: a külföldi nap- és szél-előrejelzés és a kiegyenlítő ár, rossz esetben a
  fogyasztás-előrejelzés és a határáramlások egy része is. A táblázat ezt most már kiírja. A javítás a mostani éles gyűjtőt érinti, ezért jóváhagyás kell hozzá.
- A `/uj/` előnézeten a táblázat helyén „most nem érhető el” áll, amíg a `main` nem számolja ki a `coverage.json` fájlt.

### E08 – Közös animációs készlet (2026-12-26)

**Terv:** (1) egy fájl adja a közös gépelemeket, ugyanabban a vetítésben, mint a mostani rajzok (`assets/gfiso-kit.js`); (2) a vízerőmű és az atomerőmű
áll át rá, mert együtt a legtöbb elemet használják; (3) a változatlanságot ujjlenyomat bizonyítja, állva és mozgás közben, magyarul és angolul;
(4) mintalap minden elemről; (5) teszt a mozgás jelentésére: mennyiség, irány, nulla és hiány.

- **Kész elemek:** turbina (zárt és fölnyitott), Kaplan-, Francis- és Pelton-járókerék, generátor, szivattyú (fekvő, csigaházas, kis álló), kazán, medence,
  kaverna (sókaverna és gépterem), transzformátor, cső, részecskeáramlás. Kiegészítés: földrétegek és tetszőleges alaprajzú hasáb.
- **Két meglévő rajz átállt:** az atomerőmű és a vízerőmű. A rajz mindkét nyelven, állva és mozogva is bitre azonos a korábbival, a képernyőkép képpontra.
- **A mozgás jelentése:** a részecskék sűrűsége a mennyiséggel arányos, az irányuk az áramlásé, a sebességük állandó. Nullánál üres a pálya, hiányzó
  adatnál szaggatott. Ugyanez a szabály a medence szintjére és a kaverna nyomására. Kikapcsolt mozgásnál a részecskék állva látszanak.
- **Mintalap:** `stilus.html`, „Géprajz-készlet”, csúszkával és „nincs adat” kapcsolóval. Megnézve 1440, 390 és 320 px-en, sötét és világos témában.
- **Közben javítva a mintalapon:** 320 px-en egy régi legördülő 12 px-szel kilógott, és a „Mozgás” gomb ott nem hatott.
- A szél-, a nap-, az akkumulátoros, a gázturbinás és az alállomási rajz változatlan. Átállításuk nem szükséges, új elemet az E15–E23 csomagok hoznak.

### E09 – Főoldal (2026-12-26)

**Terv:** (1) saját, könnyű térképalap Natural Earth-ből, árzónákra bontva; (2) a számok külön, felület nélkül tesztelhető részben (`assets/gfeuropa.js` eleje);
(3) az elfogadott látványterv szerinti lap: térkép, rétegváltó, 24 órás visszajátszás, keresés, öt fő szám, három megállapítás, három kártya; (4) a betöltési
határok kötelezővé tétele; (5) teszt a hiányzó adatra is.

- **Térkép:** 50 árzóna, 82 határ, tömörítve 24 KB (`assets/gfeumap.js`, készíti: `scripts/build_europe_map.py`). Öt réteg: ár, áramlás, termelés, CO₂, erőművek.
  A mozgó pontok a határáramlást jelentik: sűrűbben, ahol több. A képernyőn kívül és kikapcsolt mozgásnál állnak. Az erőműlista csak a réteg megnyitásakor töltődik le.
- **A „most” szabálya:** az utolsó óra, amelyre a szokásos európai termelés legalább 90 %-a megérkezett. Az összeg mellett ott áll, hány országé, és ki hiányzik.
- **Mi a különös ma?** Három mondat, szabályok írják a számokból (heti csúcs, negatív ár, árkülönbség, egyoldalú import). Nincs benne kézzel írt állítás.
- **Hiányzó adat:** sávozott terület és „nincs adat”, soha nem 0. Az európai fájl nélkül a magyar termelés sem jelenik meg európai összegként (teszt közben talált hiba).
- **Mérve:** 1440×900-on 2,1 képernyő (határ: 4), telefonon 4,1 (határ: az asztali kétszerese). Lassított mobilon a legnagyobb elem 1,3 s alatt látszik (határ: 4 s,
  ettől a csomagtól kötelező), az elrendezés nem ugrik el (CLS 0,000).
- **Megosztott kép:** a képkészítő eddig elhagyta a rajzok mintázatait és a feliratok körvonalát, ettől a térképszámok eltűntek. Javítva, minden oldalon.
- Az országok kártyája egyelőre az Országok oldalra visz, az E10 után a saját lapjukra. A régi ártérkép változatlanul a Piac oldalon van.

### E10 – Országoldal (2026-12-26)

**Terv:** (1) az `orszagok.html` maga lesz az országoldal, a cím `?orszag=AT` része választ; (2) a számok külön, felület nélkül tesztelhető részben
(`assets/gforszag.js` eleje); (3) egy közös sablon az elfogadott látványterv szerint: energiaút, öt fő szám, az elmúlt nap, lefedettségi lista, erőművek; (4) a teszt
minden országot és árzónát végignéz, hiányos adattal is; (5) a meglévő összehasonlító táblázat megmarad, és az országnevei ide mutatnak.

- **Energiaút:** a sáv szélessége a teljesítmény, a két oldal összege mindig egyenlő. A nettó import számított (fogyasztás − termelés), a határáramlás külön sor, mért adat.
  A szivattyúzás és az erőművi önfogyasztás a fogyasztói oldalon látszik, nem tűnik el.
- **Melyik óra látszik:** az utolsó, amelyre termelés és fogyasztás is van. Ha az egyik hat óránál jobban késik, a másik utolsó órája. Elakadt adatnál ki van írva: „Az utolsó közölt óra”.
- **Hiányos ország:** a hiányzó oldal sávozott, „nincs adat” felirattal; ha egyik oldal sincs meg, szöveg áll az ábra helyén. A „Mi látszik, és mi nem?” lista az elmúlt 24 órából
  számolja, mi teljes és mi hiányzik. A teszt mind az 54 országra és árzónára lefut 1440 és 390 px-en: nincs üres ábra, takarás vagy levágott szöveg.
- **Erőművek:** 100 MW-tól a térképen, a tíz legnagyobb táblázatban. Árzónánál az egész ország listája látszik, és ez ki is van írva.
- **Talált hiba:** az összehasonlító táblázat betöltéskor kitörölte a címből a többi beállítást, így a kiválasztott ország frissítéskor elveszett volna. Javítva, tesztje van.
- **Mérve:** 1440×900-on legfeljebb 5,8 képernyő (határ: 6). Ehhez a termelési mix, a havi hőtérkép és a módszertani szöveg lenyitható részbe került; semmi nem tűnt el.
- **Nyitva:** a forrás néha egy-egy órára 0-t közöl a hiányzó adat helyett (Írország, 2026-12-25 19:00: szél és gáz 0 MW). Az oldal a közölt értéket mutatja; a kiszűrése a gyűjtő
  dolga lenne, ez külön döntés.

### E11 – Magyarország oldal (2026-12-26)

**Terv:** (1) fülek a fejezeteken belül, egy közös, újrahasználható elemmel (`assets/gfspa.js`, `S.tabs`), mert az E12 és E13 oldalain is kell; (2) a Rendszerkép az első
nagy ábra, közvetlenül a fő számok után; (3) a térkép mellé kerül, ami eddig alatta volt; (4) a rejtett fül tartalma csak megnyitáskor töltődik be;
(5) a régi hivatkozások (`#net`, `#outHost`, `#aszaly`…) megnyitják a megfelelő fület; (6) tételes ellenőrző lista, amelyet teszt jár végig.

- **Ellenőrző lista:** [38-magyarorszag-ellenorzolista.md](38-magyarorszag-ellenorzolista.md). A régi oldal minden funkciója benne van, a régi és az új helyével.
  A `test_magyarorszag_browser.py` soronként megnyitja és megnézi, hogy látszik-e, és nem üres-e. Semmi nem veszett el.
- **Fülek:** Most: Térkép, Egy nap mozgásban, Olcsó órák. Hálózat: Napi görbék, Energiamérleg, Kiesések és korlátozások, Részletes rendszerállapot.
  Időjárás: Térkép, Időjárás és termelés most, Összefüggések, Aszály. Földgáz: Tárolók és vezetékek, A földgáz útja, Kiesések, Részletes adatok.
  Billentyűzettel is kezelhetők (nyilak, Home, End), és angolul is olvashatók.
- **Térkép:** széles képernyőn oldalsávot kapott; ide került a választott nézet adata, az archív visszajátszás és a hálózati elemek adatlapja. A határok MW-értéke
  nem ismétlődik mellette, amíg a térképen látszik.
- **Rendkívüli jelzés:** az egysoros jelzés most széles képernyőn is a lap tetején van, az ugrósor mellett, a helye kezdettől megvan. A részletes Figyelő doboz a helyén
  marad, így jelzéskor sem ugrik el a lap. A tulajdonosi döntés (a jelzés görgetés nélkül látszik) továbbra is teljesül.
- **Mérve:** 1440×900-on 7,9, 390×844-en 14,0 képernyő demó adattal (határ: 8 és 16); valós adattal ennél rövidebb. A kivétel törölve a `test_oldalak_browser.py` listájáról.
- **Tesztek:** a régi tesztek előbb megnyitják a fület, aztán ugyanazt nézik, mint eddig. A `test_oldalak_browser.py` minden fület megnyit, és ott is keres üres modult és túlcsordulást.
- **Talált hiba:** a napi görbék „Ma” gombja angolul is magyar maradt. Javítva.
- **Betöltés:** a Figyelő doboz és a Rendszerkép helye előre foglalt; 1024 px-en az elrendezés ugrása (CLS) 0,174 helyett 0,003.

### E12 – Piac és Stabilitás oldal (2026-12-26)

**Terv:** (1) a hosszú, külön fájlban élő modulok (`europa.html`, `forgotomeg.html`, `stresszradar.html`) kártyáit is fülekre osztani, a modulok átírása nélkül;
(2) a közös beállítás a fülek fölött marad, vagy átköltözik a nyitott fülre; (3) a régi hivatkozások és ugrások megnyitják a megfelelő fület; (4) tételes ellenőrző
lista, amelyet teszt jár végig; (5) a hosszkorlát alóli kivétel törlése.

- **Ellenőrző lista:** [39-piac-stabilitas-ellenorzolista.md](39-piac-stabilitas-ellenorzolista.md), 61 sor. A `test_piac_browser.py` mindegyiket megnyitja. Semmi nem veszett el.
- **Fülek:** Piac és határok: Ártérkép, Árnaptár, Határáramlások, Előretekintés és tartalékok. Európa: Áramlási térkép, Árak, Zónák térképe, Árak összevetése,
  Magyar termelés és fogyasztás, Import, export, évek. Forgó tömeg: Egy kiesés lépésről lépésre, Forgó tömeg most, Nap, szél, gyors tartalék, Hosszabb távon, Zónák,
  Módszer és ellenőrzés. Kiegyenlítő energia: Stresszradar, Óránként, Összefoglaló táblázat, Módszer; ez eddig egy zárt lenyíló mögött volt.
- **Közös elem:** `S.group` (`assets/gfspa.js`): az oldal HTML-je mondja meg, melyik kártya melyik fülre kerül (`data-cards`). A rejtett panel a képernyőn kívül, teljes
  szélességben marad, így az ábrái jó méretben készülnek el, a mozgásuk pedig áll. A billentyűzet és a felolvasó nem lép bele.
- **Talált hiba:** az árnaptár az oldalak szétbontása (E02) óta üres volt a Piac oldalon, mert csak a Magyarország oldal töltötte ki. Javítva; a teszt a számait a
  demó adatból, a kódtól függetlenül is kiszámolja, az óraátállítás napját is.
- **Hiányzó adat:** ha az előretekintés fájlja nem érhető el, a fül kimondja; eddig a rész szó nélkül eltűnt.
- **Régi hivatkozás:** a `hatarok.html` most a Határáramlások fülre visz, nem csak a fejezet tetejére.
- **Mérve** (demó adat): Piac 18,7 helyett 4,6, telefonon 5,7 képernyő; Stabilitás 13,9 helyett 5,6, telefonon 10,1 (határ: 8 és 16). A két kivétel törölve a `test_oldalak_browser.py` listájáról.
- **Tesztek:** a füles oldalak közös ellenőrzése külön segédfájlba került (`tests/fules_oldal.py`), a Magyarország oldal tesztje is ezt használja. A régi tesztek a látogató
  útján nyitják meg a füleket, és ugyanazt nézik, mint eddig.

### E13 – Erőművek (2026-12-26)

**Terv:** (1) közös adatréteg a két erőműlistából, tiszta függvényekkel és teszttel; (2) vászonra rajzolt térkép, mert kb. 2000 pont SVG-ben telefonon akadozna;
(3) szűrő, lista és egy erőmű adatai a térkép mellett; (4) kameraút (L3) Európától a berendezésig, a meglévő térhatású rajzokkal; (5) technológiai katalógus
és egy közös technológiaoldal; (6) a magyar rész fülekre; (7) a jellemző számok forrása és levezetése külön fájlban.

- **Térkép:** 1926 erőmű (1815 európai 100 MW-tól és mind a 111 ismert teljesítményű magyar), kilenc csoport és altípusok szerint szűrhető, kereshető név, ország és
  legkisebb teljesítmény szerint. Mozgatható egérrel, két ujjal és billentyűzettel. Aki nem a térképet használja, ugyanezt a listából éri el.
- **Kameraút (L3):** Európa, ország, erőmű, berendezés. A pontból egy kör nyílik, benne a típus térhatású, mozgó rajza, majd a kép a fő berendezésre közelít. Megállítható, léptethető,
  Escape-pel elhagyható; csökkentett mozgásnál magától nem indul. A felirat kimondja, hogy a rajz szemléltető példagép, nem a kiválasztott erőmű.
- **Technológiaoldal:** `technologia.html?t=nuclear` és hat társa egy sablonból: mozgó rajz, három jellemző szám, végigvezetett animáció, hol van Európában, mennyit termel most,
  előnyök és korlátok, források. A Műszaki rajzok fejezet ide költözött, a régi hivatkozás ide visz. A menüben nincs külön pontja, ott az Erőművek a kijelölt.
- **Jellemző számok:** [40-technologia-adatok.md](40-technologia-adatok.md). Forrás: a dán energiaügynökség technológiai katalógusa, az amerikai EIA-860 kimutatás és a saját példagépek.
- **Kész, ha:** kb. 2000 ponttal is folyamatos a mozgatás mobilon. Mérve négyszeresen lassított processzorral: egy kép kirajzolása 6 ms (60 kép/mp-hez 16,7 ms fér bele). A teszt figyeli.
- **Hiányzó adat:** a tárolók termelésére nincs országonkénti adat, az oldal ezt kiírja; amelyik ország nem közöl forrásonkénti termelést, névvel szerepel, nem nullával. Öt erőmű helye ismeretlen,
  ezek nincsenek a térképen, a lap ezt is kimondja.
- **Talált hiba:** a kahovkai vízerőmű (Ukrajna, 343 MW) még működőként szerepelt a listában, pedig 2023. június 6-án elpusztult. Forrással kikerült.
- **Mérve** (demó adat): Erőművek asztali gépen 5,3, telefonon 9,9 képernyő (határ: 6 és 12); a technológiaoldalak 2,6–3,9, telefonon legfeljebb 6,3. A hosszkorlát alól több oldal nem kap kivételt.
- **Tesztek:** `test_gftech.js` (95 ellenőrzés), `test_eromuvek_browser.py` (189 ellenőrzés). A műszaki rajzok régi tesztjei az új helyen ugyanazt nézik.
- **Marad:** 14 típusnak (például tározós és szivattyús vízerőmű, tengeri szél, szén) még nincs rajza; ez az E16 dolga. A katalógus kimondja.

### E14 – Európa egy napja (2026-12-26)

**Terv:** (1) tiszta számítás teszttel: napállás, a nappal határa a térkép vetületén, egy helyi nap órái, hiányzó órák; (2) két egyforma térkép közös órával: balra a fény és a
naptermelés, jobbra a másnapi ár; (3) alattuk ugyanaz a 24 óra oszlopokban, Európára vagy egy országra; (4) lejátszó, nap- és országválasztó, telefonon egyszerre egy térkép;
(5) három megállapítás a napról, táblázat, módszer; (6) belépés a főoldalról; (7) tesztek, képek négy szélességen.

- **Miért két térkép:** ha az árat az éjszaka árnyéka alá színeznénk, a sötétebb szín hamis árat mutatna. Külön térképen mindkettő pontosan leolvasható, és egymás mellett látszik, mi mivel változik.
- **Mi mozog:** a nap folyamatosan halad, mert a helyzete számított. A mért értékek óránként lépnek, mert óránkénti átlagok; két óra közé nem becsülünk.
- **Hiányzó óra:** vonalkázott, akkor is, ha csak a szokásos naptermelés legalább tizedét adó országok adata hiányzik; a hiányzó országok névvel szerepelnek. Ahol az óra alatt végig sötét van,
  ott a hiányzó naperőművi érték nem hiány. Hiányos napon nincs napi összeg, és a csúcs csak a teljes órákra érvényes. A mai nap hátralévő órái: „még nem jött adat”.
- **Ellenőrizve élő adattal** (2026. december 24–26.): december 25-én a középső ár déltől 16 óráig 147-ről 159 €/MWh-ra nőtt. A naptermelés aznapi összege hiányos, lásd E14a.
- **Napállás:** a számítás egyezik a Naptermelés napja modul külön képletével; Budapestre december 25-én 7:31-es napkeltét és 15:57-es napnyugtát ad.
- **Kész, ha:** 24 óra lejátszható, a hiányzó órák jelölve – mindkettőt teszt nézi. Csökkentett mozgásnál óránként egy állókép van.
- **Mérve:** az oldal asztali gépen 2,1, telefonon 3,4 képernyő. Négyszeresen lassított processzorral egy kép kirajzolása 9 ms (telefon méretben 3 ms), másodpercenként kb. 30 képpel.
- **Hol nyílik:** a főoldal lejátszója mellett az „Európa egy napja” hivatkozásból (`egynap.html`). A menüben nincs külön pontja, ott az Európa a kijelölt.
- **Tesztek:** `test_gfegynap.js` (40 ellenőrzés), `test_egynap_browser.py` (80 ellenőrzés).
- **Talált hiba:** ha a történeti adattár nem érhető el, a Stabilitás oldal Zónák fülén örökre ott maradt „A zónák betöltése…”. Most kiírja, hogy az adat nem érhető el.
- **Marad:** a felhőzet nincs a térképen. Az adatok legfeljebb három napra mennek vissza, mert az élő árfájl ennyit tartalmaz; régebbi nap választásához az archívum kellene.

### E14a – Hamis nullák a naptermelésben (2026-12-26)

**Terv:** (1) a hihetetlen nullák felismerése a közös adatrétegben (`gfeuropa.js`); (2) ezek hiányként menjenek tovább minden új oldalra; (3) az oldal mondja meg, miért hiányzik az adat; (4) tesztek.

- **Mi történt:** az E14 élő ellenőrzésén Németországon délben nem volt kör, és hiányjelzés sem. Az élő adatfájl 2026. december 25-től minden órára pontosan 0 MW német naptermelést tartalmaz, a tárolt
  archívum is. 2026-ban ez az egyetlen ilyen nap; az előző napokon a csúcs 4,8 és 14 GW között volt. Az európai összeg így hiánytalannak látszott, pedig nem volt az.
- **Honnan jön:** a saját gyűjtőnk a hiányzó értéket nem írja nullának, tehát a nulla már a letöltött adatban benne van: vagy az ENTSO-E közölte így, vagy a letöltő könyvtár töltötte ki.
  A nyers választ innen nem tudtam megnézni, mert ahhoz kulcs kell.
- **Szabály:** ahol a tárolt napokban volt legalább 100 MW naptermelés, ott egy napsütéses órát (5 foknál magasabb napállás) is tartalmazó nullasor nappali órái hiánynak számítanak. Az éjszakai nulla marad.
  Ahol a sor végig nulla (most Írország), ott az ország nem közöl naptermelést, ezért nem mutatjuk.
- **Második eset:** Montenegróban a szén- és a vízerőművek adata ugyanabban az órában, december 25-én éjfélkor esett 200, illetve 295 MW-ról pontosan nullára. Szabály: ha legalább két erőműfajta egyszerre,
  legalább 100 MW-ról esik nullára, az hiány, amíg a nullasor tart. Ez Írországban is kilenc órát kiszűrt,
  ahol például a gáz 1990, a szél 2866 MW-ról egyetlen órára nullára ugrott. Egyetlen fajta leállása (például a horvát szénerőmű) valódi nulla marad.
- **Eredmény:** a kétes órákban Németország vonalkázott, a termelése, a nap- és szélaránya és a CO₂-értéke „nincs adat”, az európai összegből névvel hiányzik. A hiányzók közül a legnagyobb áll elöl.
  A magyarázat az országoldalon és az Európa egy napja oldalon is olvasható.
- **Tesztek:** `test_gfeuropa.js` (+11), `test_egynap_browser.py` (+3), `test_orszag_browser.py` (+3). A demóadatban egyetlen sor sem kétes.
- **Marad:** ha a hamis nulla nyolc napnál tovább tart, a tárolt napokban már nem lesz összehasonlítási alap, és az ország „nem közöl naptermelést” állapotba kerül. A mostani (nem `/uj/`) oldal és az archívum
  a hamis nullát tartalmazza; ezek javítása a `main`-t és a gyűjtőt érinti, ezért döntésre vár.
- **Utójavítás:** az első változat után a főoldal délután a reggel 7 órát mutatta, mert Németország adatára várt. A hamis nulla nem késik, hanem hibás, ezért már nem tartja vissza a legfrissebb órát;
  az összegből továbbra is névvel hiányzik.
- **Arányok:** Szicíliánál a nap és a szél aránya 103 % volt, mert a szivattyúzás negatív értéke csökkentette az osztót. Az arány alapja most a termelő erőműfajták összege; a nettó termelés nem változott.

### E15 – Szivattyús tározó és a lélegző tározó (2026-12-26)

**Terv:**
1. Példagép a koncepció 10. fejezetének számaival; tiszta függvény, független teszttel.
2. Végigvezetett animáció kilenc lépésben, két elrendezéssel (reverzibilis és háromgépes); a csúszka a hálózat hiánya vagy többlete.
3. Térhatású metszet ugyanezzel a két elrendezéssel; külön gomb a termelésre, a szivattyúzásra és a hidraulikus rövidzárra.
4. Önálló technológiaoldal: `technologia.html?t=phs`, forrással leírt jellemző számokkal.
5. A lélegző tározó (L4): egy ország termelése, szivattyúzása és a másnapi ár közös időtengelyen, mozgó tározóképpel, lejátszással.
6. Az országoldal „még nem gyűjtjük” sora helyére a két irány valódi adata kerül, és a sor a lélegző tározóhoz vezet.

- **Két elrendezés.** A reverzibilis gép egy járókerékkel, két forgásiránnyal dolgozik, átálláskor meg kell állnia, és csak teljes teljesítményen tud szivattyúzni. A háromgépes gépcsoport
  forgásiránya állandó, ezért gyorsabban áll át, és hidraulikus rövidzárban szivattyúzás közben is szabályozható. A 200 MW-os többlet lépése ezt a különbséget mutatja meg: az első áll, a második pontosan felveszi.
- **Új elem a vezetett animációkban:** egy lépés beállíthatja a csúszkát a saját mondanivalójához (`set`). A néző utána szabadon mozgathatja. A többi jelenet nem használja, azok változatlanok.
- **Mellékes javítás:** mozgás nélkül (csökkentett mozgásnál és a sémarajzon) a járókerekek lapátjai egymáson feküdtek, ezért csak egy látszott. Most a saját szöghelyzetükben állnak, minden jelenetnél.
- **Készlet.** A tározók valódi vízállását nem közlik. A kép a két mért irányból számított mozgást mutatja, SZÁMÍTOTT jelöléssel, és csak ott, ahol legalább 24 egymást követő óra mindkét iránya ismert.
  A természetes hozzáfolyást nem látja; ezt a lap kiírja, és ha egy ország többet ad vissza, mint amennyit a felvett energia fedez, azt a megállapítás is kimondja.
- **Hiány.** A nem közölt irány „nincs közölve”, a hiányzó óra vonalkázott, egyik sem nulla. Nagy-Britannia nem közöl ide; az oldala ezt írja ki.
- **Géptípusok.** A gyártói és üzemeltetői oldalak a munkakörnyezetből nem érhetők el, ezért a négy példaerőmű géptípusát a kereső kivonatából vettük (docs/40). Ez gyengébb forrás, mint az eredeti lap.
- Megnézve: 1440, 390 és 320 px, sötét és világos téma, magyar és angol, demó adattal.
- **Az első valódi gyűjtés (2026-12-26 14:41 UTC) ellenőrizve:** 23 zóna adata megjött, hibás lekérés nincs, a teljes gyűjtés 6 percen belül lefutott. Az előjelek jók: a szivattyúzás az olcsó, a termelés a drága órákra esik.
  Nem közöl: Románia, Svédország, Ukrajna és három olasz zóna. Csak termelést közöl: Svájc, Szerbia, Szlovénia, Bulgária, Bosznia-Hercegovina.
- **Tanulság a valódi adatból:** Szlovákia, Belgium, Norvégia és az olasz zónák egy órára csak az egyik irányt közlik, azt, amerre a tározó dolgozik. Ez a közlés módja, nem kimaradt óra. A lap ezért nem vonalkázza,
  de nullának sem veszi: a másik irány „nincs közölve”, készletet ott nem számol. Ha közben volt adathiány (például Spanyolország, december 24.), a készlet mellett kiírja, mikortól számol.
- **Az átnézésben talált hibák, javítva:** 320 px-en a hivatkozott ország szakasza elcsúszott a fölötte betöltődő rajztól; az országoldal tározósora 390 px-en kilógott jobbra; a csak termelést közlő ország
  jelmagyarázata szivattyúzást is ígért. Mindháromra teszt van.
- **Javítás a feltöltés után:** ahol a gépen nincs meg az alapbetű, ott egy szélesebb lép a helyére. Ezzel az országoldal adatlistája 320 px-en és a tározóábra címe 390 px-en kilógott; mindkettő javítva.
- **Maradt:** a vezetett animációk feliratai mobilon 4–5 px-esek, minden technológiánál, régóta. Külön csomag javítja (E15a).
- Tesztek: `tests/test_gfphs.js`, `tests/test_gftarozo.js`, `tests/test_tarozo_browser.py` (újak), és a nyolcadik technológia a meglévő rajz-, animáció- és erőműoldal-tesztekben.

### E15a – Olvasható feliratok mobilon (2026-12-26)

**Terv:** a technológiai rajzok feliratai a kijelzőhöz igazodjanak, ne a rajzzal együtt zsugorodjanak; a közös motorban, hogy mind a nyolc technológiára egyszerre érvényes legyen.

- **Mérés előtte:** 390 px-en 4,3–4,9 px, 320 px-en 3,5–4 px, mind a nyolc technológiánál. **Utána:** legalább 10 px mindenhol; 1440 px-en semmi nem változik.
- Ami a nagyobb betűvel összeérne vagy kilógna, legfeljebb egy sornyit odébb kerül; ha úgy sem fér el, elmarad. Sorrend: a lépés kiemelt felirata az első, a kiegészítő az utolsó.
- A sémarajzon a feliratok a rajz fölé kerültek, így nem takarja el őket egy később rajzolt elem. A számmal kezdődő adatok (például 0,69 kV) ott elmaradnak, a vezetett nézetben megvannak.
- A kamera mozgása alatt a feliratok kis kijelzőn nem látszanak, a megérkezéskor jelennek meg.
- A szivattyús tározó jelenete eddig kisebb alapbetűvel készült, mint a többi; most azonos.
- A motor közös a forgó tömeg animációjával, ezért az is megkapta. Ott a választógomb mobilon rálógott a rajzra; most fölötte áll.
- Teszt: `tests/test_felirat_browser.py` (új): 8 technológia és a forgó tömeg, 390, 320 és 1440 px, a sémarajz, minden lépés, a csúszka két vége, elforgatott telefon.
### E05b – A tározógyűjtés élesítése (2026-12-26)

**Terv:** a jóváhagyott kapcsoló a `main`-re; utána a `main` vissza a gyűjtőágba, hogy a két ág gyűjtője azonos legyen.

- A tulajdonos jóváhagyta („Tározógyűjtés mehet”). A `main`-re csak a tározógyűjtés került, 22 zöld ellenőrzés után.
- A gyűjtés legvégén fut, legfeljebb 2 percig, és külön fájlba ír (`storage.json`). Ha elakad, a többi adat akkorra már kész, és az előző fájl marad.
- A gyűjtőág `collector.py`-ja és `test_storage.py`-ja mostantól szóról szóra a `main`-é. A tesztlistában kétszer szereplő sorból egy maradt.
- Az első valódi válasz ellenőrzése az E15 naplójában van.

### E16 – Sűrített levegős tározó (2026-12-26)

**Terv:**
1. Előbb a szakmai modell: a huntorfi erőmű közölt adataiból számolt példagép, tiszta függvényként, független teszttel és a közölt teljesítménnyel, idővel, gázfogyasztással összevetve.
2. Két változat ugyanazokkal a gépekkel: földgázzal (diabatikus) és hőtárolóval (adiabatikus).
3. Végigvezetett animáció kilenc lépésben; a csúszka egy példanap órája, abból következik az üzemmód, a nyomás és a készlet.
4. Térhatású metszet a két változattal és a két üzemmóddal; önálló technológiaoldal a hét elemmel, magyarul és angolul.

- **A koncepció kikötése teljesül:** a földgázos változatnál a lap nem ír egyetlen hatásfokot, és nem veti össze a szivattyús tározóval. 1 kWh-hoz 0,70 kWh villamos energia és 1,55 kWh földgáz kell; ezt két külön sáv mutatja.
  A hőtárolós változat csak villamos energiát vesz fel, ott a 69 %-os körhatásfok kiírható.
- **A modell a közölt adatokat visszaadja:** 321 MW, 3 óra, kb. 60 MW kompresszor. Levezetés és források: docs/40.
- **Gyengébb forrás:** a huntorfi leírásokat a munkakörnyezetből nem lehetett megnyitni, ezért a kereső kivonatából vettük. A turbina belépő hőmérsékletére a források eltérnek; a docs/40 leírja.
- A sűrített levegős tárolás adatát külön nem közlik, ezért a „mennyit termel most” helyén a hiány áll, nem nulla. A térképen egyetlen ilyen erőmű van, Huntorf.
- **Mellékes javítás:** a vezetett animációkban a forró közeg nyugvó áramlási jele nem halványodott el; most igen.
- Tesztek: `tests/test_gfcaes.js` (új), és a kilencedik technológia a meglévő rajz-, animáció-, felirat- és erőműoldal-tesztekben.

### E17 – Tengeri szél, rögzített és úszó (2026-12-26)

**Terv:**
1. Előbb a szakmai modell: a nyilvános IEA 15 MW-os referencia-turbina közölt táblázata, a kábelek és az úszótest dőlése tiszta függvényként, független teszttel.
2. Két változat ugyanazzal a géppel: cölöpön álló és lánccal horgonyzott, félig merülő úszó.
3. Végigvezetett animáció nyolc lépésben a széltől a partig; a csúszka a szélsebesség, abból következik a teljesítmény, a tolóerő, a dőlés és az áram.
4. Térhatású metszet a két alappal; önálló technológiaoldal a hét elemmel, magyarul és angolul.

- **A modell a közölt adatokat visszaadja:** a táblázat minden pontját, és a platform közölt lengésidejét (29,4 s a 29,5 s helyett). Levezetés és források: docs/40.
- Az úszó gép tartós dőlése legfeljebb 5,8°. A hullámok mozgatása nincs benne; a lapon „tartós szélben, számolt érték” áll.
- Az úszó a névleges szél közelében valamivel kevesebbet ad, mert a vezérlése levágja a csúcserőt. Ez a két változat között az egyetlen termelési különbség.
- A katalógus tizedik technológiája. A térképen a 100 MW-os és nagyobb tengeri szélparkok vannak; az úszó Hywind Tampen 100 MW alatti, ezért nincs köztük, és a jelenet szövege említi.
- **Mellékes javítás:** a technológiaoldal listája a most induló erőműre is azt írta, hogy „nem üzemel”; most a pontos állapot áll ott (üzembe helyezés alatt, tartalékban, tartósan nem termel).
- **Mellékes javítás:** telefonon a technológia-választó egy sorban, oldalra görgethető. A tizedik gombnál már akkorát nőtt, hogy betöltéskor lejjebb tolta az oldalt; ezt a teljesítményteszt fogta meg.
- **Maradt:** a gyűjtő a szárazföldi és a tengeri szelet együtt tárolja, ezért a „mennyit termel most” közös szám. A lap ezt kiírja.
- Tesztek: `tests/test_gfoffshore.js` (új), és a tizedik technológia a meglévő rajz-, animáció-, felirat- és erőműoldal-tesztekben.

### E18 – Egyenáramú átalakító és tenger alatti kábel (2026-12-26)

**Terv:**
1. Előbb a szakmai modell: a két átalakító és a kábel vesztesége, a megfordítás, a hullámalak és a váltakozó áramú kábel határa tiszta függvényként, független teszttel.
2. Két változat: modulos (VSC) és tirisztoros (LCC); a kábel mindkettőnél ugyanaz.
3. Végigvezetett animáció nyolc lépésben az egyik hálózattól a másikig; a csúszka az átvitt teljesítmény, előjellel.
4. Térhatású metszet: állomás, kábelpár a tengerfenéken, túlparti állomás; önálló technológiaoldal a hét elemmel, magyarul és angolul.
5. A „Hol van Európában?” itt vonalakat mutat, a „Mennyit visz most?” a mért határáramlást, de csak ott, ahol a határt kizárólag ilyen kábel keresztezi.

- 35 összeköttetés, együtt 32,8 GW. A lista feltétele és minden tétel a docs/40-ben van.
- A „Mennyit visz most?” 14 határt mutat. Ahol váltakozó áramú vezeték is van, ott a mérés nem választja szét a kettőt, ezért kimarad.
- A térkép (`gfplantmap.js`) mostantól vonalat is tud rajzolni két pont között; a pontok rajza nem változott.
- **Gyengébb forrás:** a tirisztoros állomás legkisebb teljesítményére nem találtunk forrást, ezért a 10 % példaérték; a lap is példaként írja.
- Tesztek: `tests/test_gfhvdc.js` (új), és a tizenegyedik technológia a meglévő rajz-, animáció-, felirat- és erőműoldal-tesztekben.

### E19 – Naphőerőmű sóolvadékos tárolóval (2026-12-26)

**Terv:**
1. Előbb a szakmai modell: a Nap állása, a derült égbolt közvetlen sugárzása, a tükörmező hője, a tároló és a turbina hőmérlege egy teljes napra, tiszta függvényként, független teszttel.
2. Két változat: parabolavályú (az Andasol közölt adataival) és torony (a Gemasolar közölt adataival).
3. Végigvezetett animáció nyolc lépésben a napfénytől az éjszakai termelésig; a csúszka a napszak.
4. Térhatású rajz a két tükörmezővel; önálló technológiaoldal a hét elemmel, magyarul és angolul.
5. A csomag másik fele, a napkövető és kétoldalas modul, a naperőmű oldalára kerül, külön PR-ben (E19a), mert az napelem, nem hőerőmű.

- **A modell a közölt éves termelést visszaadja:** a vályús erőműnél 195 GWh (a források 158–200 GWh-t írnak), a tornyosnál 106 GWh (80–110 GWh). Levezetés és források: docs/40.
- Az ENTSO-E a naphőerőművet a napelemekkel együtt közli, ezért a „Mennyit termel most?” szakasz kimondja, hogy külön adat nincs. Becslést nem írunk a helyére.
- A térképen a legalább 100 MW-os telephelyek vannak, mind Spanyolországban. A legtöbb erőmű 50 MW-os, ezért nem látszik; a lap ezt leírja.
- **Gyengébb forrás:** a tükrök optikai hatásfoka, a csövek hővesztesége és a tornyos turbina hatásfoka kerekített példaérték; ezeket az éves termelés igazolja, nem külön adat.
- Tesztek: `tests/test_gfcsp.js` (új), és a tizenkettedik technológia a meglévő rajz-, animáció-, felirat- és erőműoldal-tesztekben.

### E19a – Napkövető és kétoldalas napelem (2026-12-26)

**Terv:**
1. Előbb a szakmai modell: a tábla szöge a napszakkal, a visszabillenés alacsony napállásnál, a hátoldalra jutó fény; tiszta függvények, független teszttel.
2. Végigvezetett animáció hét lépésben a naperőmű oldalán, külön részben (`technologia.html?t=solar#napkoveto`); a csúszka a napszak, a váltó az évszak.
3. A naperőmű térhatású rajza két tartóval: rögzített és napkövető; a „Napszak” csúszka a napkövető táblákat is elfordítja.
4. Összevetés egy délre néző, rögzített erőművel, júniusban és decemberben.

- Nem lett önálló technológiaoldal: ugyanaz a modul és ugyanaz az inverter, csak a tartó és a hátlap más. A térkép és a mért termelés a naperőművekkel közös, mert az adatforrások nem választják szét őket.
- **A modell a közölt sávokban van:** a követés éves többlete 15,7 % (forrás: 15–25 %), a kétoldalas modulé füvön 4,1 % (forrás: 4–15 %).
- A lap azt is megmutatja, amikor a követő nem jobb: derült decemberi napon 18 %-kal kevesebbet ad, mert dél felé nem tud dőlni.
- **Gyengébb forrás:** a hátoldal háromnegyedes hatásfoka és a 60 fokos végállás példaérték, a lap is így írja. A napkövetők európai arányára csak egy másodlagos piaci jelentést találtunk, ezért nem írunk róla számot.
- Tesztek: `tests/test_gfsolartrack.js` (új), és a naperőmű a meglévő rajz-, animáció-, felirat- és erőműoldal-tesztekben.

### E20 – Kapcsolt termelés (2026-12-26)

**Terv:**
1. Előbb a szakmai modell: ellennyomású és gőzelvételes gőzturbina, gázmotor, azonos legnagyobb hőteljesítménnyel; tiszta függvények, független teszttel.
2. Végigvezetett animáció nyolc lépésben a tüzelőtől a házak fűtéséig; a csúszka a város hőigénye, a váltó a géptípus.
3. Térhatású rajz mindhárom géppel, közös hőtárolóval, távhővezetékkel és házakkal.
4. Országonkénti térkép a kapcsolt termelésről, az Eurostat éves adataiból.
5. A megtakarítás ugyanazzal a képlettel számol, mint a már meglévő kapcsolt számító.

- **A térkép itt országot mutat, nem erőművet.** Az erőműlista kapcsolt jelölése megbízhatatlan, hőt nem adó erőműveket is jelöl. Az Eurostat éves táblája hiteles, ezért ez az alap: 27 ország, 2024.
- **Új, kézzel futó építő:** `scripts/build_chp_eu.py` írja a `plants-chp.json` fájlt. Nem gyűjtő, a `data` ágat nem érinti; évente egyszer elég újra futtatni.
- Az Egyesült Királyság és Svájc kimarad, mert ebben a táblában nincs adatuk. Ez nincs nullának mutatva.
- A lap azt is megmutatja, amikor a kapcsolt erőmű nem takarékos: a gőzelvételes gép hőigény nélkül 59 %-kal több tüzelőt használ, mint a külön termelés.
- **Gyengébb forrás:** a gőzfolyamat hatásfokai és a gázmotor 45 + 45 %-a kerekített példaérték, a lap is így írja. A gázmotorok számát és a hőtárolót a kieli erőmű közölt adataihoz igazítottuk.
- Tesztek: `tests/test_gfchp_tour.js` és `tests/test_chp_eu.py` (új), és a tizenharmadik technológia a meglévő rajz-, animáció-, felirat- és erőműoldal-tesztekben.

### E21 – Szén- és lignitblokk (2026-12-26)

**Terv:**
1. Előbb a szakmai modell: kőszén- és lignitblokk két létező erőmű közölt adataihoz igazítva; tiszta függvények, független teszttel.
2. Végigvezetett animáció nyolc lépésben a szalagtól a szén-dioxidig; a csúszka a terhelés, a váltó a tüzelő.
3. Térhatású rajz mindkét tüzelővel: a lignitnél füstgázzal, a kőszénnél levegővel szárító malmok.
4. Európa-térkép a kőszén- és lignittüzelésű erőművekről együtt, a kettő külön összegével.
5. A nyílt ciklusú gázturbina külön csomag (E21a), mert önálló technológiaoldal.

- A 8. fejezet E21 csomagját kettévettem: itt a szén, az E21a-ban a nyílt ciklusú gázturbina készül el.
- **Egy technológiához több erőműtípus is tartozhat:** a térkép, a lista és a katalógus mostantól mindet számolja (`GFTech.ofTech`). Eddig csak az elsőt vette.
- 124 erőmű 22 országban, 96,3 GW: 71 kőszén- és 53 lignittüzelésű, köztük a Mátrai Erőmű.
- A szén-dioxid a német hivatali tényezőből és a közölt hatásfokból számolt érték (738 és 947 kg/MWh). A lapok más részén használt 820 g/kWh életciklus-érték, ezért nem egyezik vele; a docs/40 leírja a különbséget.
- **Gyengébb forrás:** a legkisebb terhelés, a füstgázveszteség és a kéntartalom kerekített példaérték; a hidegindítás ideje csak kivonatból ismert. A lap ezeket példaként vagy közelítésként írja.
- Tesztek: `tests/test_gfcoal_tour.js` (új), és a tizennegyedik technológia a meglévő rajz-, animáció-, felirat- és erőműoldal-tesztekben.

### E21a – Nyílt ciklusú gázturbina (2026-12-26)

**Terv:**
1. Előbb a szakmai modell: ipari gép (a litéri géptípus adataival) és repülőgép-hajtóműből készült gép; tiszta függvények, független teszttel.
2. Végigvezetett animáció kilenc lépésben a levegőszűrőtől az év készenléti napjaiig; a csúszka az indítástól eltelt idő, a váltó a géptípus.
3. Térhatású rajz mindkét géptípussal, a turbina felénk eső háza levágva.
4. Európa-térkép csak azokról az erőművekről, amelyekről forrásunk van, hogy nyílt ciklusúak.
5. Bejegyzés a katalógusba, a főoldalra és a tesztekbe, a források erőművenként a docs/40-ben.

- **Név szerinti lista:** az erőműlista típuskódja nem különbözteti meg ezt a gépfajtát, ezért a technológia 24 erőművet azonosító szerint vesz fel. Az Erőművek oldal kameraútja és a „Hogyan működik?” hivatkozás is ezt követi (`GFTech.ofPlant`).
- A lap kimondja, hogy a térkép nem teljes, és hogy a mostani termelésről nincs külön adat.
- **Javítás az erőműlistában:** Millbrook és Progress (299–299 MW) üzemelőként szerepelt, pedig az üzemeltető szerint az üzembe helyezésük késik. Öt erőmű gépies neve helyett az ismert neve szerepel (Biblis, Leipheim, Brestanica, Taylor's Lane, Castlelost).
- **Gyengébb forrás:** a gyártói és hatósági oldalakat csak keresőkivonatból láttuk; a levegőmennyiség, a veszteség és az indítás szakaszainak hossza kerekített példaérték, a lap is így írja.
- Tesztek: `tests/test_gfocgt_tour.js` (új), és a tizenötödik technológia a meglévő rajz-, animáció-, felirat- és erőműoldal-tesztekben.

### E22 – Tározós vízerőmű: Francis és Pelton (2026-12-26)

**Terv:**
1. Előbb a szakmai modell két létező gép közölt adataival: Svartisen (Francis, 350 MW, 585 m esés) és Bieudron (Pelton, 423 MW, 1883 m esés); tiszta függvény, független teszttel.
2. Végigvezetett animáció kilenc lépésben a tótól az egy kilowattórához kellő vízig; a csúszka a vízhozam, a váltó a turbinafajta.
3. Térhatású metszet: gát és tó, nyomócső, gépterem a hegyben; a Francis az alvíz alatt, a Pelton fölötte.
4. Európa-térkép a lista tározós erőműveivel, a tíz legnagyobbal; a hibás tételek javítása forrással.
5. Bejegyzés a katalógusba, a főoldalra és a tesztekbe; a számok levezetése a docs/40-ben.

- **Új technológiaoldal:** 293 tározós erőmű 23 országban, 71,2 GW. A folyami vízerőmű gombja mostantól „Folyami vízerőmű”, hogy a kettő ne keveredjen.
- **Önellenőrzés a közölt adatokkal:** a számolt sugársebesség (191,5 m/s) és a két fordulatszám egyezik a gyártó, illetve az egyetem közlésével; a fajlagos fordulat igazolja, hogy mindkét turbina a saját sávjában dolgozik.
- **Javítás az erőműlistában:** a Dnyipro (1539 MW) működőként szerepelt, pedig 2024 óta nem termel. A Vaskapu I. szerb fele tározós, a román fele átfolyós volt; most mindkettő átfolyós. Bieudron, Harsprånget és Alto Lindoso indulási éve javítva (1998, 1951, 1992).
- **Gyengébb forrás:** a részterhelési hatásfokgörbe kis vízerőművekre készült egyetemi táblázatból és kerekített pontokból áll; a lap „jellemző görbének” írja. A többi forrást keresőkivonatból olvastuk.
- A lista nem mondja meg, melyik erőműben milyen turbina van; a lap ezt kiírja.
- Tesztek: `tests/test_gfhydrores.js` (új), és a tizenhatodik technológia a meglévő rajz-, animáció-, felirat- és erőműoldal-tesztekben.

### E23 – Atomerőmű-család: EPR, forralóvizes, CANDU (2026-12-26)

**Terv:**
1. Előbb a szakmai modell három létező blokk közölt adataival: Olkiluoto 3 (EPR), Olkiluoto 1 (forralóvizes), Cernavodă 1 (CANDU); tiszta függvény, független teszttel.
2. Végigvezetett animáció kilenc lépésben a reaktortól a maradékhőig; a csúszka a reaktor hője, a váltó a reaktortípus.
3. Három térhatású metszet közös turbinacsarnokkal: négy hurok és olvadékcsapda; egy kör és kondenzációs medence; fekvő csatornák és átrakógépek.
4. Európa-térkép név szerint felvett erőművekkel, mert a lista a reaktor típusát nem jelöli; erőművenként a blokkok leírása.
5. Az Erőművek oldal a kiválasztott erőmű saját reaktortípusához vigyen; bejegyzés a katalógusba, a főoldalra és a tesztekbe.

- **Új technológiaoldal:** hét erőmű hat országban, 16,7 GW, a blokkok felsorolásával. A többi atomerőmű, köztük Paks, a nyomottvizes lapon marad.
- **Erőmű és rajz összekötve:** Forsmark kameraútja a forralóvizes rajzra fut ki, Cernavodăé a CANDU-ra; a „Hogyan működik?” hivatkozás is a megfelelő változattal nyílik (`?t=reactors&v=bwr`).
- **Önellenőrzés a közölt adatokkal:** a közölt gőzmennyiség gőztáblával számolva mindhárom gépnél 1 %-on belül adja a közölt hőt; a számolt évi uránszükséglet egyezik az üzemeltető adatával.
- **Javítás a paksi lapon:** a maradékhő egy óra után 1,5 %, egy nap után 0,4 % (eddig 1 % és 0,5 % volt), hogy a két lap ugyanazokat a közölt arányokat mutassa.
- **Gyengébb forrás:** az üzemeltetői és hatósági oldalakat keresőkivonatból láttuk. A zónák elrendezése és az éves átrakási ábra elvi, a lap így is írja.
- Tesztek: `tests/test_gfreactors.js` (új), és a tizenhetedik technológia a meglévő rajz-, animáció-, felirat- és erőműoldal-tesztekben.

### E26 – Európai elemzések, A1–A4 (2026-12-26)

Az E24 és az E25 tulajdonosi jóváhagyásra vár (névadatok, példahálózat), ezért a következő független csomag ez.

**Terv:**
1. Előbb az élő adat: melyik kérdésre lehet most hitelesen válaszolni, és hol hibás a forrás.
2. Számoló rész tiszta függvényekkel, kézzel felírt kis világon tesztelve, a mintafájlon külön úton is újraszámolva.
3. Egy közös nézet a négy kérdésre: egymondatos válasz, országonként egy sor, alatta időszak, lefedettség, számítás, táblázat.
4. Magyarország mindig látszik; telefonon rövid lista, gombbal a teljes.
5. Bejegyzés az Elemzések oldalra, a tesztlistára és a dokumentációba.

- **Négy kérdés az Elemzések oldal tetején**, magyarul és angolul: szivattyús tározók, naphullám, importfüggőség, esti rámpa. A számítás leírása: [41-europai-elemzesek.md](41-europai-elemzesek.md).
- **Hibás forrásadat kiszűrve:** Ausztria egy órára 60 061 MW szivattyúzást közölt. Ez a tározós oldal ábráját is elrontotta volna, ezért a szűrő a közös modellben van. Az A3 csak azokat a napokat veszi be, amelyeken a termelés, az import és a fogyasztás összeillik.
- **Független próba:** a mért naptermelés közepe mind a 19 országban 20 percen belül egyezik a számított deleléssel.
- **Hiányzik:** az A3 évek közti változása, mert az Eurostat-gyűjtés jóváhagyásra vár (2. döntés).
- **Lenyíló kérdések:** zárva is látszik a kérdés és az egymondatos válasz. A négy nyitott ábrával az oldal 9 képernyőnél hosszabb lett volna a megengedett 8 helyett. Az öt idősoros előnézet széles képernyőn három oszlopban van.
- Tesztek: `tests/test_gfeuan.js` és `tests/test_euan_browser.py` (új). A böngészőteszt egy valódi hibát is fogott: a jelölővonal eltakarta az óra értékét a mutató elől.

### E27, első rész – Európai elemzések, A6–A8 (2026-12-26)

Az A5 és az átalakulás filmje (L6) az Eurostat-gyűjtésre vár. Az A6–A8 a már gyűjtött adatból is megválaszolható, ezért külön rész.

**Terv:**
1. Külön Python-számítással előbb a számok az élő adatból, hogy legyen mihez hasonlítani.
2. A három számítás tiszta függvényekkel, külön fájlban (`gfeuan2.js`), a közös nézet bővítésével.
3. Tesztek kézzel felírt világon, a mintafájlon külön úton újraszámolva, magyar és angol szöveggel.
4. A forgó tömeg sok kis fájlja csak akkor töltődjön, amikor a látogató odaér.
5. Képek 1440, 390, 320 px-en, dokumentáció, tesztlista.

- **Három új kérdés**, így már hét van az Elemzések oldalon: árak együttmozgása a magyar árral, a termelés CO₂-intenzitása, forgó tömeg. A számítás és a források: [41-europai-elemzesek.md](41-europai-elemzesek.md).
- **A forgó tömeg és a CO₂-intenzitás becslés**, a lap ki is írja, a forgó tömegnél bizonytalansági sávval.
- **Hiányos termelés kiszűrve:** Hollandia és Észak-Macedónia közölt termelése és importja a fogyasztás 85 %-át sem éri el, ezért ott az összetétel sem igaz.
- **Lelet az élő archívumban:** a 2024-es hónapokból a legtöbb zónánál hiányzik a magyar árral számolt korreláció, pedig az óránkénti árak megvannak. A lap hiányként mutatja. A pótlás az élő archívumot érinti, ezért döntésre vár (5. döntés).
- **Az E23 javítása:** az Erőművek oldal a két új kártyával 6,2 képernyő lett a 6 helyett, ezt a PR ellenőrzése fogta meg. Széles képernyőn öt oszlop van, így 5,9.
- Tesztek: `tests/test_gfeuan2.js` (új, 71 ellenőrzés), `tests/test_euan_browser.py` bővítve (209 ellenőrzés).

### E28a – Hulladékhasznosító mű (2026-12-26)

A 4. hullám kisebb technológiái egyenként készülnek. Előre azok kerülnek, amelyekhez már van erőmű a térképen, de még nincs rajz.

**Terv:**
1. Források: a budapesti mű jelentései, az európai szövetség és az uniós szabály adatai.
2. Energia- és tömegmérleg tiszta függvénnyel, előbb a teszttel; a gőz munkája külön, gőztáblázatból ellenőrizve.
3. Végigvezetett animáció a bunkertől a salakig, a távhőigényt állító csúszkával.
4. Térhatású rajz a közös készletből, technológiaoldal, katalógus, „a nap technológiája”.
5. Képek 1440, 390, 320 px-en, dokumentáció, tesztlista.

- **Kilenc lépés**, magyarul és angolul: bunker, rostély, kazán, turbina és távhő, hasznosítás, füstgáztisztítás, salak, szén-dioxid.
- **A fő tanulság számmal:** távhővel a tűz hőjének 62 %-a hasznosul, nélküle 22 %-a. Számolt értékek, a lap is így írja.
- **Javítás az erőműlistában:** az Edmonton Ecopark 125 MW-jából csak 55 MW működik, ezért kikerült a 100 MW fölötti művek közül.
- **Két régi hiba javítva:** telefonon a csúszka vége kilóghatott a keretéből, és a főoldal hossza a „nap technológiája” szövegétől függött; egy napon túllépte volna a határt.
- **Nyitott pont:** a stuttgarti telep hulladékos részének külön teljesítménye.
- A forrásokat csak keresési kivonatból tudtuk olvasni; ez a [40-es dokumentumban](40-technologia-adatok.md) is benne van.
- Teszt: `tests/test_gfwte_tour.js` (új, 223 ellenőrzés), a közös rajz-, animáció- és oldaltesztek bővítve.

### E29 – Külön angol oldalcímek (2026-12-26)

**Terv:**
1. A magyar címek nem változnak; az angol lapok az `/en/` mappába kerülnek, ugyanazzal a fájlnévvel.
2. Az építő az angol lapot is elkészíti, már angol szöveggel; hiányzó fordításnál megáll.
3. A nyelvváltó gomb helyben vált, és a címet is átírja; a régi `?lang=en` hivatkozások élnek tovább.
4. Saját cím, leírás és `hreflang` a keresőknek, mindkét nyelv a sitemapban.
5. Teszt: az angol címen megnyitott és a magyarról átváltott lap szóról szóra ugyanazt mutatja, visszafelé is.

- **Tizenegy angol cím:** például `/en/piac.html`. A lap már angolul érkezik, a kereső és a JavaScript nélküli olvasó is angolt lát.
- **Az oldalcímek közti út:** az angol lapokról a menü az angol lapokra visz; az önálló elemzések és a módszertan angolul nyílnak meg.
- **A teszt régi hibákat is talált, ezek javítva:** nyelvváltás után több régi dobozban magyar maradt a tizedesvessző és a dátum
  (Magyarország, Országok, Erőművek, Elemzések, Tudásbázis); betöltés közbeni váltásnál a Stabilitás lapon kétszer jelentek meg a
  hónapgombok; néhány felirat magyarul maradt.
- **Az előnézetben is működik** (`/uj/en/`): az adat ott is a főoldalról jön.
- **Nyitott pont:** az önálló elemzéseknek és a módszertannak nincs külön angol címe ([31](31-keresobeallitas.md)).
- Teszt: `tests/test_angol_cimek.py` (új, offline), `tests/test_angol_browser.py` (új, böngészős), és az oldal-, sitemap- és build-sor tesztek bővítve.

### E30 – Teljes ellenőrzés (2026-12-26)

**Terv:**
1. Nyelv: az angol lapokon minden fül, lenyíló rész és gomb végignyomva; ami magyar maradt, lefordítva; a teszt ezt ezután mindig megnézi.
2. Akadálymentesség: gépi vizsgálat (axe-core, WCAG 2.1 A és AA) mind a 11 lapon, világos és sötét, 1440 és 390 px; Tab-végighaladás.
3. Mobil: vízszintes túlcsordulás, felirat-méret, oldalhossz a meglévő tesztekkel.
4. Safari: a GitHubon a Safari motorja (WebKit) is megnyitja mind a 11 lapot mindkét nyelven.
5. Sebesség: a lassított mobilos mérés minden lapra.
6. Jogok: minden felhasznált forrás szerepel-e a Módszertan listájában és a láblécben.

**Mit talált, és mi lett vele:**

| Terület | Talált hiba | Javítás |
|---|---|---|
| Nyelv | öt lépés szövege a Tudásbázisban, húsz felirat a Magyarország és a Piac lap más országra, órára vagy napra állított nézetében magyar maradt | lefordítva; a „részben magyar” figyelmeztetés lekerült |
| Akadálymentesség | halvány szövegek (kontraszt 2,6–4,5), nem görgethető táblázatok billentyűzettel, hibás listaszerkezet, gombok hangos nevéből hiányzó látható felirat | javítva |
| Billentyűzet | a hazai erőműtérkép több mint száz Tab-megállót adott | egy megálló, belül a nyilak léptetnek |
| Sebesség | a Stabilitás és a Technológia lap asztali nézetben, az angol Magyarország lap táblagépen betöltéskor ugrott (0,28–0,62; a határ 0,1) | a később érkező részek helye előre foglalt, az angol fordító a modulok előtt indul; most mindenhol 0,1 alatt, és a teszt ezt asztali és angol nézetben is kötelezően méri |
| Jogok | a Módszertan forráslistájából hiányzott a powerplantmatching, a PyPSA-Eur és az Eurostat kapcsolt termelési adata | pótolva, a láblécben is |

- **Mért sebesség** (lassított telefon és hálózat): a főoldal 1,4 másodperc alatt jelenik meg, a leglassabb lap 2,6 alatt; a határ 4.
- **Ami nem hiba:** az axe a logó hivatkozására jelez, mert a két soros felirat közé nem lát szóközt; a hangos neve helyes.
- **Ami nincs vizsgálva:** valódi iPhone és valódi képernyőolvasó. A WebKit a Safari motorja, de nem maga a telefon.
- **Gyorsabb tesztsor:** a leghosszabb GitHub-munka két részben, párhuzamosan fut (`scripts/run_tests.sh --browser pages` és `rest`).
- Teszt: `tests/browser_safari.py` (új), `tests/test_angol_browser.py`, `tests/browser_map_interaction.py` és `tests/test_suite_manifest.py` bővítve.

### E28b – Árapály-erőmű (2026-12-27)

**Terv:**
1. Források: a La Rance közölt adatai (24 gép, 240 MW, medence, árapály), az éves termelés.
2. A dagály és apály egy teljes köre tiszta függvénnyel, előbb a teszttel: a tenger és a medence szintje, vízhozam, teljesítmény.
3. Végigvezetett animáció, a csúszka a dagály óta eltelt idő; élő szintgörbe a rajz mellett.
4. Térhatású rajz, technológiaoldal, katalógus.
5. Képek 1440, 390, 320 px-en, dokumentáció, tesztlista.

- **Kilenc lépés**, magyarul és angolul: feltöltés, várakozás, termelés, a vízbe épített gép, kétirányú üzem, a napi kör, a Hold szerepe, miért ritka.
- **A fő tanulság számmal:** egy dagályra nagyjából 3,5 óra termelés jut, évente a teljesítmény negyede. Számolt érték, a közölt éves 500 GWh-val egyezik.
- **Mennyit termel most?** Külön adat nincs, mert az árapály az „egyéb” csoportban van. A lap ezt kiírja: hiányzó adat, nem nulla.
- **Ha a gép áll, a szöveg is kimondja**; a böngészős teszt ezt ellenőrzi.
- Teszt: `tests/test_gftidal_tour.js` (új, 153 ellenőrzés), a közös rajz-, animáció- és oldaltesztek bővítve.

### E28c – Geotermikus erőmű (2026-12-27)

**Terv:**
1. Források: a turai erőmű és a tervezett bővítés iratai, a toszkánai Valle Secolo, az európai összesítés.
2. Hőmérleg tiszta függvénnyel, előbb a teszttel; a toszkánai gép külön, gőztáblázatból ellenőrizve.
3. Végigvezetett animáció, a csúszka a kút mélysége; összehasonlítás: Tura, Magyarország, a világ átlaga.
4. Térhatású rajz a két kúttal és az üvegházzal, technológiaoldal, katalógus.
5. Képek 1440, 390, 320 px-en, dokumentáció, tesztlista.

- **Kilenc lépés**, magyarul és angolul: melegedés a mélységgel, két kút, hőcserélő, turbina és hűtő, mire megy el a hő, üvegház, a toszkánai gőzös erőmű, miért kevés.
- **A fő tanulság számmal:** Turán a víz hőjének nagyjából a tizedéből lesz villamos energia, a többi fűtésre jó. Közölt teljesítményből és vízhozamból számolva.
- **Térkép:** ha csak pár erőmű látszik, a pontjaik nagyobbak, így az egy-két erőműves technológiáknál is jól látszik a hely.
- **Mennyit termel most?** Külön adat nincs, mert a geotermikus termelés az „egyéb” csoportban van. Hiányzó adat, nem nulla.
- **Nyitott pont:** a turai hűtés pontos módját nem találtuk meg, ezért a rajzon csak „hűtő” áll.
- A forrásokat csak keresési kivonatból tudtuk olvasni; ez a [40-es dokumentumban](40-technologia-adatok.md) is benne van.
- Teszt: `tests/test_gfgeo_tour.js` (új, 262 ellenőrzés), a közös rajz-, animáció- és oldaltesztek bővítve.

### E28d – Biomassza-erőmű és biogáz (2026-12-27)

**Terv:**
1. Források: a pécsi és a szarvasi üzem közölt adatai, a lengyel Połaniec, német biogáz-irányszámok, Eurostat 2025.
2. A nedves fa fűtőértéke és hőmérlege tiszta függvénnyel, teszttel.
3. Végigvezetett animáció, a csúszka a fa nedvessége; külön lépés a szén-dioxidról és a biogázról.
4. Térhatású rajz fateleppel, homokágyas tűztérrel, távhővel és biogázüzemmel; technológiaoldal, katalógus.
5. Képek 1440, 390, 320 px-en, dokumentáció, tesztlista.

- **Kilenc lépés**, magyarul és angolul: fatelep, nedvesség, homokágy, turbina, távhő, szén-dioxid, biogáz, mire jó.
- **A fő tanulság számmal:** a pécsi blokk teljes erővel óránként nagyjából 60 tonna fát éget, naponta kb. 60 kamionnyit. 55 %-os nedvességnél már 89 tonna kellene, és ennek több mint a fele víz.
- **A szén-dioxidról nyíltan:** a kéményen egységnyi hőre a fa is annyit ad, mint a szén; a mérleg csak új erdővel, évtizedek alatt jön ki.
- **Térkép:** 37 európai biomassza-erőmű és az összes hazai kapott rajzot; eddig a „még nincs animált rajz” listában voltak.
- **Javítás menet közben:** a feliratok tesztje az árapály-erőmű sémarajzán túl kevés feliratot, a geotermikus rajzon nagy kijelzőn is elmozduló feliratokat talált; mindkettő a saját csomagjában javítva.
- A legtöbb forrást csak keresési kivonatból tudtuk olvasni; ez a [40-es dokumentumban](40-technologia-adatok.md) is benne van.
- Teszt: `tests/test_gfbio_tour.js` (új, 186 ellenőrzés), a közös rajz-, animáció- és oldaltesztek bővítve.
- A sok új kártyától az Erőművek oldal hosszabb lett a hat képernyős határnál (6,1). A katalógus ezért négy polcra oszlik (nap, szél, víz; atom és hő; tárolás; hálózat), és egyszerre egy látszik: az oldal 5,2 képernyő. Teszt őrzi, hogy minden technológia pontosan egy polcon álljon.

### E28e – Rövid adatlapok: egyéb gáztüzelés, olaj, olajpala (2026-12-27)

**Terv:** a koncepció szerint ezekhez rövid adatlap kell, külön nagy animáció nélkül. Forrás az Eurostat és az IPCC, a három lap a katalógus alá kerül, és az érintett erőművek adatai odavezetnek.

- Három adatlap, két rövid bekezdéssel, három számmal és forráslistával, magyarul és angolul.
- Eddig a térkép 172 erőművénél csak annyi állt, hogy „még nincs animált rajz”; most mindegyik a saját leírására vezet.
- A teszt ezután megköveteli, hogy a lista minden erőműtípusának legyen rajza vagy rövid adatlapja.

### E28f – Hidrogénlánc: elektrolizáló, sókaverna, gázturbina (2026-12-27)

**Terv:** a teljes lánc egy rajzon, a koncepció 10. fejezetének számaival (52 kWh/kg, 33,33 kWh/kg, 55 %), a veszteségek kiemelésével. A csúszka a fölösleges teljesítmény. Előbb a mérleg és a tesztje, aztán a rajzok.

- Kilenc lépés: az egész, vízbontás egy cellában, az elektrolizáló, a sókaverna, a gázturbina, mennyi marad 100 kWh-ból, miért kell nagy üreg, mire használják a gyárak, mire jó a hálózatnak.
- A lap kimondja, hogy ilyen teljes lánc nagyban még nem működik Európában, és hogy a hatásfokban nincs benne a sűrítés.
- Nincs térkép, mert a listán nincs ilyen erőmű; a termelésnél a hiányzó adat ki van írva.
- A katalógusban 22 technológia van.

### E28g – Szinkronkompenzátor és STATCOM (2026-12-27)

**Terv:** a két készülék egy rajzon, mert ugyanazt a feladatot végzik kétféleképpen. A csúszka a hálózat feszültsége, ebből számolódik a meddő teljesítmény. Előbb a számítás és a tesztje, aztán a rajzok.

- Kilenc lépés: az egész, miért kalandozik el a feszültség, a forgó gép, a lendkerék, a STATCOM, a két hullám, mit ér a forgó tömeg, összevetés, mire jó.
- Közölt adatok: Moneypoint (4000 MWs), Kusenhorst (±300 Mvar), Opladen (hálózatképző STATCOM).
- Nem erőmű, ezért nincs térképe és termelési adata. A katalógusban 23 technológia van.

### E28h – Fázistoló transzformátor (2026-12-27)

**Terv:** egy rövid és egy hosszú vezeték ugyanazon két pont között. A csúszka az elfordítás szöge, ebből számolódik a két út terhelése. Előbb a számítás és a tesztje, aztán a rajzok.

- Kilenc lépés: az egész, két út, a hullám késése, honnan jön az elfordítás, a fokozatkapcsoló, a készülék, a szomszéd országokon átfutó kerülő teljesítmény, mit nem tud, mire jó.
- Közölt adatok: a német TenneT készülékei (1420 MVA, ±24°, 940 t), a helyszínek az ENTSO-E adatlapjáról.
- Nem erőmű, ezért nincs térképe és termelési adata. A katalógusban 24 technológia van.

### E28i – Gázhűtésű reaktor, AGR (2026-12-27)

**Terv:** a négy még működő brit gázhűtésű erőmű eddig a nyomottvizes rajzot kapta, ez hiba. Saját lap kell nekik. A csúszka a hőteljesítmény. Előbb a számítás és a tesztje, aztán a rajzok.

- Kilenc lépés: az egész, a gáz útja, a grafit, a betontartály, a turbina, a hőmérsékletek, a mérleg, az öregedés, mi lett belőle.
- Közölt adatok a Torness 2-ről; a négy erőmű a térképen is erre a lapra mutat, a Sizewell B marad a nyomottvizesnél.
- A katalógusban 25 technológia van.

### E28j – Folyékonylevegős tároló (2026-12-27)

**Terv:** új tárolófajta a katalógusban, az épülő carringtoni telep méretével. A csúszka egy példanap órája, mint a sűrített levegőnél. Előbb a számítás és a tesztje, aztán a rajzok.

- Kilenc lépés: az egész, a hűtés, a térfogat, a tartály, a kisütés, a hő- és hidegtároló, a körforgás, a hatásfok, hol tart ma.
- A lap kimondja, hogy nagy telep még nem működik, és hogy az 50–60 % becsült érték.
- A katalógusban 26 technológia van.

### E28k – Lendkerekes tároló (2026-12-27)

**Terv:** másodpercekre való tároló, egy holland gyártó közölt méretével. A csúszka a fordulatszám. Előbb a számítás és a tesztje, aztán a rajzok.

- Kilenc lépés: az egész, a korong, a négyzetes szabály, a légüres ház, a villamos gép, nehéz vagy gyors, mire jó, mire nem jó, hol tart ma.
- A gyártói közlés (92 %, egymillió töltés) külön jelölve van, mert nem független mérés.
- Közben kiderült, hogy a folyékonylevegős lap két forráskódja ütközött két régebbivel; az E28j-ben javítva, és teszt őrzi, hogy minden kód egyedi legyen.
- A katalógusban 27 technológia van.

### E28l – Hőtároló kőtorony (2026-12-27)

**Terv:** a koncepció „Hőtárolás (homok, víz, sóolvadék)” sora, finn példával. A csúszka a töltöttség. Előbb a számítás és a tesztje, aztán a rajzok.

- Kilenc lépés: az egész, a töltés, miért kő, a méret, a fűtés, mikor tölt, kő, só vagy víz, mire nem jó, hol tart ma.
- A lap kimondja, hogy ez hőt ad vissza, nem villamos energiát, és hogy köbméterenként nem tárol többet, mint a meleg víz.
- A katalógusban 28 technológia van.

### E28m – Folyadékáramos akkumulátor (2026-12-27)

**Terv:** a koncepció „folyadékáramos akkumulátor: külön méretezhető teljesítmény és energia” sora. A csúszka a töltöttség; a két folyadék színe ezzel együtt változik. Előbb a számítás és a tesztje, aztán a rajzok.

- Kilenc lépés: az egész, a folyadék színe, egy cella, a köteg, a szivattyúk, a méret, előny és hátrány, a legnagyobbak, mikor éri meg.
- Külön panel mutatja, hogy a cellaköteg adja a teljesítményt, a tartály pedig az időt.
- A katalógusban 29 technológia van.

### E28n – Kis moduláris reaktor, SMR (2026-12-27)

**Terv:** a koncepció „SMR, tervezett jelöléssel” sora. Példa a BWRX–300, mert ez épül elsőként, és Magyarország is erről írt alá szándéknyilatkozatot. A csúszka a teljesítmény; nullánál a magától működő hűtés látszik. Előbb a számítás és a tesztje, aztán a rajzok.

- Kilenc lépés: az egész, a reaktor, a gőz útja, az akna, hűtés leállás után, a maradék hő, a méret, az ára, hol tart ma.
- A „tervezett” jelölés a katalógus kártyáján, a számoknál, a bevezetőben, a típuslistában és a rajz alatt is ott van; teszt őrzi.
- A katalógusban 30 technológia van.

### E28o – Szén-dioxid-leválasztás és -tárolás, CCS (2026-12-27)

**Terv:** a koncepció „CCS, fejlesztés alatt jelöléssel: leválasztás, sűrítés, tárolás, energiaigény” sora. Példa egy 800 MW-os gázerőmű; a csúszka a leválasztott hányad. Nullánál minden a kéményen megy ki, így az energiaigény és a haszon egyszerre látszik. Előbb a számítás és a tesztje, aztán a rajzok.

- Kilenc lépés: az egész, elnyelőtorony, kihajtótorony, sűrítő, leválasztás nélkül, a tároló, az ára, mit ér, hol tart ma.
- A lap kimondja a korlátait is: a gáz útján elszökő metán nincs a számban, és a világ leválasztói a kibocsátás 0,2 %-át tudják befogni.
- A katalógusban 31 technológia van.

### E28p – Úszó naperőmű és agrár-napelem (2026-12-27)

**Terv:** a koncepció „hűtés, kettős területhasználat” sora. Egy lap, két fele: balra a víztározó, jobbra a szántóföld. A közös csúszka a lefedettség: ettől függ a villamos energia, a termés és a megmaradó víz. Előbb a számítás és a tesztje, aztán a rajzok.

- Kilenc lépés: az egész, az úszó naperőmű, víz és napelem, az agrár-napelem, kié legyen a fény, mit ér együtt, vízerőmű mellett, mennyi lehetne, hol tart ma.
- A számolt területhaszon (159 %) a 2017-es mérést (160 %) adja vissza; ezt teszt őrzi.
- A lap kimondja, hogy nagyobb magyar telepről nem találtunk adatot.
- A katalógusban 32 technológia van.

### E28q – Hálózatkövető és hálózatképző inverter (2026-12-27)

**Terv:** a koncepció „viselkedés hálózati zavarnál” sora, a technológiák listájának utolsó eleme. Egy rajzon a kétféle inverter: balra a követő napelemmel, jobbra a hálózatképző akkumulátorral, középen a hálózat. A csúszka a hálózat ereje, nullánál a hálózat kiesett. Előbb a számítás és a tesztje, aztán a rajzok.

- Kilenc lépés: a két szerep, a követő, a hálózatképző, ütemugrás, gyengülő hálózat, válaszidők, zárlat, Írország korlátja, hol tart ma.
- A követő számolt határa (2-szeres hálózat) egybeesik a szabvány „nagyon gyenge” határával; ezt teszt őrzi.
- Az uniós szabályról csak annyit ír a lap, hogy 2026 nyarán tervezet volt.
- A katalógusban 33 technológia van; a koncepció E28-as listája ezzel elfogyott.

### E31 – Karbantartás (2026-12-27)

**Terv:** a koncepció szerint, ha a munkasor elfogyott, ez a négy dolog jön: az ábrák mobilos feliratai, az angol szövegek, a tesztlefedettség és az elavult leírások. Előbb mérés minden oldalon, aztán javítás, végül teszt, hogy ne romolhasson vissza.

- **Feliratok:** 390 px-en öt ábra felirata volt 11 px alatt (a legkisebb 3,9 px). Az időjárás és a gáztárolók idősora most a tényleges szélességre készül; az ártérkép és az áramlástérkép betűi nagyobbak, és az országkódot nem takarja nyíl. A technológiai rajzok legkisebb betűje 10-ről 11 px-re nőtt.
- **Frekvencia-ábra:** 900 px alatt külön, telefonra tervezett rajz mutatja ugyanazt a hét lépést. A görbe a már megrajzolt részt megtartja; eddig az utolsó lépésnél eltűnt. A széles rajzon három egymásra csúszó felirat a helyére került.
- **Hiány nem nulla:** a közös diagramok felugró összegsora eddig 0-t írt arra az órára, amelyikre semmilyen adat nem volt. Most „nincs adat”; ha csak egy rész hiányzik, a felirat „Közölt összeg”. Üres időszakra az oszlop- és területdiagram is szöveget ad, nem üres tengelyt.
- **Angol szövegek:** 5386 különböző szó helyesírás-ellenőrzése; Törökország neve mindenhol „Türkiye”, a felugró ablakok összegsora is lefordítva.
- **Leírások:** `AGENTS.md`, a két `README.md`, a régi haladási fájlok és a 33-as leírás 6.7 pontja a mostani állapotot írja le. Az `AGENTS.md`-ben teendőlista van új technológia felvételéhez.
- **Három új teszt:** `test_abrafelirat_browser.py` (minden oldal feliratai), `test_gfchart_browser.py` (közös diagramok), `test_haladas.py` (e napló rendje).
- **Nyitva:** a `gfblock.js` és a `gfiso-ccgt-flow.js` fájlt már egyik oldal sem használja; törlésük a tulajdonosra vár.
**Közös hiba és javítás (minden vezetett rajzra):** a lapátok forgás közben élükre fordulnak, vagyis a nagyításuk átmegy a nullán. Állandó vonalvastagsággal
(`vector-effect: non-scaling-stroke`) a böngésző ilyenkor végtelen nagy területtel számol. Az SMR rajzán a hatodik lapát épp élén állva indult, ezért az első kattintás
10–30 másodpercre megakadt. A forgó elemek vonala most a kamerához igazított, rendes vastagságot kap; ugyanaz a kattintás 0,0 másodperc. A `browser_gftour.py` minden
rajznál ellenőrzi, hogy forgó elemen ne maradjon ilyen vonal.

- Nyelvi teszt (`tests/lang_audit.py`): lassú gépen nem várta meg az egymásba ágyazott modulokat, ezért egyszer hibásan jelzett (az E28o ellenőrzésén). Most addig ismétli a betöltést, amíg új modul már nem jön.

### E32 – A magyar rendszer mozgó rajza újra látható (2026-12-27)

**Ok:** a tulajdonos jelezte, hogy a kezdőlapról eltűntek animációk, pedig a megállapodás szerint minden marad. Az élő panoráma (forgó szélkerekek, napelemek, gáz- és atomerőmű,
távvezeték) az E11-ben a Magyarország oldal „Egy nap mozgásban” füle mögé került, a kezdőlapról pedig hiányzott.

- **Kezdőlap:** új „Magyarország most” sáv a térkép alatt, ugyanazzal a rajzzal. A számai a már betöltött `engineer.json`-ból jönnek, új adatkérés nincs; a két modul csak a sáv közelében töltődik be.
- **Magyarország oldal:** a panoráma visszakerült a fejlécbe, ahogy a régi kezdőlapon volt.
- **Teszt:** a `test_fooldal_browser.py` és a `test_spa.py` ellenőrzi, hogy a rajz látszik és mozog. A `browser_gridflow.py`-ban a Rendszerkép kezdetének határa a rajzzal együtt érvényes régi érték (960 px) lett az E11-es 800 helyett. A `test_spa.py` korábbi elvárása (a panoráma ne legyen a fejlécben) a tulajdonos kérésére megfordult.
- **Tanulság:** ami a régi oldalon elsőre látszott, azt fül mögé tenni csak külön jelzéssel szabad.

### E33 – Az erőművek mozgó rajzai elsőre láthatóan (2026-12-27)

**Ok:** a tulajdonos jelezte, hogy a villamos erőművek rajzai is kikerültek. Törölve nem voltak: az Erőművek oldalon a második, rejtett fülön, illetve a Technológia oldalon álltak. A régi kezdőlapon viszont kattintás nélkül látszottak.

- **Kezdőlap:** új „Erőművek működés közben” sáv. Tíz erőműtípus végigvezetett, mozgó rajza közül lehet választani (atom, gáz, szél, nap, víz, szén, biomassza, geotermikus, akkumulátor, szivattyús tározó). A rajz a technológia oldalé (`gftour.js`), egyszerre egy látszik, és csak a kiválasztott töltődik be, akkor is csak a sáv közelében.
- **Erőművek oldal:** a „Működés közben” lett az első fül, a paksi rajz kattintás nélkül látszik és mozog. A „Térkép és lista” a második; egy erőmű kiválasztásakor (térkép, keresés, `?p=`) magától ez nyílik ki. Az oldal hossza a 6 képernyős határon belül van.
- **Piac oldal:** új „Egy nap mozgásban: Magyarország” szakasz, benne a mozgó napi ábra és az olcsó órák, fül nélkül. A Magyarország oldalon mindkettő megmaradt a saját fülén; ott a 8 képernyős határ miatt nem fér ki nyitva.
- **Betöltés:** a rajzok szkriptjei nem kerültek a kezdőlap alapterhelésébe; a kezdőlap 1052 KB szkriptet tölt (a teljes kód 24 %-a), kevesebbet, mint az E32 után.
- **Telefon:** a működő rajz 1100 képpont széles, oldalra görgethető, így a legkisebb felirata is 11 képpontos.
- **Tesztek:** a `test_fooldal_browser.py` és a `test_spa.py` ellenőrzi, hogy ezek az ábrák kattintás nélkül látszanak és mozognak. A `browser_gridflow.py` egy lépése az oldal tetején lévő álló rajzot figyelte a működő helyett; ez javítva.

### E34 – Négy erőművi rajz angolul (2026-12-27)

**Ok:** az E33 ellenőrzésén derült ki, hogy az angol nézetben négy működő rajz (lignittüzelésű blokk, gázturbina, geotermikus, biomassza és biogáz) szövege magyar maradt. A hiány a régi oldalról jött: a szótár és a tesztje csak hat rajzot ismert.

- **Szótár:** 488 új angol szöveg a `gfplant-en.js`-ben (feliratok, adatlapok, feltevések, képletek).
- **Teszt:** a `test_gfplant_en.js` mind a tíz rajzot ellenőrzi, a rövidítéseket is.
- **Javítás:** a geotermikus hőmérleg leírása zöld sávot írt, a rajzon a villamos rész borostyánsárga; a szöveg most a rajzot követi.

### E35 – Villamos egyvonalas rajz minden erőműnél, gombnyomás nélkül (2026-12-27)

**Ok:** a tulajdonos jelezte, hogy az erőműveknél a villamos rajzokat hiányolja. A gázerőmű, az atomerőmű és a Kelenföldi Erőmű villamos rajza megvolt, de a működési rajz egyik nézetváltó gombja mögött; a többi típushoz a régi oldalon sem készült.

- **Erőművek oldal:** a működési rajz alatt mindig látszik a kiválasztott erőmű villamos egyvonalas rajza, saját adatlapokkal, rétegszűrővel, nagyítással és végigvezetéssel. A típusgombok mellett „Villamos rajz ↓” hivatkozás visz oda. A működési rajz nézetváltójából a villamos nézet kikerült, hogy ne legyen kétszer.
- **Új rajzok (`assets/gfplant-el.js`):** szén, gázturbina, vízerőmű, naperőmű, szélerőmű (kétoldalról táplált és teljes átalakítós gép egymás mellett), akkumulátoros tároló, biomassza, biogáz, geotermikus. A gáz-, az atom- és a kelenföldi rajz a meglévő; az első kettő mozgást is kapott.
- **Mozgás:** a szaggatás a villamos energia útja a generátortól vagy az invertertől a hálózatig és a segédüzemig, a feszültségszint színével. Ugyanaz a mért termelés indítja és állítja le, mint a működési rajzot; a tárolónál áll, mert nincs mérés.
- **Korlát:** elvi sémák, egy erőmű tényleges kapcsolását nem közlik; ezt minden rajz alatt kiírjuk. A feszültségszintek és a jellemző értékek nagyságrendek.
- **Hossz:** a számítás a rajz mellé, az adatlap alá került, a három rövid adatlap (egyéb gáz, olaj, olajpala) pedig a katalógus új „Más tüzelőanyagok” polcára. Az oldal így 5,8 képernyő a CI betűivel (határ: 6), telefonon 11,0 (határ: 12).
- **Angol:** 440 új szöveg, benne a Kelenföldi Erőmű eddig magyar rajza. Néhány félrefordított felirat javítva (nyomástartó, szabályozórudak, hidroakkumulátorok).
- **Tesztek:** új `test_gfplant_el.js` (12 rajz: adatlapok, rétegek, kilógó és egymást takaró feliratok); a `test_spa.py` mind a tizenkét vizsgált erőműnél ellenőrzi, hogy a villamos rajz kattintás nélkül látszik és együtt mozog a működési rajzzal; a `test_eromuvek_browser.py` az új polcot is nézi.
- **Betöltés:** az Erőművek oldal 33 olyan rajzfájlt is betöltött, amelyet nem használ (a Technológia oldal vezetett rajzai). Ezek kimaradnak: 3439 KB helyett 2454 KB szkript.

### E36 – Gomb a működési és a villamos rajzokhoz az oldal tetején (2026-12-27)

**Ok:** az E35 ellenőrzésén látszott, hogy az Erőművek oldalon a rajzok csak a harmadik képernyőnél kezdődnek, az oldal tetejéről pedig semmi sem jelezte őket.

- **Erőművek oldal:** az ugrósor két új pontja a „Működési rajzok” és a „Villamos rajzok”. Másik fülről is a rajzhoz visznek; telefonon a sor két sorba tördel, így mind az öt pont látszik.
- **Kezdőlap:** az „Erőművek működés közben” sáv alatt új hivatkozás visz a villamos rajzokhoz.
- **Ugrósor:** rejtett fülön lévő cél már nem lehet az aktív pont (`gfpage.js`).
- **Teszt:** a `test_eromuvek_browser.py` új része 1440 és 390 képponton ellenőrzi, hogy a rajz az oldal tetejéről, másik fülről és a kezdőlapról is egy kattintás.

### E37 – Országok menü: legördülő országlista (2026-12-27)

**Ok:** tulajdonosi kérés: az Országok menüre kattintva gördüljenek le az elérhető országok, és látszódjon, ha valahol nincs adat.

- **Menü:** az „Országok” pontra kattintva (vagy ráállva) mind a 40 ország látszik, betűrendben, elöl Magyarországgal. Az ország neve a saját oldalára visz. Új lapon nyitva (Ctrl, középső gomb) és JavaScript nélkül a régi viselkedés marad. Telefonon a menün belül nyílik, két oszlopban.
- **Adathiány:** a jelzés az elmúlt 48 óra közölt adataiból készül (`countries.json`, `europe.json`): „nincs adat”, illetve „nincs ár”, „nincs fogyasztás”, „nincs termelés”. A fájlok csak a lista első nyitásakor töltődnek be.
- **Oldal nélküli országok:** Belarusz, Izland, Málta és Törökország nem közöl adatot, ezért nem hivatkozás, hanem „nincs adat” jelzésű sor. Grúzia nincs a listán: közöl adatot, de az európai térképen kívül esik, és nincs országoldala.
- **Teszt:** `test_oldalak.js` (a lista egyezik a térkép országaival; az állapot számítása), `test_oldalak_browser.py` (kattintás, betűrend, jelzések, Escape, országváltás).

### E38 – Villamos rajz minden európai erőműhöz (2026-12-27)

**Ok:** tulajdonosi kérés: az erőművek fejezetben legyen villamos sémarajz az összes erőműhöz; ahol a kapcsolást nem ismerjük, lehet azonos rajz.

- **Európai térkép:** az Erőművek oldalon a térkép alatt új doboz mutatja a villamos egyvonalas rajzot. Egy erőmű kiválasztásakor az ő rajza jelenik meg, a nevével és a teljesítményével; a típusgombokkal erőmű nélkül is megnyitható. Az oldalsávban „Villamos rajz ↓” gomb visz oda, az ugrósor „Villamos rajzok” pontja is ide mutat.
- **Hány rajz van:** az erőműlista 20 típusához 21 különböző rajz tartozik. A VVER-440-es atomerőművek (Paks, Mochovce, Bohunice, Dukovany, Loviisa) saját rajzot kapnak, a Kelenföldi Erőmű szintén. Az „egyéb” típushoz nincs rajz, mert nem tudjuk, milyen berendezés; ezt a doboz kiírja.
- **Korlát:** az erőművek tényleges kapcsolását nem ismerjük. Minden rajz alatt ott áll, hogy típus szerinti, elvi rajz, ezért az azonos típusú erőműveknél ugyanaz látszik.
- **Új rajzok (`assets/gfplant-el.js`):** nyomottvizes atomerőmű, olaj, hulladék, naphő, sűrített levegős tároló, tározós vízerőmű, árapály, szivattyús tározó, tengeri szél (exportkábel, meddőkompenzálás).
- **Technológia oldal:** a kiválasztott típusnál „Villamos egyvonalas rajz →” hivatkozás a típus legnagyobb erőművének rajzára; az új `?e=` paraméter közvetlenül egy erőművet nyit meg.
- **Mozgás:** a leállított vagy még nem termelő erőmű rajza áll.
- **Angol:** 151 új szöveg; a kulcsellenőrzés a „pl.” rövidítést is magyarnak veszi.
- **Hossz:** az oldal 5,9 képernyő a CI betűivel (határ: 6).
- **Teszt:** `test_gfplant_el.js` (21 rajz, minden típus kap rajzot), `test_eromuvek_browser.py` új része (kiválasztás, típusgombok, hivatkozások, telefon, leállított erőmű).

### E39 – Európa oldal csak európai tartalommal, Európa egy nap mozgásban (2026-12-27)

**Ok:** tulajdonosi kérés: az Európa oldalon csak európai tartalom legyen, a magyar adatok a Magyarország menüben; és készüljön Európáról is olyan minőségű „Egy nap mozgásban” animáció, mint a magyar.

- **Kikerült a kezdőlapról:** a „Magyarország most” sáv a magyar rendszer mozgó rajzával, a magyar kártya és a magyar erőművekhez vezető hivatkozás. Mindhárom megvan a Magyarország, illetve az Erőművek oldalon.
- **Új jelenet (`assets/gfeuday.js`):** Európa keresztmetszete nyugatról keletre: tengeri szél, atomerőmű, gáz, szén, hegyvidék vízerőművel és szivattyús tározóval, biomassza, város, naperőmű, a háttérben a határokat átszelő távvezeték. A hajnal és az este a helyi napmagasság szerint keletről nyugatra vonul végig a képen. Lejátszható, megállítható, csúszkával és az óránkénti oszlopokra kattintva is léptethető; alatta táblázat.
- **Adat:** az utolsó 24 teljes óra közölt mérései. Egy sor összegébe csak az az ország kerül, amelynek abban a sorban mind a 24 órája megvan, így az órák összehasonlíthatók; a kimaradt országokat a jelenet alatti szöveg megnevezi. Ha a legfrissebb órák hiányosak, legfeljebb 6 órát lép vissza. 2026-12-27-én reggel 25–28 ország adott teljes sort; Németország naptermelése a hamis nullák miatt kimaradt.
- **Új kártya:** „Ki ad el, és ki vesz villamos energiát?”, a három legnagyobb nettó exportőrrel és importőrrel, a határokon mért egyenlegből.
- **Közös kód:** a `gfscene.js` lejátszója és eszközei (`Scene`, `kit`) mindkét jelenetet szolgálják; a magyar jelenet nem változott.
- **Betöltés:** a jelenet és a tárolók adata csak akkor töltődik be, amikor a sáv közel ér a képernyőhöz.
- **Teszt:** új `test_gfeuday.js` (összegek kézzel számolt modellen, hiányzó óra, zónás ország, tárolók, napállás); `test_fooldal_browser.py` (a kiírt fogyasztás az adatfájl összege, feliratok négy képernyőméreten, csökkentett mozgás, képernyőn kívüli megállás, hiányzó adat).

### E40 – Nagyobb Európa-térkép, jól látható áramlás (2026-12-27)

**Ok:** tulajdonosi kérés: az Európa-térképen jobban látszódjon az áramlás, és legalább asztali gépen legyen nagyobb a térkép, mint az ENTSO-E honlapján.

- **Méret:** 1001 képponttól a térkép az ablak teljes szélességét és a fejléc alatti magasságát kitölti; a cím, a kereső, a fő számok és a jelmagyarázat a térképen ül. 1440×900-on 1240×620 helyett 1440×766 képpont, Európa rajza 30 %-kal nagyobb. A kivágás az ablak arányához igazodik (`GFEuropa.view`).
- **Nagyítás:** gombokkal, dupla kattintással, Ctrl + görgővel, hatszorosig; nagyítva egérrel húzható, billentyűzettel léptethető. A sima görgő az oldalt görgeti. Telefonon nincs nagyítás.
- **Áramlás:** minden határon egy tömör, szegélyes nyíl a mért irányba, a szárában futó pontokkal; a vastagsága a teljesítménnyel nő, mellette a szám GW-ban. A nyilak mérete képpontban állandó, ezért nagyítva szétválnak. A többi rétegen (ár, termelés, CO₂) is ott vannak, vékonyabban.
- **Kezdő réteg:** a térkép az Áramlás réteggel nyílik (eddig a Termeléssel). Az országok színe a határokon mért egyenleg: kék a kivitel, vörös a behozatal; ha bármelyik határról hiányzik az adat, az ország sávozott, nem semleges. A színpár színtévesztéssel is elkülönül.
- **Telefon:** csak a 200 MW fölötti áramlások látszanak, mert a kisebb nyilak összeérnének; ezt a szöveg kiírja.
- **Hossz:** az oldal 3,95 képernyő a CI betűivel (határ: 4). Az erőművekhez vezető hivatkozások a szakasz fejlécébe kerültek.
- **Országoldal:** az energiaút pontjai közös stílust használnak a főoldaléval; megtartották a saját, jól látható színüket (`test_orszag_browser.py`, kontraszt mindkét témában).
- **Teszt:** `test_gfeuropa.js` (kivágás hat ablakméreten, egyenleg, színek, vastagság), `test_fooldal_browser.py` (a térkép mérete, a nyilak hossza és vastagsága képpontban, az országszínek a mért egyenleggel, a dobozok nem takarják egymást, nagyítás és húzás).

### E41 – Az áramlás a legfrissebb teljes órán nyílik (2026-12-27)

**Ok:** az E40 élő ellenőrzése. Az országok a határadataikat órákkal a termelés után küldik; 11 órakor a 8 órás adatból a megszokott forgalomnak csak a fele volt meg. A térkép ezért félig üresen nyílt: 27 nyíl látszott a szokásos 54–74 helyett.

- **Óra:** az Áramlás réteg a legfrissebb olyan órán nyílik, amelyre a megszokott forgalom legalább 80 %-a megérkezett (`GFEuropa.flowHour`, a határok átlagos teljesítményével súlyozva). Ha nincs ilyen, a legteljesebb órán. Ugyanazon az élő adaton 5 óra lett 8 helyett, 54 nyíllal.
- **Jelzés:** a jelmagyarázat kiírja, hogy a határadatok késnek, és ez a legfrissebb jól használható óra. A csúszkával a frissebb órák is elérhetők; ott az áll, hogy még nem minden határ adata van meg. Semmit nem pótlunk becsléssel.
- **Többi réteg:** az ár, a termelés és a CO₂ továbbra is a saját legfrissebb óráján áll. Ha a látogató órát választ, az rétegváltáskor megmarad.
- **Kártya:** a „Ki ad el, és ki vesz villamos energiát?” ugyanazt az órát használja, mint a térkép.
- **Teszt:** `test_gfeuropa.js` (hét eset), `test_fooldal_browser.py` (`late`: a határadatok fele hiányzik az utolsó három órából). Az eltolódás élő adattal 1440, 820, 390 és 320 képponton legfeljebb 0,005.

### E42 – Erőművek csak az Erőművek fejezetben, villamos rajz a nézetváltóban (2026-12-28)

**Ok:** tulajdonosi kérés. A főoldalon ne legyenek működő erőművek, azok csak az Erőművek fejezetben legyenek; a villamos rajzot pedig ugyanott lehessen választani, ahol a sémarajzot, a végigvezetett sémarajzot és a 3D animációt.

- **Kikerült a főoldalról:** az „Erőművek működés közben” sáv (E33), „A nap technológiája” kártya és a térkép Erőművek rétege. A rajzok mind megvannak az Erőművek fejezetben: a technológiaoldalon mind a 33 típus, az Erőművek oldalon a térkép szűrővel és a magyar erőművek. A régi `?r=plants` hivatkozás az Áramlás réteggel nyílik.
- **Marad:** az „Európa egy nap mozgásban” jelenet, mert az Európa termelését mutatja, nem egy erőművet.
- **Negyedik nézet:** a technológiaoldal nézetváltójában „Villamos rajz” (`gfengineering.js`). 23 technológiánál választható; a rajz ugyanaz, mint az Erőművek térképén az ilyen típusú erőműveknél (`GFPlantScenes.electricFor`). Alatta ott áll, hogy típus szerinti, elvi rajz. Ahol rokon típus rajza látszik (kis reaktor, CO₂-leválasztás, gázmotor, biogáz, úszó napelem), a különbség is ki van írva.
- **Hol nincs:** a hálózati berendezéseknél (alállomás, egyenáramú összeköttetés, fázistoló, feszültségtartás, inverter), mert ott maga a sémarajz a villamos rajz, és öt olyan tárolónál, amelyhez még nem készült (folyékony levegő, lendkerék, hőtároló, folyadékáramos akkumulátor, hidrogén). Itt a gomb sem látszik.
- **Hivatkozás:** `technologia.html?t=wind&nezet=villamos` közvetlenül a villamos rajzzal nyílik; az oldal tetején lévő „Villamos egyvonalas rajz” is ide visz, nem másik oldalra.
- **Telefon:** a villamos rajz a generátorral (vagy az inverterrel) a közepén nyílik, nem az üres bal szélén, és felirat jelzi, hogy oldalra húzható. Ez az Erőművek oldal villamos rajzaira is igaz. A nézetváltó gombjai 44 képpont magasak.
- **Kisebb oldalak:** a főoldal hossza 3,9 képernyőről 3,1-re csökkent. Az Egy nap, az Országok és az Elemzések oldal eddig fölöslegesen töltött le 29 rajzszkriptet, ezek kikerültek.
- **Teszt:** `test_eromuvek_browser.py` (`fourth_view`: mind a 33 technológia, kilógó felirat, nyelvváltás, közvetlen hivatkozás, telefon), `test_fooldal_browser.py` (a főoldalon nincs erőmű, és erőművi szkriptet sem tölt).

### E43 – Az Erőművek réteg vissza a főoldali térképre (2026-12-28)

**Ok:** tulajdonosi kérés. Az E42 a térkép Erőművek rétegét is kivette; a térképen az erőművek a főoldalon is látszódjanak.

- **Visszakerült:** az ötödik gomb a térkép alatt, a 100 MW-os és nagyobb erőművek pontjai, a színek magyarázata, és kattintásra a név, a teljesítmény és a típus. Ugyanaz a kód és adat, mint az E42 előtt. A lista csak a réteg megnyitásakor töltődik le.
- **Hivatkozás:** `index.html?r=plants` újra az erőművekkel nyílik.
- **Nem jött vissza:** az „Erőművek működés közben” sáv és „A nap technológiája” kártya.
- **Teszt:** `test_fooldal_browser.py` (minden erőműnek van pontja, kattintás, hiányzó lista, közvetlen hivatkozás).

### E44 – Négy nézet minden európai erőműhöz, külön magyar menüpont (2026-12-30)

**Ok:** tulajdonosi kérés. Az európai erőműveknél is legyen meg mind a négy menüpont (Sémarajz, Végigvezetett sémarajz, 3D animáció, Villamos rajz), erőművenként; és ne keveredjen a Piac és hálózat menüben a magyar és az európai téma.

- **Négy nézet:** az Európa erőművei térkép alatt a kiválasztott erőmű neve, adatai és a négy gomb. Mind az 1925 erőműnél megvan mind a négy; a választott nézet másik erőműre váltva megmarad. Választás nélkül a szűrés legnagyobb működő erőműve a példa. A rajzok fájljai csak odagörgetéskor és csak a szükséges típushoz töltődnek le.
- **Hivatkozás:** `eromuvek.html?e=<azonosító>&nezet=semarajz|vezetett|3d|villamos` bármelyik erőmű bármelyik nézetére; a régi `#villamos` a villamos rajzzal nyílik.
- **Ami nem egyedi:** a rajz típus szerinti, ez minden nézetnél ott áll. A nem VVER-440 típusú nyomottvizes erőműveknél a szöveg kimondja, hogy a rajz VVER-440 blokkot mutat. A gázüzemű (gázturbina), az olajos és az olajpalás erőmű rokon típus rajzát kapja, a különbség kiírva (`GFTech.drawingOf`).
- **Új menürend:** Európa, Országok, **Magyarország** (Magyar erőművek, Magyar piac és határok, Magyar stabilitás), Erőművek, Piac és hálózat, Elemzések, Tudásbázis, Adatok.
- **Piac és hálózat:** csak Európa. Az ártérképen és az áramlási térképen nincs magyar viszonyítás (`data-scope="eu"`).
- **Magyar piac és határok (új, `magyar-piac.html`):** a határáramlások, az ártérkép a magyar ártól való eltéréssel, az árnaptár, az előretekintés, a magyar nap mozgásban és a több éves magyar ábrák. Tartalom nem maradt ki, a `39-piac-stabilitas-ellenorzolista.md` tételesen felsorolja.
- **Magyar erőművek (új, `magyar-eromuvek.html`):** az Erőművek oldal magyar fejezete változatlanul. Az Erőművek oldal ezzel 6,8 képernyőről 3,8-ra rövidült, és 59 szkript helyett 22-t tölt.
- **Régi hivatkozások:** az elköltözött szakaszok horgonyai (`#hatarok`, `#gfPriceCal`, `#eromuvek` stb.) és a régi modulcímek az új helyre visznek.
- **Teszt:** `test_eromuvek_browser.py` (mind a 20 típus mind a négy nézetben, minden erőműhöz van négy rajz, közvetlen hivatkozás, telefon, angol, le nem tölthető rajz), `test_piac_browser.py` (külön európai és magyar rész), `test_oldalak.py` (az európai oldalakon nincs magyar szakasz).

### E45 – Európai földgázoldal megtelő térképpel, külön magyar földgázoldal (2026-12-30)

**Ok:** tulajdonosi kérés. A gázadatok nagy része egész Európáról szól, de a Magyarország oldalon volt; a kettő keveredett, és a menüből nem lehetett érteni.

- **Menü:** a **Földgáz** új főmenüpont, csak európai tartalommal (`gaz.html`). A **Magyar földgáz** (`magyar-foldgaz.html`) a Magyarország menüpont alatt van. A tervezett E46 (európai gázoldal) ebben a csomagban készült el, mert a menürend csak vele együtt értelmes.
- **Megtelő térkép:** minden ország területe annyira telik meg, amennyire a gáztárolói; a kitöltött **terület** aránya egyezik a közölt töltöttséggel, nem a magasság. A szaggatott vonal az egy évvel korábbi szint, a kék kör az LNG-terminálok napi betáplálása. A gáz felszíne lassan hullámzik (csak a képernyőn, csökkentett mozgásnál áll).
- **Idősor:** a térkép alatti görbe egyben a csúszka; lejátszással öt év pereg le. Választható időszak: 2021 óta, egy év, ez a tél. Országra kattintva a számok, az idősor és a telek ábrája is arra az országra vált.
- **További részek:** a telek egymás fölött (gázévenként), havi LNG-beszállítás országonként, táblázattal, és a gáz részaránya a villamosenergia-termelésben.
- **Mi számított, mi közölt:** a töltöttség, a készlet és az LNG a GIE közölt adata. Ahol egy ország nem közöl ki- és betárolást, a napi egyenleg a készlet változásából számolt, ez a szám alatt ott áll. Hiányzó nap és ország vonalkázott, nem nulla.
- **Magyar földgáz:** a Magyarország oldal gázfejezete változatlanul, de a hazai vezetékrendszerrel nyílik. A Magyarország oldal ezzel 6,2 képernyő hosszú (1440 képpontos nézetben).
- **Régi hivatkozások:** a `#gaz` és a `foldgaz.html` a magyar földgázoldalra visz.
- **Fejléc:** a kilenc menüpont szélesebb rendszerbetűvel, angolul is egy sorban fér el; a fejléc széles képernyőn szélesebb, szűk helyen előbb a téma és a mozgás gombja vált ikonra, és csak utána kisebb a betű.
- **Még hiányzik (jóváhagyást kér):** a gyűjtő ma 13 ország tárolóit kéri le; Spanyolország, Belgium, Portugália, Dánia, Lettország, Svédország és mások vonalkázottak. Az élő terminállista üres, ezért az LNG-kör az országhoz tartozik, nem egy-egy terminálhoz.
- **Teszt:** `test_gfeugaz.js` (a terület szerinti szint rácspontokkal is ellenőrizve, napi modell, telek, havi LNG, megállapítások), `test_eugaz_browser.py` (a számok a nyers fájlból újraszámolva, a kitöltött terület a vászonról visszamérve, csúszka, lejátszás, hiányzó adat, angol, telefon).

### E47 – Kezdőlap: szél és nap, valamint gáztárolók két mozgó térképen (2026-12-30)

**Ok:** tulajdonosi kérés: a földgáz európai lényege és az időjárás kerüljön a főoldalra, jól áttekinthetően, animációval.

- **Hol fúj a szél, hol süt a nap?** (`gfeuwx.js`) Az elmúlt 24 óra a szél- és naperőművek közölt termeléséből. A rotor mérete a teljesítmény, a forgása a hét csúcsához mért arány; az ország sárgája a naperőműveké ugyanígy. Az éjszaka árnyéka a nap számított állásából vonul végig. Az első odagörgetéskor a nap egyszer magától lefut.
- **Ez nem időjárás-előrejelzés.** Európai időjárási adatot ma nem gyűjtünk, ezért a térkép szélirányt, hőmérsékletet és felhőt nem mutat; a szöveg kimondja, hogy mért termelés. Európai időjárási rácshoz új gyűjtő kell (jóváhagyást kér).
- **Mennyi gáz van a tárolókban?** A földgázoldal megtelő térképe kicsiben, az elmúlt egy évre lejátszhatóan, két számmal és két megállapítással; onnan hivatkozás a teljes oldalra.
- **Betöltés:** a gázadat (1,4 MB) és a két program csak akkor töltődik, amikor a sáv közel ér a képernyőhöz. A sáv helye előre foglalt. A rajz csak a képernyőn mozog, csökkentett mozgásnál áll.
- **Hiányzó adat:** ha a gázadat nem érkezik meg, a sáv ezt kimondja, a szél térképe ettől még él. Amelyik ország nem közöl, az nem kap jelet.
- **Teszt:** `test_gfeuwx.js` (egységek, óra közötti érték, összeg, legerősebb ország, éjszaka), `test_fomozgo_browser.py` (a gáz számai a nyers fájlból, a szél összege a nyers adat ismert módosításával, a sárga terület nappal és éjjel a vászonról mérve, késleltetett betöltés, hiányzó adat, angol, telefon).

### E48 – Elemzések átgondolva: árak mozgó térképen, akkumulátor, kérdéskártyák (2026-12-30)

**Ok:** tulajdonosi kérés: az elemzések között az legyen elöl, ami a mai világban igazán informatív, és szemléletesebben; a magyar elemzések kerüljenek a Magyarország alá.

- **Hogyan változott a villamos energia ára Európában?** (`gfarak.js`) Hónapról hónapra 2019 óta: zónánként egy oszlop a térképen, a magassága az átlagár. Váltható a negatív árú órák számára. A térkép alatti görbe egyben a csúszka, mellette a zónák sorrendje mozog. Három, az adatból számolt megállapítás, az egész időszak egy hónap–zóna képen, és éves táblázat.
- **Mennyit keresne egy akkumulátor?** Számított példa: 1 MW, 4 MWh, 88 % körfolyamat-hatásfok, a közölt másnapi árakhoz igazított legjobb menetrend. A nap lejátszható: látszik, mikor tölt, mikor termel, és hogyan nő a bevétel. A 47 árzóna sorrendje mellett a napi árlefutás. A szöveg kimondja, hogy díj, adó és kopás nélküli, előre ismert árakkal számolt példa.
- **Kérdések Európáról:** a hét korábbi kérdés kártyán, kis térképpel vagy órasávval; így mind egyszerre látszik. Kattintásra a teljes ábra, magyarázat és táblázat nyílik, változatlanul.
- **Magyar elemzések (új, `magyar-elemzesek.html`):** minden korábbi magyar elemzés változatlanul, a Magyarország menüpont alatt. A régi hivatkozások (`#elemzesek`, `modul-elemzesek.html`) és a cikkek „Összes elemzés” hivatkozása ide visz.
- **Hiányzó adat:** ahol egy hónapnak nincs átlagára, ott a negatív órák nullája sem adat; ezt a kép vonallal jelöli. Az idővonal csak a 2019 óta folyamatosan közlő zónákból készül, így új zóna belépése nem mozdítja el.
- **Teszt:** `test_gfarak.js` (havi film, hiányzó hónap, megállapítások, sorrend; a menetrend nyers erővel ellenőrizve), `test_arak_browser.py` (a kiírt számok a nyers fájlból, a bevétel az ábra óráiból újraszámolva, lejátszás, hiányzó adat, csökkentett mozgás, angol, telefon), `test_euan_browser.py` (kártyák, kis képek, zárt indulás).

### E51 – Navigációs audit: teljes funkcionális leltár és új menüterv (2026-12-30)

**Ok:** tulajdonosi kérés: a tartalom sokat nőtt, de sok értékes funkció nehezen található meg. Első lépésben csak leltár és terv készült, az alkalmazás nem változott.

- **Dokumentum:** `docs/EUROPHASE_NAVIGACIOS_AUDIT.md` (a repó gyökerében lévő `docs/` mappa), három látványtervvel. Táblázatkezelőben is olvasható leltár: `docs/navigacios-audit/leltar.csv`.
- **Leltár:** 270 funkció, egyedi azonosítóval: mostani út és cím, kattintásszám, jelentőség, közönség, új hely, kapcsolódó funkciók.
- **Fő megállapítás:** asztali gépen a legtöbb funkció ma is két kattintás, a gond a mély görgetés és a félrevezető cím. Európai és szinkronterületi adat (frekvencia, forgó tömeg, LNG-terminálok) magyar cím alatt van, hét kész tartalom pedig sehonnan nem érhető el.
- **Javaslat:** hét téma szerinti főmenü, a Rendszerstabilitás önálló menüpont; témán belül külön magyar és európai oldal; a „Magyarország most” a magyar elosztólap. Kilenc új cím, mind meglévő tartalommal.
- **Talált hibák, még javítatlanul:** a gázoldal 14 országlinkje mind Ausztriát nyitja, 19 fülnek nincs közvetlen címe, néhány régi mély hivatkozás elveszti a célját. Az E52 csomag javítja őket.
- **Ellenőrzés:** a leltár minden mostani horgonya létezik a futó oldalon, és minden kirajzolt ábra, térkép és táblázat szerepel a leltárban.
- **Döntésre vár:** öt kérdés a dokumentum végén. Jóváhagyásig az átszervezés (E52–E62) nem indul.

### E52 – Alapozás az új menühöz: saját címek, javított hivatkozások, funkciólista-próba (2026-12-31)

**Ok:** a tulajdonos jóváhagyta a hét témájú menütervet („Mehet”). A tartalom átrendezése előtt minden funkciónak megnyitható cím kell, és olyan próba, amely azonnal jelez, ha valami elveszne.

- **Saját cím:** mind a 39 fül és a beágyazott modulok minden ábrája közvetlenül megnyitható, például `stabilitas.html#pInZone` vagy `magyarorszag.html#cBal`. A hivatkozás kinyitja a fület és a lenyílót, betölti a modult, és az ábrához görget. A címtáblát az építő gyűjti ki az oldalak forrásából (`DEEP` a `gf.js` elején), kézzel nem kell vezetni.
- **Megosztható fül:** egy fülre kattintva a böngésző címe a fülé lesz. Új böngészési lépés nem keletkezik, a Vissza gomb ugyanúgy működik.
- **Régi mély hivatkozások:** a 18 régi modulcím (`muszaki.html#cBal`, `foldgaz.html#gz_cLng`) már nem az oldal tetejére, hanem ugyanahhoz az ábrához visz.
- **Javított hibák:** a gázerőművek listájának 14 országhivatkozása a saját országát nyitja; a minőségi címkék a Módszertan megfelelő pontjához visznek; a „Vizuális nyelv” hivatkozás a saját lapjára. Az Előretekintés és a magyar erőműtérkép füle címről megnyitva üres maradt, ez is megjavult.
- **Egyedi azonosítók:** a Stabilitás, a Magyarország és a Magyar piac oldalon hat azonosító kétszer szerepelt. Az építő mostantól hibát jelez, ha ilyen keletkezik, vagy ha egy fül nem létező részt sorol be.
- **Funkciólista:** `app/tests/funkciok.json`, a felmérés 270 tétele a mai címével. Ha egy tartalom elköltözik, itt a címe változik; tételt törölni nem lehet.
- **Kiinduló mérés:** `docs/navigacios-audit/elotte.csv` (kérések száma, letöltött adat, oldalhossz asztali gépen és telefonon), az átszervezés végén ehhez hasonlítjuk az eredményt.
- **Teszt:** `test_funkciok_browser.py` (313 cím megnyitva: az elem látszik, a helyén van, nem üres), `test_hivatkozasok.py` (520 belső hivatkozás: létező oldal, rész, paraméter, ország, technológia).

### E53 – Új menükeret: hét téma, menüpanel, telefonos menü, témasáv (2026-12-31)

**Ok:** a jóváhagyott menüterv második lépése. A tartalom még a mostani helyén van, a menü már az új rend szerint mutat rá.

- **Hét téma:** Rendszerkép, Erőművek, Piac és hálózat, Rendszerstabilitás, Földgáz, Elemzések, Tudásbázis. A menü egyetlen forrása a `scripts/fomenu.py`; ebből készül az oldalak menüje, a `gf.js` sablonja, a témasáv, a lábléc és a JavaScript nélküli menü. Csak valódi, működő cím került bele; a tervezett, de még nem létező funkciók nem látszanak.
- **Asztali menü:** ráállásra vagy kattintásra panel nyílik, oszlopokban Európa, Magyarország és a témához tartozó többi pont, külön a kapcsolódók. A kisbetűs sor a területet írja ki (ország, ajánlattételi zóna, szinkronterület). Billentyűzettel is végigjárható.
- **Telefonos menü:** egy szint, a mostani téma nyitva. 600 képpont alatt a mozgás és a téma kapcsolója a menü alján van, a fejlécben a nyelv maradt.
- **Országok:** a Rendszerkép paneljén mind a 40 ország, az adathiány jelzésével, keresővel. Telefonon kereséssel vagy a „Teljes lista” gombbal nyílik.
- **Hol vagyok:** minden oldal tetején témasáv a téma oldalaival; öt témában Európa–Magyarország váltó, máshol a terület neve.
- **Magyarország minden oldala:** a Magyarország oldal alján 12 kártya, egy-egy kérdéssel; a menü alsó sorából is elérhető.
- **Rajzok nézetei:** az `eromuvek.html?nezet=3d#villamos` cím a kért nézetet nyitja. Korábban ezek a címek mindig a villamos rajzhoz vittek; a kattintásos próba találta meg.
- **Átmeneti:** a pontok egy része még a régi helyére visz (a Frekvencia és a Nettó terhelés a Magyarország oldalra). Ezt az E54–E57 csomagok rendezik, a tulajdonos megtekintése után.
- **Teszt:** `test_menupontok_browser.py` (117 hivatkozás magyarul asztali, angolul telefonos méretben, a menüt megnyitva), `test_menu_browser.py` (320–1920 képpont, egér, billentyűzet, érintés); a szerkezeti tesztek az új menühöz igazítva.

### E54 – Kinyitás: ami nyitva volt, nyitva van (2026-12-31)

**Ok:** a tulajdonos sok adatot nem talált meg, amely korábban könnyen megvolt. Az összevetés megmutatta: a régi oldal nyitva látszó címeinek több mint a fele fül vagy zárt lenyíló mögé került, mert a
hosszkorlát így volt tartható. A tulajdonos döntése („Kinyitás és v2 olvasás”): ami nyitva látszott, látsszon most is kattintás nélkül; a túl hosszú téma külön oldalt kapjon, ne fület.

- **Nincs több fül.** Mind a 39 fül megszűnt, a tartalmuk egymás alatt, saját címmel áll. A fülek és az elköltözött részek régi címe az új helyre visz (`ALIAS` a `build_pages.py`-ban).
- **Hét új oldal**, mind meglévő tartalomból: Magyar hálózat és határok, Időjárás, Aszály, Magyar évek, Frekvencia, Kiegyenlítő energia, Nettó terhelés és rámpák. Mind benne van a menüben, a
  témasávban és a Magyarország oldal kártyái között. Az ugrósor minden hosszú oldalon a képernyőn marad.
- **Visszatért hét elrejtett tartalom** (a felmérés RJ-01…RJ-07 tétele): a határok egyvonalas sémája, a zónaárak idősora 24 órától 60 napig, és az öt rövid magyarázat (atom, gázturbina, víz, szél, nap).
- **Zárt lenyílóból nyitottá vált:** az országok termelési mixe és havi hőtérképe, a magyar gáztárolók korábbi évekhez mért töltöttsége.
- **Tapadó szűrősávok:** az ország- és időablak-választó átlátszó volt, és az ugrás célja alá került. Most tömör, és az ugrás a sáv alatt áll meg. A frekvenciaoldalról az országválasztó lekerült, mert
  a frekvencia az egész szinkronterületen közös.
- **Oldalhossz:** a tartalmi oldalak hosszabbak a korábbi határnál (a leghosszabb 15 képernyő), a főoldal, az ország és a technológia nem. A módosítás a koncepció 2. fejezetében áll.
- **Az összevetés alapja:** az élő europhase.eu, vagyis a v3 mostani oldala; a nyitva látszó címek listája onnan készült (a tulajdonos pontosítása, 2026-12-31). A v2-be egyszer, csak olvasásra
  betekintettünk; semmi nem változott benne, hivatkozás és függés nem keletkezett, és a továbbiakban ismét úgy kezeljük, mintha nem létezne.
- **Teszt:** `test_nyitva_browser.py` (a régi oldal nyitva látszó címei kattintás nélkül látszanak, fül nincs, új zárt lenyíló nincs), `test_funkciok_browser.py` (minden ábra és minden régi cím a
  helyére visz, és a célt semmi nem takarja); a fülekre épülő tesztek átírva, ellenőrzés nem maradt el.
- **Telefonos feliratok:** a kinyitott ábrák közül többnek túl apró volt a felirata (3,6–10 képpont). Most legalább 11 képpontosak: a működési ábrák oldalra húzhatók és a lépés kiemelt részéhez ugranak, a kiesések idővonala
  és a nettó pozíciók ábrája a kijelző szélességére készül, a térképek végpontnevei nem takarják egymást.

### E55 – Navigációs javítás az E53 visszajelzése után (2026-12-31)

**Ok:** a tulajdonos kipróbálta az E53 menüjét, és új leírást adott: a cél a rövid és kiszámítható út a tartalomhoz. A hét téma marad.

- **Két állandó sor.** Fent a témák és az Adattár, alatta az aktuális téma területválasztója és feladatai. A morzsaút, a témasáv és a tapadó ugrósor helyett ez az egy rend van minden oldalon.
- **A téma neve hivatkozás,** a mellette lévő nyíl gomb rövid panelt nyit 4–6 céllal. A rámutatás nem nyit semmit, a térkép szabad marad. A panelek ismétlődő alsó sora megszűnt, a közös hivatkozások a láblécben és az
  Adatok oldalon vannak.
- **Három új oldal** meglévő tartalomból: Adattár, Magyar részletes rendszerállapot, Erőművi kiesések. A régi címek (`#adattar`, `#pNetAll`, `#outHost`) az új helyre visznek.
- **Országok:** az országlista és az adathiány jelzése a menüből az Országok oldalra került. A nyelvváltás nem vált országot.
- **Főoldal:** a térkép alatt három előnézet saját ábrából: Adattár, Frekvencia, Kiesési szimuláció.
- **Mérés:** mind a kilenc megadott útvonal a határon belül van egérrel, billentyűzettel és érintéssel, magyarul és angolul; a látogatónak sehol nem kell görgetnie. Az előtte–utána táblázat a navigációs terv 8.5. fejezetében van.
  A 3D nézet egy kattintással hosszabb lett, a közvetlen címe megmaradt.
- **Talált és javított hibák:** az önálló elemzőoldalak láblécének hibája, az Elemzések oldal tetején rossz menüpont volt kijelölve, a technológiai oldal első betöltéskor nem jelölte a helyét, több angol szöveg hiányzott, szélesebb betűkészletű gépen 1366
  képpontnál a fejléc tömör menüre váltott, telefonon az Adattár választója a képernyő alá szorult,
  a Módszertan menüpont csukott részhez vitt, a hálózati térkép adatminőség-sora nem a térkép forrásait nevezte meg.
- **Nem készült el itt:** a technológiai katalógus áthelyezése (E57), a kereső (E58), a tárolás saját oldala. Egyik régi kódrész sem lett törölve.
- **Teszt:** `test_menu_browser.py` és `test_menupontok_browser.py` újraírva a megadott szélességekkel (360–1920 képpont); minden más, a menüre épülő teszt az új rendhez igazítva, ellenőrzés nem maradt el.

### E57 – Tudásbázis: egy hely a technológiák leírásának (2026-12-31)

**Ok:** a menüterv következő lépése, a tulajdonos külön jóváhagyásával („Katalógus mehet”). Az Erőművek oldalon együtt állt az, hogy *hol vannak* az erőművek, és az, hogy *hogyan működnek*; a Tudásbázis nyitóoldala
közben csak egyetlen magyarázatot mutatott.

- **A katalógus a Tudásbázis nyitóoldala.** A 33 kártya és a három rövid adatlap négy csoportban, egymás alatt, gombnyomás nélkül látszik. Eddig öt választógomb volt fölötte, és egyszerre egy csoport látszott.
- **Az egyensúly saját oldalt kapott** (`egyensuly.html`): a hétlépéses magyarázat és az öt rövid erőművi rajz változatlanul ide került, „Egyensúly és frekvencia” menüponttal.
- **Az Erőművek oldalon** a térkép, a lista és minden erőmű négy rajza maradt; a katalógus helyén három hivatkozás áll a Tudásbázis három részére.
- **Régi címek:** `eromuvek.html#katalogus`, `#polc-…`, `#adatlap-…`, valamint `tudasbazis.html#magyarazo`, `#x_…` és `#technologiak` az új helyre visz.
- **3D rajz telefonon:** az `eromuvek.html?nezet=3d#villamos` cím eddig a típusválasztónál állt meg, a rajz a képernyő alá esett. Most a nézetgombokhoz érkezik, alatta látszik a rajz.
- **Gyorsabb nyitás:** a kártyák szövegét az építő írja az oldalba, ezért betöltés közben semmi nem ugrik el; a rajzok görgetéskor töltődnek. Ha az erőműlista nem érhető el, a kártya ezt írja, nem nullát.
- **Maradt a helyén:** a kapcsolt termelés kalkulátora egyelőre a Magyar erőművek oldalán van, a Tudásbázisból menüpont és kártya visz oda. Semmi nem lett törölve.
- **Teszt:** a katalógus próbája az új helyre írva (minden kártya nyitva, minden rajz betöltődik, telefonon semmi nem lóg ki, adat nélkül is használható), a régi címek a menütesztben, a 3D cím telefonon külön próbával.

### E63 – Energiatárolás: egy oldal a tárolásról (2026-12-31)

**Ok:** a menüterv következő lépése, a tulajdonos külön jóváhagyásával („Tárolás mehet”). A tárolásról szóló részek négy helyen voltak: az Elemzésekben kettő, a részletes magyar rendszerállapotban egy, a szivattyús tározó
technológiai oldalán egy.

- **Új oldal: `tarolas.html`**, a Rendszerstabilitás menüből. Sorban, mind nyitva: mennyit keresne egy akkumulátor; mennyit vágna le a magyar csúcsból; mikor töltenek és mikor termelnek a szivattyús tározók; a lélegző
  tározó az árral együtt; végül négy kártya a tárolók belső felépítéséhez (Tudásbázis) és a földgáztárolókhoz.
- **A csúcscsökkentésnek saját napválasztója van,** és a legutóbbi teljes nappal nyílik. Eddig a fölötte álló napi ábra választójától függött, ezért hiányos napon üresen állt.
- **A szivattyús tározók kérdése nyitva áll.** Az Elemzésekben a kártyán csak kis kép és rövid válasz látszott, az ábra gombnyomásra jött elő.
- **Minden rész kiírja, mire vonatkozik:** ajánlattételi zóna, Magyarország vagy ország, és hogy számított vagy mért.
- **Régi címek:** `elemzesek.html#akku`, `#kerdes-tarozo`, `magyar-rendszerallapot.html#nowBattery`, `magyarorszag.html#nowBattery`, `technologia.html?t=phs#tarozo` és az országgal elmentett `?t=phs&tarozo=AT` az új helyre visz.
- **Maradt a helyén:** a szivattyús tározó technológiai oldalán az országonkénti pillanatnyi érték. Az ott, az Elemzésekben, a Stabilitás, a Nettó terhelés és a Tudásbázis oldalon hivatkozás mutat az új oldalra.
- **Kevesebb letöltés:** az Elemzések oldalnak nem kell a tárolási adatfájl, az új oldal pedig nem tölti le a többi kérdés adatait.
- **Teszt:** a csúcscsökkentés számai a nyers adatból újraszámolva (három méretre), hiányos nap és teljes nap nélküli adat külön esetként; a tározók, az akkumulátor és a lélegző tározó próbái az új oldalon futnak; hat régi cím a
  menütesztben.
- **A GitHubon futó böngészős tesztsor három részben fut** kettő helyett: a második rész az oldalak számával elérte a 40 perces időkorlátot. Teszt nem maradt ki, ezt a `test_suite_manifest.py` ellenőrzi.
- **Kereső (E58):** a tulajdonos egyelőre nem kért keresőt, ezért ez a csomag nem készül.

### E61 – Ismétlődések rendezése: egy ábra, egy fő hely (2026-12-31)

**Ok:** a menüterv következő lépése, a tulajdonos külön jóváhagyásával („Ismétlődések mehet”). Ami két oldalon is teljes méretben szerepelt, annak most egy fő helye van, a másik helyen hivatkozás áll. A két ismert eset
(„Egy nap mozgásban”, „Olcsó órák”) már korábban rendeződött; ez a csomag a többit rendezte.

- **Nettó terhelés és rámpák** (`rampak.html`): ide került a 24 órás ábra, az esti rámpa összetevői a nap választójával, és az órapárok elemzése. Eddig három oldalon voltak.
- **Kiegyenlítő energia** (`kiegyenlites.html`): ide kerültek a lekötött tartalékok, a rendszer negyedórás egyensúlya és a szabályozási ajánlatok. A Magyar piac oldalon a fogyasztás és a másnapi termelés előrejelzése maradt.
- **Részletes rendszerállapot:** itt van a magyar energiamérleg (eddig a Magyarország oldalon állt), a részletes állapot számai és napi görbéi után. A technológiánkénti termelés és kihasználtság a Magyar erőművek oldalon van, innen hivatkozás visz oda.
- **Árak:** a zónák havi átlagára és negatív árú órái csak az Európai árak oldalon vannak; a magyar évek között az maradt, ami Magyarországról szól: milyen gyakran azonos a magyar ár a többi zónáéval. A magyar ártérkép Magyarországra és a
  szomszédaira nyílik.
- **Földgáz:** az országok tárolói és az LNG-terminálok (térkép, táblázatok, idősorok) az európai oldalon vannak, magyar viszonyítás nélkül. A magyar oldalon a hazai hálózat, a határpontok és a magyar tárolók maradtak. A gázkiesések részletes
  táblázata közvetlenül a kiesések kártyái alá került.
- **Régi címek:** az elköltözött ábrák régi hivatkozásai az új helyre visznek, a funkciólista tesztje mindet végigpróbálja.
- **Semmi nem lett törölve:** minden ábra, táblázat és választó megvan, a megfeleltetés a navigációs terv 8.8. fejezetében.
- **Teszt:** a megváltozott helyek próbái átkerültek az új oldalakra; új próba nézi, hogy a gáz európai oldalán nincs magyar viszonyítás, a magyar ártérkép rangsora csak a szomszédokat mutatja, és az előrejelzés és a tartalék adathiánya külön-külön
  szólal meg.

Közben javítva: 47 kártya forrássora angolul is megvan (`data-src-en`, a `test_angol_cimek.py` ezután mindet nézi), az órás ábrák „ma/tegnap/holnap” felirata angolul is lefordul, és 460 px alatt a számok mértékegysége új sorba törik ahelyett, hogy a szomszéd számra csúszna. Az energiamérleg és a rendszerkép nyelvváltáskor újrarajzol, így a számok formája is vált.

Az élő próba után javítva ([164](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/164)): a forrás (GIE ALSI) most csak országos LNG-adatot ad, terminálonként nem. Az európai gázoldalon a térkép üres doboza és az üres szűrő helyén ezért egy mondat írja le, mi hiányzik, és hivatkozás visz az országos számokhoz. A tárolók táblázatában minden ország a nevével szerepel (eddig hat csak a kódjával: PT, SE, DK, ES, BE, LV).

### E62 – Záró ellenőrzés: az új oldal tételes összevetése az élővel (2027-01-01)

**Ok:** a menüterv utolsó lépése, a tulajdonos jóváhagyásával („Záró ellenőrzés mehet”). Az összevetés alapja a most élő europhase.eu és az előnézet, ugyanazokkal az adatokkal, magyarul és angolul, asztali (1440) és telefonos (390) szélességen: címek,
ábrák, táblázatok, választók, gombok, hivatkozások és a teljes szöveg, nyitva és minden lenyíló kinyitása után.

**Ami hiányzott, és most a helyére került:**

- **Adatlefedettség és forrásellenőrzés** (`magyar-eromuvek.html#h-cov`): mit lát az ENTSO-E a magyar kapacitásból, melyik egységet nem tudtuk erőműhöz rendelni, források és korlátok. Lenyitható, mint az élő oldalon.
- **A magyar ár a többi zónához mérve** (`magyar-piac.html#cHuDiff`): 24 órás átlag, különbség a német–luxemburgi zónához, azonos árú zónák, és minden zóna ára a magyartól mért különbséggel. Az európai ároldal magyar viszonyítás nélküli, ezért
  onnan kimaradt, a magyar oldalra pedig nem került át.
- **A magyar havi átlagár és a negatív árú órák 2019 óta** (`magyar-evek.html#cHuYears`): az E61-ben csak az európai oldalon maradt meg, ott a magyar zóna külön bekapcsolva látszott. Most nyitva áll a magyar évek között, választható zónák mellett.
- **Régi hivatkozások:** az egyoldalas változat szakaszcímei (`#h-gaz`, `#h-europa`, `#h-halozat`, `#h-modszertan` …), az `#integrated-map`, a `#nowMap` és a `#nowDayPower` az új helyükre visznek.

**Közben javítva:** ha egy órára még nincs közölt magyar határáramlás, a térkép oldalsávja ezt írja ki, és nem „0 MW”-ot; az „éppen nincs közölt korlátozás” és a kiesési adatok hiányának mondata angolul is megvan.

**Megnézve, rendben:** a gázerőmű és a többi technológia rajza és lépései; a 100 % fölötti kihasználtság figyelmeztetése; az elköltözött ábrák (gáztárolók, rámpák, akkumulátor) az új oldalukon; az `adatelemzesek/` hat oldala. Az `elemzesek/` tíz
oldalát a gyűjtő állítja elő a főcímen, az előnézet ezért a főoldalira visz; az új menüvel is megnyílnak (a demó változaton kipróbálva).

**Teszt:** a funkciólista 273 tétel (három új), az új csempék, táblázat és havi átlagár a demó adatból külön számolva; a régi címek próbája kibővült. A Playwright 1.63-ra állt át (Chromium 159). A Ctrl+kattintás próbája ezután a kattintás eseményét
nézi (a lap nem tartja vissza, a link célja külön lapon megnyílik), mert az új lapot a böngésző nyitja, és terhelt gépen szkript nélküli oldalon is elejti néha (293 kattintásból hatszor a 151-es, a CI-ban a 159-es Chromiumon is). A magyar évek oldal
hossza 10 képernyő (eddig 9).

### E64 – Európa-térkép: erőművek, hálózat, áramlás, árak (2027-01-01)

**Ok:** a tulajdonos négy kérése a kezdőlap térképéhez: nyíl csak az Áramlás rétegén legyen, és az Erőművek legyen az alapértelmezett; jelenjen meg a villamosenergia-hálózat az ENTSO-E térképe alapján; az áramlás olyan legyen, mint a
Piac és hálózat oldal áramlási térképe; az árak az ottani zónatérkép színeit kapják.

- **Erőművek az alapértelmezett réteg.** Ország kártyája itt a beépített teljesítménnyel kezdődik (100 MW-tól), a kereső nem vált réteget. Az időtől független rétegeken (Erőművek, Hálózat) a lejátszó nem látszik.
- **Nyíl csak az Áramláson.** Az Ár, a Termelés, a CO₂, a Hálózat és az Erőművek rétegén nincs nyíl.
- **Új Hálózat réteg** (`index.html?r=grid`): 500–750, 380–400, 300–330, 220 és 132–150 kV-os vezetékek, és 35 egyenáramú összeköttetés; minden szint külön ki- és bekapcsolható, rámutatásra a feszültség, az egyenáramúaknál a név, a teljesítmény, a hossz
  és az üzembe helyezés éve olvasható. Alapja a `data-src/entsoe-grid.json` (az ENTSO-E 2024-es hálózati térképének rajzából kiolvasva, nem hivatalos adatállomány); a `scripts/build_europe_grid.py` ebből írja az `assets/gfeugrid.js` fájlt, amely csak
  a réteg megnyitásakor töltődik. A vezetékek terhelését nem mutatja, mert arra nincs nyilvános adatunk.
- **Új áramlási térkép a Piac oldal mintájára:** vonal a két ország közepe között, vastagsága és a nyílhegyek sebessége a teljesítménnyel nő, rajta a MW-érték. Országra kattintva a behozatala narancs, a kivitele kék, a többi halvány, a kártya minden
  szomszédot felsorol. Két kapcsoló (Értékek, Mozgó nyilak), a négy legnagyobb áramlás listája, és a csúszka a meglévő 48 órát fogja át. Ahol egy-egy határ adata hiányzik, az ország a közölt határok egyenlegét kapja, csíkozással jelölve.
- **Egy árskála mindenhol:** világoskéktől sötétkékig, a negatív ár narancs; a kezdőlapon, az országtérképen, az „Egy nap lejátszása” és az „Árak időben” oldalon is. A skála teteje az adatokhoz igazodik.

**Közben javítva:** négy ábrán a csúszka első húzása elveszett, ha éppen futott a lejátszás; a hiányzó erőműlista üzenetét felülírta a később érkező óránkénti adat.

**Teszt:** a főoldal böngészős próbája minden réteget külön néz (nyíl csak az áramláson, a vonalak a mért irányban, vastagság és sebesség, kapcsolók, kijelölés, hálózati szintek, feliratok ütközése); új `test_europe_grid.py` a hálózat forrásával veti össze a
rajzot; a három ártérkép színeinek azonosságát is próba őrzi. A funkciólista 274 tétel.

### E65 – Mennyi villamos energiát termel Európa (2027-01-01)

**Ok:** a tulajdonos kérése: az európai kezdőlap elég karcsú a magyarhoz képest; érdekes a megtermelt villamos energia MWh-ban, főleg hosszabb időre: mennyit termel a nap, a szél és a többi erőmű.

- **Az elmúlt 24 óra számokban** (`index.html#szamokban`): fogyasztás, megtermelt energia, ebből szél és nap (a csúcs órájával), a határokon áthaladt energia, az árzónák átlagára a két szélsővel, a negatív árú zónák száma, CO₂-intenzitás. Kattintás nélkül látszik.
- **Mennyi villamos energiát termel Európa?** (`#energia`): 24 óra, 7 nap, hónap, 12 hónap, év. Nagy összeg TWh-ban és MWh-ban, átlagos teljesítmény, változás egy év alatt; nyolc forrás energiával és részaránnyal; a kiválasztott forrás nyolc legnagyobb
  országa; oszlopos idősor (óránként, 2017 óta havonta vagy évente), ahol egy oszlopra kattintva az az időszak nyílik meg; minden ország és forrás táblázatban.
- **Mi változott 2017 óta?** (`#valtozas`): hét forrás 12 hónapos gördülő összege, és három, az adatból számolt megállapítás.
- **Adat:** a 24 óra és a hét az ENTSO-E óránkénti adatából (`countries.json`), a többi az Eurostat havi nettó termeléséből (nrg_cb_pem). Az `eu-energy.json` fájlt a `scripts/build_eu_energy.py` írja az `eurostat_el.py` kimenetéből; rögzített letöltés, a napja az
  oldalon olvasható. A rendszeres frissítéshez új gyűjtési lépés kellene, ahhoz tulajdonosi jóváhagyás kell. Az Egyesült Királyság és Koszovó kimarad (az adatuk csak nem kereskedelmi célra használható).
- **Hiányok:** Olaszország 2017–2021 között nem bontotta források szerint a gáz-, szén- és biomassza-termelését. A nyers EU-összeg ezért 2022-ben látszólag nagyot ugrana; az oldal a hiányos szakaszt szaggatottan, megszakítva rajzolja, a változást csak a mindkét
  időszakra közlő országokra számolja, és megnevezi, ki hiányzik. A nem bontott termelés az „egyéb” részben van.

**Közben javítva:** az ENTSO-E 2026-12-28. óta pontosan 0 MW német széltermelést közöl (az előrejelzés 43 GW). A kezdőlap, az országoldal és az európai elemzések ezt valódinak vették; most hiánynak számít, az ok kiírásával (`calm` a `gfeuropa.js` fájlban). Lassú gépen a nagyított térkép húzása után kinyílt egy ország
kártyája; most a húzás vége sosem számít kattintásnak.

**Teszt:** új `test_gfeuenergy.js` (időszakok, hiányok, összevetés, óránkénti összegek) és `test_eu_energy.py` (a fájl szerkezete, jogosultság, összefüggések, a készítő); a főoldal böngészős próbája az adatfájlokból számolja újra a kiírt értékeket, és megnézi a hiányzó
fájlok jelzéseit. A funkciólista 280 tétel. A kezdőlap hosszhatára 4,5-ről 7,5 képernyőre nőtt, mert a tulajdonos több tartalmat kért.

### E66 – Hamis nulla szél és nap a Piac oldal térképén (2027-01-01)

**Ok:** az E65 közben kiderült, hogy az ENTSO-E 2026-12-28. óta pontosan 0 MW német széltermelést közöl. A kezdőlap ezt már hiánynak vette, a Piac oldal térképe viszont a nyers adattal számolt: Németország CO₂-értéke 575 g/kWh volt, mert a szél kimaradt belőle.

- Közös szabály a `gf.js` fájlban (`GF.falseZero`, az E67 óta `GF.falseZeros`): pontosan 0 MW szél vagy nap legalább 1000 MW-os előrejelzés mellett hamis nulla. Az ilyen óra összes termelése, megújuló részaránya és CO₂-intenzitása ismeretlen.
- A Piac oldal térképén az érintett zóna csíkozott, a jegyzet megnevezi, és leírja az okot. Az országok CO₂-rangsora az ilyen órákat kihagyja az átlagból.
- A gyűjtő és a tárolt adat nem változott: a nyers érték a forrásé. Az archívum napi átlagaiban ezért a hamis nulla benne marad; ennek javítása a gyűjtőben történhet, ahhoz tulajdonosi jóváhagyás kell.

**Teszt:** a `test_gfjson.js` a szabályt, a `test_piac_browser.py` a térképet nézi ép és hamis nullás adattal.

### E67 – Hamis nulla felismerése előrejelzés nélkül is (2027-01-01)

**Ok:** az E66 élő ellenőrzésén Németország a Piac oldal térképén továbbra is 576 g/kWh-t mutatott. Az E66 szabálya a közölt előrejelzésre támaszkodott, a 09:12-es gyűjtésből viszont minden ország előrejelzése kimaradt (a gyűjtő 420 másodperces időkerete
lejárt). A kezdőlap szabálya is csak addig működött volna, amíg a nullasor eleje benne van a nyolcnapos ablakban.

- **Új, előrejelzéstől független szabály:** ahol egy forrás átlagos termelése legalább 1000 MW (Eurostat, 2025. október – 2026. szeptember), ott a pontosan 0 MW sosem valódi. Szél: Belgium, Németország–Luxemburg, Spanyolország, Finnország, Franciaország,
  Görögország, Írország, Hollandia, Norvégia, Lengyelország, Portugália, Svédország. Nap, nappal: Ausztria, Belgium, Németország–Luxemburg, Spanyolország, Franciaország, Hollandia, Lengyelország, Portugália. Máshol a korábbi két jel marad (erős szél után vagy
  nagy előrejelzés mellett 0), így a kisebb országok csendes óráinak nullája megmarad.
- A `gfeuropa.js` (kezdőlap, országoldalak, elemzések) és a `gf.js` (Piac oldal térképe, CO₂-rangsor) ugyanazt az országlistát használja; az egyezést próba őrzi.
- A negatív naptermelés (éjszakai önfogyasztás) továbbra is 0 MW termelés, nem hiány.

**Teszt:** `test_gfeuropa.js`, `test_gfjson.js` és `test_piac_browser.py` (előrejelzés nélküli, végig nulla német széllel is).

### E68 – Videó mentése az „egy nap mozgásban” jelenetekből (2027-01-01)

**Kérés (tulajdonos):** a mozgó animációk legyenek menthetők MP4-be, LinkedIn-posztokhoz. Jóváhagyva az első lépés: a két „egy nap mozgásban” jelenet.

- **Hol:** a kezdőlap európai és a Magyarország oldal magyar jelenete alatt „Videó mentése” gomb. Az ablakban választható az alak (álló 4:5, 1080 × 1350, LinkedInre és telefonra; fekvő 16:9, 1920 × 1080) és a videó nyelve; a nyitókép azonnal látszik.
  A kész videó letölthető, telefonon megosztható, és szerkeszthető posztszöveg tartozik hozzá. Magától semmi nem kerül ki.
- **Mi van a videóban:** nyitókép kérdéssel (a legtöbbet termelő óra), 24 óra futó órával és óránkénti oszlopokkal, záró kép három számmal; összesen 22 másodperc, hang nélkül. A forrás, az országok száma és a „szemléltető rajz” jelzés végig látszik.
- **Hiány a képen is:** a nagy szél- és naptermelők hiányát csillag és lábjegyzet jelzi minden képkockán (most: szél Írország, nap Németország–Luxemburg nélkül), mert a videó az oldal magyarázata nélkül terjed. Hiányzó óra helye üres, hiányos óra oszlopa halványabb.
- **Ár nincs a videón:** a tőzsdei ár továbbadásának joga nincs tisztázva ([29](29-adatforras-matrix.md)). Az időjárási (Open-Meteo, csak nem kereskedelmi célra ingyenes) és a JAO-adatra épülő ábrák nem kaptak videógombot.
- **Hogyan készül:** új, közös `assets/gfvideo.js`, csak gombnyomásra töltődik. Bármely jelenet menthető, amelynek van `film()` és `story()` tagja; a gomb a `gfscene.js` lejátszójáé, ezért a jelenettel együtt költözik, ha az oldal átrendeződik.
  A böngésző képkockánként kódol (WebCodecs, H.264), az MP4-fájlt saját, rövid kód rakja össze, külső könyvtár nincs. Ahol ez nem megy, valós idejű felvétel készül (MP4, ennek hiányában WebM).
- Az oldalon látható két jelenet képe képpontra azonos maradt (telefonos és asztali szélességen, mindkét nyelven összevetve).

**Nem ellenőrzött:** Safari (iPhone, Mac) és Firefox; a tesztek Chromiumban futnak.

**Következő lépés, külön döntéssel:** az erőművi rajzok, a végigvezetett sémák, a térhatású nézetek és az áramlási térkép.

**Teszt:** új `test_gfvideo.js` (idővonal, összegek, az MP4 szerkezete) és `test_video_browser.py` (gomb, ablak, kész és visszajátszott videó, feliratok, hiányjelölés, tartalék felvétel, megszakítás, telefon). A funkciólista 282 tétel.

### E69 – Az utolsó teljes nap jobb kiválasztása (2027-01-01)

**Ok:** az E68 élő ellenőrzésén a videó 285 GW legnagyobb fogyasztást írt (337 GW helyett). Németország fogyasztása hét órája késett, a jelenet viszont legfeljebb hat órát lépett vissza, ezért az egész ország kimaradt a sorból (csillaggal jelölve).

- A jelenet és a kezdőlap 24 órás csempéi most legfeljebb 12 órát lépnek vissza, és csak akkor, ha a teljesebb kép megéri: óránként legalább 0,4 %. Kis ország késése miatt nem lesz régebbi a kép. Az időszak mindenhol ki van írva.

**Teszt:** `test_gfeuday.js` (késő nagy ország, késő apró ország, 12 órás korlát); a mai három élő adatcsomagon mindháromszor ugyanaz, a 2027-01-01 04:00-kor (budapesti idő) záruló nap látszik, Németország fogyasztásával.

### E70 – Videó az erőművi rajzokból és az európai áramlási térképből (2027-01-01)

**Kérés (tulajdonos):** az E68 második lépése, jóváhagyva: „Erőművi videók mehetnek”.

- **Rajzok:** mind a 33 technológia menthető a Végigvezetett és a 3D nézetből, 23 a Villamos rajzból is (a többinek nincs villamos rajza). A gomb ott van az Erőművek, a Technológia, a Magyar erőművek és a Stabilitás oldalon is, mert a rajzé, nem az oldalé.
  A Sémarajz és a Végigvezetett nézet gombja ugyanazt a videót adja: az egész rajz, aztán részenként egy közelítés nagy felirattal, végül záró kép. Hossza 20–32 másodperc.
- **Nem az erőmű terve:** a videó címe a technológia, nem az erőmű neve, és végig rajta van, hogy az EuroPhase saját, szemléltető rajza. Mért vagy előrejelzett érték nincs rajta; a rendszer-tehetetlenség rajzából ezért kimarad a „Mennyi forgó tömeg van most?” lépés.
- **Áramlási térkép:** a kezdőlapi térkép Áramlás rétegén. 24 egymást követő óra közölt, mért áramlása mozgó nyilakkal, MW-értékekkel, az országok kivitel–behozatal színével; fekvő képen az óra hat legnagyobb áramlása listában is. Hossza 22 másodperc.
  Csak az a határ szerepel, amelyiknek mind a 24 órája megvan (most 76); a jelentős kimaradtak neve végig a képen van (most: Egyesült Királyság–Dánia és –Írország), az érintett ország vonalkázott. Forrás: ENTSO-E; ár és JAO-adat nincs rajta.
- **Hogyan készül:** új `assets/gfdrawfilm.js` (bármely vonalas SVG-rajz filmje) és `assets/gfflowfilm.js` (a térképé), mindkettő csak gombnyomásra töltődik. A rajz egy láthatatlan példányban épül fel a videó nyelvén, az oldalon látható rajz nem változik.
  Az egymásra csúszó vagy félbevágott feliratok közül a videón a fontosabb marad meg. A 33 technológia minden lépését az oldal rajzával képpontonként összevetettem: a feliratokon kívül legfeljebb 1,6 % eltérés.

**Nem ellenőrzött:** Safari (iPhone, Mac) és Firefox; a tesztek Chromiumban futnak.

**Teszt:** új `test_gfdrawfilm.js`, `test_gfflowfilm.js` (tiszta számítások) és `test_rajzvideo_browser.py` (minden technológia minden nézete két nyelven, kész MP4, telefon, kikapcsolt mozgás); a `test_video_browser.py` az áramlási videóval bővült (összegek a nyers adatból, hiányzó óra, kevés adat). A funkciólista 285 tétel.

### E71 – Az ENTSOG–GIE kapacitástérkép beolvasása (2027-01-01)

**Kérés (tulajdonos):** a két európai térkép újratervezése és az ENTSOG–GIE System Capacity Map 2026 feldolgozása. Ez az első csomag: a beolvasó és az ellenőrzés.

- **Beolvasó:** `scripts/import_entsog_capacity.py`, külső könyvtár nélkül, újrafuttatható. 192 számérték, a négy szakaszban 140, 4, 17 és 31; 134 pont, ebből 19 virtuális. Az eredeti sorok és a pontonként rendezett adat külön állomány, sorszámmal visszakereshetően.
- **Hiány:** az egyetlen üres irány (VIP Bereg, Magyarország → Ukrajna) üres marad. A több üzemeltető közös kapacitása egyszer számít.
- **Magyar pontok:** mind a 11 irány értéke egyezik a tulajdonos által megadottal, sorszámmal együtt; automatikus teszt őrzi.
- **Nem nyilvános:** az ENTSOG honlapjának feltételei írásos engedély nélkül tiltják a közzétételt, ezért sem az Excel, sem a feldolgozott adat nincs a tárban és az előnézeten. A részletek és a kérőlevél tervezete: [42](42-entsog-kapacitasterkep.md).

**Teszt:** új `test_entsog_capacity.py`: minden olvasási szabály kitalált táblán; a hivatalos fájlon 19 további ellenőrzés, ha a fájl helyben megvan.

### E72 – Szél- és napenergia-térkép (2027-01-01)

**Kérés (tulajdonos):** a „Hol fúj a szél, hol süt a nap?” térkép teljes újratervezése; a forgó turbinák helyett számszerű, mérnöki megjelenítés.

- **Közös motor:** `gfatlas.js`: folytonos színskála számozott beosztással, nagyítás és mozgatás (egér, ujj, billentyűzet), ütközés nélküli feliratok, teljes képernyő, idővonal. Erre épül a gáztárolói térkép és a gázhálózat is.
- **Rétegek:** szél, nap, együtt × termelés, beépített teljesítmény, kihasználtság, óránkénti változás. A skála a teljes adatsorhoz igazodik, ezért lejátszás közben nem mozdul. Nagyítva az olasz, svéd és norvég árzónák saját értéke látszik.
- **Időjárás külön rétegen:** az Open-Meteo modell szélsebessége, széliránya és napsugárzása a meglévő `wxeu.json` rácsából (1,5° × 2,5°, 3 óránként). A termelésből nem számolunk szelet vagy besugárzást; a réteg modellnek nevezi magát.
- **Hiány:** csíkozott terület és „nincs adat”. Ha a szokásos termelés ötödénél több hiányzik az összegből, a szám elé „legalább” kerül. Dánia és az Egyesült Királyság most egyáltalán nem szerepel az adatban.
- **Beépített teljesítmény:** Eurostat `nrg_inf_epc`, országonként a legfrissebb év (2023–2025), az évszám kiírva; Magyarországnál az ENTSO-E értéke. 100 % fölött figyelmeztetés a két számmal.
- **Részletes alaptérkép:** `gfeumap10.js` (Natural Earth 1:10 millió, 173 KB tömörítve), csak nagyításkor töltődik. A Krímet Ukrajnához rajzolja (ENSZ 68/262. határozat); a többi térkép akkor még a Natural Earth alapbeállítását követte (az áttekintő alaptérkép az E76-ban váltott).
- **Megszűnt:** a forgó rotorok és a sárga kitöltés.
- **A kezdőlap hossza:** a két teljes szélességű térkép miatt 8,0 képernyő lett volna; maradt a 7,5-ös határ (1440×900). A térkép, az idővonal és a panel együtt egy képernyőre fér; a „Mi változott 2017 óta?” tényei az ábra mellé, a „Mennyi villamos energiát termel Európa?” időszakváltója a cím sorába került.

**Teszt:** új `test_szelnap_browser.py` (9 rész, a számok a nyers fájlból), új `test_gfatlas.js`, átírt `test_gfeuwx.js`. A régi közös böngészős teszt a gáztérképre szűkült.

### E73 – Gáztárolói térkép (2027-01-01)

**Kérés (tulajdonos):** a „Mennyi gáz van a tárolókban?” térkép teljes újratervezése; a narancssárga folyadék és a túlméretezett LNG-körök helyett pontos, mérnöki megjelenítés.

- **Hat réteg:** töltöttség, tárolt energia, munkagáz-kapacitás, be- és kitárolás, eltérés egy évhez képest, LNG a hálózatba. Folytonos színskála, országpanel (most, egy éve, eltérés, rangsor), görbe 2021 óta, teljes képernyő, megosztható cím (`?gaz=net.DE`).
- **Egy modul két helyen:** `gfgazmap.js` a kezdőlapon és a Földgáz oldalon. A folyadékszerű kitöltés kódja megszűnt.
- **Előjel, EU-összeg, átsorolás:** a [43-as leírás](43-terkepek-modszertana.md) rögzíti. Az EU-érték a GIE közölt összesítése.
- **LNG:** a hálózati betáplálás és a hajón érkező mennyiség külön; az utóbbit nem gyűjtjük, a panel kiírja. Javítva: a régi szöveg a betáplálást „hajón érkező gáznak” nevezte.
- **Javított hiba:** a forrás az utolsó közölt LNG-nap után az előző értéket ismétli. Az összehasonlítás ezt új napnak vette, és 2 % csökkenést írt; a valódi változás 6 % növekedés.
- **Telephelyek:** 23 LNG-terminál és 97 tároló az OpenStreetMapből, név szerint azonosítva. Aminek nincs ilyen eleme, kimaradt; a lista a 43-as leírásban.
- **Javítás az E72 térképén is:** a részletes alaptérképen Németország szürke maradt, mert ott Luxemburggal külön alak.

**Teszt:** új `test_gaztarolo_browser.py` (10 rész, a számok a nyers fájlból) és `test_gfgazmap.js`; átírt `test_eugaz_browser.py`, `test_gfeugaz.js`; bővített `test_szelnap_browser.py`.

### E74 – Európai gázhálózat (2027-01-01)

**Kérés (tulajdonos):** önálló, interaktív európai gázhálózat-nézet a határpontokkal és a magyar kapcsolatokkal; kitalált nyomvonal, hely vagy áramlási irány nélkül.

- **Új oldal:** `gaz-halozat.html`, a Földgáz témában; a kezdőlapról és a Földgáz oldalról közvetlenül elérhető. Rétegek, országválasztó, „Magyarország” gomb, üzemeltető-szűrő, pontnév-keresés ezen a nézeten belül, teljes képernyő, megosztható cím (`?halo=…`).
- **Valódi geometria:** 83 szárazföldi határpont, 19 tengeri partot érés, a szállítóvezetékek átmérő szerint, az OpenStreetMapből. Négy kapcsolatnak nincs térképi nyomvonala: szaggatott, sematikus vonal.
- **Áramlás:** mozgó nyíl csak a hat magyar határponton, ahol közölt napi adatunk van. A panel az aznapi értéket, a 30 és a 365 napos átlagot mutatja, az idővonal 401 napot.
- **Kapacitás:** a 2026-os ENTSOG–GIE tábla illesztve (`match_gas_capacity.py`), de csak helyi futtatáskor látszik (`?helyi`). A nyilvános oldal nem kéri le, és kiírja, hogy engedélyre vár.
- **Táblázat:** minden pont, oszloponként rendezhető, a térkép szűrőit követi.
- **Közben javítva:** telefonon a nagyítható térképek valóban a képernyő széléig érnek, és a cím nem ér a képmentő gomb alá.
- **Méret:** a hálózati adat 352 KB (tömörítve 120 KB), csak ezen az oldalon töltődik.

**Teszt:** új `test_gfgazhalo.js`, `test_gas_match.py`, `test_gazhalo_browser.py` (8 rész; a kapacitásréteg mesterséges mintával). Módszertan: [43](43-terkepek-modszertana.md).

### E75 – Adatminőség az audit szerint (2027-01-01)

**Kérés (tulajdonos):** a tulajdonosi audit 10.1–10.4 pontja: pontos kihasználtság, az EU-27 és Európa következetes elkülönítése, egységes naptermelési képlet, egységes adatfrissesség.

- **Kihasználtság:** minden oldalon ugyanaz a formázási szabály (`GFCap.pct`); 44 / 9004 MW már nem 0, hanem 0,5 %. 100 % fölött a magyar erőművek első nézete azonnal figyelmeztet, és leírja a lehetséges okot; az érték nincs levágva.
- **Terület:** közös kapcsoló (EU-27, Európa) a kezdőlap három szakaszában. Hat a csempékre, az összesítőre, az országlistára, a táblázatra, a grafikonokra és a megállapításokra. Alapérték: EU-27, mert ott az óránkénti és a havi adat országköre azonos. A víznél a Norvégiával és a nélküle számolt érték is látszik.
- **Naphullám:** a felirat és a magyarázat magyarul és angolul is termeléssel súlyozott átlagidőt mond, képlettel; az időszak nem mutat jövőbeli napot. Ahol egy oldal előrejelzett napot kínál, azt kiírja.
- **Adatfrissesség:** egységes sor (`GFQ.fresh`): jelleg, adat ideje, referenciaidő, a forrás közlése, letöltés, késés, lefedettség. Az óraátállítást és a gáznap végét is helyesen számolja. Amit a forrás nem ad meg, az kimarad.
- **Nem változott:** adatforrás, gyűjtés, adatág.

**Teszt:** bővült a `test_gfeuenergy.js`, `test_gfquality.js`, `test_gfeuan.js`, `test_gfcap.js`, `test_gfhero.js`, `test_gfday.js` és a kezdőlap böngészős tesztje. Módszertan: [43](43-terkepek-modszertana.md).

### E76 – Telefonos használat és záró ellenőrzés (2027-01-01)

**Kérés (tulajdonos):** a tulajdonosi audit 10.5 pontja: ismétlődő navigáció megszüntetése, felismerhetően húzható almenük, ütköző közép-európai térképfeliratok, gombot nem takaró előnézeti jelzés, érintésre vonatkozó útmutató. Utána teljes ellenőrzés és átadás.

- **Ismétlődés:** az ugrósor telefonon nem ismétli a fölötte lévő második sor pontjait; az Erőművek oldalon a „Rajzok” gomb marad.
- **Húzható sor:** minden oldalra görgethető sor széle elhalványul és nyilat kap, amerre még van tovább (`GF.edges`).
- **Térképek:** a kezdőlapi térkép telefonon gombbal és két ujjal nagyítható. A feliratok között nagyobb a hézag, a vonal az országkód széléig tart, így a nyíl hegye nem takar betűt. Az árkép kivágása közel négyzetes, a jelmagyarázata a térkép alatt áll.
- **Fő érték a térkép fölött:** telefonon a szél/nap, a gáztárolói és a gázhálózati térkép fő számát a térkép fölött is mutatjuk, a választott területhez; a teljes panel a térkép alatt van.
- **Útmutatók:** érintőképernyőn koppintásról szólnak, és kimarad belőlük, ami ott nem működik. Egy helyen történik (`GF.tap`), a szövegeket nem kell kétszer megírni.
- **Előnézeti jelzés:** keskeny sáv a fejléc fölött, a lappal elgördül. Az oldal saját kódja helyezi át, ezért a közzétevő programot nem kellett módosítani.
- **Krím:** az áttekintő alaptérkép (`gfeumap.js`) is Ukrajnához rajzolja, ugyanúgy, mint a nagyított (ENSZ 68/262. határozat); eddig a két nézet eltért. A régi, betöltött modulok térképe (`europe-geo.json`) még a Natural Earth alapkészlete.
- **Kevesebb kód:** nyolc oldal nem tölti be a tározós és az elemző modult, ha nem mutatja.
- **Nem változott:** adatforrás, gyűjtés, adatág, `main`.

**Végigjárás:** mind a 29 oldal hat szélességen (360, 390, 768, 1366, 1440, 1920 képpont), magyarul világos és angolul sötét témában: 348 betöltés, programhiba, oldalirányú túlcsordulás, rossz nyelv vagy téma nem volt.

**Teszt:** új a `test_mobil_browser.py` (minden oldal 360 képponton; kezdőlap és árkép 360 és 390 képponton; előnézet 360, 390 és 1440 képponton). Szabályok: [43](43-terkepek-modszertana.md).

**Teljesítmény** (kezdőlap, valódi adattal, három futás középértéke, tömörítés nélküli helyi kiszolgáló; előtte: `c82cd976`, az E72 előtti állapot; a telefonos mérés négyszeresen lassított processzorral és 1,6 Mbit/s hálózattal készült):

| | Telefon előtte | Telefon utána | Asztal előtte | Asztal utána |
|---|---|---|---|---|
| Első tartalom (FCP) | 4,42 s | 4,08 s | 0,11 s | 0,10 s |
| Legnagyobb elem (LCP) | 4,79 s | 4,48 s | 0,44 s | 0,41 s |
| Elrendezés elmozdulása (CLS) | 0,000 | 0,000 | 0,005 | 0,007 |
| Hosszú feladatok többlete (TBT) | 341 ms | 394 ms | 84 ms | 64 ms |
| Letöltés görgetés nélkül | 2406 KB | 2339 KB | 2630 KB | 2646 KB |
| Processzor: szél- és naptérkép állva / lejátszva | folyamatos mozgás, 60–100 % | 0 / 67 % | 60 % | 0 / 57 % |
| Processzor: gáztárolói térkép állva / lejátszva | 48 / 96 % | 0 / 54 % | 45 / 76 % | 0 / 52 % |
| Processzor: a térkép a képernyőn kívül | 0 % | 0 % | 0 % | 0 % |

A processzor-érték egy mag százaléka, grafikus gyorsító nélkül; valódi gépen kisebb. A lejátszás másodpercenként legfeljebb 30 képet rajzol, a számformázók és a téma értéke gyorsítótárban van. A gázhálózat adatát (`gfgasnet.js`, 352 KB) a kezdőlap nem tölti le, ezt teszt rögzíti. Firefox és WebKit ebben a környezetben nem érhető el, ezért minden böngészős teszt Chromiummal futott.

## E77: aki régóta nem közöl, az is hiányzik (2027. január 2.)

**Kérés (tulajdonos):** „Mehet a kezdőlap, a kihasználtság és a Földgáz oldal javítása.” Csak az előnézet változik; a gyűjtő, az adatág és a `main` nem.

- **Kezdőlap, fő szám:** az összeg eddig csak azt nevezte hiányzónak, aki az utolsó 48 órában még közölt. Németország (a hihetetlen nullák miatt) és Dánia (a forrás november óta nem adja) ezért észrevétlenül maradt ki. Most mindenki hiányzónak számít, akit lekérdezünk, és abban az órában nincs termelése; a nagyok névvel állnak (`EU.absent`), a teljes lista a táblázat alatt van. Ha a közlők a szokásos termelés 80 %-át sem adják, a szám „legalább” jelzést kap, ugyanazzal a határral, mint a szél- és naptérképen.
- **Megállapítások:** az arány mellett az áll, hány országra szól. A heti szélsőérték csak olyan órákat vet össze, amelyekből ugyanazok a nagy termelők hiányoznak.
- **Az elmúlt 24 óra:** a megtermelt energia csempéje megnevezi, ki nem közölt egyetlen órát sem.
- **Szél- és naptérkép:** akinek legalább 100 MW beépített teljesítménye van, de a betöltött napokban egyszer sem közölt, üres sorral szerepel: választható, a kapacitása látszik, és a hiányzók között áll. A hiányzók sora a beépített teljesítmény szerint rendezett.
- **Kihasználtság:** összesítésnél a százalék mellett ott a két szám, amelyből készült (közölt termelés / a közlő országok beépített teljesítménye), mert a nevező kisebb a fölötte álló összes kapacitásnál.
- **Földgáz:** ha a forrás nem ad terminálonkénti LNG-adatot, a terminálok térképének és táblázatának a címe és helye sem látszik; az országos táblázat jegyzete egy mondatban elmondja. Amint az adat visszajön, a két rész magától megjelenik. A `gaz.html#lngHost` cím addig is működik.
- **Nem változott:** az értékek kiszámítása. A 212 GW és a 41 % eddig is a közlő országoké volt, csak ez nem derült ki.

**Teszt:** `test_gfeuropa.js` (régóta hiányzó ország, sorrend, alsó becslés, felsorolás), `test_gfeuwx.js` (sosem közlő ország, a nevező), `test_szelnap_browser.py` (a két szám és a felsorolás magyarul, angolul, befér a panelbe), `test_eugaz_browser.py` (nincs üres doboz).

## E78 és E79: a hiányzó német és dán termelés pótlása (2027. január 2.)

**Kérés (tulajdonos):** „És németországról nem tudok máshonnan adatokat szerezni? Mert így elég értelmetlen az egész”, majd „Pótló gyűjtés mehet”.

**Ok:** az ENTSO-E 2026. december 27. 18:00 UTC óta pontosan 0 MW német szelet és napot közöl, december 31. óta a biomassza is töredéke a korábbinak; Dánia termelése november óta hiányzik. A SMARD ugyanonnan veszi az adatot, ezért nála is ugyanaz az óra a határ.

**E78, a gyűjtő (`main`, [181](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/181)):** `potlas.py` félóránként egy-egy kéréssel külön fájlt ír (`potlas.json`). Németország: Energy-Charts (Fraunhofer ISE), Dánia: Energinet (Energi Data Service). A mostani adatfájlok, az adatág története és az éles oldal tartalma nem változik. Szabályok: [README](../README.md).

**E79, az előnézet:**

- **Pótlás (`GF.fillIn`):** a `countries.json` minden betöltésekor fut, ezért minden ábra ugyanazt az értéket kapja. Egy óra vagy teljesen az ENTSO-E-é, vagy teljesen a pótló forrásé. Pótlás akkor kell, ha az ENTSO-E órája hiányos; ha a szél vagy a nap pontosan 0 MW, miközben a másik forrás legalább 100 MW-ot közöl; vagy ha az összeg a másik forrás 85 %-át sem éri el (ép órákban 97–99 %, a hibásakban legfeljebb 45 %). Ha az ENTSO-E megjavul, az oldal magától visszaáll rá.
- **A hibás szakasz vége:** ahova a pótló forrás adata még nem ért el, ott hiány marad, nem nulla. A kezdőlap ezért az utolsó olyan órát mutatja, amelyben Németország is benne van.
- **Forrásjelölés (`GF.filledNote`):** ott áll, ahol pótolt érték látszik: kezdőlap (a fő számok alatt, a Termelés és a CO₂ rétegnél, a táblázatnál, az elmúlt 24 óránál, a mozgó napnál és a videóján), szél- és naptérkép, országlapok, egy nap lejátszása, elemzések, technológiai lapok, Földgáz oldal (gáz az erőművekben), Piac térképe, műszaki nézet. Magyarul és angolul, hivatkozással.
- **Becslés:** ahol a német forrás az utolsó ismert biomasszaértéket ismétli, ott a felirat megmondja, mikortól becslés.
- **Hatás** a január 2-i, 03:00-s (helyi idő) órára: 215 GW helyett 266 GW, 27 ország helyett 31; a nap és a szél aránya 27 % helyett 34 %.

**Ellenőrzés:** 38 közös, ép órán (december 26–27.) a német forrás összege 1,4 %-kal tér el az ENTSO-E-étől; a szél 0,3, a nap 0,5, a földgáz 0,2 %-on belül egyezik. A német fogyasztással és határáramlással összevetve 36 órán át az eltérés átlaga −0,3 GW (a fogyasztás 47 GW). A dán mérlegben 0,7 GW marad; az oka nem ismert.

**Teszt:** `test_gfjson.js` (az óránkénti szabály, a hiba vége, a hiányzó ország, a forrás szövege), `test_potlas_browser.py` (kivett német szél és nap, kivett dán termelés: a pótolt fő szám az ép adatéval egyezik; a forrás minden helyen ott áll, ép adatnál nincs felirat).

## E80: európai rendszerállapot és frekvencia a kezdőlap tetején (2027. január 2.)

**PR:** [183](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/183)

**Kérés (tulajdonos, E80–E88 megbízás):** a látogató az első képernyőn értse meg, milyen állapotban van az európai villamosenergia-rendszer; a frekvencia legyen hangsúlyos.

- **Új sáv a térkép fölött (`gfstate.js`, `gfstate.css`):** balra a frekvencia, mellette hat mutató: fogyasztás, termelés, szél, nap, piaci ár, CO₂-intenzitás. Mindegyik hivatkozás a saját részletes nézetére.
- **Frekvencia:** a legutóbbi mért percátlag három tizedessel, az eltérés mHz-ben, az utolsó 60 perc görbéje az 50 Hz-es vonallal, a mérés ideje és frissessége. A görbe halvány sávja a percen belüli másodperces szélső értékeket mutatja. Kimaradásnál a vonal megszakad. A szinkronterület neve ki van írva. A szám csak új adatfájllal változik, mozgó elem nincs a sávban.
- **Hat mutató:** mindegyiken ott a saját órája és lefedettsége (a fogyasztást és a termelést nem ugyanazok az országok közlik). A ▲ és a ▼ az előző órához mért változás, csak azokból az országokból, amelyek mindkét órára közöltek; ha ők a mostani összeg 90 %-át sem adják, nincs kiírva. A kis vonal az elmúlt 24 óra, csak a végig közlő országokból.
- **Ár:** a most érvényes óra másnapi (day-ahead) ára, az árzónák szokásos fogyasztásával súlyozva; az árzónák száma és az időszak ki van írva.
- **Nyitható részletek a térkép alatt:** a frekvencia 24 órás szélső értékei, a ±50 mHz-es normál sáv és a ±200 mHz-es határ külön, a többi szinkronterület neve; táblázat minden mutató időszakával, állapotával, lefedettségével, számításával és forrásával.
- **Állapotszavak:** friss, késleltetett, hiányos, elavult, nincs adat, becsült, pótló forrásból; a küszöb forrásonként más (`GFState.LIMIT`). Az E84 ezekre épül.
- **Elhelyezés:** telefonon (390×844 és 360×800) a frekvencia, a fogyasztás, a termelés, a teljes térkép és a rétegváltó görgetés nélkül látszik; a másik négy mutató a térkép alatt van. A frekvencia korábban 1184 képpont mélyen kezdődött, most 169 képponton.
- **A frekvencia nem vár a többi adatra:** eddig az országok nagy adatfájlja után töltődött be.
- **Térkép:** asztali gépen alacsonyabb lett, mert a sáv fölötte áll (1440×900-on 722 helyett 610 képpont). Emiatt a rövid áramlási nyilak közelebb érnek az ország középpontjához, az árfeliratok között nagyobb a hely, a bal oldali kísérőszöveg pedig nem érhet rá a keresőre.

**Teszt:** `test_gfstate.js` (számítás), `test_allapot_browser.py` (a szám és a görbe a mért érték, öt képernyőméret, hiányzó és régi adat, minden réteg). A `test_fooldal_browser.py` „a térkép az ablak magasságának 80 %-át tölti ki” ellenőrzése most a sávval együtt számol, mert a megbízás a sávot a térkép fölé teszi; a térképre külön alsó határ is került (66 %). A többi igazított teszt ugyanazt ellenőrzi, csak a termelést és a frekvenciát az új helyén keresi.

## E83: a nyitótérkép információs panelje (2027. január 2.)

**PR:** [184](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/184)

Eddig a térkép jobb oldalán minden rétegen ugyanaz a három szám állt (nap- és szélarány, legdrágább, legolcsóbb ár). Most a panel arra válaszol, amit a réteg mutat (`assets/gfeupanel.js`):

| Réteg | Európa | Kijelölt ország vagy elem |
|---|---|---|
| Erőművek | darab, ismert kapacitás, megoszlás, három legnagyobb, mi nincs benne | az ország erőművei ugyanígy |
| Hálózat | nyomvonal feszültségszintenként, egyenáramú összeköttetések | a kiválasztott vezeték vagy összeköttetés |
| Áramlás | legnagyobb nettó kivitel, behozatal, négy legnagyobb határ, a választott határ két napja | az ország határai irány szerint |
| Ár | legdrágább, legolcsóbb zónák, különbség, negatív árú zónák | a nap árai, legolcsóbb és legdrágább óra, több zónánál zónánként |
| Termelés | összetétel, megújuló arány, legnagyobb termelők, kihasználtság | összetétel és 24 óra |
| CO₂ | súlyozott átlag, legalacsonyabb, legmagasabb, módszertan | az ország értéke és helye a sorban |

Döntések:

- **Az ár rétege a most érvényes órán nyílik**, nem a termelés legutóbbi óráján: a másnapi árak a nap végéig ismertek. A panelen az ár mellett a többi adat a saját, legutóbbi közös órájával áll, ezt ki is írja.
- **A kijelölt ország rétegváltáskor és nyelvváltáskor is kijelölve marad**; vissza a panel tetején lévő „← Európa” gombbal, Esc-kel, vagy a térkép üres részére kattintva lehet.
- A forrásrajz az **alállomások** adatait nem tartalmazza, ezért a panel ezt írja, és nem ad darabszámot.
- A kihasználtság csak azokból az országokból számol, ahol a termelés és a beépített teljesítmény is megvan; a beépített teljesítmény fájlja csak a Termelés rétegen töltődik le.
- Ha Európa nagyobb részének nincs adata, a panel „nincs adat”-ot ír, nem egyetlen ország számát.
- A tíz €/MWh alatti ár egy tizedessel áll, hogy a 0 és a 0,4 ne legyen ugyanaz.

**Teszt:** `test_gfeupanel.js` (számítás kézzel kiszámolható mintán, hat réteg, két nyelv), `test_fooldal_browser.py` `panel` vizsgálata. A korábbi öt fő szám ellenőrzése megmaradt, az új helyén (Termelés és Ár réteg); a négy legnagyobb áramlás listája a bal panelről a jobb panelre került, a teszt ott nézi.

## E82: „Mi a különös ma?” (2027. január 2.)

**PR:** [185](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/185)

A sáv eddig a lap alján állt, és mindig ugyanabból a három témából írt egyet-egyet. Most közvetlenül a nyitótérkép alatt van, és minden figyelt jelenségből a három legnagyobb eltérést mutatja (`assets/gfodd.js`).

**Mit figyel:** nap- és szélarány, erős vagy gyenge szél, negatív ár, árkülönbség, a mai és a tegnapi átlagár, megfordult vagy erős határáramlás, egyetlen határon beáramló nagy rész, szokatlan nettó behozatal, CO₂-intenzitás, nagy órás változás egy ország termelésében, esti rámpa, fogyasztási csúcs, frekvenciakilengés, nem tervezett magyar kiesés, gáztárolók, az EU havi termelése egy évvel korábban.

**Hogyan választ:**

- Minden értéket a **saját közelmúltjához** mér: a legtöbbet az elmúlt hét nap óráihoz, a határáramlást két naphoz (ennyi van betöltve), a frekvenciát az elmúlt egy év napjaihoz. 48 (áramlásnál 36) érték alatt nincs összevetés.
- A pont az eltérés mértéke szórásban, a kisebb országoké kisebb súllyal. Témánként egy jelenhet meg. Ami a legutóbbi látogatáson már szerepelt, az hátrébb kerül, hacsak nem kiugró.
- Ami a következő órában visszaugrik, az adathiba gyanús, és kimarad. Hiányos sorú ország kimarad az összevetésből, nem nullával számol.
- „Rekord” szó nincs, mert egy hét óráiból ez nem derül ki. Egy óra behozatala mellett ott áll, hogy ez nem importfüggőség.

**Kártya:** téma, időszak, megállapítás, vonal a legkisebb, az átlagos és a legnagyobb értékkel és a mostani helyével, indoklás, hivatkozás a részletes ábrára, forrás. Ha nincs elég friss adat, ezt írja ki.

**Gáz:** a 1,6 MB-os gázfájlt a kezdőlap csak a gáztárolói térképhez tölti le. Onnan egy rövid kivonat a böngészőben marad, ebből a következő látogatáson lehet megállapítás, ha négy napnál nem régebbi. Így nincs külön letöltés.

**Teszt:** `test_gfodd.js` (nyugodt hét, tizenkét mesterségesen előidézett eltérés, adathiba, hiányos adat, választás, két nyelv); `test_fooldal_browser.py` `odd` vizsgálata. A korábbi megállapítások ellenőrzései megmaradtak a `test_gfeuropa.js`-ben, az új modulon.

## E81: Változó „Kezdd egy kérdéssel” (2027. január 2.)

**PR:** [186](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/186)

A kezdőlap eddig mindig ugyanazt a három kérdést mutatta. Most egy 66 kérdéses gyűjteményből (`assets/gfkerdeslista.js`) választ hármat, és mind a 66 megtalálható egy új oldalon (`kerdesek.html`, Tudásbázis menü).

**A gyűjtemény:** erőművek 16, piac és hálózat 13, rendszerstabilitás 12, megújulók 9, energiatárolás 8, földgáz 8. A korábbi három kérdés bent maradt. Kérdés csak létező, működő tartalomra mutathat; a hivatkozás célját teszt ellenőrzi.

**Hogyan választ (`assets/gfkerdes.js`):**

- Egyszerre egy műszaki magyarázat, egy friss adathoz kötött kérdés és egy szimuláció, térkép vagy összehasonlítás látszik, három különböző témából.
- Nincs benne véletlen: ami ebben a böngészőben még nem volt, az kerül előre, a sorrend naponta más. Tizennégy hármasig nincs ismétlés.
- Amiről a „Mi a különös ma?” éppen szól, arról nem tesz fel kérdést. Amihez nincs friss adat, az kimarad.
- Nyelv- és témaváltáskor, visszalépéskor hat órán belül ugyanaz a három marad. A „Mutass másik hármat” gomb újratöltés nélkül cserél; magától nem vált.

**Képek:** a saját műszaki rajzaink előnézetei (`scripts/build_previews.py`, WebP), illetve az oldal által már letöltött adatokból rajzolt kis ábrák (térkép, görbe, sávok), időponttal. Ha az adat hiányzik, „nincs adat” áll a helyén. Két elvi görbe (frekvenciaváltozás sebessége, tehetetlenség) szám nélkül. Csak a látható kártyák képe töltődik le.

**Összes kérdés:** témánként csoportosítva, témaszűrővel, ékezet nélkül is működő, kétnyelvű kereséssel. A szűrés az oldal címében is benne van, tehát megosztható. A kérdések és a hivatkozások JavaScript nélkül is olvashatók.

**Későbbre maradt témák (nincs hozzájuk tartalom):** az LNG visszagázosításának műszaki folyamata (a mostani kérdés a betáplált mennyiségről szól), és részletes magyarázat arra, hogyan alakul ki az áreltérés két szomszédos zóna között (most rövid válasz és térkép van).

**Teszt:** `test_gfkerdes.js` (lista, hivatkozások, képek, választás, ismétlés, hiányzó adat); `test_fooldal_browser.py` `questions` és `collection` vizsgálata. Az oldalakat felsoroló tesztekbe bekerült a harmincadik oldal.

## E84: Adatfrissesség és összehasonlíthatóság (2027. január 2.)

**PR:** [187](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/187)

Új oldal: `orszagok-tablazat.html`, „Országok egy táblázatban” (Rendszerkép menü). Minden európai ország egymás alatt: fogyasztás, termelés, szél, nap, határáramlás egyenlege, másnapi ár, CO₂-intenzitás. Két nézete van (`assets/gffriss.js`):

- **Legfrissebb elérhető értékek:** minden mezőben a legutóbbi érvényes érték, a saját időpontjával és állapotával. Összeg itt nincs, mert az időpontok eltérnek.
- **Összehasonlítható állapot:** minden érték ugyanarra az órára szól. Az oszlopok alatt ott a közlők összege és a lefedettség („31/36 ország”). Óránként visszafelé és előre léptethető.

**Három különböző dolog, három különböző jel:** a közölt nulla „0”, a hiány „nincs adat”, a nem hihető közlés (például nappali 0 MW napenergia) „hibás közlés”. Határáramlás-egyenleg csak akkor áll ott, ha az ország minden határáról van mérés. Több árzónájú országnál a legkisebb és a legnagyobb ár látszik.

**Egységes jelzések:** Friss, Késleltetett, Hiányos, Elavult, Nincs adat, Becsült, Pótló forrásból. A szavak és a forrásonként eltérő küszöbök egy helyen vannak (`assets/gfquality.js`, `GFQ.STATES`, `GFQ.LIMIT`), innen olvassa a kezdőlapi sáv, a táblázat és az Adatok oldal lefedettségi táblázata. Az oldalon lenyitható magyarázat ugyanebből a táblából készül. A termelés és a fogyasztás 12 óra után számít elavultnak (a sávban eddig 9 volt), így azonos a `coverage.py` határával.

**Kezdőlap:** a rendszerállapot lenyitható táblázata jelzi, melyik mutató becsült, illetve melyikben van pótló forrásból származó termelés, és ide vezet tovább. A német és a dán pótlás (E78–E79) változatlan, a pótolt értékek mellett P áll, a forrás a táblázat alatt.

**Teszt:** `test_gffriss.js` (időpontok, összegek, hiány, nulla, hibás közlés, pótlás, lefedettség, közös küszöbök), `test_friss_browser.py` (két nézet, léptetés, rendezés, angol, telefon, hiányzó adatfájl).

## E85: A kezdőlap tartalmi sorrendje (2027. január 2.)

**PR:** [188](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/188)

**Sorrend:** rendszerállapot és frekvencia → erőművi nyitótérkép → Mi a különös ma? → Kezdd egy kérdéssel → Az elmúlt 24 óra számokban → Európa egy nap mozgásban → szél és nap → gáztárolók → mennyi villamos energiát termel Európa → mi változott 2017 óta → további elemzések. Előbb a mostani állapot, utána a hosszú távú adatok. A szakaszok címe (`#nap`, `#energia`, …) nem változott, a régi hivatkozások működnek.

**Kevesebb ismétlés:** a német és a dán pótlás hosszú magyarázata eddig négy helyen állt teljes terjedelmében. Most a lenyitható „Mutatók, források, a frekvencia 24 órája” rész tartalmazza, a többi helyen rövid sor nevezi meg a forrásokat, hivatkozással. Az „Európa egy nap mozgásban” jelenet számítási magyarázata az óránkénti táblázat lenyíló részébe került.

**További elemzések:** a két élő kártya (ki ad el és ki vásárol; 24 órás átlagár) tömörebb lett, mellettük hat hivatkozás. A szerző és a teljes forráslista közvetlenül alatta, a láblécben áll.

**Telefonon:** az elmúlt 24 óra nyolc mutatója keret nélküli sorokban, a lenyitható részek egymás alatt, egy-egy sorban.

**Javított hiba:** a „Kezdd egy kérdéssel” fejlécében a képmentés gombja 1440 képponton eltakarta az „Összes kérdés” hivatkozást.

**Teszt:** `test_spa.py` (sorrend), `test_fooldal_browser.py order` (sorrend, takarás, hivatkozások), `test_potlas_browser.py` (a hosszú magyarázat egy helyen, a források mindenütt megnevezve), `test_oldalak_browser.py` (oldalhossz, változatlan határral).

## E86: Kereső az egész oldalhoz (2027. január 2.)

**PR:** [189](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/189)

Nagyító minden oldal fejlécében, asztali gépen és telefonon is. A „/” és a Ctrl+K is megnyitja. Telefonon teljes képernyős. A korábbi országkereső a térképen változatlan.

**Mit talál meg:** 33 fogalom rövid, kétnyelvű meghatározással, mind a 31 oldal, az oldalak ábrái és elemzései, 36 ország, 33 technológia és a rövid adatlapok, mind a 66 kérdés, és kb. 1900 erőmű a térkép két adatfájljából. A találatok fajtánként csoportosítva állnak, a legjobb fajta elöl; mindegyik közvetlenül a tartalomhoz visz (erőmű lapja, ország lapja, az oldal szakasza, a technológia rajza).

**Hogyan keres:** magyarul és angolul, ékezet nélkül, rövidítéssel (CCGT, PHS, BESS, aFRR), rokon szóval (inercia, kacsagörbe, tőzsdei ár), toldalékkal, egy betű elgépeléssel. Minden beírt szónak egyeznie kell. Találat nélkül az „Összes kérdés” oldalt ajánlja.

**Helyben működik:** külső szolgáltatás nincs, a beírt szó nem hagyja el a böngészőt. A tárgymutató (`assets/gfkeresolista.js`, 60 KB) és az erőműlista csak az első megnyitáskor töltődik le, egy keresés néhány ezredmásodperc. A tárgymutatót a `scripts/build_kereso.js` építi a kész oldalakból; a fogalmak és a rokon szavak a `scripts/kereso.json` fájlban vannak. Az oldalak építése magától frissíti.

**Telefonos fejléc:** a kereső gombja mellett a márkanév, a nyelvváltó és a menü 320 képponttól egy sorban elfér.

**Teszt:** `test_gfkereso.js` (friss tárgymutató, minden cél létezik, a megbízás tizenhárom példája, ékezet, rövidítés, rokon szó, elgépelés, sebesség), `test_kereso_browser.py` (gomb minden oldalon, billentyűk, telefon, angol, hiányzó fájl, országkereső).

## E87: Vizuális és mobilos finomhangolás (2027. január 2.)

**PR:** [190](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/190)

A kezdőlap átnézve hat méretben (360, 390, 768, 1366, 1440, 1920 képpont), magyarul és angolul, világosban és sötétben. Ami változott:

- **Fejléc:** a kereső, a mozgás, a téma és a nyelv gombja egyforma; a két apró betűjel helyén éles rajzolt ikon. Az angol menüsor 1366 képponton és a legszélesebb betűvel is egy sorban marad.
- **Átfedések:** angolul a termelési szakasz címe a kapcsolóra csúszott, a gáztároló táblázat két oszlopfeje egymásra. A cím és a kapcsoló most közös sorban áll, és ha nem fér el, a kapcsoló a cím alá kerül; az angol cím rövidebb.
- **Térképpanel:** a legnagyobb erőművek mellett országkód áll, így egy sorban marad; alacsony kijelzőn is a teljes szöveg látszik, görgetés nélkül.
- **Telefon, első képernyő:** a dátum legfeljebb két sor, a frekvencia, a térkép és a rétegváltó egyszerre látszik; az utasítás rövidebb („Koppints országra vagy erőműre”).
- **Egységek:** az állapotsáv ideje magyarul „03–04 óra”; a táblázatban az egység csak a sorfejben áll; az angol egyes szám („1 price zone”) javítva.
- **Szövegek:** a termelési szakasz megjegyzése a kiválasztott időszak hiányait írja ki, egy mondatban.

**Teszt:** `test_fooldal_browser.py polish` (fejlécgombok, panel, telefonos első képernyő; a címek, kapcsolók és táblafejek átfedése négy szélességen, két nyelven).

## E88: Tesztelés és teljesítmény (2027. január 2.)

**PR:** [191](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/191)

### Mérések (kezdőlap, ugyanaz a gép, ugyanazok az adatok, három futás középértéke)

| | telefon, előtte (E79) | telefon, utána | asztal, előtte (E79) | asztal, utána |
|---|---|---|---|---|
| a frekvencia száma látszik | 13,0 mp | 8,9 mp | 0,34 mp | 0,33 mp |
| első tartalom | 4,1 mp | 4,0 mp | 0,09 mp | 0,08 mp |
| elrendezés-ugrás | 0 | 0 | 0,008 | 0,006 |
| letöltés az első képernyőhöz | 2401 kB, 40 kérés | 2322 kB, 33 kérés | 2709 kB, 45 kérés | 2497 kB, 37 kérés |
| a lap hossza (valós adat) | 11 073 képpont | 10 678 képpont | 6540 képpont | 6373 képpont |

Telefon: 390 × 844, négyszer lassított processzor, 1,6 Mbit/s, tömörítés nélküli helyi kiszolgáló; az élő oldal tömörítve küld, ott gyorsabb. A lapon a legnagyobb elem most maga a frekvencia számértéke, ezért a „legnagyobb tartalom” mérőszám a frekvencia megjelenésével esik egybe; előtte az oldal címe volt az. A processzor lefoglaltsága betöltéskor telefonon mérésenként 0,1–0,35 mp között szór, ebben nincs kimutatható javulás.

### Amit a mérés és a tesztek hoztak elő, és javítva van

- **A kezdőlap nyolc közös stíluslapot (92 kB) fölöslegesen töltött le.** Egyetlen szabályuk sem illett semmire; a kezdőlap kihagyja őket. Teszt őrzi: ha egyszer mégis kellenének, jelez.
- **Közvetlen címről a termelési szakasz üres maradt** (`index.html#energia`): az új sorrend óta a betöltése a tőle távol került „elmúlt 24 óra” szakaszhoz volt kötve. Most bármelyik szakasz elindítja.
- **Az „Országok egy táblázatban” oldal betöltéskor ugrott** (0,63 → 0,01): a táblázat helye előre foglalt.
- **A „Mi a különös ma?” kártyái a pótolt német és dán termelésből számolt megállapításokra is „ENTSO-E”-t írtak.** Most a valódi forrás áll ott (például Energy-Charts), és a cím is azt a területet nevezi meg, amelyre a szám szól (Németország, Luxemburg nélkül). Egy ország a saját hetével csak azonos forrású órákban mérhető össze, így a forrásváltás nem látszhat eltérésnek vagy egyórás ugrásnak.
- **A fejléc 320 képponton kilógott** a kereső gombjával (E86): javítva.

### Animációk

A kezdőlap tetején állva nem fut képkocka-számítás. A „nap mozgásban” jelenet csak a képernyőn mozog, az áramlási nyilak csak az Áramlás rétegen, és elgörgetve megállnak. Csökkentett mozgásnál semmi sem mozog.

### A megbízás kötelező tesztjei

| Mit kell igazolni | Hol |
|---|---|
| frekvencia értéke, láthatósága, görbéje; hiányzó és elavult adat; az állapotsáv számításai | `test_gfstate.js`, `test_allapot_browser.py` |
| kérdések változatossága, ismétlés, hivatkozások, nyelv- és témaváltás, visszalépés | `test_gfkerdes.js`, `test_fooldal_browser.py questions`, `test_hivatkozasok.py` |
| „Mi a különös ma?” küszöbei, visszavezethetősége, sok lehetséges téma | `test_gfodd.js`, `test_fooldal_browser.py odd` |
| térképrétegek, panel, országválasztás | `test_gfeupanel.js`, `test_fooldal_browser.py layers, panel` |
| két nézet, állapotjelzések, hiány és valódi nulla | `test_gffriss.js`, `test_friss_browser.py` |
| német és dán pótlás | `test_potlas.py`, `test_potlas_browser.py` |
| kereső, billentyűzet, telefon | `test_gfkereso.js`, `test_kereso_browser.py` |
| meglévő animációk és videómentés | `browser_*.py`, `test_video_browser.py`, `test_rajzvideo_browser.py` |
| első képernyő hat méretben, átfedések, fölösleges letöltés | `test_fooldal_browser.py polish, styles`, `test_allapot_browser.py` |
| sebesség, elrendezés-ugrás | `test_perf_browser.py` |
| Safari motorja (WebKit) | a távoli tesztsor `safari-engine` lépése |

Firefox ebben a környezetben nem volt elérhető. Két régi teszt megbízhatóbb lett, az állításuk nem változott. Az ábrák táblázatnézetét vizsgáló teszt végiggörget a lapon, mert a lejjebb álló ábrák csak ekkor töltődnek be; a Piac oldal kártyasorrendjét a kész lapon méri, nem betöltés közben.

### Később fejleszthető, mert ma nincs hozzá adat vagy tartalom

- LNG-visszagázosítás folyamata; terminálonkénti LNG-adat.
- Részletes magyarázat arra, miért tér el két szomszédos zóna ára (határkapacitás, határmenti árképzés).
- Dánia és a skandináv országok saját frekvenciája: nyilvános, folyamatos forrás kell hozzá.

## E89: Átállás a főcímre (2027. január 2.)

**PR:** [192](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/192)

- A tulajdonos kérésére az új oldal (E01–E88) a https://europhase.eu/ címre került. Az összeolvasztott tartalom bájtra azonos azzal, amelyen a teljes távoli tesztsor 25/25 zöld volt.
- Előtte a közzététel minden lépése lefutott helyben is, az élő adatfájlokkal: 97 oldal, egy hiba sem; a régi oldalak címei az új megfelelőjükre visznek.
- Az első közzététel megállt a saját tesztjeinél, a régi oldal addig érintetlen maradt: a hálózati réteg tesztje a `shapely` csomagot használja, amely a PR-ek tesztgépén megvan, a közzétevő gépen nem volt. A közzététel most a tesztek előtt telepíti ([194](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/194)). Tanulság: élesítés előtt az offline tesztsort olyan környezetben is le kell futtatni, ahol csak a `requirements.txt` csomagjai vannak.
- Új adatgyűjtés nem indult. Egy új lépés van: az országonkénti lefedettség (`coverage.json`) a már meglévő fájlokból készül. A `data` ág nem változott.
- Az `/uj/` előnézet megmaradt: a gyűjtőág következő csomagjai továbbra is ott látszanak először. A főcímre a `main` ágból kerül ki minden, ehhez továbbra is a tulajdonos jóváhagyása kell.
