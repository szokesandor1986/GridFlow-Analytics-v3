# EuroPhase: európai koncepció és munkaterv

*Készült: 2026-12-25 · Helye a repóban: `app/docs/34-europai-koncepcio.md` · Állapot: Szőke Sándor jóváhagyta (2026-12-25)*

A cél: az EuroPhase Európa villamosenergia-rendszerének leglátványosabb, mégis gyorsan áttekinthető mérnöki oldala legyen. Magyarország a legrészletesebb része, nem a határa.

**Hogyan használd**

- **Sándor:** az 1. fejezetben vannak a jóváhagyott döntések. Rád a 🔶 jelű pontok várnak a 8. fejezetben.
- **Claude Code:** a 2., 3. és 9. fejezet kötelező szabály, a 8. fejezet a munkasor. Fentről lefelé haladj.

---

## 1. Jóváhagyott döntések (2026-12-25)

Ha a repó egy régebbi leírása ezeknek ellentmond, ez a fejezet az érvényes.

| # | Kérdés | Döntés | Miért |
|---|---|---|---|
| D1 | EU-27 vagy egész Európa? | **Egész Európa, EU-27 szűrővel** | Svájc, Norvégia, az Egyesült Királyság és a Balkán nélkül hiányos az áramlási kép; a gyűjtő már ezeket a zónákat is lekéri |
| D2 | Egy hosszú oldal vagy több rövid? | **Több rövid oldal** | A mostani főoldal kb. 65 képernyő asztali gépen és 100 mobilon. Ez felülírja a 2026-12-16-i „egy összefüggő oldal” döntést |
| D3 | Mely erőművek legyenek az európai térképen? | **100 MW-tól**, Magyarországon minden mostani | Kb. 1900–2000 pont: látványos, de még gyors |
| D4 | Ki élesíthet? | **Hullámonként egy jóváhagyás** | A Claude Code közben egy gyűjtőágon halad, így nem áll meg minden csomag után, és semmi nem kerül ki tudtod nélkül |
| D5 | Mobilon hol legyen a „Figyelő”, ha riaszt? | **Maradjon a helyén, kiemelve** | Ez szünteti meg a betöltéskori nagy ugrást |
| D6 | Külön v4 repó vagy a mostani? | **A mostani repó, külön ágon** | Egy adatgyűjtés, egy adattár, egy helyen javított hibák |

### Hogyan váltja le az új oldal a régit?

1. A kiinduló állapot a `main` ág `eaa6bcb` változata, ide lehet visszaállni. Teljes ZIP-mentés is készült róla (2026-12-25), ez a tulajdonosnál van.
2. Az új oldal az `epites/europa` ágon készül, közben a mostani oldal változatlanul él és frissül.
3. Az új oldal előnézete a `europhase.eu/uj/` címen látszik, a valódi adatokkal, `noindex` jelöléssel.
4. **Átállás a 2. hullám végén**, egy jóváhagyással: az új oldal kerül a főcímre, a régi linkek átirányítanak.
5. A 3. és a 4. hullám ezután hullámonként, egy-egy jóváhagyással élesedik.
6. A legvégén a repó neve `EuroPhase` lesz. Előtte frissíteni kell a külső időzítőt és a repó nevét tartalmazó munkafolyamatokat (`language-test`, `map-design`, `map-interaction`).

---

## 2. Tervezési elvek

1. **Egy oldal, egy kérdés.** Minden oldal egyetlen kérdésre válaszol, és ez a címében is benne van.
2. **Mindig ugyanaz a sorrend:** egy nagy, élő fő ábra → 3–5 fő szám → 1–3 magyarázó ábra → lenyitható részletek és adattábla → forrás és időpont.
3. **Három mélység.** Öt másodperc alatt a lényeg, egy perc alatt az összefüggés, tíz perc alatt a mérnöki részlet.
4. **Technológiát rajzolunk, nem országot.** Egy animáció egyszer készül el, és minden ország adatával működik. Így lehet sok erőműtípus kevés ismételt munkával.
5. **A mozgás jelent valamit.** Irányt, arányt vagy működést mutat. Egyszerre egy nagy animáció fut, a képernyőn kívüli áll.
6. **Ugyanaz a szám egy oldalon egyszer szerepel.** A mostani áttekintésben a termelés és az import többször is megjelenik.
7. **A hiány is információ.** A hiányzó adat nem nulla. Az országoldal megmutatja, mi nem érhető el.

### Kötelező korlátok

