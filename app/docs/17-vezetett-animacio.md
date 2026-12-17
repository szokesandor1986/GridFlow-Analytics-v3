# Vezetett animáció (GFTour) a Műszaki nézetben

2026-12-17. A „Műszaki nézet” (`gfengineering.js`) váltója három nézetet kínál: **Séma** (részletes, kattintható GFPlant-jelenetek), **Térhatású** (axonometrikus, `gfiso-*.js`, animálható berendezésnézettel) és **Vezetett animáció** (`gftour.js`). A harmadik gomb csak azoknál a technológiáknál jelenik meg, amelyekhez már van jelenet; az alapértelmezett nézet továbbra is a térhatású.

## Állapot

| Technológia | Vezetett animáció |
|---|---|
| Szélerőmű | kész (8 lépés, hajtóműves és direkt hajtású kivitel, csúszka 0–30 m/s) |
| Kombinált ciklusú gázturbinás erőmű, atomerőmű, vízerőmű, naperőmű, alállomás, akkumulátoros tároló | még nincs; egyesével készülnek |

A szélerőmű-jelenet a v2 „Hogyan működik?” animáció mintájára épül, de a v3 saját kódja: a rajz, a lépések szövege, a számolás és a kamera mind a `GFTour` modulban van; a v2 csak ötletforrás volt.

## Felépítés

- **Nyilvántartás:** `GFTour.register(id, jelenet)`, `GFTour.has(id)`, `GFTour.scenes`. Egy jelenet: `svg()` (rajz), `cam` (kamerapozíciók), `steps(st)` (lépések: cím, szöveg, számolt érték, kiemelt elemek, kamera), `apply(st, ctx)` (a paraméterből vezérelt mozgás), `param` (a csúszka), `variants` (kivitel), `insets` (kis ablakok), `aria()`, `src()`.
- **`GFTour.mount(host, {scene, v, src, state})`** kirajzolja a jelenetet; visszaad egy `{go, set, src, destroy, state}` objektumot. A `state` objektum (lépés, érték, kivitel, szünet) a nézetváltás után is megmarad, ezért a Séma/Térhatású és a vezetett nézet között váltva nem vész el a hely.
- **Nyelv:** minden szöveg magyarul és angolul készül (`tr(hu, en)`), a számok a nyelv szerinti formátumban (`GF.numberFormatter`: 1,19 ↔ 1.19; a fordulatszám 1/min ↔ rpm). Nyelvváltáskor (`gf-language`) a jelenet újraépül, a lépés és az érték megmarad. A szótár (`gfi18n.js`) nem szükséges hozzá.
- **Azonosítók és színátmenetek:** a közös színátmenetek (`trG…`) egyszer, egy láthatatlan SVG-ben (`.tr-defs`, nem `display:none`) vannak az oldalon, a CSS `url(#trG…)` hivatkozásai ide mutatnak; a belső elemek `data-k` jelölést kapnak, így a szélerőmű-adatlap (`gfplants3.js`) és a Műszaki nézet egyszerre is létezhet az oldalon.
- **Mozgás:** a CSS-ben, `prefers-reduced-motion: reduce` esetén nincs animáció (a jelenet szünetel, a gomb ezt mutatja); egyébként a szünet gomb leállítja. Billentyűzet: a jelenet fókuszban ←/→ lépked, a pontok és a gombok tabbal elérhetők, a lépés szövege `aria-live`.

## Adat és fizika

A szélerőmű-jelenet **szemléltető példagép** (2 MW, 90 m rotor, ρ = 1,225 kg/m³, cₚ ≈ 0,42, be 3 m/s, ki 25 m/s, λ = 8), nem egy konkrét erőmű adata; ezt a kártya alján is kimondja. A számolt értékek (szélteljesítmény, villamos teljesítmény, fordulat, lapátcsúcs-sebesség, lapátszög, áram a 20 kV oldalon) a `GFTour.windPhysics` tiszta függvényből jönnek. Az Erőművek oldal szélerőmű-adatlapján a szélsebesség a legközelebbi időjárási pont **előrejelzett** 120 m-es értéke (Open-Meteo), modellértékként megjelölve; a Műszaki nézetben a csúszka alapértéke 9 m/s.

## Tesztek

- `node tests/test_gftour.js`: 132 ellenőrzés (szélfizika, nyilvántartás, mindkét nyelv és kivitel, 5 szélsebesség: 8 lépés, a kiemelt elemek és kamerák léteznek, angolul nincs magyar ékezetes betű, számformátumok, lapátszög, leállás 25 m/s fölött).
- `python3 tests/browser_gftour.py <url> --screenshots <könyvtár>`: 1440/390/320 px, sötét és világos, plusz 1440 sötét csökkentett mozgással; gombok technológiánként, 8 lépés és kamera, csúszka, kivitelváltás, szünet, billentyűzet, nézetváltás utáni állapot, HU→EN→HU (nincs magyar maradék, az angol rajzfeliratokban sem), újratöltés utáni nézet, oldalszintű túlcsordulás és oldalhiba nélkül. A CI `engineering-browser` mátrixában fut.

## Ismert hiányosságok

- A többi hat technológiához még nincs vezetett jelenet; a gomb ott nem jelenik meg.
- Mobilon (<820 px) a kis ablakok (lapát-keresztmetszet, teljesítménygörbe) el vannak rejtve, a rajz kisebb, a feliratok kicsik; a szöveg és a számolt érték a rajz alatt olvasható.
- A kártya mindig sötét „műszerablak”, világos témában is.
