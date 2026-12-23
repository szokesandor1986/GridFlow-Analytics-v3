# 01. csomag – vizuális audit és készítői megjelenés

*2026-12-22 · alap: `main` c2377a9 · ág: `development/v3-01-vizualis-audit` · demo adatok (`?demo`), Chromium, 1440 és 390 px, sötét és világos téma, csökkentett mozgás.*

A koncepció: [gridflow-fejlesztesi-koncepcio.md](gridflow-fejlesztesi-koncepcio.md). A navigációt és a meglévő műszaki ábrákat ez a csomag nem alakítja át.

## 1. Módszer

- Képernyőképek, amelyeket megnéztem: az oldal teteje (1440 és 390 px, sötét), a „Napi terhelés, termelés és ár” szakasz (sötét és világos), a lábléc és a Rólunk kártya (1440 és 390 px, mindkét téma, HU és EN). A többi szakaszról teljes képet is készítettem (1440 px, sötét), de azokat részletesen nem néztem át; ezeket csak a gépi mérés fedi.
- Gépi mérés (Playwright, a teljes oldal bejárása után): az összes látható szöveg számított kontrasztja a tényleges (átlátszóság nélküli, rétegezett) háttérhez képest (WCAG: 4,5:1, nagy szövegnél 3:1), betűméret-eloszlás, ismétlődő hosszú szövegblokkok, címsor-hierarchia. A mérés a színátmenetes és képháttéreket nem értékeli (kihagyja).
- A mérés heurisztika: a „megfelelt” nem bizonyítja a teljes akadálymentességet.

## 2. Mérőszámok

| Mutató | Érték |
|---|---|
| Az oldal magassága 1440 px-en | kb. 56 200 px (kb. 62 képernyőnyi) |
| Leghosszabb szakaszok | Európa 12 056 px, Forgó tömeg 11 539 px, Erőművek 6 584 px |
| Mért szöveg-csomópont | 2 657 |
| `h1` | 1; címsorok összesen 138 |
| Ugrás a címsor-hierarchiában | 1 (`h2` „A rendszer összetevői” → `h4` „Atomenergia”) |
| Szöveg 11,5 px alatt | kb. 85 szöveg-csomópont (óra-feliratok, ábracímkék, `small` jelzők); a legkisebb 10,4 px |

## 3. Megállapítások és státusz

| # | Megállapítás | Súly | Státusz |
|---|---|---|---|
| 1 | **Világos témában a „színpad” szakaszok (pl. Napi terhelés, termelés és ár) szövege gyakorlatilag láthatatlan** (kontraszt kb. 1,1–1,7:1). Ok: a `.stage` (gf.css) mindkét témában sötét tokeneket állít, az SPA (gfspa.css) a hátterét átlátszóvá tette. | magas | **javítva** (`gfspa.css`: a tokeneket az oldal témájától örökli) |
| 2 | **Világos témában a lábléc szövege alig látszik** (kb. 1,7:1): világosszürke szöveg világos alapon. | magas | **javítva** (téma-tokenek) |
| 3 | A lábléc tartalma 86 px-szel beljebb kezdődik, mint a szakaszok (1100 px-es doboz a 1240 px-es tartalom alatt). | közepes | **javítva** (1280 px-es doboz, a szakaszokhoz igazítva) |
| 4 | Sem a láblécben, sem másutt nem szerepel a készítő neve; a Rólunk oldal a Módszertan alatt összecsukva van, és nincs rá link a láblécben. | közepes | **javítva** (Készítő blokk, Rólunk-kártya, lábléc-link) |
| 6 | Importszínű / exportszínű jelmagyarázat-szöveg világos témában 3,77:1; „most érvényes” 3,0:1 | alacsony | **javítva** (a szín az ink felé keverve) |
| 7 | Rangsor-sáv (Forgó tömeg, osztályok) fehér felirat a színes szegmensen kb. 3,2–3,4:1 (szövegárnyékkal) | alacsony | **javítva** (a szegmens háttere 34 %-kal sötétítve; mért kontraszt 5,6–9,9:1 mindkét témában) – lásd [24-audit-nyitott-pontok.md](24-audit-nyitott-pontok.md) |
| 8 | „Mozgás: ki (rendszer)” gomb 4,1:1 világos témában (12,5 px) | alacsony | **javítva** (a letiltott állapot átlátszósága .75 → .92) |
| 9 | A „← Előző” gomb a vezetett animáció első lépésén 2,9:1 (letiltott állapot, kivétel a WCAG szerint) | info | nincs teendő |
| 10 | Ismétlődés: a „ENTSO-E: day-ahead zónaár és fizikai határáramlás … MÉRT / SZÁMÍTOTT” adatsor ugyanazzal a szöveggel áll a **Piac és határok** és az **Európa** szakasz fejlécében | közepes | nyitott (a szerkezeti döntés a tulajdonosé: összevonás vagy eltérő szöveg) |
| 11 | Mobilon a fejléc 3 sorból áll (márka, kezelőgombok, „Menü”) és kb. 130 px-t foglal a 844 px magas képernyőből; a félig átlátszó fejléc mögött az átgörgetett szöveg átlátszik | közepes | nyitott (navigációs változtatás, jóváhagyás kell) |
| 12 | 10–11 px-es ábracímkék (óra-skálák, `small` jelzők) mobilon nehezen olvashatók | alacsony | **részben javítva**: a HTML-szövegek 11,5–12 px-re emelve; az ábrák sűrű óra-/tengelyfeliratai (11 px) maradtak |
| 13 | A címsor-hierarchia ugrása („A rendszer összetevői” `h2` → `h4`) | alacsony | **javítva** (`h4` → `h3`, a stílus mindkettőre érvényes) |
| 14 | A „Forgó tömeg” menüpont a többi szakasz után, a Módszertan mögött áll, a tulajdonosi sorrenden (AGENTS.md) kívül | info | a tulajdonos döntése |

## 4. A csomagban végrehajtott változtatások

- `assets/gfspa.css`: a `.spa .mod .stage` örökli a témát; új lábléc-elrendezés és -színek; készítői blokk stílusai.
- `assets/gfcreator.js` (új, global `GFCreator`): „Készítette” blokk a láblécben és „Készítő” kártya a Rólunk oldalon, magyarul és angolul (explicit), nyelvváltáskor újrarajzolva. A név és a profil a modul tetején szerkeszthető; a LinkedIn-hivatkozás csak érvényes `https://…linkedin.com/in/…` címnél jelenik meg, `rel="me noopener noreferrer"`, új lapon nyílik, kattintás előtt semmilyen külső kérés nem indul.
- `index.html`, `rolunk.html`: a mount-pontok; a lábléc „Rólunk” linkje megnyitja a Módszertan alatti Rólunk részt, és a Készítő kártyához görget.
- `assets/gfdash.css`, `assets/gfx.css`: két jelmagyarázat-szín kontrasztja.
- [21-megosztas-latvanyterv.html](21-megosztas-latvanyterv.html): a későbbi megosztás és export (02. csomag) vizuális látványterve, nem működő funkció.

## 5. Készítői adatok

A LinkedIn-profil címét és a szakmai bemutatkozást a tulajdonos adta meg (2026-12-22); a konfiguráció az `assets/gfcreator.js` elején szerkeszthető.

## 6. Ellenőrzés

Lásd a PR leírását: tesztek, képernyőképek (1440/390, sötét/világos, HU/EN).
