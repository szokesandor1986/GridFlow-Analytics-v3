# GridFlow Analytics v3

A GridFlow Analytics magyar és angol nyelvű mérnöki elemzőfelület a villamosenergia-rendszerhez. Az alkalmazás forrása az [app/](app/) alatt található. Az [alapkoncepció és műszaki követelmények](app/AGENTS.md) rögzítik a térképek, mérnöki ábrák és adatok kezelését.

## Forrás és ellenőrzés

- Az alkalmazás alapja a [v2 vizuális pillanatképe](https://github.com/szokesandor1986/GridFlow-Analytics-v2/tree/70adae1715ba5f4c1f918efcdc614414568e809e). Az adatminőségi, mérnöki és kétnyelvű fejlesztéseket a [v2 integrációs pillanatképéből](https://github.com/szokesandor1986/GridFlow-Analytics-v2/tree/b542ddac207c2da7dfac60b26aa0c5fd46cfc642) vittük át.
- A v3 ellenőrző workflow-i a saját fejlesztői ág forrását használják. A historikus integrációs próba a [rögzített v2 adatági pillanatképet](https://github.com/szokesandor1986/GridFlow-Analytics-v2/tree/fefe7a6587c502fa4bf254100a10eae45de1e85c) olvassa. Az aktuális közlések a már publikált v2 JSON-fájlokból érkeznek.
- A helyi demós böngészőteszt az `app/` könyvtárból a `python tests/browser_gridflow.py` paranccsal fut. A historikus egységtesztekhez a `python -I tests/test_hist.py` és a `node tests/test_gfhist.js` használható.

## A meglévő Pages-előnézet

A publikus előnézet saját telepítési folyamata jelenleg a v2 `development/gridflow-visual` ágából állítja össze a weboldalt, a v2 `data` ágát és a már publikált v2-pillanatképeket olvasva. A telepítés átállításához külön jóváhagyás szükséges.

## Első aktiválás

1. A v3 repositoryban válaszd: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Válaszd: **Actions → GridFlow v3 – csak olvasható előnézet → Run workflow** (vagy a workflow fájl első push-ja után ellenőrizd az automatikus futást).
3. Sikeres telepítés után: https://szokesandor1986.github.io/GridFlow-Analytics-v3/

Az oldal egy pillanatfelvétel, **nem valós idejű adatfolyam**. A frissítéshez újrafuttatható az előnézeti workflow. Ha az éles forrásadat nem hozzáférhető, a közzététel hibával leáll, nem helyettesítjük mesterséges értékekkel.

A harmadik felek adataira és térképeire az eredeti GridFlow forrás- és licencmegjelölései vonatkoznak; az előnézet nem ad új felhasználási engedélyt.