| Mérőszám | Határ |
|---|---|
| Főoldal hossza (1440×900, zárt lenyílókkal) | legfeljebb 4 képernyő |
| Ország- és technológiaoldal | legfeljebb 6 képernyő |
| Magyarország oldal | ~~legfeljebb 8 képernyő~~ – lásd a módosítást a táblázat alatt |
| Mobil (390×844) | legfeljebb az asztali képernyőszám kétszerese |
| Elrendezés-ugrás (CLS) | 0,1 alatt (most 0,68) |
| Legnagyobb tartalmi elem (LCP), a mostani lassított mobilos mérésben | 4 s alatt (most kb. 9 s) |
| Legkisebb felirat az ábrákon 390 px-en | 11 px |
| Vízszintes túlcsordulás 320 px-en | nincs |

**Módosítás (tulajdonosi döntés, 2026-12-31):** ami a régi oldalon nyitva látszott, az az új oldalon is kattintás nélkül látszik. A tartalom nem kerülhet fül vagy zárt
lenyíló mögé azért, hogy az oldal rövidebb legyen. Ahol egy oldal ettől túl hosszú lenne, a téma saját oldalt kap a menüben. Néhány oldal így is hosszabb lehet a fenti
határnál; a főoldal 4, az ország- és technológiaoldal 6 képernyős határa marad. A többi oldal mért hossza a `tests/test_oldalak_browser.py` `LIMIT` listájában áll, hogy
észrevétlenül ne nőjön tovább.

A hosszt és a túlcsordulást automatikus teszt ellenőrizze. Ha egy új elem túllépi a határt, valami más megy lenyílóba vagy külön oldalra. A határt nem emeljük.

---

## 3. Az oldal új szerkezete

| Menüpont | Kérdés, amire válaszol | Fő ábra | Miből épül |
|---|---|---|---|
| **Európa** (főoldal) | Mi történik most Európában? | Élő térkép: ár, áramlás, termelés, CO₂ | új, a `gfmap` és az `europa.html` részeiből |
| **Országok** | Hogyan működik egy adott ország? | Az ország energiaútja: termelés → hálózat → fogyasztás | a `gfrendszer` ábra általánosítva |
| ↳ **Magyarország** | Mi történik itthon, részletesen? | A mostani Rendszerkép | az Áttekintés, Hálózat, Időjárás és Földgáz átrendezve |
| **Erőművek** | Mi termel, hol és hogyan? | Európai erőműtérkép és technológiai katalógus | új, a `gfiso` és a `gftour` rajzaival |
| **Piac és hálózat** | Mennyibe kerül, és merre áramlik? | Ártérkép 24 órás visszajátszással | `europa.html`, `hatarok.html` |
| ↳ **Stabilitás** | Mennyire rugalmas a rendszer? | Forgó tömeg és frekvencia | `forgotomeg.html`, `stresszradar.html` |
| **Elemzések** | Mit mutatnak a hosszú idősorok? | Kiemelt elemzés | a mostani elemzések és újak |
| **Tudásbázis** | Hogyan működik? | Modulválasztó | `magyarazo.html`, transzformátor, Petersen-tekercs |
| **Adatok** | Honnan van, és mennyire pontos? | Lefedettségi táblázat | Adattár, Módszertan, Rólunk |

A főmenü hét elem, a két behúzott sor almenü. A régi horgonyok (`#europa`, `#forgotomeg`, `#gaz` stb.) az új oldalra vezetnek. Minden oldal saját címet, leírást és megosztóképet kap, és bekerül az oldaltérképbe.

### Főoldal vázlata (asztali)

```
┌──────────────────────────────────────────────────────────────────────┐
│ EuroPhase   Európa Országok Erőművek Piac Elemzések Tudás Adatok  EN │
├──────────────────────────────────────────────────────────────────────┤
│ Európa most · 21:00                    [ Ország keresése…         ]  │
│ ┌──────────────────────────────────────────────┐  Fő számok          │
│ │                                              │  Fogyasztás   … GW  │
│ │        ÉLŐ EURÓPA-TÉRKÉP                     │  Megújuló     … %   │
│ │        országszín = választott réteg         │  Legdrágább   … €   │
│ │        mozgó pontok = határáramlás           │  Legolcsóbb   … €   │
│ │                                              │  Frekvencia   … Hz  │
│ └──────────────────────────────────────────────┘                     │
│ [Ár] [Áramlás] [Termelés] [CO₂] [Erőművek]      ▶ 24 óra ──●──────   │
├──────────────────────────────────────────────────────────────────────┤
│ Mi a különös ma?  három automatikus megállapítás, adatból            │
├───────────────────┬──────────────────────┬───────────────────────────┤
│ Magyarország most │ A nap technológiája  │ Friss elemzés             │
└───────────────────┴──────────────────────┴───────────────────────────┘
```

**Tulajdonosi módosítás (2026-12-28, E39, E42 és E43):** a főoldalon nincs magyar sáv, működő erőmű és „A nap technológiája” kártya; ezek a rajzok az Erőművek fejezetben vannak. A térkép Erőművek rétege megmarad. A főoldalon az „Európa egy nap mozgásban” jelenet áll helyettük.

