# Kép készítése és megosztás előkészítése

Állapot: **megvalósítva és helyben tesztelve; nincs közzétéve.** A 02. csomag (LinkedIn-megosztás) első, a tulajdonos kérésére előrehozott része. A látványterv: [21-megosztas-latvanyterv.html](21-megosztas-latvanyterv.html).

## Mit tud
- Minden fejezet (Hálózat … Módszertan) fejlécében egy kis fényképezőgép-gomb (HU/EN elérhető névvel). Az Áttekintés nem kapott gombot, mert nincs fejezetfejléce.
- Kattintásra párbeszédablak nyílik: **előnézet**, **szerkeszthető posztszöveg**, „PNG letöltése”, „LinkedIn megnyitása”, „Szöveg másolása”, telefonon „Megosztás…” (a böngésző saját megosztó menüje).
- A kép: széles képernyőről 1920×1080 (16:9), telefonról 1080×1350 (4:5, álló). Fejléc sáv (GridFlow-arculat, fejezetcím), a fejezet látható felső része, lábléc (adatforrás, készítő, budapesti időbélyeg, az oldal címe). Az aktuális téma (sötét/világos) és nyelv szerint készül.
- „Kivágás helye a fejezetben” csúszka: a hosszú fejezetnél a kivágás lejjebb tolható.
- A posztszöveg: cím + alcím, élő hivatkozás a fejezetre (a nézet állapota megmarad, a `demo` és a `lang` kimarad), adatforrás, szerény hashtagek. Szerkeszthető, a LinkedIn-gomb a szerkesztett szöveget viszi át.

## 02. csomag: kiegészítések (2026-12-23)
- **SVG-letöltés:** vektoros GridFlow-sáv, valódi SVG-szövegű cím, forrás, készítő és időbélyeg; a fejezet tartalma beágyazott (foreignObject-es) kép. Böngészőben és a legtöbb megjelenítőben nyílik; Inkscape/Illustrator a foreignObject-et nem biztos, hogy kirajzolja, ott a PNG a biztos út.
- **Hivatkozás másolása:** a fejezet közvetlen hivatkozása (nézetállapot megmarad, `demo`/`lang` nélkül).
- **Reddit (másodlagos):** a Reddit saját beküldő oldalát nyitja a hivatkozással és a címmel (hivatkozásos poszt, kép nélkül); nem küld semmit.
- Az Open Graph metaadatok és az `og-card.png` az `index.html`-ben már megvoltak; fejezetenként külön előnézet nincs, mert a megosztott hivatkozás egyetlen oldalra mutat (a fejezetet a `#` rész jelöli, azt a közösségi előnézet nem látja).

## 03. csomag: megosztás az elemzés-oldalakon (2026-12-24)
- A hat adatvezérelt elemzés fejlécében is ott a fényképezőgomb, a külön megnyitott oldalon és a főoldalon belül megnyitva is.
- Az elemzés fejléce nem kerül a képbe (a cím a kép fejlécében van, hosszú cím két sorba törik; a forrás és az időszak a láblécben), így a kép a kulcsszámokkal kezdődik; a demó- és elavultadat-jelzés benne marad. A kivágás a csúszkával tolható.
- A kép láblécében és a posztszövegben a forrás, az időszak és az adatok állása az elemzés saját meta-sorából jön, a lap nyelvén; demóadatnál demó jelöléssel. Ha a meta-sor hiányzik, a felirat nem talál ki forrást.
- A hivatkozás mindig az elemzés saját címe (datelemzesek/<név>.html), a főoldalon belül megnyitva is.
- A stílusok az `assets/gfshare.css`-ben vannak; a főoldal és az elemzés-oldalak töltik be.
- Ami még nincs: egyetlen ábra külön kiválasztása.

## Mit NEM csinál (szándékosan)
- **Nincs automatikus közzététel**, nincs LinkedIn-API, token vagy bejelentkezés az oldalon. A LinkedIn nem enged oldalról képet posztolni; a gomb a LinkedIn saját szerkesztőjét nyitja előre kitöltött szöveggel, a képet a felhasználó csatolja, a posztot ő küldi el. Céges oldalra a szerkesztő „Közzététel mint” menüjében lehet váltani.
- Külső könyvtár és külső erőforrás nincs; a kép a fejezet DOM-másolatából készül (számított stílusokkal, SVG `foreignObject`), böngészőben.

## Korlátok
- **Safari/iOS:** a WebKit a `foreignObject`-es képet „szennyezettnek” tekinti, a PNG ott nem készíthető; a párbeszédablak ezt kimondja, a posztszöveg és a LinkedIn-gomb használható. Ezt valódi Safariban nem próbáltam ki.
- A kép tartalma a rajzolt elemek közelítése: a `::before/::after` tartalmak és a számított stílusok átkerülnek, de a webes betűtípus helyett a rendszerbetű jelenhet meg, és az élő animációk pillanatképe nem biztos, hogy pontosan egyezik a képernyővel.
- Egy fejezet egy képként exportálódik, külön diagram kiválasztása még nincs (következő lépés lehet).
- Az adatforrás-feliratok fejezetenként rögzítettek (`SRC` a `gfshare.js` elején); új forrásnál frissíteni kell.

## Tesztek
`tests/test_gfshare.js` (tiszta függvények: forrás, hivatkozás, posztszöveg, LinkedIn-hivatkozás, geometria, időbélyeg), `tests/browser_gfshare.py` (1440 sötét HU/piac, 1440 világos EN/forgó tömeg, 390 sötét HU/európa, 390 világos EN/gáz: gomb minden fejezetben, kép mérete és nem üres volta, letöltés valódi PNG, LinkedIn nem hívódik, Esc és fókusz, túlcsordulás, oldalhiba). Megnézett képek: piac (1440 sötét), forgó tömeg (1440 világos EN) és európa (390 sötét) kép és párbeszédablak.

## Videó (E68)

A két „egy nap mozgásban” jelenet MP4-videóba menthető (`assets/gfvideo.js`, csak gombnyomásra töltődik). Új jelenet akkor menthető, ha a `gfscene.js` lejátszóját használja, és megadja a `filmLayout()` (álló és fekvő elrendezés) és a `story()` (cím, nyitókérdés,
oszlopok, három szám, forrás, lényeges hiányok) függvényt. Ár, időjárási és JAO-adat nem kerülhet videóra, amíg a továbbadás joga nincs tisztázva ([29](29-adatforras-matrix.md)). Tesztek: `tests/test_gfvideo.js`, `tests/test_video_browser.py`.

**Rajzok és áramlási térkép (E70).** A vonalas SVG-rajzokat az `assets/gfdrawfilm.js` viszi filmre: a komponens egy `{ draw: true, story(), stage() }` forrást ad (`GFTour.reel`, `GFPlant.reel`, `GFIsoCore` `reel`), a film lépésenként beolvassa a rajzot, és képkockánként csak a mozgó részeit olvassa újra.
Az új végigvezetett rajznak nincs külön teendője; ha egy lépése friss adatot mutat, a jelenet `film: { skip, src }` tagja hagyja ki. Az európai áramlások filmje az `assets/gfflowfilm.js`, a `gfeuropa.js` színeivel és vonalaival. A gombot mindenhol a `GF.clip` (gf.js) adja. Tesztek: `tests/test_gfdrawfilm.js`, `tests/test_gfflowfilm.js`, `tests/test_rajzvideo_browser.py`.
