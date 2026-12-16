# 13 – Séma-nézet és animáció a Erőművek szekcióban

Állapot: 2026-12-16, ág: `development/v3-claude-sema`. Nem összeolvasztott, PR-ben felülvizsgálatra vár.

## Mi készült

- **Két nézet minden technológiához.** A „Séma” és a „Térhatású” gomb a technológiaválasztó mellett van. Az alapértelmezés a térhatású nézet (a meglévő tesztek ezt várják), a választás a `gf-eng-view` kulcson marad meg.
- **Hét séma** (`assets/gfblock.js`): CCGT, nyomottvizes atomerőmű, vízerőmű (ennek korábban nem volt sémája), szélerőmű, naperőmű, alállomás (egyvonalas rajz), akkumulátoros tároló.
- **Adatvezérelt rajz.** Egy séma: csomópontok (doboz, ikon, kétnyelvű felirat), folyamatok (közeg, útvonal, irány) és magyarázó lépések. A horgonyok (`comp.r.3`) a csomópont oldalán lévő pontot adnak meg, így nincs kézzel írt koordináta a vonalakban.
- **Közegenként színezett folyamatok** jelmagyarázattal: levegő, földgáz, füstgáz, primer víz, gőz, víz, hűtővíz, DC, AC, tengely, jel. A szín mellett a nyílhegy, a vonalstílus (a jel szaggatott, a tengely vastag) és a jelmagyarázat is hordoz információt.
- **Lépésenkénti magyarázat.** Előző / Következő / Lejátszás / Teljes ábra. A kijelölt elemek és folyamatok kiemelődnek, a többi halvány marad (nem tűnik el). A szöveg cserélődik, soha nem csúszik át a régin. Egy elemre kattintva vagy Enterrel az ahhoz tartozó lépésre ugrik. Keskeny képernyőn a kijelölt elem a látható sávba görget.
- **Akkumulátor:** Töltés / Kisütés mód, a kétirányú ágak útvonala és nyilai megfordulnak.

## Szabályok, amelyeket a teszt ellenőriz

- Nincs mért vagy kitalált üzemi szám a rajzban és a magyarázatban. Minden ábrán ott a „Elvi ábra – nem üzemi mérés” jellegű megjegyzés.
- Minden felirat, lépés, jelmagyarázat és hozzáférhetőségi név HU és EN. Angolul nincs magyar ékezetes betű a rajzban.
- A magyar szöveg nem használja az „áram” szót energiára (az egyen- és váltakozó áramú ág mint kapcsolástechnikai fogalom marad).
- Csomópontonként egy `role=button` és egy `tabindex=0` elem, billentyűzettel kezelhető.
- A mozgás csak a `@media (prefers-reduced-motion: no-preference)` blokkban van, a `GFMotion` kapcsoló ezért leállítja. Álló képen folytonos vonal és nyílhegy jelzi az irányt, az automatikus lejátszás ilyenkor tiltott.

## Ötletek a hét referenciaoldalról (saját megvalósítás, nem másolat)

| Forrás | Ötlet | Itt |
|---|---|---|
| holagaz | pontok mozognak a csövekben, keresztmetszeti rajz | folyamatonként mozgó pontsor, közeg szerinti szín |
| holazenergia | napszakos jelenet, magyarázó lépések | lépésenkénti magyarázat, egyszerre egy szöveg |
| holaszel | mozgó légáram-vonalak | a szélnyíl és a forgó rotor |
| holatarolo | tükrözött töltés/kisütés | az akkumulátor kétirányú módja |
| holadelej | irányt mutató nyilak az import/export folyamokon | nyílhegyes folyamok, megfordítható irány |
| holaho | metszetes ház, állítható elemek | a kijelölt elem kiemelése, a többi halvány |
| holanap | napszakhoz kötött látvány | tervezett, még nincs meg (lásd lent) |

Elkerült hibák: a lépésszöveg nem csúszik át a régi szövegen, nincs kettős tengely, nincs díszítő neonfény, és a rajz nem üres betöltésig (azonnal kirajzolódik).

Megjegyzés: a hét oldalt ebben a munkamenetben élőben nem lehetett újranézni (a Chrome-bővítmény nem volt elérhető), az ötletek a 2026-12-12-i jegyzetekből (PR #3, `docs/08`, `docs/11`) valók.

## Még nincs meg

- A térhatású nézetek saját mozgása (pl. forgó rotor a `gfiso-wind.js`-ben) változatlan, ezt nem érintettem.
- Napszakos, „most” kurzoros jelenet a naperőműhöz (holazenergia mintájára). Valós besugárzási adatra kellene kötni, ezért külön feladat.
- Fűtőerőmű (kapcsolt hő) és szivattyús-tározós vízerőmű séma.
- A sémák nem mérnöki tervek. A biztonsági rendszerek, konténment, védelmek részletei nincsenek rajtuk.

## Ellenőrzés

- `node tests/test_gfblock.js`: 213 ellenőrzés (szerkezet, hivatkozások, HU/EN, számok, geometria, CSS-mozgás).
- `python3 tests/browser_gfblock.py <url> --screenshots <könyvtár>`: 1440/390/320 px, sötét és világos, mozgással és anélkül, váltó, 7 séma, lépések, billentyűzet, HU/EN, újratöltés utáni nézet, oldal-túlcsordulás, oldalhibák.
- A meglévő `test_gfiso.js`, `browser_gfiso.py` és a teljes `bash scripts/run_tests.sh` lefutott. A `browser_gridflow.py` első futása egyszer időtúllépett egy időjárás-térkép jelölőnégyzetnél (1440 px, világos téma); az újrafuttatásnál mind a 6 nézet átment, az alapváltozaton (`development/v3-source-port`) is átmegy.
- Képernyőképeket megnéztem: CCGT (magyar és angol), atom, vízerő, szél (sötét és világos), alállomás, akkumulátor töltés módban, napelem és atom mobilon. A talált hibákat (levágott felirat, ismétlődő gomb, üres sáv, mellékes háttérkör a távvezetéknél) javítottam. A 320 px-es nézetről nincs képernyőkép, ott csak a teszt ellenőrizte az oldal-túlcsordulást.
