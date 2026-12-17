# Vezetett animáció (GFTour) a Műszaki nézetben

2026-12-17. A „Műszaki nézet” (`gfengineering.js`) váltója három nézetet kínál: **Séma** (részletes, kattintható GFPlant-jelenetek), **Térhatású** (axonometrikus, `gfiso-*.js`, animálható berendezésnézettel) és **Vezetett animáció** (`gftour.js`). A harmadik gomb csak azoknál a technológiáknál jelenik meg, amelyekhez már van jelenet; az alapértelmezett nézet továbbra is a térhatású.

## Állapot

| Technológia | Vezetett animáció |
|---|---|
| Szélerőmű | kész (8 lépés, hajtóműves és direkt hajtású kivitel, csúszka 0–30 m/s) |
| Vízerőmű | kész (8 lépés, Kaplan-turbinaegység, csúszka 0–110 m³/s, teljesítménygörbe 6/9/12 m esésnél; `assets/gftour-hydro.js`) |
| Naperőmű (földre telepített, inverteres) | kész (8 lépés: a napfényből hálózati villamos energia, a cella (p–n átmenet), modulok és stringek, a hőmérséklet hatása, egyenáramú elosztó, inverter és MPPT, transzformátor és hálózat, szabályozás és védelem; csúszka 0–1100 W/m² besugárzás, hőmérséklet- és P–U görbe ábra; `assets/gftour-solar.js`) |
| Atomerőmű (nyomottvizes blokk) | kész (8 lépés: három kör, reaktor és zóna, primer kör és főkeringtető szivattyú, térfogatkiegyenlítő, gőzfejlesztő, turbógenerátor és hálózat, kondenzátor és hűtővíz, biztonság és maradékhő; csúszka 0–100 % hőteljesítmény, hőmérséklet-lépcső ábra; `assets/gftour-nuclear.js`) |
| Kombinált ciklusú gázturbinás erőmű | kész (9 lépés: levegő és kompresszor, égőtér, gázturbina, hőhasznosító kazán, gőzturbina, kondenzátor és hűtés, transzformátor, terhelés és hatásfok; csúszka 0–100 % terhelés, hatásfokgörbe; `assets/gftour-ccgt.js`) |
| Alállomás (120 / 20 kV) | kész (8 lépés: az alállomás szerepe, bejövő vezeték és gyűjtősín, szakaszoló és megszakító, áramváltó és védelem, transzformátor, fokozatkapcsoló, veszteség és hűtés, 20 kV-os kapcsolóház, leágazások és földelés; csúszka 0–120 % terhelés, fokozatkapcsoló-állás és olajhőmérséklet ábra; `assets/gftour-substation.js`) |
| Akkumulátoros tároló | még nincs; a következő |

A szélerőmű-jelenet a v2 „Hogyan működik?” animáció mintájára épül, de a v3 saját kódja: a rajz, a lépések szövege, a számolás és a kamera mind a `GFTour` modulban van; a v2 csak ötletforrás volt.

## Felépítés

- **Nyilvántartás:** `GFTour.register(id, jelenet)`, `GFTour.has(id)`, `GFTour.scenes`. Egy jelenet: `svg()` (rajz), `cam` (kamerapozíciók), `steps(st)` (lépések: cím, szöveg, számolt érték, kiemelt elemek, kamera), `apply(st, ctx)` (a paraméterből vezérelt mozgás), `param` (a csúszka), `variants` (kivitel), `insets` (kis ablakok), `aria()`, `src()`.
- **`GFTour.mount(host, {scene, v, src, state})`** kirajzolja a jelenetet; visszaad egy `{go, set, src, destroy, state}` objektumot. A `state` objektum (lépés, érték, kivitel, szünet) a nézetváltás után is megmarad, ezért a Séma/Térhatású és a vezetett nézet között váltva nem vész el a hely.
- **Nyelv:** minden szöveg magyarul és angolul készül (`tr(hu, en)`), a számok a nyelv szerinti formátumban (`GF.numberFormatter`: 1,19 ↔ 1.19; a fordulatszám 1/min ↔ rpm). Nyelvváltáskor (`gf-language`) a jelenet újraépül, a lépés és az érték megmarad. A szótár (`gfi18n.js`) nem szükséges hozzá.
- **Azonosítók és színátmenetek:** a közös színátmenetek (`trG…`) egyszer, egy láthatatlan SVG-ben (`.tr-defs`, nem `display:none`) vannak az oldalon, a CSS `url(#trG…)` hivatkozásai ide mutatnak; a belső elemek `data-k` jelölést kapnak, így a szélerőmű-adatlap (`gfplants3.js`) és a Műszaki nézet egyszerre is létezhet az oldalon.
- **Mozgás:** a CSS-ben, `prefers-reduced-motion: reduce` esetén nincs animáció (a jelenet szünetel, a gomb ezt mutatja); egyébként a szünet gomb leállítja. Billentyűzet: a jelenet fókuszban ←/→ lépked, a pontok és a gombok tabbal elérhetők, a lépés szövege `aria-live`.

