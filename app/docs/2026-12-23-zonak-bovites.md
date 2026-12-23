# Zónák bővítése és a folyamatban lévő hónap (2026-12-23)

## 1. Miért hiányzott Franciaország a Forgó tömeg zónarangsorából?

A hist/ tár havi összesítése eddig csak akkor adott értéket, ha egy hónap óráinak legalább 70 %-ára volt adat (`MIN_COV`), a **teljes**
hónap óraszámához mérve. December 22-én 09:00-kor Franciaországnál 515 óra volt meg a 744-ből (69,2 %), ezért a decemberi érték `null` lett,
és a rangsorból kiesett – pedig a 22 napnyi adat 100 %-os. Ugyanez bármelyik zónával megtörténhetett, amelynél kisebb a késés a forrásban.

Javítás (`aggregate.py`): a még le nem zárt időszaknál a nevező az **eddig eltelt órák száma** (`elapsed_span`), a küszöb továbbra is 70 %.
A lezárt időszakok szabálya nem változott, a `h` (teljes hossz) mező sem. A Forgó tömeg oldalon a folyamatban lévő hónap mellett jelzés áll,
hogy az érték az eddigi órák átlaga.

## 2. Nagyobb zónalista a 12 havi térképmutatóhoz

A `history.json` zónái eddig a 19 törzszóna voltak. Új: DK, NO, SE (országszinten, a tagzónákat a `GroupClient` vonja össze), FI, EE, LV, LT, IE és UA.
A lassú Balkán-zónák (ME, MK, AL, XK) szándékosan kimaradtak: egy lassú lekérdezés miatt az év nem zárulna le.

Egy zónabővítés után a már lezárt évekből is hiányzik az új zóna, ezért az `annual[év].zones` jelöli, melyik zónalistával töltöttük le az évet;
a `years_todo` újra esedékesnek veszi azt a lezárt évet, amelynek a jelöléséből hiányzik egy zóna. A részleges futás nem tünteti fel késznek a
nem frissített éveket (a `merge_parts` megőrzi a régi jelölést).

## 3. Ellenőrzés
- `tests/test_hist.py` (8. pont): a folyó hó az eltelt órákhoz mérve, 71 % igen, 60 % nem; lezárt hónap és jövőbeli hónap változatlan.
- `tests/test_history.py` (7b): zónabővítés után a régi zónalistával lezárt évek újra esedékesek.
- Élő hatás csak adatfrissítés után látszik: a `gyujto-hist-update.yml` (hist/ tár) és a `gyujto-history.yml` (history.json) futtatása kell hozzá.
