# 35 – Haladási napló: európai átépítés

A terv: [34-europai-koncepcio.md](34-europai-koncepcio.md). Ide kerül minden csomag rövid terve, eredménye, mérése és nyitott
pontja. Ami itt „ellenőrizve”, azt lefuttattuk vagy megnéztük; ami nem, azt külön jelöljük.

## Döntésre vár

| # | Mi | Hol | Mi függ tőle |
|---|---|---|---|
| 1 | Az E00 élesítése | [#82](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/82) a `main`-re | semmi, a mostani oldalt javítja |
| 2 | Az E01a élesítése: az épülő új oldal előnézete a `/uj/` címen | [#84](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/84) a `main`-re | amíg nincs fent, az új oldal csak képernyőképeken látható |
| 3 | A szivattyús tározók élő gyűjtésének bekapcsolása (E05) | a `gyujto-update.yml`-ben a gyűjtő sorába `--storage` kell, a visszahozott fájlok listájába `storage.json` | a tározók élő adata az országoldalakon; addig „nincs adat” |
| 4 | A három kulcsoldal terve (E03): elfogadod-e, és melyik réteg nyissa a kezdőoldal térképét (javaslat: Termelés) | [#87](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/87) | a kezdőoldal (E09), az országoldal (E10), a technológiai oldalak |
| 5 | Az Eurostat-gyűjtő indítása (E06): hetente egy lekérés, mentés a `data` ágra | [#88](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/88) a gyűjtőágba kerül, magától nem indul | az országoldal statisztikája, az A3 és az A5 elemzés |
| 6 | Az élő gyűjtő időkerete: az országadatok végéről minden alkalommal kimaradnak lekérdezések (E07 napló) | külön javítás a `main`-re, ha kéred | a külföldi nap- és szél-előrejelzés az országoldalakon |

## Állapot

| Csomag | Állapot | Pull request |
|---|---|---|
| E00 Két hiba | kész, a `main`-re jóváhagyásra vár; a gyűjtőágban benne van | [#82](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/82) |
| E01 Szabályok | kész, a gyűjtőágban | [#83](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/83) |
| E01a Előnézet a `/uj/` címen | kész, a `main`-re jóváhagyásra vár | [#84](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/84) |
| E02 Többoldalas váz | kész, a gyűjtőágban | [#85](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/85) |
| E03 Látványterv | kész, a tulajdonos elfogadta (2026-12-26), a gyűjtőágban | [#87](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/87) |
| E06 Eurostat-gyűjtő | kész; az ütemezett indítás jóváhagyásra vár | [#88](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/88) |
| E05 Tárolás külön mezőben | kész; az élő bekapcsolása jóváhagyásra vár | – |
| E02 Többoldalas váz | kész, a gyűjtőágban | [#85](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/85), javítás: [#89](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/89) |
| E03 Látványterv | kész, tulajdonosi elfogadásra vár | [#87](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/87) |
| E04 Európai erőműlista | kész, a gyűjtőágban; 16 nem igazolt pont a jelentésben | [#90](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/90) |
| E05 Tárolás külön mezőben | kész, a gyűjtőágban; az élő bekapcsolása jóváhagyásra vár | [#86](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/86) |
| E06 Eurostat-gyűjtő | kész, a gyűjtőágban; az ütemezett indítás jóváhagyásra vár | [#88](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/88) |
| E07 Lefedettségi táblázat | kész, a gyűjtőágban | [#91](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/91) |

## Napló

### E00 – Két hiba (2026-12-25)

**Terv:** a menü töréspontjainak összehangolása; a 0,1-es ugráshatár teljesítése minden mobil szélességen; mindkettőre teszt.

- A menügomb 980 px-ig, a rejtett menü 1100 px-ig tartott, köztük egyik sem látszott. Most mindkettő 1100 px-ig tart.
- A mobil jelzősáv és a betöltés alatti helyfoglalás 600 helyett 1100 px-ig érvényes, a D5 döntés szerint. A „Mozgás” gomb
  helye már a HTML-ben megvan, a menü az első megjelenés előtt illeszkedik.
- Mérés (demó adat, lassított hálózat, magyarul): 320 px 0,13 → 0,001; 820 px 0,83 → 0,002; 1024 px 0,83 → 0,001.
- **Nem teljesül:** 1440 px-en 0,38 marad, mert jelzéskor a Figyelő korábbi tulajdonosi döntés szerint a lap tetejére kerül;
  angolul 1024 px-en 0,41, a szótáras fordítás miatt. Mindkettő a mostani főoldalé, az újon nem lesz ilyen elem.
- Teszt: `tests/test_menu_browser.py` (új), `tests/test_perf_browser.py` (a határ 0,25 → 0,1).

### E01 – Szabályok (2026-12-25)

**Terv:** a jóváhagyott döntések az `app/AGENTS.md`-be; a szabályt adó régi leírásoknál jelzés, melyik érvényes; napló.

- Ellentmondást négy helyen találtunk: `app/AGENTS.md` (egy összefüggő oldal, csomagonkénti átnézés), a hosszú távú koncepció
  (csomagsorrend), a 16-os (menüsorrend) és az `app/README.md` (egyoldalas szerkezet). Az első javítva, a többi érvényességi
  jelzést kapott, mert a mostani élő oldalra még igazak.
- A történeti naplók (18, stabilizációs napló, átadások) változatlanok: az akkori állapotot rögzítik.

### E01a – Előnézet a /uj/ címen (2026-12-25)

**Terv:** a közzététel az `epites/europa` ágat is kiteszi, úgy, hogy az új oldal hibája a mostanit ne állíthassa meg.

- Az új oldal a főoldal adatfájljait olvassa (`../data.json` stb.), saját gyűjtése nincs. `noindex`, és nincs az oldaltérképben.
- Ha az ág hiányzik, hibás vagy túl nagy, a `/uj/` kimarad vagy a korábbi marad, a mostani oldal ettől függetlenül kimegy. Erre teszt van.
- A teljes tesztsor zöld a pull requesten. **Nem ellenőrizve:** az éles közzététel, mert az a `main`-be olvasztással indul.

### E02 – Többoldalas váz (2026-12-25)

**Terv:** (1) a kilenc oldal, a menü és a régi horgonyok célja egy táblázatban (`scripts/build_pages.py`); (2) az oldalakat egy sablon és
oldalankénti tartalomfájl adja, hogy a fejléc, a menü és a lábléc sehol ne térhessen el; (3) a mostani fejezetek változtatás nélkül költöznek;
(4) oldalanként csak a szükséges szkriptek; (5) teszt minden régi hivatkozásra és az oldalhosszra; (6) a teljes régi tesztsor az új oldalakon.

- **Kész:** Európa, Országok, Magyarország, Erőművek, Piac és hálózat, Stabilitás, Elemzések, Tudásbázis, Adatok. A menü hét pont és két alpont.
- **Régi hivatkozások:** minden korábbi horgony és mind a 18 modul-cím a megfelelő új helyre visz, a nyelv és a többi beállítás megmarad.
- **Gyorsabb:** a kezdőoldal 672 KB szkriptet tölt be 2600 helyett, a legnagyobb oldal (Erőművek) 1800-at.
- **Betöltés közbeni ugrás** 390 px-en, lassított hálózaton: mind a kilenc oldalon 0,06 alatt (a határ 0,1).
- **Oldalhossz** képernyőben (1440×900 / 390×844), demó adattal:

| Oldal | Asztali | Határ | Mobil | Állapot |
|---|---|---|---|---|
| Európa | 3,0 | 4 | 4,2 | rendben |
| Országok | 4,8 | 6 | 6,7 | rendben |
| Magyarország | 18,8 | 8 | 30,9 | E11 rövidíti |
| Erőművek | 6,5 | 6 | 10,6 | E13 rövidíti |
| Piac és hálózat | 18,7 | 8* | 23,1 | E12 rövidíti |
| Stabilitás | 13,9 | 8* | 21,4 | E12 rövidíti |
| Elemzések | 6,1 | 8* | 11,8 | rendben |
| Tudásbázis | 2,7 | 8* | 3,1 | rendben |
| Adatok | 3,4 | 8* | 5,2 | rendben |

  \* A koncepció ezekre nem ad számot; a legnagyobb megadott határt (8) vettük. A négy túl hosszú oldal a teszt név szerinti listáján van:
  a mostani hosszánál nem nőhet, és ha a csomagja elkészül, a kivételt törölni kell.
- **A tesztek:** egyik állítás sem lett enyhébb; ami a régi egyetlen oldalra vonatkozott, az új helyén méri ugyanazt. Új: `test_oldalak.py`,
  `test_oldalak.js`, `test_oldalak_browser.py`.
- **Döntéseink:** a működési ábrák közül az egyensúlyé a Tudásbázisba került; a Magyarország oldalon telefonon a rendkívüli jelzés a lap legtetején van;
  a forgó tömeg hosszú ugrósora telefonon egy sor lett (eddig egy egész képernyőt foglalt).
- **Nyitva:** a kezdőoldal még csak ártérkép és oldalkártyák: a végleges az E09, a látványterve az E03. A Magyarország oldalon 1440 px-en a
  Figyelő doboz jelzéskor továbbra is ugrik egyet (korábbi tulajdonosi döntés), ezt az E11 rendezi.
- A pull request első futása két hibát talált, mindkettő javítva, teszttel rögzítve: a Rendszerkép két hivatkozása puszta horgony
  volt; angol induláskor a lassan érkező nyelvi szkript előtt elkészült szöveg magyar maradt. Öt adatforrás-felirat angolul is megvan.

### E03 – Látványterv (2026-12-26)

**Terv:** (1) egy valódi nap kivonata a `data` ágból; (2) három működő mintaoldal, a mostani színekkel és rajzokkal; (3) kevés adatú ország is;
(4) képernyőképek 1440, 390 és 320 px-en, sötétben és világosban; (5) mérés a 2. fejezet határaihoz.

- **Kész:** [37-latvanyterv.md](37-latvanyterv.md), a mintaoldalak a `docs/latvanyterv/` mappában (nem kerülnek ki az éles oldalra).
- Minden kép meg lett nézve. Javítva: kicsi térkép, azonos kék a vízenergián és a fogyasztáson, egymásra csúszó feliratok, eltűnő fejléc világosban.
- A minta korlátai a 37-es leírásban: órás ár kilenc országra, határáramlás csak a magyar határokra.
- Az `europe-geo.json` vetülete nem volt leírva; az ismert határokra illesztve területtartó azimutális (55° é. sz., 14° k. h.), 0,6 képpont középső eltéréssel.
  Az E09 és az E13 ezt használhatja az erőművek elhelyezéséhez.
- **A tulajdonos elfogadta** 2026-12-26-án. A főoldal a Termelés réteggel nyílik, a javaslat szerint.
- **Utólagos javítás (2026-12-26):** a `#nowMapBox` hivatkozás néha a doboz fölé ugrott. A dobozt a kód teszi ki, így a lap első ugrásakor még nincs meg.
  Most a lap megvárja és a helyén tartja, de ha az olvasó közben görget, nem rántja vissza. Teszt: `test_oldalak_browser.py`.

### E05 – Tárolás külön mezőben (2026-12-26)

**Terv:** (1) a szivattyús tározó termelése és szivattyúzása külön fájlba (`storage.json`), külön lekérdezésből; (2) a régi „hydro” mező számítását nem
érintjük; (3) az irányt a forrás dokumentumából olvassuk, nem a számok előjeléből; (4) teszt az előjelre, a hiányra és a régi mezőre; (5) alapból
kikapcsolva, mert új élő gyűjtés jóváhagyás nélkül nem indulhat.

- **Kész:** `storage.py`, a gyűjtőben a `--storage` kapcsoló, demó adat, teszt (`tests/test_storage.py`).
- **Előjel:** mindkét irány pozitív szám; a nettó = termelés − szivattyúzás, és csak akkor van értéke, ha mindkettő ismert.
- **Hiány ≠ 0:** a kimaradt óra `null`; ha egy ország csak az egyik irányt közli, a másik „nincs közölve”; a hibás lekérés külön szerepel, nem „nincs adat”.
- **A régi mező:** az országadat a módosítás előtt és után bájtra azonos (57 zóna, 168 óra).
- **Terhelés:** bekapcsolva futásonként 36 rövid kérés, legfeljebb kétóránként; a percenkénti korlátba belefér.
- **Nem ellenőrizve:** valódi ENTSO-E válaszon, mert ahhoz a kulcs kell. A teszt mintája kitalált, de a valódi dokumentum alakját követi.
- **Később:** a többéves visszatöltés tömeges letöltés lenne, ezért csak az elemzéshez (A1), külön jóváhagyással.
### E04 – Európai erőműlista (2026-12-25)

**Terv:** (1) a forrásfájl egy rögzített változatából dolgozunk, ellenőrzőösszeggel; (2) ami általános hiba, azt szabály javítja; (3) ami egyedi, az a
`plants-eu-fixes.json`-ba kerül, indoklással és forrással; (4) minden kihagyott, összevont és nem igazolt tétel egy jelentésbe kerül; (5) teszt egy kis,
valódi mintán és a kész fájlon; (6) országonkénti összevetés az Eurostattal.

- **Kész:** `plants-eu.json`: 1821 erőmű 35 országból, 236 KB. A részletek: [36-europai-eromulista.md](36-europai-eromulista.md).
- **A nyers fájlban a koncepcióban leírtnál több hiba volt:**
  - A lezárási év nem megbízható: egyetlen blokk leállása az egész erőművet lezártnak mutatja (Opole, Turów, Koszovó). 17 erőművet hoztunk vissza, ebből három tartalékban áll.
  - A már leállított blokkok teljesítménye sokszor benne maradt (Neurath 4211 helyett 2120 MW).
  - Vízerőműveknél az 1970-es indulási év a hiány jele; nálunk ilyenkor nincs évszám.
  - Az észt olajpala-erőművek teljesen hiányoztak.
  - A német tengeri szélparkok toronyként szerepeltek; parkonként összevontuk őket.
  - Öt nagy szélpark és egy gázerőmű még csak részben üzemel; ezek jelölést kaptak.
- **Kihagytuk** azt a 30 tételt, amely csak a JRC tárolóleltárából ismert, mert annak a felhasználási joga tisztázatlan.
- **Nyitva:** 13 pont, amit nem tudtunk igazolni, a jelentésben név szerint; és az Eurostat-összevetés.
### E06 – Eurostat villamosenergia-gyűjtő (2026-12-26)
- **Összevetés az Eurostattal** (rögzített kapacitásadat: `data-src/eurostat-kapacitas.json`): csoportonként atom, tüzelőanyag, víz, szél és nap, az
  utolsó közölt évben. Az eltérések okkal együtt a jelentésben vannak; ahol nem találtuk az okot, ott „nem tisztázott” áll (Norvégia, Szerbia, részben Dánia és Szlovákia).
  Svájcról, Nagy-Britanniáról, Ukrajnáról és Koszovóról nincs Eurostat-kapacitás.
- **Az összevetés hét hibát talált a listában, mind javítva, forrással:** két még épülő szélpark (Albánia, Észak-Macedónia), egy 2020-ban bezárt ír
  tőzegerőmű, a leállított fiumei erőmű, a šoštanji bezárt blokkok, a még próbaüzemi Mochovce 4, és Moneypoint, amely ma már csak tartalék.
- Az atomerőművek teljesítménye a listában bruttó, az Eurostaté nettó; ez magyarázza a francia és a finn többletet.
- **Nyitva:** 16 pont, amit nem tudtunk igazolni, a jelentésben név szerint.

### E06 – Eurostat villamosenergia-gyűjtő (2026-12-26)

**Terv:** (1) `eurostat_el.py` az `eurostat_gas.py` mintájára, egy fájlba hat készlet: havi termelés, éves kapacitás, megújuló arány,
importfüggőség, lakossági és vállalati ár; (2) saját országkódjaink (Görögország `EL` → `GR`, Egyesült Királyság `UK` → `GB`); (3) a hiányzó érték
null, részösszeg nincs; (4) teszt kitalált mintán, hálózat nélkül; (5) az ütemezett indítás jóváhagyásra vár.

- **Kész:** a program és a tesztje (mértékegység, országkód, hiány, kiesés). Más mértékegységnél az egész készlet kimarad.
- **Önellenőrzés:** a program minden kód jelentését összeveti az Eurostat válaszában kapott címkével. Ha nem egyezik, a sor kimarad, és a fájl leírja.
- Ha egy készlet nem jön meg, a tárolt példánya marad, jelölve; teljes kiesésnél a jó fájl nem íródik felül.
- **Felhasználás:** az [Eurostat szabálya](https://ec.europa.eu/eurostat/help/copyright-notice) szerint az EU, az EFTA és a hivatalos tagjelöltek adata
  forrásmegjelöléssel szabadon használható. Nálunk csak az Egyesült Királyság és Koszovó marad ki ebből: nem kereskedelmi célra. Ez pontosabb és
  enyhébb a koncepció 6. fejezeténél, amely minden nem EU- és nem EFTA-országot ide sorolt.
- **Valódi válaszon ellenőrizve** (2026-12-26): mind a hat készlet megjön. Havi termelés 40 országról és az EU-27-ről, a legtöbbről 2026 októberéig;
  kapacitás 2024-ig vagy 2025-ig. A fájl 700 KB, tömörítve 156 KB. Néhány kód eltért a vártól, ezeket az első éles lekérés alapján javítottuk.
- **A forrás hibái, amelyeket kezelünk:** Ukrajna és mások a hiányzó bontás helyére 0-t írnak: ha az egész nem 0, a csupa 0 bontás nálunk hiány.
  A német kapacitás közölt összege 2021-ben 33 %-kal kisebb a részek összegénél; az adatot nem írjuk át, a fájl jelzi. Svájc nem közöl összeset, kimarad.
- **Régi adatok:** Nagy-Britannia 2020, Ukrajna 2022 eleje, Izland 2024 vége óta nem közöl havi termelést.
- **Jóváhagyásra vár:** az ütemezett lekérés és a mentés a `data` ágra (új gyűjtő indítása).
### E05 – Tárolás külön mezőben (2026-12-26)

**Terv:** (1) `eurostat_el.py` az `eurostat_gas.py` mintájára, egy fájlba hat készlet: havi termelés, éves kapacitás, megújuló arány,
importfüggőség, lakossági és vállalati ár; (2) saját országkódjaink (Görögország `EL` → `GR`, Egyesült Királyság `UK` → `GB`); (3) a hiányzó érték
null, részösszeg nincs; (4) teszt kitalált mintán, hálózat nélkül; (5) az ütemezett indítás jóváhagyásra vár.

- **Kész:** a program és 29 ellenőrzés (mértékegység, országkód, hiány, kiesés). Más mértékegységnél az egész készlet kimarad.
- **Önellenőrzés:** a program minden kód jelentését összeveti az Eurostat válaszában kapott címkével. Ha nem egyezik, a sor kimarad, és a fájl leírja.
- Ha egy készlet nem jön meg, a tárolt példánya marad, jelölve; teljes kiesésnél a jó fájl nem íródik felül.
- **Felhasználás:** az [Eurostat szabálya](https://ec.europa.eu/eurostat/help/copyright-notice) szerint az EU, az EFTA és a hivatalos tagjelöltek adata
  forrásmegjelöléssel szabadon használható. Nálunk csak az Egyesült Királyság és Koszovó marad ki ebből: nem kereskedelmi célra. Ez pontosabb és
  enyhébb a koncepció 6. fejezeténél, amely minden nem EU- és nem EFTA-országot ide sorolt.
- **Nem ellenőrizve:** a pontos kódok valódi válaszon, mert ez a munkakörnyezet az `ec.europa.eu` címet nem éri el. Ellenőrzés: `python eurostat_el.py --codes`.
- **Jóváhagyásra vár:** az ütemezett lekérés és a mentés a `data` ágra (új gyűjtő indítása).

### E07 – Lefedettségi táblázat (2026-12-26)

**Terv:** (1) `coverage.py`: a közzététel végén, a már kész fájlokból számol, új lekérés nélkül; (2) 42 ország, kilenc adatfajta, hét állapot;
(3) az Adatok oldal első szakasza lesz, magyarul és angolul; (4) teszt minden állapotra és a többi listával való egyezésre; (5) képek három méretben.

- **Kész:** ár, fogyasztás, termelés, határáramlás, előrejelzés, tározók, többéves adat, statisztika, erőművek. Az országra kattintva látszik az utolsó
  adat ideje, a hiány oka és a forrás. Szűrő: csak EU-27.
- **Állapotok:** friss, hiányos, késik, nincs adat, most kimaradt, még nem gyűjtjük, nem értelmezhető. Az alak is jelzi őket, nem csak a szín.
- **Szabályok:** tényadat tizenkét órán túl késik; hiányos, ha az utolsó 48 óra kevesebb mint 90 %-a van meg, vagy hiányzik egy zóna vagy határ.
- **Mérés:** a szakasz 1440 px-en 1,8, 390 px-en 2,6 képernyő; a legkisebb felirat 13 px; 320 px-en sem lóg ki.
- **Az élő oldal adatain ellenőrizve** (2026-12-26, a nyilvános fájlokból): másnapi ár 34, fogyasztás 31, termelés 32, határáramlás 28, Eurostat 36 országnál
  friss. Ez két hibát mutatott meg, mindkettő javítva, teszttel: a kimaradt lekérdezés nem „nincs adat”, és a forgó tömeghez gyűjtött részleges
  történeti sorok is látszanak. A közzétételben még nem futott; az első éles futás a gyűjtőág élesítésével jön.
- **Hiba az élő gyűjtőben:** az országadatok lekérése minden alkalommal kifut a 420 másodperces időkeretből (2026-12-25 16:56 és 12-26 04:31 UTC között
  hatból hatszor, 90–325 kimaradt lekérdezés). Ami a sor végén áll, az marad ki: a külföldi nap- és szél-előrejelzés és a kiegyenlítő ár, rossz esetben a
  fogyasztás-előrejelzés és a határáramlások egy része is. A táblázat ezt most már kiírja. A javítás a mostani éles gyűjtőt érinti, ezért jóváhagyás kell hozzá.
- A `/uj/` előnézeten a táblázat helyén „most nem érhető el” áll, amíg a `main` nem számolja ki a `coverage.json` fájlt.