**Tulajdonosi módosítás (2026-12-30, E44-től):** a Magyarország saját főmenüpont, alatta minden magyar téma: erőművek, piac és határok, stabilitás, földgáz. A Piac és hálózat menüpont csak Európáról szól. A földgáz külön főmenüpontot kap európai tartalommal, a főoldalra pedig az európai földgáz és időjárás lényege kerül. Az Erőművek oldalon minden európai erőműnél négy nézet választható: sémarajz, végigvezetett sémarajz, 3D animáció, villamos rajz. Ahol a 3. fejezet menürendje ettől eltér, ez az érvényes.

**Tulajdonosi módosítás (2026-12-31, E53-tól):** a főmenü hét téma: Rendszerkép, Erőművek, Piac és hálózat, Rendszerstabilitás, Földgáz, Elemzések, Tudásbázis. A Magyarország nem külön főmenüpont: minden témában megvan a magyar rész, és a „Magyarország minden oldala” lista egy helyen is összefogja őket. Az adatforrások, a módszertan és a lefedettség a menü alsó sorában és a láblécben van. A részletes terv: `docs/EUROPHASE_NAVIGACIOS_AUDIT.md`.

**Tulajdonosi módosítás (2026-12-31, E55):** a menüben a téma neve hivatkozás, külön nyíl nyitja a rövid panelt; a rámutatás nem nyit semmit. Legfeljebb két állandó sor lehet: a témáké és az aktuális feladatoké. Egyetlen területválasztó van. Az Adattár közvetlenül a fejlécből nyílik. Az országlista és az adathiány jelzése az Országok oldalon van. A főoldalon a térkép alatt három saját előnézet áll (Adattár, Frekvencia, Kiesési szimuláció), ezért a hosszkorlátja 4 helyett 4,5 képernyő.

**Mobilon:** cím → térkép teljes szélességben → rétegváltó → fő számok két oszlopban → a többi egymás alatt.

---

## 4. A hat legnagyobb látványelem

| # | Látvány | Mit mutat | Valós adat mögötte |
|---|---|---|---|
| L1 | **Élő Európa** | Pontok futnak a határokon; a sűrűség a teljesítmény, az irány a fizikai áramlás iránya | ENTSO-E határáramlás |
| L2 | **Európa egy napja** | 24 óra lejátszva: a napkelte keletről nyugatra vonul, vele együtt nő a naptermelés és változik az ár | órás termelés, ár, számított napállás |
| L3 | **Kameraút** | Európa → ország → erőmű → a berendezés belseje, egyetlen ráközelítéssel | erőműtérkép és a technológia rajza |
| L4 | **A lélegző tározó** | Szivattyús tározó: olcsó órában telik, drága órában ürül | országos tárolási adat és ár egymás alatt |
| L5 | **Technológiai metszetek** | Kattintható, lépésenként végigvezetett berendezések | szemléltető példagép, így is jelölve |
| L6 | **Az átalakulás filmje** | Országok termelési összetétele évről évre | Eurostat |

Mindegyik a 2. fejezet korlátai között készül. A lejátszás gombra indul, csökkentett mozgásnál állókép jelenik meg.

---

## 5. Technológiai katalógus

**Meglévő készültség**

- **Teljes** (térhatású rajz és 8–9 lépéses vezetett animáció): kombinált ciklusú gázturbina, nyomottvizes atomerőmű, átfolyós vízerőmű, szárazföldi szél, naperőmű, akkumulátor, alállomás.
- **Séma van, végigvezetés nincs:** lignittüzelésű gőzerőmű, nyílt ciklusú gázturbina, geotermikus (ORC), biomassza, biogáz.
- **Kalkulátor van:** kapcsolt hő- és villamosenergia-termelés.

A „Hol látható” oszlop példái javaslatok. Kiírás előtt mindegyiket forrásból kell igazolni.

### 5.1 Tárolás

| Technológia | Amit az animáció megmutat | Hol látható | Hullám |
|---|---|---|---|
| Szivattyús tározó (SZET), reverzibilis Francis | két medence, szivattyú- és turbinaüzem, átállás | Dinorwig (GB), Coo (BE), Grand'Maison (FR) | **3** |
| Szivattyús tározó, háromgépes elrendezés | külön turbina és szivattyú egy tengelyen, hidraulikus rövidzár | Ausztria | 3 |
| Sűrített levegős tározó, diabatikus (CAES) | kompresszor, sókaverna, földgáztüzelésű turbina | Huntorf (DE) | **3** |
| Sűrített levegős tározó, adiabatikus | a sűrítés hőjének eltárolása, tüzelés nélkül | svájci kísérleti alagút | 3 |
| Cseppfolyós levegős tároló (LAES) | cseppfolyósítás, hidegtárolás, expanzió | Egyesült Királyság | 4 |
| Hidrogén: elektrolizáló, kaverna, turbina | a teljes lánc és a veszteségei | később választandó | 4 |
| Lendkerék | gyors teljesítmény, rövid idő | később választandó | 4 |
| Folyadékáramos akkumulátor | külön méretezhető teljesítmény és energia | később választandó | 4 |
| Hőtárolás (homok, víz, sóolvadék) | villamos energiából hő, távhőhöz | Finnország | 4 |