## Adat és fizika

A gázturbinás jelenet **szemléltető példagép**: egy 420 MW-os blokk (280 MW gázturbina + 140 MW gőzturbina, külön tengelyen), hűtőtornyos kondenzációs üzem, η = 58 % teljes terhelésen (generátorkapcson mért, bruttó, alsó fűtőértékre), a részterhelési hatásfok közelítő képlet (η(L) = η₀ · (1 − 0,22 · (1 − L)^1,5)), legkisebb stabil terhelés 40 %. A számolás a `GFTour.ccgtPhysics` tiszta függvény (`assets/gftour-ccgt.js`); a kémény- és egyéb veszteség a tüzelőanyag-teljesítmény rögzített hányada, a kompresszor a turbinamunka felét viszi el. Nem egy konkrét erőmű adata, és ezt a kártya alján is kimondja.

A naperőművi jelenet **szemléltető példagép**: egy 5 MW<sub>p</sub>-os, földre telepített erőmű, 550 W<sub>p</sub>-os modulok, 28 modulos stringek (kb. 325 string), 4 % együttes rendszerveszteség, 98 %-os inverter, 0,69 / 20 kV-os transzformátor. A modulhőmérséklet a besugárzásból számolt (T = 25 °C + G · (NOCT − 20 °C) / 800 W/m², NOCT = 45 °C; a környezeti hőmérséklet állandó 25 °C: feltevés), a P–U görbe alakja szemléltető, csúcspontját a számolt teljesítmény adja. A besugárzás 20 W/m² alatt az erőmű áll. A számolás a `GFTour.solarPhysics` tiszta függvény (`assets/gftour-solar.js`). Nem egy konkrét erőmű adata, és ezt a kártya alján is kimondja.

Az alállomási jelenet **szemléltető példagép**: egy 40 MVA-es, 120 / 20 kV-os transzformátoros alállomás egy mezővel, cos φ = 0,95, u<sub>k</sub> = 12 %, üresjárási veszteség 25 kW, terhelési veszteség 150 kW, 21 állású fokozatkapcsoló (±10 lépés, lépésenként 1,25 %), 6 egyforma leágazás. A számolás: I = S / (√3 · U), a hatásfok η = P / (P + veszteség), a feszültségesés ΔU ≈ K · (u<sub>r</sub> · cos φ + u<sub>x</sub> · sin φ), az olaj tetejének hőmérséklete az IEC-modell szerinti közelítéssel T = 20 °C + 55 K · ((1 + 6 · K²) / 7)^0,8 (állandósult állapot; a jelzési szint, 95 °C, példa). A zárlati áramot nem adjuk meg, mert ez hálózatszámításból adódik, és nem találunk ki értéket. A terhelés 5 % alatt az alállomás üresjárásban áll. A számolás a `GFTour.subPhysics` tiszta függvény (`assets/gftour-substation.js`). Nem egy konkrét alállomás adata, és ezt a kártya alján is kimondja.

Az atomerőművi jelenet **szemléltető példagép** (VVER-440 típusú elv, egy primer hurok és egy turbógenerátor a rajzon): 1400 MW hőteljesítmény, 32 % bruttó hatásfok (448 MW), a primer víz 8800 kg/s, hideg ág 267 °C, a telítési hőmérséklet ≈ 328 °C, a hűtővíz 25 m³/s, a leállítás utáni maradékhő a leállítás előtti hőteljesítmény ≈ 6,5 % → 1 % → 0,5 %-a (közvetlenül, 1 óra, 1 nap múlva; hosszú üzem után érvényes nagyságrend). A legkisebb üzemi hőteljesítmény 30 %, alatta a blokk áll. A számolás a `GFTour.nuclearPhysics` tiszta függvény (`assets/gftour-nuclear.js`). Nem egy konkrét erőmű adata, és ezt a kártya alján is kimondja.

