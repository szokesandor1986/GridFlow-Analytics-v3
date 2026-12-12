# GridFlow Analytics v3 – fejlesztői előnézet

Ez a repository a GridFlow Analytics **különálló, tesztelhető előnézeti környezete**.

- Az éles projekt: [GridFlow-Analytics-v2](https://github.com/szokesandor1986/GridFlow-Analytics-v2).
- A felület forrása: a v2 `development/gridflow-visual` ága.
- A historikus állományok forrása: a v2 `data` ága.
- Az aktuális közölt adatok forrása: a már közzétett v2 GitHub Pages-oldal.
- Az előnézet **nem gyűjt új ENTSO-E, HUPX, JAO vagy időjárási adatot**.
- A v2 eredeti forrásfájljait, térképeit, erőművi grafikáit, adatcsatornáit nem módosítja.
- A v2 automatizmusait nem másolja át futó workflow-ként.

## Első aktiválás

1. A v3 repositoryban válaszd: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Válaszd: **Actions → GridFlow v3 – csak olvasható előnézet → Run workflow** (vagy a workflow fájl első push-ja után ellenőrizd az automatikus futást).
3. Sikeres telepítés után: https://szokesandor1986.github.io/GridFlow-Analytics-v3/

Az oldal egy pillanatfelvétel, **nem valós idejű adatfolyam**. A frissítéshez újrafuttatható az előnézeti workflow. Ha az éles forrásadat nem hozzáférhető, a közzététel hibával leáll, nem helyettesítjük mesterséges értékekkel.

A harmadik felek adataira és térképeire az eredeti GridFlow forrás- és licencmegjelölései vonatkoznak; az előnézet nem ad új felhasználási engedélyt.