### 5.2 Vízenergia

| Technológia | Amit az animáció megmutat | Hol látható | Hullám |
|---|---|---|---|
| Átfolyós (Kaplan) | kész, európai adat kerül mellé | Duna, Rajna | 2 |
| Tározós (Francis) | gát, nyomócső, évszakos tárolás | Norvégia, Alpok | 3 |
| Nagy esésű (Pelton) | vízsugár, sugárelterelő, lapátkanál | Bieudron (CH) | 3 |
| Árapály-erőmű | kétirányú áramlás, a Hold ciklusa | La Rance (FR) | 4 |

### 5.3 Szél és nap

| Technológia | Amit az animáció megmutat | Hol látható | Hullám |
|---|---|---|---|
| Tengeri szél, rögzített alap | cölöpalap, tengeri alállomás, kábel a partig | Hornsea (GB), Borssele (NL) | **3** |
| Tengeri szél, úszó | horgonyzás, billegés, hajlékony kábel | Hywind Tampen (NO) | 3 |
| Napkövető és kétoldalas modul | napi pályakövetés, hozamkülönbség | Spanyolország | 3 |
| Úszó naperőmű és agrár-napelem | hűtés, kettős területhasználat | később választandó | 4 |
| Naphőerőmű sóolvadékkal (CSP) | parabolavályú vagy torony, éjszakai termelés | Andasol, Gemasolar (ES) | **3** |

### 5.4 Atomenergia

| Technológia | Amit az animáció megmutat | Hol látható | Hullám |
|---|---|---|---|
| Nyomottvizes, VVER-440 | kész | Paks (HU) | 2 |
| Harmadik generációs nyomottvizes (EPR) | négy hurok, kettős konténment, olvadékcsapda | Olkiluoto 3 (FI), Flamanville 3 (FR) | 3 |
| Forralóvizes (BWR) | egykörös gőzfejlesztés a reaktorban | Forsmark (SE), Olkiluoto 1–2 (FI) | 3 |
| Nehézvizes (CANDU) | vízszintes csatornák, üzem közbeni átrakás | Cernavodă (RO) | 3 |
| Gázhűtésű (AGR) | CO₂-hűtés, grafitmoderátor | Torness (GB) | 4 |
| Kis moduláris reaktor (SMR) | elv, „tervezett” jelöléssel | nincs üzemelő példa megadva | 4 |

### 5.5 Hőerőművek és kapcsolt termelés

| Technológia | Amit az animáció megmutat | Hol látható | Hullám |
|---|---|---|---|
| Lignit- és feketeszén-tüzelésű blokk | kazán, túlhevítés, füstgáztisztítás | Bełchatów (PL), Mátra (HU) | 3 |
| Fluidágyas kazán | lebegő ágy, kénmegkötés a tűztérben | később választandó | 4 |
| Nyílt ciklusú gázturbina | gyors indítás, csúcsüzem | Litér, Lőrinci (HU) | 3 |
| Gázmotoros erőmű | több kis egység, hőhasznosítás | Magyarország | 3 |
| Kapcsolt termelés: ellennyomás és gőzelvétel | villamos és hőteljesítmény közti csere (P–Q jelleggörbe) | Kelenföld (HU) | **3** |
| Biomassza, biogáz | meglévő séma végigvezetéssel | Dánia, Németország | 4 |
| Hulladékhasznosító mű | rostélytüzelés, füstgáztisztítás, távhő | Budapest | 4 |
| Geotermikus (száraz gőz, kigőzölögtetős, ORC) | három körfolyamat egymás mellett | Toszkána (IT), Tura (HU) | 4 |
| Olajpala, olajmotor, kohógáz | rövid adatlap, külön nagy animáció nélkül | Észtország, szigetek, acélművek | 4 |
| CO₂-leválasztás (CCS) | leválasztás, sűrítés, tárolás, energiaigény | „fejlesztés alatt” jelöléssel | 4 |

### 5.6 Hálózat és rendszer

