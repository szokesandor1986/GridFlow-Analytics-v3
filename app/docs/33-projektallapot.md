# 33 – Projektállapot és átadás (2026. december 25.)

Ebből a fájlból egy új fejlesztő vagy egy másik LLM el tud indulni. Ami itt „ellenőrizve”, azt tényleg megnéztük; ami
nem, azt külön jelöljük. Ha a kód és ez a fájl eltér, a kód az érvényes.

> **Európai átépítés (2026-12-25-től):** **2027. január 2. óta az új oldal van a főcímen** (E89). Ez a fájl az átállás előtti oldalt írja le (`main`, c44dbacf; mentése: `backup/pre-foldal-atallas-2027-01-02-v3-main`). Az új oldal terve a [34-es](34-europai-koncepcio.md), a haladása a [35-ös](35-haladas.md) dokumentumban van. A 4. fejezet „új ág a friss `main`-ről” szabálya az adatgyűjtők és a közzététel javításaira érvényes; az új oldal csomagjai az `epites/europa` ágról indulnak.

## 1. Röviden

- **Termék:** EuroPhase – European Energy Intelligence, https://europhase.eu. Egyoldalas, magyar–angol elemző oldal a
  magyar villamosenergia-rendszerről, gáz- és időjárásadatokkal. A tárhely neve még `GridFlow-Analytics-v3`.
