# Sötét téma mint alapértelmezés

Állapot: **megvalósítva, helyben tesztelve; nincs közzétéve.**

- A főoldal (`index.html`) eddig is sötéttel indult, ha nem volt mentett választás. Új: a korábbi, `gf.js`-t használó önálló oldalak (modulok közvetlen megnyitása) is sötéttel indulnak, a böngésző vagy a rendszer témájától függetlenül.
- A téma gombja az önálló oldalakon: sötét → világos → automatikus → sötét. Az „automatikus” (rendszer szerinti) mód kifejezett választás, `gf-theme = auto` értékkel tárolódik. A főoldalon az `auto` érték sötétként értelmeződik, hogy a gomb felirata és a kinézet ne térjen el.
- A világos téma megmaradt, váltható és megmarad újratöltés után.

## Tesztek
`test_pages.py` (`test_theme` átírva: sötét indulás világos rendszertéma mellett, váltás, megmaradás, automatikus mód, visszaállás; a többi világos nézet kifejezetten kiválasztja a világos témát), `test_historikus.py` (ugyanígy), `test_spa.py`, nyelvi tesztek.

## Nyitott
- A tárolt `gf-theme` érték korábban csak `light` vagy `dark` lehetett; az új `auto` érték régebbi kódban sötétnek számít, ez ártalmatlan.