A vízerőmű-jelenet is **szemléltető példagép**: egy Kaplan-turbinaegység, 9 m esés, névleges vízhozam 110 m³/s, η = 0,90, 75 1/min, 40 póluspár (50 Hz), 6,3 kV generátorfeszültség, 120 kV hálózat; a számolás a `GFTour.hydroPhysics` tiszta függvény (`assets/gftour-hydro.js`). Nem egy konkrét erőmű adata, és ezt a kártya alján is kimondja.

A szélerőmű-jelenet **szemléltető példagép** (2 MW, 90 m rotor, ρ = 1,225 kg/m³, cₚ ≈ 0,42, be 3 m/s, ki 25 m/s, λ = 8), nem egy konkrét erőmű adata; ezt a kártya alján is kimondja. A számolt értékek (szélteljesítmény, villamos teljesítmény, fordulat, lapátcsúcs-sebesség, lapátszög, áram a 20 kV oldalon) a `GFTour.windPhysics` tiszta függvényből jönnek. Az Erőművek oldal szélerőmű-adatlapján a szélsebesség a legközelebbi időjárási pont **előrejelzett** 120 m-es értéke (Open-Meteo), modellértékként megjelölve; a Műszaki nézetben a csúszka alapértéke 9 m/s.

## Tesztek

- `node tests/test_gftour.js`: 761 ellenőrzés. Minden bejegyzett jelenetre közös blokk (kötelező mezők, egyforma képarány, 6–10 lépés, a kiemelt elemek és kamerák léteznek, nincs üres vagy NaN érték, egyedi címek, angolul nincs magyar ékezetes betű a rajzban, a feliratokban és a beszúrt ábrákban sem, a magyar és angol szöveg eltér), emellett szélfizika (leállás 25 m/s fölött, lapátszög) vízfizika (P = η·ρ·g·Q·H, veszteség, arányosság, 50 Hz, 88,29 kJ/m³, áramarány 120/6,3 kV, leállás a legkisebb vízhozam alatt) és a gázturbinás blokk számolása (energiamérleg: tüzelőanyag = villamos + kondenzátor + kémény + egyéb veszteség, a hatásfok a terheléssel nő és mindig a gázturbina egyedül fölött van, hűtővíz-felmelegedés, 3000 1/min → 50 Hz, leállás 40 % alatt) és az atomerőművi blokk számolása (P_el = η·P_th, hulladékhő, hasadások száma és naponta elhasadó anyag, a primer víz felmelegedése és a telítési tartalék, gőzmennyiség, hűtővíz-felmelegedés, maradékhő, leállás 30 % alatt) és az alállomás számolása (I = S / (√3 · U), veszteség = üresjárási + terhelési, hatásfok, ΔU és a fokozatkapcsoló lépésszáma, az olaj hőmérséklete, a 6 leágazás, üresjárás 5 % alatt) és a naperőmű számolása (a részletes sémával azonos modell: P_AC = P_n · G/1000 · (1 − 0,0035 · (T − 25)) · 0,96 · 0,98, modulhőmérséklet a besugárzásból, energiamérleg, string-feszültség a 1500 V-os határ alatt, cellafeszültség, áramarány 20000/690, teljesítményarány, P–U görbe csúcsa, leállás 20 W/m² alatt).
- `python3 tests/browser_gftour.py <url> --screenshots <könyvtár>`: 1440/390/320 px, sötét és világos, plusz 1440 sötét csökkentett mozgással; gombok technológiánként, 8 lépés és kamera, csúszka, kivitelváltás, szünet, billentyűzet, nézetváltás utáni állapot, HU→EN→HU (nincs magyar maradék, az angol rajzfeliratokban sem), újratöltés utáni nézet, oldalszintű túlcsordulás és oldalhiba nélkül. A CI `engineering-browser` mátrixában fut.

## Ismert hiányosságok

- A többi hat technológiához még nincs vezetett jelenet; a gomb ott nem jelenik meg.
- Mobilon (<820 px) a kis ablakok (lapát-keresztmetszet, teljesítménygörbe) el vannak rejtve, a rajz kisebb, a feliratok kicsik; a szöveg és a számolt érték a rajz alatt olvasható.
- A kártya mindig sötét „műszerablak”, világos témában is.