| Technológia | Amit az animáció megmutat | Hullám |
|---|---|---|
| HVDC-átalakító (LCC és VSC) és tenger alatti kábel | egyenirányítás, veszteség, irányváltás | **3** |
| Szinkronkompenzátor és STATCOM | meddőteljesítmény, forgó tömeg tüzelőanyag nélkül | 4 |
| Fázistoló transzformátor | teljesítményáramlás terelése | 4 |
| Grid-following és grid-forming inverter | viselkedés hálózati zavarnál | 4 |
| Transzformátor | specifikáció kész (`32-modulspecifikaciok.md`) | 4 |
| Petersen-tekercs és csillagpontkezelés | specifikáció kész (`32-modulspecifikaciok.md`) | 4 |
| Szinkrongenerátor, P–Q diagram, zárlatszámítás | előbb szakmai specifikáció kell | később |

### Minden technológiaoldal felépítése

1. Térhatású rajz, élő mozgással.
2. Három szám: jellemző teljesítmény, hatásfok, indítási idő. „Jellemző érték” jelöléssel és forrással.
3. Végigvezetett animáció 6–10 lépésben, egy állítható értékkel.
4. **Hol van Európában?** Szűrt térkép és a tíz legnagyobb.
5. **Mennyit termel most?** Országonként, ha az adat külön elérhető.
6. Előnyök és korlátok mérnöki szemmel, röviden.
7. Források, feltevések, a példagép adatai.

---

## 6. Adatok

### 6.1 Források

| Forrás | Mit adunk belőle | Frissítés | Jog és teendő |
|---|---|---|---|
| ENTSO-E | termelés, fogyasztás, ár, áramlás, tárolás | a mostani gyűjtővel | a nyitott jogi pontokat a `29-adatforras-matrix.md` sorolja fel |
| powerplantmatching `powerplants.csv` | erőművek helye, típusa, teljesítménye | rögzített változatból, kézzel | CC BY 4.0, forrásmegjelöléssel |
| Eurostat | havi és éves energiastatisztika | hetente ellenőrizve | forrásmegjelöléssel; a nem EU/EFTA-országok adata csak nem kereskedelmi célra |
| JRC európai tárolóleltár | tárolók listája | – | **ne használd**, amíg a közlési jog nem tisztázott: részben a Wood Mackenzie adataira épül |
| Energy-Charts, Fingrid, GIE, ENTSOG, Open-Meteo | a mostani felhasználás marad | változatlan | változatlan |

**Eurostat-készletek**

- **A leírásukat 2026-12-25-én megtaláltuk:** `nrg_cb_pem` (havi nettó termelés), `nrg_inf_epc` és `nrg_inf_epcrw` (éves kapacitás).
- **Beépítés előtt a kódjukat is igazolni kell:** `nrg_bal_peh` (éves termelés), `nrg_ind_ren` (megújuló arány), `nrg_ind_id` (importfüggőség), `nrg_pc_204` és `nrg_pc_205` (fogyasztói árak).

### 6.2 Az erőműlista ismert hibái

A 2026-12-25-én letöltött fájlt átnéztem: 302 301 sor, ebből 1946 olyan üzemelőként szereplő tétel van, amely legalább 100 MW. Nyersen nem tehető ki, mert:

| Hiba | Példa | Kezelés |
|---|---|---|
| Kettős tétel | Vianden Luxemburgnál (1294 MW) és Németországnál (1291 MW) is; Entracque kétszer | név, hely és típus szerinti összevonás, kézi kivétellista |
| Rossz típus | La Rance árapály-erőmű szivattyús tározóként; Huntorf nyílt ciklusú gázturbinaként | kézi javítólista, forrással |
| Bezárt erőmű bezárási év nélkül | az oroszlányi 250 MW-os hőerőmű üzemelőként szerepel | országonként a legnagyobbak ellenőrzése |
| Régi vagy jövőbeli tétel | 378 lezárt és 40 jövőbeli a legalább 100 MW-osak között | dátum szerinti szűrés |
| Vegyes egység | Paks blokkonként, más erőmű egyben | erőműszintű összevonás, a blokkszám megőrzésével |
| Magyar eltérés | Mátra kétszer, eltérő teljesítménnyel | Magyarországon a saját `plants3.json` az irányadó |

A teljes fájl kb. 40 MB, ezért nem kerülhet az oldalra. A szűrt lista 100 MW-tól kb. 200 kB (tömörítve kb. 40 kB).

### 6.3 Új adatfájlok

| Fájl | Tartalom | Készíti |
|---|---|---|
| `plants-eu.json` | erőművek 100 MW-tól: név, típus, ország, MW, hely, év, forrásazonosító | `build_plants_eu.py`, kézzel futtatva, a bemenet változatát rögzítve |
| `plants-eu-fixes.json` | kézi javítások, mindegyik indoklással és forrással | kézi karbantartás |
| `storage.json` | szivattyús tározók termelése **és** szivattyúzási felvétele zónánként, órásan | gyűjtő, új mezőként |
| `eurostat-el.json` | havi termelés, éves kapacitás, arányok országonként | `eurostat_el.py`, az `eurostat_gas.py` mintájára |
| `coverage.json` | országonként: melyik adat van meg, milyen friss | a közzététel számolja |

