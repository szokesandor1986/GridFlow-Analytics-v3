# GridFlow: Magyarország-központú rendszeralkalmazkodás és adatstratégia

## A termék célja
A GridFlow ne újabb termelési dashboard legyen. Arra adjon ellenőrizhető, közérthető választ, hogyan tudja a magyar villamosenergia-rendszer az egyensúlyt fenntartani a változó fogyasztás, erőművi termelési szerkezet és európai összeköttetések mellett. A technológiákat nem rangsoroljuk előítéletből; külön kezeljük az energiát, rendelkezésre állást, rugalmasságot, tartalékot és forgási tehetetlenséget. Magyarország a fő nézet, CE/ENTSO-E a szinkronterület és az összehasonlítás. Dánia nem fő fókusz.

## Elkészült: nettó terhelés egyórás változásának felbontása
- Kiindulás: main `f72162dc176d69cf07ad1d46d2ce709005f6bece`; független a #21 (stabilitás), #22–23 (adatminőség) és #24 (MAVIR offline import) PR-tól.
- Új `assets/gfflex.js`, `assets/gfflex.css`; `index.html` Elemzések szakasz első látható elemzőblokkjában, csak a szakaszhoz közeledve betöltve. Az oldal végén lévő forgótömeg-modul, a meglévő elemzések, adatok és részletes animációk érintetlenek.
- A meglévő GFHist olvasó izolált példánya használja a HU generation, load, flow_physical órás adattárat. Nincs élő adatlekérés, új adatgyűjtő, API-kulcs vagy adatági írás. UK/UA vagy más zóna nem kerül külön lekérésre. Teljes számításhoz mind a 8 termelési kategória, mind a 7 magyar fizikai határ és a terhelés kell mindkét egymást követő órában. Havi fallback erre alkalmatlan. A demo UA határának hiánya esetén nincs diagram, magyarázat jelenik meg.
- Bal oldali mérleg: ΔR = ΔL − ΔPV − Δwind. Jobb oldali mérleg: ΔR = Δ(nem nap/szél termelés) + Δ(nettó fizikai import) + Δ(mérlegeltérés). A mérlegeltérés e számításon belül L − teljes közölt hazai termelés − nettó fizikai import; nem mért veszteség, és nem feltétlenül egy fizikai mérési határ. Pozitív import HU felé; az előjeles importot megőrizzük. A "többi termelő" nem azonos a szinkron vagy a szabályozható termeléssel.
- Közös előjeles MW skála, tényezők külön, választott nap, legnagyobb abszolút változás/növekedés/csökkenés vagy bármely teljes óraspár. A felület nem állítja, hogy mely erőművet milyen célból aktiválták. A hiányok nem nullák, az órák UTC szerint csatlakoznak (23/25 órás helyi nap), nincs áthidalás, nincs időbélyeg szerinti pozíciótalálgatás. Történeti órás átlagok: natív felbontás és teljes negyedórás lefedettség nem bizonyított.
- HU/EN saját fordítás, nyelvcsere megőrzi a választást; sötét és világos téma, 320px alatti törésre is egyszerű egyoszlopos kép. MAVIR hivatalos terhelés, mix és áramlási oldalai közvetlen összevetési hivatkozások, nem a számítás bemenetei.

## Valós, olvasási ellenőrzés
A v3 `data` ág már meglévő `hist/h/HU/2026/{generation,load,flow_physical}.json` állományait használtuk, manifest keletkezése 2026-12-21 11:24:39 UTC. Blob SHA-k: generation `09b7bddc617de2c96a26f5aa102ce0e41d959ab1`, load `6551f4ea58ca1f3f6a91f5dc78bc7cc91f590c5c`, flow `a4b01c86beeda7968535ad153369a76231274011`. A 2026-12-20 helyi napon 24/24 teljes óra, 23/23 egymást követő óraspár. Legnagyobb abszolút változás: 14:00 és 15:00 kezdő időbélyegű órás átlagok, CET.
- R: 5115,0 → 5428,6 MW, Δ = +313,6 MW.
- ΔL +157,0; −ΔPV +146,6; −Δwind +10,0 MW.
- Atom −2; gáz +48; szén +2; biomassza/hulladék +14; víz 0; egyéb −6,4; nettó import +197,9; mérlegeltérés +60,1 MW. A két oldal azonos összeget ad.
- A mérlegeltérés 58,3 → 118,4 MW; nem interpretálható mért veszteségként. Nem állítjuk, hogy a gázerőművi vagy importváltozást a PV okozta.
- December 21. a közölt adatok alapján 11/24 teljes óra, 10/23 páros összevetés. A felület részleges napként jelöli; nem állít teljes napi maximumot.
- Valós archívum adatokkal a GFHist és az új számítás Node-ban visszajátszva; nincs újraközölt nyers adat vagy committed adatszelet. 9 célzott Node-teszt sikeres, JS/Python szintaxisellenőrzés sikeres. A helyi Chromium wrapper mögött nincs futtatható bináris; a 1440/390/320 px, HU/EN, dark/light, választás és részleges nap standalone fixture böngészőteszt CI-ben futtatandó. Képernyőképet helyben nem ellenőriztünk.

