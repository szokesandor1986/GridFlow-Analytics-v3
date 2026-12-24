# Stabilizációs napló — 2026. december 23–24. (éjszaka)

Feladat: [stabilizacios-audit.md](https://github.com/szokesandor1986/GridFlow-Analytics-v3/blob/docs/stabilizacios-audit-2026-12-23/app/docs/stabilizacios-audit.md).
Ág: `fix/stabilizacio-2026-12-23` (a `main` 2561da2-ről). Merge, Pages-telepítés és a `data` ág írása nem történt.

## 1. Kiinduló mérések (data ág: feb636d, history.json generated_utc 2026-12-23T22:24:59Z)

| Adatkör | Állapot a `history.json`-ban |
|---|---|
| Magyar termelés | 2020 mind a 12 hónapja üres, az év mégis „lezárt” |
| Magyar day-ahead ár | 2024 mind a 12 hónapja hiányzik, az év mégis „lezárt” |
| Határáramlás | 2019: 6 határ, 2020: 1, 2021: 6, 2023: 4, 2024: 4, 2026: 5 |
| Nettó import (`imp_gwh`) | csak 2022-07–12 és 2025; **ezek hibásak** (lásd 2.) |
| DK, NO, SE, IE, UA ár | minden évben hiányzik |

A `data` ág `hist/h/HU/` órás archívuma ezzel szemben 2019–2026-ra teljes termelést, fogyasztást, árat és határáramlást tartalmaz
(kivétel: HR és RS 2019, UA 2022-01–09).

## 2. Bizonyított adathiba: téves nettó import az éles oldalon

| 2025. január, GWh | SI határ | Országos nettó import |
|---|---|---|
| Energy-Charts `/cbpf?country=hu` (független ellenőrzés) | −114,5 | 1263,5 |
| `hist/` órás archívum | −114 | 1264 |
| `history.json` (éles) | **+25** | **1403** |

2019. januárban a szlovák határ a `history.json`-ban 0 GWh, az Energy-Charts szerint 956,7 (a `hist/` 957).

Szisztematikus összevetés a lezárt hónapokra, határonként (`history.json` − `hist/`, ±1 GWh):

- `border_ok` jelölésű rekordok: 67/67 egyezik.
- Jelölés nélküli (régi) rekordok: 297 egyezik, **71 eltér** (SK 22 db, átlag −389 GWh; RO 24; SI 24; UA 1).

**Gyökérok:** a régi számítás a hiányzó irányt 0-nak vette (`fillna(0)` az unión), a lezárt éveket pedig nem töltötte újra.
A magyar–szlovén 400 kV-os összeköttetés 2022-06-30-án indult
([ELES](https://www.eles.si/en/news/ArticleID/19399/The-interconnection-between-Hungary-and-Slovenia-in-operation)),
előtte ezért 6 határ jelenti a teljes országot; a kód mindig 7-et követelt.

## 3. A többi gyökérok

- Egy év egyetlen könyvtárhívásban kérődik le: egy sikertelen havi részkérés (HTTP 599/527, ReadTimeout) az egész évet elviszi.
- `carry_over` a határokat egyben cserélte (a sikeres új határok is elvesztek).
- `year_holes` csak termelést és fogyasztást nézett; a hiányzó ár és határ nem nyitotta újra az évet.
- `history.py` nem használja a `GroupClient`-et, ezért a DK/NO/SE/IE/UA országkódos árkérés sosem ad adatot.
- A `backfill.py` terve kategóriánként nézi a lefedettséget, ezért a HR/RS 2019 hiányt nem látja.

## 3/b. Hibalista (prioritás szerint)

| P | Hiba | Reprodukálás | Állapot (2026-12-24) | Regressziós teszt |
|---|---|---|---|---|
| P0 | 2020 magyar termelése üres | `history.json` → `months["2020-01"].gen == {}` | javítva, merge után hat | `test_history_repair.py` |
| P0 | Téves nettó import a lezárt években | 2025-01: oldal 1403 GWh, `hist/` 1264, Energy-Charts 1263,5 | javítva, merge után hat | `test_history.py`, `test_history_repair.py` |
| P0 | 2024 HU ár, 2026 HR/SI határ hiányzik | `months["2024-01"].price` nincs; 2026: `border`-ben 5 határ | javítva, merge után hat | `test_history_repair.py` |
| P0 | Hibás áramlás-lekérés nulla vagy fél irány | egyik irány `Exception`-t dob → a nettó a másik irány | javítva | `test_collector_flows.py` |
| P0 | Sikertelen adatbetöltés üres tárnak látszhat; tömörítés mentés nélkül | `load_data.sh` hálózati hibával | javítva | `test_data_scripts.py` |
| P0 | DK/NO/SE/IE/UA ár minden évben hiányzik | `months[*].z` nem tartalmazza a zónákat | gyűjtő javítva; adatpótlás jóváhagyásra vár | `test_collector.py` |
| P0 | CE 11-04, NORD 11-02 óta nincs forgótömeg-becslés | `engineer.json` DK_1/DK_2 utolsó érvényes órája | **külső:** a forrásnál hiányzik | — |
| P0 | Demófájlok elérhetők az élő oldalon | `smoke_live.py`: 4 demófájl HTTP 200 | javítva, merge után hat | `test_stamp_dist.py` |
| P1 | Kiegyenlítő energia kártya üres (aFRR/mFRR) | decemberben 0/541 aktivált érték | a forrás nem közöl; feldolgozási hiba javítva; újralekérés jóváhagyásra vár | `test_balancing.py`, `test_entsoe_fixes.py` |
| P1 | Egy nem elérhető nap megakasztotta a frekvencia-pótlást | 2026-09-24 → HTTP 404 | javítva | `test_freq.py` |
| P1 | Részóra teljes órás átlagként | negyedórás soron 1 minta = órás érték | javítva | `test_hourly.py` |
| P1 | Zöld futás régi adattal | `continue-on-error` + megőrzött fájl | `status.json` forrásállapot és csak olvasó füstpróba | `test_status.py` |
| P1 | Magyar szövegek angol nézetben | EN bejárás valós adattal | a talált tételek javítva; néhány modul-lábjegyzet maradt | `test_i18n_audit.js` |
| P1 | Elavult „v2 · 2026-11-..” verziósor | modul-lapok lábléce | javítva, valós build-azonosító | `test_stamp_dist.py` |
| P2 | Ismételt letöltések, drága nyelvváltás, képernyőn kívüli animációk | böngészős mérés | javítva (lásd P2) | `test_gfjson.js` |

## 4. Javítások

### P0 – adatok
- **Havi adatsorok (`history.json`)**: a kevésbé teljes lekérés nem írhat felül teljesebbet; a határösszeg irány- és
  lefedettség-helyes (2022-06-30 előtt 6 határ a teljes ország); hiány pótolható az órás archívumból
  (`history.py --repair-from`), a gyűjtő workflow-k ezt minden futásban elvégzik. Valós adaton (data ág, API nélkül):
  96 hónap változott; 2020 termelés 0/12 → 12/12; 2024 HU ár 0 → 12/12; 2025. januári nettó import 1403 → 1264 GWh
  (egyezik az Energy-Charts 1263,5 GWh-jával); hiánytalan évek: 2021, 2023, 2024, 2025.
- **Zónakód-változatok** (DK/NO/SE/IE/UA ár): a gyűjtő a kódváltozatokat végigpróbálja és összefűzi; a visszatöltési terv
  határonként ellenőriz. Éles hatás csak a merge utáni gyűjtéssel.
- **data ág**: sikertelen betöltés megállítja a futást (nem üres adatból dolgozik tovább); a történet-tömörítés előtt
  napi biztonsági címke készül (`data-backup-1..7`), visszaállítás: a `save_data.sh` fejlécében.
- **Földgáz**: ENTSOG részhiba nem törli a korábbi napokat.
- **Fizikai áramlás (`data.json`, `europe.json`)**: hibás irány nem 0 – az előző futás értéke marad `held` jelöléssel,
  különben a határ-óra hiányzik.
- **Órás átlag** (`hourly.py`): negyed- és félórás soron csak teljes órából; a legfrissebb, részleges óra nem látszik
  órás értékként.
- **Forgótömeg-ár a kártyán**: friss Fingrid-érték elavult saját becslés mellett is látszik.
- **Frekvencia-archívum**: egy a forrásnál nem elérhető nap nem akasztja meg a pótlást; olvashatatlan előző állapotnál
  nincs publikálás.
- **Beépített teljesítmény**: a hiányzó egység (élőben üres kártya) és a 2027–2028-as tervévek javítva.

### P0/3 – forgótömeg (vizsgálat, nincs kódhiba)
Minden zóna friss, kivéve DK_1/DK_2: utolsó érvényes óra 2026-11-04 07:00 UTC, ezért a CE terület 11-04, a NORD 11-02
óta nem teljes. A forrás oldalán hiányzik (ENTSO-E NoMatchingDataError, lásd PR #23); Energinet nem egyenértékű
tüzelőanyag-bontásban, ezért nem helyettesítjük. A RoCoF-képlet és az egységek rendben.

### P1
- **Demó szétválasztás**: az éles közzététel nem visz demófájlt, a `?demo` paraméter a buildben ki van kapcsolva,
  publikálás előtti kapu (`scripts/stamp_dist.py`) ellenőrzi a JSON-okat és a demójelölést.
- **Build-azonosító**: valós kód-SHA, közzétételi idő, adat-SHA, csomagonkénti készítési idő a láblécben és
  `build.json`-ban.
- **Szabályozási energia**: az entsoe-py 12.3.E értelmezése a pozíciók helyett sorban osztotta a pontokat (javítva,
  teszttel reprodukálva); a kivezetett 17.1.E nem hiba; érthető üres állapot. MAVIR 2026-10-01-től PICASSO/MARI tag.
- **Angol nézet**: a valós adatos bejárásban talált magyar mondatok lefordítva.

- **Állapotnapló** (`status.json`): forrásonként FRESH / KEPT / INCOMPLETE / NO_DATA / ERROR, indokkal és
  futásazonosítóval; a közzététel sikere önmagában nem frissesség.
- **Éles füstpróba** (`scripts/smoke_live.py`, csak olvas): a 12-24 00:50 UTC-s futásban a JSON-ok épek és frissek,
  böngészőben nincs konzolhiba, 404 vagy túlcsordulás, a fő nettó import egyezik a `data.json`-nal; az egyetlen hiba a
  4 elérhető demófájl (a javítás a merge után lép életbe).
- **Beépített teljesítmény összehasonlítása**: a 2024-es kőszénérték nem adódik össze a 2026-os lignittel; a
  típusnevek magyar nézetben magyarul.

### P2 (mérés helyi, éles-szerű builden, fej nélküli Chromium)
- Ugyanazt az adatfájlt több modul egyszerre kérte: 9,98 → 7,13 MB, ismételt letöltés 0.
- Nyelvváltás (teljes görgetés után, asztali): 1,4–1,6 mp → 1,0–1,3 mp; a maradék nagy része a ~60 000 px-es lap
  újratördelése (javaslat: `content-visibility`, külön lépésben, mert horgonyokat és képexportot érint).
- Képernyőn kívüli animációk szünetelnek (európai térkép hurka és ~100 CSS-animáció): a lap végén álló nézetben
  370–420 → 22 ms/s foglaltság.

## 4/b. Ellenőrzés (helyi gép, Windows 10, fej nélküli Chromium; CI nem futott)

- Offline csomag (`tests/suite.txt`, offline): 101/101 rendben (2026-12-24 02:09–02:24). Az utána módosított területek
  tesztjei (verziósor, áramlás-megőrzés, nyelv) külön, újra lefutottak.
- Böngészős csoport: 5-ből 4 rendben; a `test_spa.py` egy ellenőrzése bukott, mert a térkép a menükattintás után a
  képernyő alatt van, és ott a nyílhegyek most szándékosan állnak. A teszt ezután odagörget (az állítás változatlan),
  és külön ellenőrzi a képernyőn kívüli szünetet; újrafuttatva rendben.
- CI-mintájú csoport (13 teszt, demó tesztadattal): 12 rendben; a `browser_gridflow.py` egyszer 390 px-es világos
  témában a gáztérkép csúszkájára várva időtúllépett. Ugyanez az eset háromszor, majd a teljes teszt (12 lépés, 1440/390/320,
  sötét/világos) újra lefutva rendben. Az ok nincs bizonyítva (egyszeri, valószínűleg terhelésfüggő).
- CI-mintájú nyelvi leltár angol nézetben (1440 sötét, 390 világos): két kimaradt magyar szöveget talált (nyitott végű
  kiesés, órás adat betöltése), javítva és teszttel lefedve; a többi jelölt tulajdonnév.
- HU→EN→HU körjárat a valós adatos, éles-szerű csomagon (c93f508), 1440 és 390 px: az URL (paraméterek, horgony) és a
  17–18 beállított választás megmaradt, a magyar szöveg betűre azonos (7554, illetve 7237 elem), konzolhiba 0.
- Képernyőképek megnézve: angol asztali, magyar mobil, angol 320 px (vízszintes túlcsordulás nem volt).

## 4/c. Lefedettség előtte → utána (a `data` ág 2026-12-23 22:24 UTC-s `history.json`-ja, API-hívás nélkül)

Lezárt hónapok száma évente; „határ” = ellenőrzött (mindkét irányból számolt) érték a 7 határon összesen.

| Év | Termelés | Ár (HU) | Ellenőrzött határ-hónap | Országos nettó import, hónap |
|---|---|---|---|---|
| 2019 | 12 → 12 | 12 → 12 | 0 → 48 / 72 | 0 → 0 (HR, RS hiányzik a forrástárból) |
| 2020 | **0 → 12** | 12 → 12 | 12 → 70 / 72 | 0 → 10 |
| 2021 | 12 → 12 | 12 → 12 | 0 → 72 / 72 | 0 → 12 |
| 2022 | 12 → 12 | 12 → 12 | 0 → 70 / 79 | 6 → **3** (a korábbi 6 érték nem volt ellenőrizhető; UA 01–09 hiányzik) |
| 2023 | 12 → 12 | 12 → 12 | 0 → 84 / 84 | 0 → 12 |
| 2024 | 12 → 12 | **0 → 12** | 0 → 84 / 84 | 0 → 12 |
| 2025 | 12 → 12 | 12 → 12 | 0 → 84 / 84 | 12 → 12 (10 788 → 9 148 GWh) |
| 2026 (11 hó) | 11 → 11 | 11 → 11 | 55 → 77 / 77 | 0 → 11 |

Teljes hónap × határ mátrix (előtte, utána, archívum-lefedettség): [stabilizacios-hatarmatrix-2026-12-24.csv](stabilizacios-hatarmatrix-2026-12-24.csv).
Az utána-értékek az órás archívumtól 596 esetből 0-szor térnek el 1 GWh-nál jobban (előtte 441-ből 77-szer). Az irányonkénti
(import / export külön) lefedettség az archívumból nem állítható elő, mert az nettót tárol.

A 2026. decemberi (folyó) hónap előre vetített energiái helyére a ténylegesen eltelt 540 óra értéke került
(pl. fogyasztás 4610 → 3351 GWh, `through` 2026-12-23 11:00 UTC); más korábban érvényes érték nem változott.

**Visszaállíthatóság:** a javítás a `data` ágat nem írja; a javított fájl a gyűjtő futásában készül. Az eredeti fájl a `data`
ág történetében marad, a tömörítés előtt `data-backup-1..7` címke készül.

## 4/d. Az élő oldal frissessége (füstpróba, 2026-12-24 02:59 UTC, a `main` kódja)

| Fájl | Kora | Hibasor a fájlban | Megjegyzés |
|---|---|---|---|
| `data.json` | 0,5 óra | 0 | |
| `engineer.json` | 0,5 óra | 2 | A83 (aFRR, mFRR) HTTP 400 |
| `europe.json` | 1,4 óra | 21 | ENTSO-E időtúllépés / 599, a futás leállt |
| `countries.json` | 0,9 óra | 1 | időkeret lejárt, 429 lekérdezés kimaradt |
| `history.json` | 3,6 óra | 8 | ReadTimeout / 599, hiányos évek |
| `hist/manifest.json` | 14,6 óra | 0 | |
| `gas.json` / `weather.json` | 3,4 / 1,1 óra | 0 | |
| `frequency.json` | 4,1 óra | 1 | 2026-09-24: HTTP 404 |

Böngészőben (1440 HU, 390 EN) 0 konzolhiba, 0 4xx/5xx, 0 túlcsordulás. A közzététel sikere nem jelenti a források
teljességét: a fenti hibasorok a forrásoldali instabilitást mutatják.

## 5. Ismert, nyitott hiányosságok (ma nem javítva)
- **Forrásanomália:** a 2026-12-23 00:00–05:00 órákban az ENTSO-E magyar naperőművi értéke ~51 MW (éjjel); a korábbi
  évek éjszakai maximuma 0–5 MW. Közölt adat, nem módosítottuk, de érdemes a forrásnál ellenőrizni.
- **DK_1 / DK_2 forgótömeg-bemenet** 2026-11-04 07:00 UTC óta hiányzik a forrásnál (PR #23).
- **Fordítás:** a csak önálló modul-lapokon látszó lábjegyzetek (`europa.html`, `hatarok.html`) még magyarok; a
  „részleges fordítás” jelzés ezért marad. Az egyoldalas nézet angol akadálymentes neveiben (844 attribútum,
  2026-12-24) a javítás után csak magyar tulajdonnevek maradtak; az Európa rész ábranevei (részenkénti fordítás) és a
  Forgó tömeg két ábraneve lett javítva.
- **Teljesítmény:** a nyelv- és témaváltás a lap mérete miatt még 0,5–1,3 mp.
  Frissítés 2026-12-24 (`perf/nyelv-tema-valtas`): a képernyő alatti rész halasztva rajzolódik, ezért a lap **felső
  részén** a nyelvváltás ~1,1–1,3 → ~0,7–0,8 mp, a témaváltás ~0,5 → ~0,2 mp. A lap alján (ahol szinte minden a
  képernyő fölött van) lényegében nem változott: a fölötte lévő rész halasztása elmozdította az olvasási helyet.
- **Energy-Charts API** erről a gépről nem érhető el; a beépített teljesítmény javítását a meglévő élő fájlon,
  az új szabály alkalmazásával ellenőriztük.
- A szabályozási energia 2026-09-től lehet elcsúszott a régi könyvtárhiba miatt; token nélkül nem ellenőrizhető,
  újralekérés javasolt.

## 6. Jóváhagyást igényel / merge utáni teendők
1. Merge és Pages-telepítés (a demófájlok addig elérhetők az élő oldalon).
2. **A v2-függés megszüntetve (tulajdonosi döntés, 2026-12-24):** a `preview.yml` (v2 adatot vett át és Pages-ra
   telepített) és a `data-refresh.yml` (a v2 állapotát figyelte) törölve; a v2-re mutató User-Agent, kommentek és
   irányelvek átírva; a `tests/test_no_v2.py` őrzi, hogy a kódban és a workflow-kban nincs v2-hivatkozás. A törlés a
   merge-dzsel lép érvénybe. A `docs/` történeti jegyzőkönyvei változatlanok.
3. Célzott visszatöltés a `gyujto-history` / `hist` workflow-val: 2019 HR és RS határ, 2020 AT, 2022 UA, DK/NO/SE/IE/UA
   árak; a kiegyenlítő energia 2026-09-01-től (a mai 14 napos frissítés nem érinti a korábbit).

## 7. Utólag talált hibák (2026-12-24, `fix/javitasok-2026-12-24`)

**Nem euróban közölt árak €/MWh-ként (P0).** Az ENTSO-E a day-ahead árat néhány zónában saját pénznemben közli, a program
ezt nem nézte. Bizonyíték a közzétett adaton: Ukrajna végig hrivnyában (`data.json`: átlag 8655, legfeljebb 15000 „€/MWh”;
az „Árak Európában” hőtérképén −9661 €/MWh magyar felár), Románia 2021-06-17-ig lejben (napi ár 409,73 → 75,53), Lengyelország
2019 novemberéig, Bulgária 2022 januárjáig (a magyar árhoz mért arány a váltáskor ugrik). Javítás: átváltást nem végzünk,
ezek hiányzó adatok. Új lekérésnél a közölt pénznem szűr (`collector.GroupClient`), a tárolt értékeket az `eur_only.py`
veszi ki a közzététel előtt (history.json, hist/ és a manifest lefedettsége), valamint a `history.py` kimenetéből.
Valós `history.json`-on 144 zóna-hónap ár került ki. A többi ország eltérési árára ugyanez a szűrés került.
A `data` ág tárolt fájljait ez **nem** írja át. Ha a merge 2026-12-31 utánra csúszik, az `eur_only.NON_EUR` ukrán
dátumát ki kell tolni.

**Részösszeg országos nettó importként (P0).** A `countries.json` a nettó importot akkor is kiírta, ha a zóna
határainak csak egy része érkezett meg (a 2026-12-24 06:16 UTC-s élő fájlban 17 zónából 13 hiányos: Németország 11-ből 2,
Svájc 7-ből 1 határ alapján). Ez az európai térképen és az országnézetben országos értékként látszott. Most csak teljes
határkészletből és teljes órákból készül; a megszűnt `DE_AT_LU` és a virtuális olasz zónák nem határok, ezért nem is
kérjük le őket. A következő sikeres futásig az élő fájlban a régi értékek maradnak. Ennek ára: amíg az időkeret kevés,
a legtöbb ország nettó importja „nincs adat”.

**A visszatöltés törölte a régi nettó importot (P0, 2026-12-24).** A 09:15 UTC-s visszatöltő futás egyetlen új
határáramlási órát sem hozott (helyesbítés: a gyűjtő lépése `HTTP 599/527` hibák közben 55 perc után időtúllépett,
mielőtt bármit feldolgozott volna; a hiányzó 2019-es HR/RS és 2022-es UA adat az ENTSO-E felületén megvan), de az összesítő minden évre újraszámolta a magyar
nettó importot, és a hétből hét határt követelte meg olyan évekre is, amikor a magyar–szlovén vezeték még nem létezett
(indulás: 2022-06-30, `hist_store.BORDER_SINCE`). Az adatágban 41 426 óra értéke tűnt el: ebből 17 462 (2020–2021)
helyes volt, a többi (2016, 2019, 2022 első háromnegyede) valóban hiányos határkészletből számolt részösszeg. Az
alapadat (`flow_physical`) ép, a futás előtti `hist/` a távoli `data-backup-4` címkén megvan (ez a címke heti
körben felülíródik). A kód javítva; helyi másolaton a `python aggregate.py --root hist --zones HU --derive-years 2020,2021`
az órás értékeket eltérés nélkül adja vissza, 7 fájl módosításával. **Az adatág helyreállítva** tulajdonosi
jóváhagyással (2026-12-24, `data` ág, `ebc1d4f`): 2021 mind a 8760 órája, 2020-ból 8702 óra. A 2020-as 82 órában egy
határ adata hiányzik, ezért üres marad, és néhány 2020-as napi, heti, havi érték, valamint az éves átlag
(1336,5 → 1337,2 MW) kicsit eltér a korábbitól. A 2016-os, 2019-es és a 2022-es hiányos órák nem kerültek vissza.

**Frekvencia-lépés (P1).** 2026-12-23 22:55 UTC óta minden futásban a 8 perces időkorlát ölte meg, a `frequency.json`
beragadt, a `status.json` mégis frissnek jelezte (48 órás határ). Javítás: saját időkeret (`freq.py --budget 400`),
a részleges eredmény megmarad, a frissességi határ 3/6 óra.

**Ábraletöltés az elemző oldalakon.** A vonal-, oszlop-, hő-, szórás- és Sankey-ábrákhoz SVG-letöltés került, a
főoldalon belül megnyitott elemzésnél is, magyar és angol felirattal. A megosztás ezeken az oldalakon még nincs meg.
Telefonon a Sankey „Mérlegkülönbség” felirata levágódott; keskeny nézetben a rövidebb „Különbözet” jelenik meg.

**Angol nézet (P2).** Négy elemzés (napenergia és árak, importfüggőség, termelési mix, nap és szél) és az `adatok.html`
szövegei csak magyarul léteztek; a közvetlenül megnyitott elemző oldalak a `?lang=en` paramétert nem vették figyelembe.
Most mind kétnyelvű, az oldalakon nyelvváltó van. Ellenőrzés: hét oldal angol nézetében nem maradt magyar szöveg
(valós `history.json`, illetve demóadattár), az egyoldalas nézetben három elemzés oda-vissza váltva is a saját
tartalmát mutatja, JavaScript-hiba és vízszintes túlcsordulás nincs.

Az „Elemzések” oldal kártyáin az időszak angolul is „2020. 01. – 2026. 11.” maradt, és az első fordítási kör után
angol indulásról magyarra váltva angol hónapnevek ragadtak bent (a saját módosításom hibája, a PR-ben javítva). A
kártyák most mindig magyarul rajzolódnak, a fordítást és a visszaváltást a szótár végzi; regressziós ellenőrzés a
`test_pages.py`-ban.

**Kieső `europe.json` (P2).** Ha a fájl nem jött le (hálózati vagy 503-as hiba), az Európa rész `Invalid time value`
hibával megállt a térképnél, és a mögötte lévő hosszú távú ábrák sem rajzolódtak ki. Most a térkép a hosszú távú
mutatókkal jelenik meg, a többi ábra megrajzolódik. Regressziós teszt: `test_europa_nincs_europe_json` (a javítás előtti
oldalon elbukik). Mind a 17 adatfájlt egyenként kiesővé téve a teljes oldalon nincs JavaScript-hiba és `NaN` felirat.

**Nyitott, döntést igényel.** A `countries.json` lekérése minden futásban kifut a 420 s időkeretből (567 kimaradt
lekérdezés), ezért más országokra a fogyasztás- és nap/szél előrejelzés, valamint az eltérési ár soha nem érkezik meg.
A nagyobb időkeret több API-hívást és hosszabb közzétételi futást jelent. Egy teljes kör 57 zónára 509 lekérdezés
(a virtuális zónák elhagyása után); a 420 s-ba nagyjából 100 fér bele, azaz lényegében csak a fogyasztás és a
termelés. Hívásszám-növelés nélkül csak körforgás lehetséges, de akkor egy adatsor nagyjából 10 óránként frissülne a
mostani 2 óra helyett. A döntés a tulajdonosé. A modul-lapok (`europa.html`, `hatarok.html`
stb.) a `?modul=1` paraméterrel csak magyarul jelennek meg; a látogató ezekről a főoldalra kerül átirányításra, ahol az
angol nézet működik.
