# GridFlow Analytics v3 – előrehaladás

> **Lezárt napló (2026-12-27).** A bejegyzések az akkori állapotot rögzítik; nem tennivalók. A mostani állapot: [app/docs/35-haladas.md](app/docs/35-haladas.md).

> **2026-12-24 · Tulajdonosi döntés:** a GridFlow v2 különálló, kikapcsolt projekt; a v3 semmit nem olvas belőle és nem függ tőle (a v2-t érintő workflow-k kivezetve, `app/tests/test_no_v2.py` őrzi). Az alábbi bejegyzések az akkori állapotot rögzítik, a bennük szereplő v2-hivatkozások csak történeti jegyzetek.

2026. december 25. (éjszakai program) · külön ágak, mainbe nem olvasztva

- EuroPhase – pull requestek: #66 közzétételi biztonság, #67 SEO, #68 angol nézet, #69 betöltés, #70 mobil, #71 havi földgázmérleg (Eurostat), #72 kapcsolt termelés kalkulátor, #73 átadás és specifikációk, #74 akadálymentes elnevezések.
- Részletek, mérés, nyitott pontok és döntési lista: [app/docs/atadas-2026-12-25.md](app/docs/atadas-2026-12-25.md).

2026. december 13. · `development/v3-source-port`

- A v3 saját alkalmazásforrása az `app/` könyvtárban van. A [vizuális alap](https://github.com/szokesandor1986/GridFlow-Analytics-v2/tree/70adae1715ba5f4c1f918efcdc614414568e809e) után külön commitban kerültek be a historikus számítási javítások, majd a [v2 integrációs állapot](https://github.com/szokesandor1986/GridFlow-Analytics-v2/tree/b542ddac207c2da7dfac60b26aa0c5fd46cfc642) mérnöki és kétnyelvű fejlesztései.
- A meglévő földrajzi geometria, az interaktív műszaki ábrák, az egyvonalas és axonometrikus alállomási nézet, a napi energetikai adatok, a piaci, időjárási és gáznézet, valamint az Adattár az átvett alkalmazás része. A v3 saját négy ellenőrző workflow-ja és az azokba ágyazott próbák megvannak. Ezek az alkalmazást a v3 checkoutjából futtatják.
- A historikus integrációs ellenőrzés a rögzített [v2-adatpillanatképet](https://github.com/szokesandor1986/GridFlow-Analytics-v2/tree/fefe7a6587c502fa4bf254100a10eae45de1e85c) használja. Az adatág és a publikált v2 JSON-ok olvasási bemenetek. A meglévő Pages-konfiguráció a korábbi eljárást használja. Az alkalmazás átvitele során a v2 GitHub Actions automatizmusai nem kerültek át.
- Helyben sikeres a teljes Python historikus teszt, a GFHist, a 64 napi energetikai ellenőrzés, a statikus oldalszerkezeti teszt és a közös Playwright-regresszió 320, 390 és 1440 pixeles szélességen mindkét témában. Az asztali alállomási ábrát és a mobilos térképet a futás képernyőképein is átnéztem. A forrásfájlok egyezését és a korábbi automatizált próbák tartalmát külön ellenőriztem.
- A hátralévő termékmunka kiindulópontja az [alkalmazás átadása](app/PROGRESS.md). Következő a havi tartalékadatok és a fennmaradó feliratok rendezése, utána a térképes és műszaki ábrák célzott végellenőrzése.

## A ChatGPT-vel egyeztetett alapkoncepció

A GridFlow független, adatvezérelt, magyar–angol villamosenergia-rendszerelemző és szakmai publikációs felület. Az egységes rendszerkép a termelés, fogyasztás, piac, hálózat és időjárás összefüggéseit teszi vizsgálhatóvá. A hat fő fejezet a Rendszerkép, az Erőművek, az Energiapiac, a Hálózat, az Elemzések és az Adattár. Az átvétel megőrzi a részletes, szerkeszthető és kattintható műszaki ábrákat, az animációkat és az adatminőségi megkülönböztetéseket.

| Csomag | Ellenőrzési terület |
| --- | --- |
| 05/E | Térképi erőművek és fizikai határáramlások |
| 05/F | JAO hálózati korlátok és kereskedelmi kapacitásjelzések |
| 05/G | Európai rendszerkép |
| 05/H | Teljes térképes audit, integráció és interakciók |

A három térképi nézet az átvett térképmódokban megtalálható. A 05/H teljes eredeti elfogadási listája még nincs igazolva. Az aktuális regresszió és a képernyőképek a további audit kiindulópontjai.

## GitHub- és vizuális ellenőrzés

- A v3 négy, publikálás nélküli ellenőrzése sikeres az átvett alkalmazáson. [05B térképi design](https://github.com/szokesandor1986/GridFlow-Analytics-v3/actions/runs/49144004523), [05C–D térképi interakciók](https://github.com/szokesandor1986/GridFlow-Analytics-v3/actions/runs/49144604036), [kétnyelvűség](https://github.com/szokesandor1986/GridFlow-Analytics-v3/actions/runs/49144004469), [integrált hálózati próba](https://github.com/szokesandor1986/GridFlow-Analytics-v3/actions/runs/49144864486).
- A tesztek külön célozzák a prototípus és az alkalmazás vezérlőit, elkülönítik a kijelölés vizuális rétegét a hálózati alapgeometriától, és ellenőrzik mindkét alállomási ábrát. A módosítások az ellenőrző workflow-kban vannak, az alkalmazás vizuális és számítási forrása egyezik az átvett integrációs pillanatképpel.
- A helyi v3 felületen a 390 és 1440 pixeles alállomási nézet, valamint a mobilos térkép képernyőképen is ellenőrizve. A helyi újraszámolt archívummal 2025 júliusára az Adattár 730/744 órát és a hét határra vonatkozó angol forrássort jeleníti meg.

## V3 tesztkiadás és havi tartalékenergia

- A havi tartaléknézet az archivált GWh-értékeket olvassa. Az éves nézet a rendelkezésre álló havi értékeket összegzi a meglévő 70%-os időbeli súlyküszöb mellett. Hiányzó havi energia esetén nem következtet új értékre a havi átlagteljesítményből. A régi összesítéseket becslésként jelöli, az órás mintaszám ismeretlen marad.
- Az Adattár állapotsora, a havi forrásfeliratok és a hiányzó archívum üzenete követi a magyar–angol nyelvváltást.
- A jóváhagyott v3 Pages-tesztkiadás a fejlesztői ág saját `app/` forrásából épül. A kiadás előtt egységteszt és böngészős gyorsteszt fut. A nyilvános forrásjelző rögzíti az alkalmazás és a bemeneti, csak olvasott v2-archívum commitját.

- A helyi historikus egység- és böngészőteszt, a napi nézet és a panoráma egységtesztje, valamint a statikus oldalszerkezeti teszt sikeres. A próbagenerálás tíz elemzési oldalt készített.
- Az első Pages-futást a `github-pages` környezet áglistája megállította a runner előtt. A build és a publikálás külön jobba került, a telepítési környezet védelme a publikálási jobra vonatkozik. [Első futás](https://github.com/szokesandor1986/GridFlow-Analytics-v3/actions/runs/49145923729)

- A [v3 Pages buildje](https://github.com/szokesandor1986/GridFlow-Analytics-v3/actions/runs/49146316104) sikeres. A csomag a v3 saját alkalmazásából, a v2 csak olvasott adatpillanatképével készült. A gyorsteszt 320, 390 és 1440 pixelen mindkét témában átment. [Tesztcsomag](https://github.com/szokesandor1986/GridFlow-Analytics-v3/actions/runs/49146316104/artifacts/16689204369) · [Képernyőképek](https://github.com/szokesandor1986/GridFlow-Analytics-v3/actions/runs/49146316104/artifacts/16689499001)
- A tulajdonos jóváhagyásával a v3 `github-pages` ágszabályaihoz a `main` mellé a `development/v3-source-port` pontos neve került. Az újraindított publikálási job sikeresen befejeződött. A nyilvános főoldal 200-as választ ad, a havi tartalékenergia-javítás elérhető, és a forrásjelző a `016ecc33d43794724410cb25879313ae0bf372e5` alkalmazásbuildet valamint a `fefe7a6587c502fa4bf254100a10eae45de1e85c` v2 adatági pillanatképet mutatja. [Élő v3 tesztoldal](https://szokesandor1986.github.io/GridFlow-Analytics-v3/) · [Pages-futás](https://github.com/szokesandor1986/GridFlow-Analytics-v3/actions/runs/49146316104)

## 2026-12-15 · Átadás Claude felülvizsgálatához

- V3 alapcommit `fec84b0`, helyi termékcommit `4026eb5`, ág `development/v3-source-port`.
- Az órás térkép a HU fogyasztást, a nyolc termelési csoportot, a hét fizikai határt és a másnapi árat UTC szerint illeszti. Egy erőműnél csak a kiválasztott órához illeszkedő egységmérés jelenik meg. A piaci idősor dátumai és jelmagyarázata magyarul és angolul követik a nyelvváltást.
- Célzott ellenőrzések: piac 63/63, rendszerkép 56/56, térképmotor 84/84. Az archív próba lefedte a 23 és 25 órás napot, a részleges és hiányzó közlést, a negatív árat és a valódi nullát. Chrome-próba sikeres 320, 390 és 1440 px-en, magyar–angol–magyar váltással és mozgáscsökkentéssel. A 390 és 1440 px-es rendszerképet képen is ellenőriztem.
- Az előnézet helyi, a csomaghoz letöltött magyar órás archívum 2026-os. A letöltési forrás a v3 már publikált pillanatképe. A december 13-i 02:00 CET minta fogyasztása 5128 MW, közölt termelése 3336,3 MW, nettó importja 1788 MW, mérlegeltérése 3,7 MW.
- Claude olvasási feladata a licenc- és forrásjegyzék, valamint a commit felülvizsgálata. Nyitott a régebbi SPA-teszt 14, Claude által jelzett eltérésének v3-as ellenőrzése és a fennmaradó fordítások. A fejlesztői ágra küldött alkalmazásfájlok a jelenlegi workflow szerint Pages-telepítést indítanának. A változtatások helyi commitban várnak felülvizsgálatra.