**Figyelem:** a gyűjtő a szivattyús tározót jelenleg a „hydro” csoportba számolja. Ezt a mezőt ne változtasd meg, mert több ábra épül rá. A tárolás külön, új mező legyen.

### 6.4 Élő adat egy erőműnél

Az erőműtérkép a helyet, a típust és a névleges teljesítményt mutatja. Élő termelés csak ott jelenik meg, ahol az ENTSO-E egységszintű adata elérhető. A közlés országonként késhet, ezért az időpont mindig ott áll az érték mellett. Ahol nincs egységszintű adat, a felirat: „Nincs egységszintű mérés”.

---

## 7. Európai elemzések

| # | Kérdés | Adat |
|---|---|---|
| A1 | Mikor töltenek és mikor termelnek a szivattyús tározók, és mekkora az árkülönbség? | tárolás, ár |
| A2 | Hogyan vonul végig a napenergia keletről nyugatra, és mit tesz az árral? | órás termelés, ár |
| A3 | Kinek mekkora az importfüggősége, és hogyan változott? | Eurostat, áramlás |
| A4 | Melyik országban a legnagyobb az esti rámpa a fogyasztáshoz képest? | maradék terhelés |
| A5 | Hol nőtt leggyorsabban a megújuló kapacitás? | Eurostat |
| A6 | Mennyire mozognak együtt a zónaárak a magyar árral? | havi árkorreláció, már gyűjtjük |
| A7 | Milyen a termelés szén-dioxid-intenzitása, és mi okozza a különbséget? | termelési összetétel, CO₂-tényezők |
| A8 | Hol fogy el a forgó tömeg a legtöbbször? | a mostani becslés, bizonytalansági sávval |

Az együttmozgás nem bizonyít ok-okozatot. Minden elemzésnél szerepeljen a lefedettség, az időszak és a számítás módja.

---

## 8. Munkasor a Claude Code-nak

**Jelölés:** 🔶 = tulajdonosi döntés kell hozzá. Közben a következő, tőle nem függő csomag jön.

### 1. hullám: alap és adat

| ID | Csomag | Kész, ha | Függ |
|---|---|---|---|
| E00 | **Két hiba:** 981–1100 px között nincs menü és menügomb; mobilon ugrik az áttekintés (D5) | 320–1440 px között mindig van menü vagy gomb, erre teszt is van; CLS 0,1 alatt | – |
| E01 | **Szabályok:** a jóváhagyott döntések az `app/AGENTS.md`-be, haladási napló: `docs/35-haladas.md` | nincs ellentmondás a dokumentumok között | – |
| E01a | **Előnézet a `/uj/` címen:** a közzététel az `epites/europa` ágat is kiteszi; az új oldal a főoldal adatfájljait olvassa (`../data.json` stb.), saját gyűjtés nincs | az új oldal hibája vagy hiánya nem állítja meg a mostani oldal közzétételét, erre teszt van; `noindex`, nincs az oldaltérképben | 🔶 a közzétételi folyamat módosítása a `main`-en |
| E02 | **Többoldalas váz:** közös fejléc, menü, lábléc, átirányítás a régi horgonyokról | minden régi link a megfelelő helyre visz; oldalhossz-teszt működik | E01 |
| E03 | **Látványterv:** főoldal, országoldal, technológiaoldal; asztali és mobil; valós, dátumozott mintaadattal | képernyőképek a pull requestben | 🔶 a terv elfogadása |
| E04 | **Európai erőműlista** a 6.2 hibáinak kezelésével | országonkénti összeg összevetve az Eurostat kapacitásával, az eltérések listázva | E01 |
| E05 | **Tárolás:** termelés és szivattyúzás külön mezőben | a régi „hydro” értékek változatlanok; előjelteszt; hiány ≠ 0 | E01 |
| E06 | **Eurostat-gyűjtő** | mértékegység- és országkód-teszt (Görögország: `EL`); a hiányzó érték `null` | E01 |
| E07 | **Lefedettségi táblázat** | minden országnál látszik, mi van és mi nincs | E04–E06 |

### 2. hullám: az új oldalak

