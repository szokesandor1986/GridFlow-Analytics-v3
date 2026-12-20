# GridFlow Analytics v3

A GridFlow Analytics magyar és angol nyelvű mérnöki elemzőfelület a villamosenergia-rendszerhez. Az alkalmazás forrása az [app/](app/) alatt található. Az [alapkoncepció és műszaki követelmények](app/AGENTS.md) rögzítik a térképek, mérnöki ábrák és adatok kezelését.

## Forrás és ellenőrzés

- Az alkalmazás alapja a [v2 vizuális pillanatképe](https://github.com/szokesandor1986/GridFlow-Analytics-v2/tree/70adae1715ba5f4c1f918efcdc614414568e809e). Az adatminőségi, mérnöki és kétnyelvű fejlesztéseket a [v2 integrációs pillanatképéből](https://github.com/szokesandor1986/GridFlow-Analytics-v2/tree/b542ddac207c2da7dfac60b26aa0c5fd46cfc642) vittük át.
- A v3 ellenőrző workflow-i a saját fejlesztői ág forrását használják. A historikus integrációs próba a [rögzített v2 adatági pillanatképet](https://github.com/szokesandor1986/GridFlow-Analytics-v2/tree/fefe7a6587c502fa4bf254100a10eae45de1e85c) olvassa. Az aktuális közlések a már publikált v2 JSON-fájlokból érkeznek.
- A helyi demós böngészőteszt az `app/` könyvtárból a `python tests/browser_gridflow.py` paranccsal fut. A historikus egységtesztekhez a `python -I tests/test_hist.py` és a `node tests/test_gfhist.js` használható.

## Nyilvános v3 tesztoldal

A jóváhagyott v3 Pages-telepítés a `development/v3-source-port` ág `app/` könyvtárából építi a [tesztoldalt](https://szokesandor1986.github.io/GridFlow-Analytics-v3/). A telepítéshez a böngészős gyorstesztnek sikeresen le kell futnia. A `preview-source.txt` rögzíti az alkalmazás és a bemeneti archívum Git-azonosítóját.

A tesztoldal a v2 adatágának és a már publikált v2 JSON-fájloknak a pillanatképét olvassa. A frissítéshez a v3 Pages-workflow indítható a fejlesztői ágon.

A harmadik felek adataira és térképeire az eredeti GridFlow forrás- és licencmegjelölései vonatkoznak; az előnézet nem ad új felhasználási engedélyt.
