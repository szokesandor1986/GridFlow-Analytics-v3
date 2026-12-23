# Európai áramlási térkép: mozgó nyílhegyek és kapcsolható értékek

Hol: `europa.html`, `fmapSection()` (az `index.html#europa` fejezet is ezt tölti be).

- **Mozgó nyílhegyek.** Az áramlás vonalán nyílhegyek futnak végig az áramlás irányába; a nagyobb MW gyorsabb mozgást és vastagabb vonalat ad. A vonal két végén a nyílhegyek halványodnak. A régi szaggatott „menetelő” vonal (CSS `fmflow`) megszűnt, mert az irányt nem mutatta elég jól.
- **Mozgás nélkül is látszik az irány.** Csökkentett mozgásnál, a Mozgás kapcsolóval (GFMotion) vagy a „Mozgó nyilak” gomb kikapcsolásakor a nyílhegyek egyenletesen elosztva állnak a vonalon.
- **Értékek (MW) kapcsoló.** A számcímkék elrejthetők; a hover-súgó ilyenkor is megadja a MW-értéket. A két beállítás böngészőnként megmarad (`gf-fm-vals`, `gf-fm-move`).
- **Megvalósítás.** Egyetlen `requestAnimationFrame` ciklus mozgatja a `polygon.fmchev` elemeket (`transform`); nagyításkor/újrarajzoláskor és az oldalról való váltáskor leáll, nyelvváltáskor az oldal újrarajzol. Új szövegek HU/EN (`tr()`).
- **Teszt.** `tests/test_spa.py`: nyílhegyek száma, mozgás, az Értékek kapcsoló ki/be.