| ID | Csomag | Kész, ha | Függ |
|---|---|---|---|
| E08 | **Közös animációs készlet:** turbina, generátor, szivattyú, kazán, medence, kaverna, transzformátor, cső, részecskeáramlás | két meglévő rajz átáll rá látható romlás nélkül | E02 |
| E09 | **Főoldal:** élő Európa-térkép (L1), rétegváltó, keresés, fő számok | teljesül a 2. fejezet minden korlátja | E03, E07 |
| E10 | **Országoldal** egy közös sablonból, minden zónára | hiányos adatú országnál is értelmes, nincs üres ábra | E03, E07 |
| E11 | **Magyarország oldal** a mostani modulokból | egyetlen meglévő funkció sem vész el, erről ellenőrző lista készül | E02 |
| E12 | **Piac és hálózat, Stabilitás** átköltöztetése | a régi horgonyok működnek | E02 |
| E13 | **Erőművek:** európai térkép, szűrő, technológiai katalógus, kameraút (L3) | kb. 2000 ponttal is folyamatos a mozgatás mobilon | E04, E08 |
| E14 | **Európa egy napja** (L2) | 24 óra lejátszható, a hiányzó órák jelölve | E09 |

### 3. hullám: új technológiák

| ID | Csomag | Függ |
|---|---|---|
| E15 | Szivattyús tározó, mindkét elrendezés, és a lélegző tározó (L4) | E05, E08 |
| E16 | Sűrített levegős tározó, diabatikus és adiabatikus | E08 |
| E17 | Tengeri szél: rögzített és úszó | E08 |
| E18 | HVDC-átalakító és tenger alatti kábel | E08 |
| E19 | Naphőerőmű sóolvadékkal; napkövető modul | E08 |
| E20 | Kapcsolt termelés: ellennyomás, gőzelvétel, gázmotor | E08 |
| E21 | Szén- és lignitblokk; nyílt ciklusú gázturbina | E08 |
| E22 | Francis és Pelton vízerőmű | E08 |
| E23 | Atomerőmű-család: EPR, BWR, CANDU | E08 |

Egy csomag akkor kész, ha megvan a térhatású rajz (`gfiso-*.js`), a vezetett animáció (`gftour-*.js`), a teszt, a technológiaoldal hét eleme, és mindez magyarul és angolul is.

### 4. hullám: tudásbázis, elemzés, lezárás

| ID | Csomag | Függ |
|---|---|---|
| E24 | A Tudásbázis oldala és a transzformátor-modul | 🔶 névadatok jóváhagyása |
| E25 | Petersen-tekercs-modul | 🔶 példahálózat jóváhagyása |
| E26 | A1–A4 elemzés | E05, E06 |
| E27 | A5–A8 elemzés, az átalakulás filmje (L6) | E06 |
| E28 | A katalógus 4. hullámos technológiái, egyenként | E08 |
| E29 | Külön angol oldalcímek (`/en/`) | E09–E13 |
| E30 | Teljes ellenőrzés: nyelv, mobil, akadálymentesség, Safari, sebesség, jogok | minden |

**Ha elfogy a munka vagy minden 🔶-re vár:** meglévő ábrák mobilos feliratainak növelése, angol szövegek ellenőrzése, tesztlefedettség, elavult dokumentáció (`33-projektallapot.md` 6.7) javítása.

---

## 9. Munkarend a Claude Code-nak

### Ágak és élesítés

1. Gyűjtőág: `epites/europa`, már létezik. A `main` hibajavításait rendszeresen vedd át bele.
2. Minden csomag külön ágon készül (`epites/E04-eromulista`), és a gyűjtőágba kap pull requestet. A teljes tesztsor ezen is lefut, élesítés nem indul.
3. Ha a teszt zöld és a kész-feltétel teljesül, a csomagot magad beolvaszthatod **a gyűjtőágba**.
4. A `main`-be csak a tulajdonos jóváhagyásával kerül valami. A `main`-re küldés azonnal közzétesz. Az átállás menete az 1. fejezetben van.
5. Az E00 és az E01a kivétel: külön pull requestben, a friss `main`-ről, azonnal mehet jóváhagyásra.
6. Az adatág (`data`) írásához és új gyűjtő indításához külön jóváhagyás kell. Addig rögzített mintafájllal dolgozz.
7. Egy ágon egyszerre csak egy eszköz ír. Ha a ChatGPT vagy másik Claude is dolgozik, az csak ellenőriz.

### Egy csomag lépései

1. Olvasd el a csomag sorát, a hivatkozott fejezetet és a meglévő kódot.
2. Írj 5–10 soros tervet a `35-haladas.md`-be.
3. Előbb a tesztet írd meg, utána a megoldást.
4. Futtasd: `bash app/scripts/run_tests.sh`, majd `--browser`.
5. Készíts képernyőképet 1440, 390 és 320 px-en, sötét és világos témában, és **nézd is meg**.
6. Javíts, amíg a kész-feltétel nem teljesül. Tesztet ne gyengíts.
7. Pull request, napló, következő csomag.

### Mikor állj meg?

Csak ezeknél: adat törlése vagy tömeges újraletöltése, fizetős szolgáltatás, jogi bizonytalanság, élesítés. Minden másnál válaszd a biztonságosabb megoldást, írd be a naplóba, és haladj tovább. Ha egy hiba három különböző próbálkozás után is megmarad, írd le, és lépj a következő csomagra.

