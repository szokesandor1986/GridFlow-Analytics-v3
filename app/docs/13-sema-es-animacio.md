# 13 – Séma-nézet az Erőművek szekcióban

Állapot: 2026-12-16, ág: `development/v3-claude-sema`. Nem összeolvasztott, PR-ben felülvizsgálatra vár.

## Mi készült

- **Két nézet minden technológiához.** A „Séma” és a „Térhatású” gomb a technológiaválasztó mellett van. Az alapértelmezés a térhatású nézet (a meglévő tesztek ezt várják), a választás a `gf-eng-view` kulcson marad meg.
- **A Séma nézet a meglévő, részletes GFPlant-ábrákat használja** (`gfplant.js` + `gfplant-scenes*.js`): CCGT (technológiai és egyvonalas változat), atomerőmű (primer, szekunder, villamos), vízerőmű, szélerőmű, naperőmű, akkumulátoros tároló. Ezek az eredeti, részletes, animált rajzok: közegrétegek, kattintásra nagyítás, adatlap, végigvezetés, mozgás-szüneteltetés. A saját, egyszerű `gfblock` sémák csak az alállomás (egyvonalas rajz) ábrájához maradtak meg, mert ahhoz nincs GFPlant-jelenet.
- **Paraméter-csúszkák és számítás a GFPlant-ben.** A jelenetek `controls` és `calc` mezői eddig nem jelentek meg önálló használatban. Most a rajz fölött csúszkák vannak (pl. szélsebesség, névleges teljesítmény, rotorátmérő), alatta a számított értékek táblázata a képlettel és a feltételezésekkel. A rajz a csúszkával együtt változik.
- **Teljes angol fordítás a részletes ábrákhoz.** `gfplant-i18n.js` (lokalizáló) és `gfplant-en.js` (szótár, 1006 bejegyzés). A kulcs a magyar szöveg, a számok `{n}` helyőrzővel; a tizedesvessző angolban pont, az ezres elválasztó vessző. A fordítatlan szöveg magyarul marad és bekerül a `GFPlantI18n.missing` listába, nem tűnik el.

- **Összefésülés a PR #4-gyel (2026-12-16).** A PR #4 (CCGT-folyamatábra, animálható térhatású berendezésnézetek) bekerült a `development/v3-source-port` ágba. A két munka együtt él: a „Séma” gomb a részletes GFPlant-ábrát mutatja, a „Térhatású” gomb alatt a PR #4 nézetei vannak (CCGT: Folyamatábra / Animálható berendezésnézet; többi technológia: Eredeti műszaki ábra / Animálható berendezésnézet). A `browser_gfiso.py` a CCGT-nél az animálható nézetre vált, mert a PR #4 óta az alapnézet a folyamatábra.

- **Animált térhatású nézetek finomítása (PR #6, ChatGPT; beolvasztva).** A „Térhatású” → „Animálható berendezésnézet” alatt technológiánként egy szemléltető csúszka van: relatív gáz-/gőzáramlás (CCGT, atom), felvízszint (vízerő), relatív szélsebesség (szél: látható légáramvonalak, forgórész-periódus, nulla állásnál megáll), besugárzás iránya (nap), töltöttségsáv és töltés/kisütés iránya (akkumulátor). A csúszkaérték szemléltető paraméter, nem mért adat és nem fizikai szimuláció. Mobilon a teljes rajz látszik, a berendezéslistából nagyítható. Teszt: `tests/test_gfiso_parameters.js`, `tests/browser_gfiso.py` (paraméter-állítások 320/390/1440 px, mindkét téma, mozgás be/ki).

## Szabályok, amelyeket a teszt ellenőriz

- A hat jelenet minden felirata, adatlapja, számított értéke, rétege és csúszkája szerepel a szótárban (minden változatra, minden csúszkaállásra mintavételezve). Angolul nincs magyar ékezetes betű az SVG-ben, az adatlapban és a számításban (a Kelenföld, Paks tulajdonnevek kivételével).
- A magyar szöveg nem használja az „áram” szót energiára.
- A mozgás statikus CSS-ben, `prefers-reduced-motion: no-preference` alatt van, a `GFMotion` kapcsoló ezért leállítja (a teszt `animation-name` alapján ellenőrzi mindkét esetet).
- A képlet jelölése (`P<sub>el</sub>`) jelölésként jelenik meg, nem szövegként.

## Ismert hiányosságok

- A mozgás-zárolás szövegei, amelyeket az erőművi oldal (`gfplants3.js`) ad át a jelenetnek, nincsenek lefordítva.
- A térhatású nézetek saját mozgása változatlan.
- Napszakos, „most” kurzoros jelenet a naperőműhöz (holazenergia mintájára) még nincs meg; valós besugárzási adatra kellene kötni.
- A sémák nem mérnöki tervek. A biztonsági rendszerek, konténment, védelmek részletei nincsenek rajtuk.

## Ellenőrzés

- `node tests/test_gfplant_en.js`: 33 ellenőrzés (szótár-lefedettség, nincs magyar maradék angolul, számformátum).
- `node tests/test_gfblock.js`: 213 ellenőrzés (az alállomás és a gfblock modul).
- `python3 tests/browser_gfblock.py <url> --screenshots <könyvtár>`: 1440/390/320 px, sötét és világos, mozgással és anélkül; váltó, 6 részletes séma (változatok, rétegek, csúszkák, számítás, elemkijelölés), alállomás, HU/EN, újratöltés utáni nézet, oldal-túlcsordulás, oldalhibák. Mind a 7 változat átment.
- `bash scripts/run_tests.sh`, `browser_gfiso.py` és `browser_gridflow.py` lefutott, hibátlanul.
- Képernyőképet megnéztem: CCGT angolul (adatlap nyitva), szélerőmű angolul (csúszkák, számítás), vízerőmű angolul mobilon. Az újabb futás utáni, javított képletmegjelenítést a teszt ellenőrzi, képernyőképen nem néztem újra.