## Magyar forrásstratégia (MAVIR – engedély és séma ellenőrzés előtt csak hivatkozás)
A [MAVIR aktuális VER-adatkatalógusa](https://www.mavir.hu/web/mavir/aktualis-ver-adatok) 2026-12-21-én ellenőrizve. Tervezett kapcsolás, prioritás és értelmezési feltétel:

| Prioritás | Hely az oldalon | MAVIR forrás | Miért / mit ellenőrizni |
|---|---|---|---|
| P1 | Rendszerkép, Elemzések | [Bruttó/nettó rendszerterhelés terv és tény](https://www.mavir.hu/web/mavir/rendszerterheles) | Fogyasztási és nettó terhelési határ, terv/tény elkülönítése. |
| P1 | Rendszerkép, Erőművek | [Nettó mix HMKE/SCTE-val](https://www.mavir.hu/web/mavir/energia-mix-eromuvi-term-prim-forr-szerinti-megoszlasa-netto), [PV becsült teljes](https://www.mavir.hu/web/mavir/pv-szumma-becsult-teny-termeles), [mért kitáplálás](https://www.mavir.hu/web/mavir/pv-szumma-mert-halozati-kitaplalas) | A kiserőművi lefedettség, mért/becsült és bruttó/nettó adatok eltérése; #24 offline alap. |
| P1 | Rendszerkép, Hálózat, Elemzések | [Határmetszéki áramlások](https://www.mavir.hu/web/mavir/hatarmetszeki-aramlasok) | Fizikai irány, minden határ és azonos időbélyeg, kereskedelmi menetrend külön. ENTSO-E megmarad összevetésre. |
| P1 | Rendszerstabilitás | [Frekvencia](https://www.mavir.hu/web/mavir/frekvencia) | CE frekvencia megfigyelése, natív mintavétel ellenőrzése; órás átlagból nincs RoCoF, helyi mérés nem önálló HU frekvencia. |
| P1 | Stresszradar, stabilitás | [Igénybe vehető tartalékok](https://www.mavir.hu/web/mavir/szabalyozasi_adatok_1), katalógus aFRR/mFRR/FRR ajánlati eredmények, aktiválások | 2026-10-01 üzleti nap előtti/utáni módszerváltás. Igény, ajánlat, szerződött, rendelkezésre álló és aktivált MW nem azonos. Nem keverni a fizikai tehetetlenséggel (GWs). |
| P2 | Erőművek, Hálózat | VER katalógus: gépegységek éves/napi rendelkezésre állása; hálózati tervezett és nem tervezett kiesések | Előrejelzés/állapot és kiesési kapacitás; egységazonosítás. Nem következtetünk kapcsolóállásra. |
| P2 | Rendszerkép, Elemzések | VER katalógus: megfigyelt tárolók energiaforgalmazása | Töltés/kisütés előjel, MW vs MWh és megfigyelési lefedettség; nem automatikusan akkumulátorkapacitás. |
| P3 | Adattár, CO₂-elemzések | VER katalógus CO₂-közlések | Területi, technológiai, direkt vs életciklus-kibocsátási definíció; nem lecserélni eltérő jelentésű CO₂-becslést. |
| P3 | Kapacitás, éves elemzés | MAVIR éves VER-statisztika – konkrét kiadvány és licenc külön ellenőrzendő | Éves kapacitásállapot és energia; nem élő MW, nem egyenlő aktuális rendelkezésre állással. |

Általános szabály: két külön adatforrás és két külön mérési határ nem "fallback". A MAVIR-adatok tényleges automatizált lekérése/tárolása/újraközlése a #24-ben dokumentált írásos egyeztetés után indulhat, forráskód, időbélyeg, mérési határ és revíziószemantika ellenőrzésével. Először max. 72 h HU minta, majd párhuzamos összevetés; sem a közös CE-adatokat, sem a meglévő archívumot nem írjuk felül. A határozott forrásmegjelölés és a hibás/hiányzó adat láthatósága kötelező.

## További értéket teremtő fejlesztések, sorrendben
1. Megbízható HU terhelés/PV/rugalmasság: a fenti panel validálása, MAVIR első három P1 adatkörének forrásszerződése. Az ingadozás nem maga a szabályozás.
2. Tartaléki látókör: tényleges, összehasonlítható lekötött/rendelkezésre álló/aktivált MW és tartalékár, MARI/PICASSO rezsimjelöléssel. Időpáros vizsgálat, oksági állítás nélkül.
3. CE szinkronterület: a #21 objektív frekvenciatámogatási modell + lefedettség, a #22 javított típusbontás ellenőrzése. HU termelési szerkezetből nem következtetünk önálló HU RoCoF-ra.
4. Tárolók, kiesések: elérhető tényleges tárolói áramlás, teljesítmény-változás és erőművi/hálózati kiesés együtt, azonos időrácson. Forgótömeg nem egyenlő energiatároló névleges kapacitással.
5. Új, publikálható HU mérnöki elemzések: reprodukálható időablak, forrás és módszer, ENTSO-E/TSO összevetés. Nincs új ismétlődő KPI vagy dekoratív modul.

# Átadás
Fájlok: assets/gfflex.js, assets/gfflex.css, index.html, tests/test_gfflex.js, tests/test_flex_browser.py, tests/suite.txt, ez a dokumentum. Új UI elkülönített review ágon, main és éles oldal nem módosítható. A megkeresést a tulajdonos saját levelezőből küldi; elküldés nincs igazolva. Következő: a draft PR teljes CI, böngésző screenshot ellenőrzés, majd felhasználói felülvizsgálat. 