### Szakmai szabályok

- Az erőmű **villamos energiát** termel. Az áram mértékegysége A, a teljesítményé W, az energiáé Wh.
- Külön jelöld: mért, közölt, számított, becsült, előrejelzett, szemléltető.
- A példagép adata nem valós erőműé, ezt írd ki.
- A fizikai áramlás nem kereskedelmi menetrend. Pozitív: nettó import.
- Minden új szöveg magyarul és angolul készül.
- Meglévő, jó minőségű ábrát ne rajzolj újra.

### Modell és effort

| Csomag | Modell | Effort |
|---|---|---|
| E02, E03, E08, E09, E13 (szerkezet, látvány) | Opus 5.6 | xhigh |
| E15–E25 (animáció, fizika) | Opus 5.6 | high, a számításnál xhigh |
| E00, E01, E04–E07, E10–E12, E14, E26, E27, E30 | Opus 5.6 | high |
| E28, E29, fordítás, dokumentáció | Sonnet 5.6 | medium vagy high |

---

## 10. Ellenőrző számpéldák az első animációkhoz

Szemléltető példagépek, nem valós erőművek. A tesztek ezeket az értékeket várják (g = 9,81 m/s², ρ = 1000 kg/m³ víznél).

**Szivattyús tározó:** H = 400 m, Q = 100 m³/s, turbinaüzemi hatásfok 90 %, szivattyúüzemi 88 %, hasznos térfogat 4 millió m³.

| Mennyiség | Képlet | Érték |
|---|---|---|
| Leadott teljesítmény | P = ρ·g·Q·H·η | 353,2 MW |
| Szivattyúzási felvétel | P = ρ·g·Q·H/η | 445,9 MW |
| Körhatásfok | 0,90 · 0,88 | 79,2 % |
| Kivehető energia | E = ρ·g·V·H·η | 3924 MWh |
| Üzemidő teljes vízhozammal | V/Q | 11,1 h |

A nyomócső vesztesége nincs külön számolva, ezt a modul írja ki.

**Tengeri szélturbina:** rotorátmérő 236 m, v = 10 m/s, cₚ = 0,45, levegősűrűség 1,225 kg/m³ → P = ½·ρ·A·v³·cₚ = **12,1 MW**.

**Hidrogénlánc:** elektrolizáló 52 kWh/kg, a hidrogén alsó fűtőértéke 33,33 kWh/kg, turbina 55 % → a teljes lánc hatásfoka **35,3 %** (sűrítés és tárolás nélkül).

**Sűrített levegős tározó:** előbb szakmai modell kell. A huntorfi erőmű nyilvános adatai kiindulásnak: 321 MW, két sókaverna, összesen kb. 310 000 m³. A diabatikus változat a kisütéshez földgázt is éget, ezért **a körhatásfokát nem szabad a szivattyús tározóéval egy számként összevetni**.

---

## 11. Kockázatok

| Kockázat | Mit teszünk ellene |
|---|---|
| Az új oldalak is meghosszabbodnak | automatikus oldalhossz-teszt |
| Az ENTSO-E gyűjtés már most is lassú | az új, ritkán változó adatok külön gyűjtőbe kerülnek, nem a közzétételbe |
| Sok félkész animáció | egyszerre egy csomag; csak kész technológia kerül a katalógusba |
| Hibás erőműadat rontja a hitelességet | javítólista, összevetés az Eurostattal, hibajelentő link |
| Tisztázatlan jogok | tisztázatlan forrás nem kerül ki; a nyitott pontok a `29-adatforras-matrix.md`-ben |
| Leáll az adatfrissítés | a külső időzítő GitHub-kulcsa **2027-01-23-án lejár**, addig új kell |

---

## 12. Indító üzenet a Claude Code-nak

> Az EuroPhase projekten dolgozol, az `epites/europa` ágon. Olvasd el sorrendben: `AGENTS.md`, `app/AGENTS.md`, `app/docs/33-projektallapot.md`, `app/docs/34-europai-koncepcio.md`. A koncepció döntéseit jóváhagytam; ha régebbi leírás ellentmond neki, a koncepció az érvényes. Dolgozz a 8. fejezet munkasora szerint, az E00 csomagtól, a 9. fejezet munkarendjével. Egyik csomag után a másikat vedd, ne várj rám; ha valami 🔶 döntésre vár, ugorj a következő független csomagra. A gyűjtőágba magad olvaszthatsz be, a `main`-be nem. A haladást az `app/docs/35-haladas.md`-ben vezesd. Akkor szólj, ha egy hullám kész, vagy ha a „Mikor állj meg?” lista szerint meg kell állnod. A végén röviden írd le, mi készült el, mi maradt hátra, és milyen döntést vársz tőlem.