- **Állapot:** él, frissül, a 2026-12-24/25-i munka (#66–#75) a mainben és élesben van.
- **Legnagyobb ismert hiba:** a teljes betöltés lassú mobilon (6.2).
- **Legközelebbi határidő:** a külső időzítő GitHub-kulcsa **2027-01-23-án lejár** (7.).

## 2. Kötelező szabályok (tulajdonosi döntések)

Teljesen: [`/AGENTS.md`](../../AGENTS.md) és [`app/AGENTS.md`](../AGENTS.md). A legfontosabbak:

- A mainbe olvasztás, az élesítés, a közzétételi vagy gyűjtő folyamat kézi indítása és az adatág módosítása
  **a tulajdonos kifejezett jóváhagyásához kötött**. A mainre küldés (`app/**` változással) **azonnal közzétesz**.
- Csak hiteles adat: nincs kitalált, véletlen vagy demó adat élesben. A hiányzó érték nem nulla. A mért, közölt,
  számított, becsült, előrejelzett adat meg van különböztetve.
- A tárolt adatot (`data` ág, `hist/`, `wx/`, `history.json`) nem töröljük, nem töltjük le újra tömegesen.
- Működő térképet, ábrát, animációt, API-kapcsolatot nem veszünk ki. Tesztet nem gyengítünk a zöld eredményért.
- Minden látogatói szöveg magyarul és angolul is. Az energia neve nem „áram”, hanem „villamos energia”
  (a tesztek tiltják például az „áramtermelés” szót).
- A GridFlow v2 nem létezik: nem olvassuk, nem írjuk, nem hivatkozunk rá.
- Fizetős szolgáltatás, analitika, süti, nagy szerkezeti átalakítás csak jóváhagyással.
- A tulajdonossal **magyarul, egyszerűen** érdemes beszélni.

## 3. Hogyan működik

| Rész | Hol | Mit csinál |
|---|---|---|
| Oldal | `app/index.html`, `app/assets/` | statikus, a `main`-en egyoldalas; a fejezeteket az `assets/gfspa.js` tölti be a modul-oldalakból (`data-src`). Az `epites/europa` ágban kilenc rövid oldal van, ezeket a `scripts/build_pages.py` építi a `scripts/pages/` mappából |
| Fordítás | `app/assets/gfi18n.js` | szótár + DOM-figyelő; a saját nyelvű kártyák `tr()`-t használnak |
| Gyűjtők | `app/*.py`, `.github/workflows/gyujto-*.yml` | GitHub Actions gyűjt, a tárolt adat a `data` ágon van |
| Közzététel | `.github/workflows/gyujto-update.yml` | friss adatot gyűjt, összeállítja az oldalt, GitHub Pages-re teszi |
| Szívverés | `gyujto-heartbeat.yml`, `app/scripts/due_workflows.py` | elindítja, ami kimaradt |
| Külső időzítő | cron-job.org (a tulajdonos fiókja) | félóránként hívja a szívverést, mert a GitHub ütemezése órákat késik |

Indítási sűrűség a szívverés szerint: közzététel 15 perc, rácsos időjárás / OVF / előretekintés 3 óra, gáz kb. 12 óra,
historikus napi, history és időjárás-archívum heti.

Egy közzététel **1–23 percig** tart (2026-12-25-i futások), és egyszerre csak egy fut; a következő vár. A lassú rész
az ENTSO-E gyűjtés (a lépés időkorlátja 28 perc). Friss adat vagy javítás ezért 20–40 perc késéssel is megjelenhet.

A kulcsok (`ENTSOE_TOKEN`, `GIE_API_KEY`, `HUPX_KEY`) GitHub titkok. Kódba, naplóba, csevegésbe nem kerülhetnek.

## 4. Hogyan folytasd

1. Új ág a friss `main`-ről. A régi fejlesztői ágakra ne építs.
2. Helyi tesztek: `bash app/scripts/run_tests.sh` (112 offline tesztfájl), `--node` csak a JavaScript,
   `--browser` a 6 Playwright-teszt. A tesztlista egy helyen van: `app/tests/suite.txt`.
3. Pull request: a `V3 review checks` folyamat teljes tesztsort futtat (kb. 20–25 perc), nem élesít.
   **A mainre küldéskor ez nem fut le**, ezért a változtatás pull requesten menjen.
4. Összeolvasztás a tulajdonos jóváhagyásával, utána az élő oldal megnézése.

Buktatók:
- Ahol nincs `entsoe`, `requests` és UTF-8 konzol (például a 2026-12-25-én használt Windows gépen), 14 Python teszt a
  változatlan mainen is bukik. A GitHubon zöldek. Mindig a változatlan állapothoz hasonlíts.
- Ha a használt beépített böngésző nem rajzol képkockát, a fordítás és a késleltetett betöltés hibásnak látszhat,
  pedig nem az. Egy téves fordítási riasztás így született.
- A lenyíló részek és a lejjebb lévő fejezetek csak megnyitáskor, illetve görgetéskor töltődnek be.

## 5. Mi került ki 2026-12-24/25-én

| PR | Tartalom |
|---|---|
| #64, #65 | öt hiba javítása; gyorsabb közzététel, szívverés |
| #66 | időkorlát az ENTSO-E gyűjtésre; demó fájlok kizárása |
| #67 | robots.txt, sitemap, canonical, közösségi előnézet, 404 |
| #68 | hiányzó angol fordítások; a `?lang=en` megmarad |
| #69 | gyorsabb első megjelenés (laborban, mobilméretben 5,2 s → 1,2 s) |
| #70 | nagyobb érintőfelületek mobilon |
| #71 | havi földgázmérleg (Eurostat `nrg_cb_gasm`) |
| #72 | kapcsolt hő- és villamosenergia-termelés kalkulátor |
| #73 | [éjszakai átadás](atadas-2026-12-25.md), [modulspecifikációk](32-modulspecifikaciok.md) |
| #74 | három hibás akadálymentes felirat |
| #75 | gázmérleg-kártya: az eltérő hónapok jelölése, az időablak-sáv nem takarja |
| gázábra | a Földgáz fejezet nagy ábrája: honnan jön és ki használja el, minden fogyasztó, mozgó szalagok (`feat/gaz-fogyasztok`) |
| tározó, mentés | a gázábrán a föld alatti tározó sematikus metszete és valósághű gázcsövek; a fejléc-ábrák nem állnak le 45 s után, és képként vagy animált SVG-ként menthetők; a határpontoknál csak lezárt gáznap látszik (`fix/gaznap-es-tartaly`) |

Élőben ellenőrizve 2026-12-25-én: a lenyitott és végiggörgetett fejezetek betöltődtek, a kalkulátor és a gázmérleg
látszik (a #75 javítása 09:15-kor, magyar idő szerint). A gázmérleg adata a gázos gyűjtő egy jóváhagyott kézi
futásával készült el. A #64–#74 együttes állapota a #75 ellenőrzésein, a böngészős tesztekkel együtt zöld volt (22/22).

## 6. Javítandó, fontossági sorrendben

### 6.1 Mobil: ugrás az áttekintésben – javítva (2026-12-25)
A korábbi magyarázat (a „Figyelő” doboz átrendeződése) hiányos volt: telefonon **figyelmeztetés nélkül is** 0,52 volt az
elrendezés-ugrás (a jó érték 0,1 alatt van), mert a fejlécpanel az adatok megérkezésekor nőtt meg. Javítás:
- a fejléc 600 px alatt már betöltés közben lefoglalja a helyét (`data-wait`, `gfnow.js` és `gfdash.css`);
- a tulajdonos döntése szerint telefonon a jelző „Figyelő” doboz a helyén marad, csak kiemelve; széles képernyőn
  továbbra is a lap tetejére kerül;
- hogy a 2026-12-19-i döntés (a rendkívüli jelzés görgetés nélkül látszik) telefonon is teljesüljön, a lap tetején egy
  44 px-es egysoros jelzés áll (`#nowStrip`), a helye betöltéstől megvan; rákattintva a dobozhoz ugrik.

Kiegészítés (E00): a tabletes nézetben (601–1100 px) 0,83 volt az érték, 320 px-en 0,13. Az egysoros jelzés és a
helyfoglalás ezért 1100 px-ig érvényes, a „Mozgás” gombnak pedig kezdettől megvan a helye a fejlécben. Mérés demó
adattal, lassított hálózaton, magyarul, 320–1100 px között: 0,001–0,02 (a korábbi legrosszabb 0,83). Őr:
`tests/test_perf_browser.py` (0,1 fölött bukik). Ismert maradék: széles képernyőn jelzéskor a Figyelő tulajdonosi döntés
szerint a lap tetejére kerül (0,38); angolul 1024 px-en a szótáras fordítás új sorba töri a rajz jelmagyarázatát (0,41).

981 és 1100 px között se menü, se menügomb nem látszott (eltérő töréspontok). Javítva, őr: `tests/test_menu_browser.py`.

### 6.2 A teljes betöltés lassú mobilon
A legnagyobb tartalmi elem kb. 9 s (lassított mobil, labor). Az erőműsémák és bejárások szkriptjei (tömörítve kb.
280 kB) az áttekintés előtt töltődnek. Hátrébb sorolásuk kb. 1–1,5 s-ot hozna, de az adat megelőzheti a kódot, és
hiányozhat egy ábra: a megjelenítés sorrendjét is át kell alakítani, külön teszttel.

### 6.3 Késik az adat és a közzététel
- A közzététel néha 20 percnél hosszabb, az ENTSO-E miatt. Javaslat: a gyűjtés váljon el a közzétételtől (a gyűjtő
  a `data` ágra írjon). Ez szerkezeti változás, **jóváhagyás kell**.
- A GitHub ütemezett futásai órákat késnek (2026-12-24-én a gázos gyűjtő kb. 4 és 7 órát).
- 2026-12-25 reggelén az ENTSOG egy gázos futásban nem válaszolt (időtúllépés); az áramlási adat az előző futásból
  maradt. Ha ismétlődik, érdemes megnézni.

### 6.4 Mobil ábrák és akadálymentesség
- Néhány animált ábra (bejárás, erőmű-áttekintő, hálózati térkép) felirata 320 px-en 3–4 px: átrajzolás kell.
- Billentyűzet, kontraszt és a Safari motorja (WebKit) ellenőrizve ([35](35-haladas.md), E30). Nincs megvizsgálva: valódi képernyőolvasó és valódi iPhone.

### 6.5 Tartalmi hiányok
- Gáz: a fogyasztónkénti bontás csak éves (Eurostat `nrg_cb_gas`, a legfrissebb év a megjelenítés idején a 2024-es);
  nincs havi vagy napi ágazati adat, fűtési foknap, napi hivatalos felhasználás.
- Kalkulátor: nincs trigeneráció, hőtároló, valós erőművi adat.
- Tudásbázis, transzformátor-modul, Petersen-tekercs: **csak specifikáció** ([32](32-modulspecifikaciok.md)).
- Az önálló elemzéseknek és a módszertannak nincs külön angol címe; a tizenegy főoldalé elkészült ([31](31-keresobeallitas.md), E29).
- Az áttekintés rajza alatt az atomenergia 100 % fölötti értéket is mutathat (2026-12-25 reggel 102 %): a közölt
  termelés nagyobb a közölt beépített teljesítménynél. Érdemes egy rövid magyarázatot kiírni mellé.

### 6.6 Adatfelhasználási jogok (kockázat)
A [29-es dokumentum](29-adatforras-matrix.md) szerint a JAO-adat megjelenítéséhez nincs írásos engedély (a feltételek
a gépi gyűjtést is tiltják), a MEKH és FGSZ adatát engedély nélkül nem szabad közölni (ezeket nem használjuk), a
MAVIR-engedély írásos példányát meg kell őrizni, a HUPX-nél a REMIT-felület feltételét még meg kell nézni.

### 6.7 Elavult dokumentáció
`app/AGENTS.md` „Current implementation”, „Tests” és „Next work packages” része, a menüsorrend leírása,
`app/README.md`, `app/HANDOFF-PARALLEL.md`, a `PROGRESS.md` régi bejegyzései.
**Javítva** az E31 csomagban (2026-12-27): az érintett részek frissültek, a régi naplók elejére lezáró megjegyzés került.

## 7. A tulajdonos teendői és döntései

1. **2027-01-23 előtt:** új GitHub-kulcs a cron-job.org időzítőhöz (különben csak a GitHub késős ütemezése marad).
2. Döntés a tervezett modulokról (6.5): a menetrendjüket a koncepció adja (E20, E24, E25); az E24 névadatai és az E25 példahálózata vár jóváhagyásra.
3. Search Console beállítása: [31](31-keresobeallitas.md).
4. Írásos kérdés a JAO-nak, MEKH-nek, FGSZ-nek (6.6).
5. Régi pull requestek: #26 tartalma már a mainben van (lezárható), #61 elavult (lezárható), #23 (Energinet
   diagnosztika) eldöntendő.
6. Sok régi ág van a tárhelyen. A be nem olvasztottakat átnézés nélkül ne töröld; a `data` és a `backup/*` maradjon.
7. A régi óránkénti felhős Claude-feladat a külső időzítő mellett fölösleges, kikapcsolható.

## 8. Kezdő üzenet egy másik LLM-nek

> A GridFlow-Analytics-v3 (EuroPhase, https://europhase.eu) projekten dolgozol. Először olvasd el:
> `app/docs/33-projektallapot.md`, `AGENTS.md`, `app/AGENTS.md`. Friss `main`-ről nyiss új ágat. A mainbe olvasztás és
> az élesítés csak az én kifejezett jóváhagyásommal történhet (a mainre küldés azonnal közzétesz). Csak hiteles adattal
> dolgozz, a teszteket ne gyengítsd. Magyarul, egyszerűen válaszolj. A feladatod: …
