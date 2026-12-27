# 40. Technológiai adatok és az Erőművek oldal felépítése (E13)

Ez a fájl a `technologia.html` „jellemző értékeinek” levezetése. A számok az `assets/gftech.js` `nums` mezőjében vannak; a `tests/test_gftech.js` ellenőrzi, hogy
a kiírt érték itt is szerepel, és hogy a példagép számai a végigvezetett animációk képleteivel is kijönnek. A lapon minden szám „jellemző érték”, nem mérés.

## Források

| Jel | Forrás | Mit jelent | Honnan olvastuk (2026. december 26.) |
|---|---|---|---|
| DEA | Dán Energiaügynökség és Energinet: Technology Data, a 2020-as oszlop | új, ma megépíthető egység műszaki adata | a katalógus munkafüzetei, a PyPSA/technology-data tárolóban őrzött példány |
| EIA | U.S. EIA, EIA-860 adatlap, 2025-ös adatév | az üzemelő amerikai egységek üzemeltetői önbevallása | PUDL-adatbázis (Catalyst Cooperative, CC BY 4.0), generátorszintű tábla |
| EX | az oldal végigvezetett animációjának példagépe | közölt feltevésekből számolt érték | `assets/gftour*.js` |
| CS | az Andasol 1 közölt adatai | egy létező erőmű adata | Solar Millennium, SolarPACES/NREL; lásd az E19 szakaszt |
| CH | Eurostat, `nrg_chp_cpfe` és `nrg_ind_peh`, 2024-es adatév | az uniós országok éves, közölt adatai | az Eurostat adatszolgáltatása, CC BY 4.0; lásd az E20 szakaszt |
| CO | az RDK 8 (Karlsruhe) és a neurathi F és G blokk közölt adatai | két létező erőmű adata | EnBW, RWE; lásd az E21 szakaszt |
| OC | kormányhivatali engedélyek (Sajószöged, Litér) és a GE közlése | létező erőművek és géptípusok közölt adatai | lásd az E21a szakaszt |
| HR | Statkraft (Svartisen) és Grande Dixence SA (Bieudron) közlése | két létező erőmű adata | lásd az E22 szakaszt |
| RE | TVO (Olkiluoto), World Nuclear Association (Cernavodă 1) és a CANDU 6 műszaki összefoglalója | három létező blokk adata | lásd az E23 szakaszt |
| CA | The Essential CANDU, a UNENE egyetemi tankönyve | jellemző üzemi adat | lásd az E23 szakaszt |
| NV | Energifakta Norge, az NVE adataival | Norvégia tározóinak közölt kapacitása | lásd az E22 szakaszt |
| UB | német szövetségi környezetvédelmi hivatal (UBA), szén-dioxid-tényezők, 2024. december | hivatali tényező, a hatásfokkal osztva számolt érték | lásd az E21 szakaszt |
| TI | EDF, Tethys (Pacific Northwest National Laboratory) | a La Rance közölt adatai | lásd az E28b szakaszt |
| GT, GE | A turai bővítés környezetvédelmi iratai, Enel Green Power; EGEC | közölt magyar, olasz és európai adatok | lásd az E28c szakaszt |
| IP, CY, OS, EM | 2018/2066 rendelet VI. melléklete (IPCC 2006), EAC, Oil Shale folyóirat, EEA-kézikönyv | irányszámok és közölt adatok | a rövid adatlapokon; lásd az E28e szakaszt |
| TN, GC, ON, LX | World Nuclear Association (Torness 2), EDF Energy (Cambridge), ONR, World Nuclear News | közölt adatok | a gázhűtésű reaktor lapján; lásd az E28i szakaszt |
| HV, CA, LR, MG | Highview Power, Energies (2023), Applied Energy (2015) | közölt adatok | a folyékonylevegős tároló lapján; lásd az E28j szakaszt |
| SP, RH, PT | Siemens Energy (TenneT), Reinhausen (Würgau), ENTSO-E | közölt adatok | a fázistoló transzformátor lapján; lásd az E28h szakaszt |
| MP, KH, GV | Siemens Energy (Moneypoint), Siemens (Kusenhorst), GE Vernova | közölt gyártói adatok | a szinkronkompenzátor és STATCOM lapján; lásd az E28g szakaszt |
| H2, HS | CETO (JRC), INOVYN–Storengy HySecure | közölt adatok | a hidrogénlánc lapján; lásd az E28f szakaszt |
| BP, BU | Veolia, Pannonpower, Sumitomo SHI FW; Eurostat `nrg_bal_peh` | közölt magyar, lengyel és uniós adatok | lásd az E28d szakaszt |
| WE, WK, WL, WB | CEWEP, KU Leuven, 2010/75/EU irányelv, a budapesti mű éves jelentései | közölt európai és magyar adatok | lásd az E28a szakaszt |
| HV | az egyenáramú összeköttetések üzemeltetői és gyártója | egy létező összeköttetés közölt adata | TenneT, Hitachi Energy, National Grid; lásd az E18 szakaszt |

Az indítási időnél azért az amerikai adat szerepel, mert egységenkénti, nyilvános európai kimutatást nem találtunk. A lapon ezt a megjegyzés mondja ki.

## Levezetés technológiánként

| Technológia | Kiírt érték | Honnan |
|---|---|---|
| Atomerőmű | 505 MW bruttó | EX: 1485 MW hőteljesítmény × 34 % |
| | 34 % bruttó hatásfok | EX: a példagép feltevése (VVER-440) |
| | > 12 óra | EIA: hideg állapotból teljes terhelésig 96 blokkból 95 „12 óra fölött” jelölésű |
| Reaktortípusok (EPR, forralóvizes, CANDU) | 650–1600 MW | RE: Cernavodă 1 és Olkiluoto 3 nettó teljesítménye; Olkiluoto 1 890 MW |
| | 31–37 % nettó hatásfok | számolt: 650 / 2064 = 31,5 %, 890 / 2500 = 35,6 %, 1600 / 4300 = 37,2 %, a gőznek átadott hőre |
| | 2 csatorna naponta | CA: a CANDU átrakása üzem közben |
| Kombinált ciklusú gázerőmű | 100–500 MW | DEA: egy blokk jellemző mérete |
| | 59 % | DEA: nettó hatásfok névleges terhelésen (éves átlagban 56 %) |
| | 1–2,5 óra | DEA: meleg indítás 1 óra, hideg 2,5 óra. Az EIA szerint 1941 amerikai egységből 1571 indul 1–12 óra alatt, ez összhangban van vele |
| Nyílt ciklusú gázturbina | 12,5 perc | OC: a sajószögedi erőmű rendelkezésre állása teljes teljesítményig; a hajtóműből készült LM2500XPRESS hidegen 5 perc |
| | 40–125 MW | DEA: „04 Gas turb. simple cycle, L” lap; a litéri gép 120 MW (OC) |
| | 42 % | DEA: új, nagy ipari gép; a litéri géptípus 33,8 % (10 650 kJ/kWh), a kombinált ciklus 59 % (DEA) |
| Szén- és lignittüzelésű erőmű | 912–1100 MW | CO: egy blokk bruttó teljesítménye, RDK 8 és Neurath F/G |
| | 43–46 % nettó hatásfok | CO: Neurath 43 %, RDK 8 46 % (az üzemeltető közlése; a szaklap 47,5 %-ot is ír, a kisebbet használjuk) |
| | 740–950 kg szén-dioxid minden MWh-ra | UB: 94,3 kg/GJ · 3,6 / 0,46 = 738 kg és 113,1 kg/GJ · 3,6 / 0,43 = 947 kg, tízre kerekítve |
| Hulladékhasznosító mű | 101 millió tonna évente | WE: 499 európai mű 2023-ban |
| | 22–28 % nettó villamos hatásfok | WK: a hulladéktüzelésű művek sávja; az amszterdami mű 30 % fölött van |
| | 850 °C, 2 másodpercig | WL: a 2010/75/EU irányelv 50. cikke; 1 %-nál több halogén esetén 1100 °C |
| Biomassza-erőmű és biogáz | 49,9–205 MW | BP: a pécsi faaprítékos blokk villamos teljesítménye és a lengyel Połaniec új blokkjának nettó teljesítménye |
| | 28–37 % villamos hatásfok | számolt: Pécs 49,9 MW / 175 MW = 28,5 % (40 % nedvességgel, lásd lent); BP: Połaniec 36,5 % nettó |
| | 4,6 % | BU: (81,1 + 51,2) / 2873,9 TWh, Európai Unió, 2025, bruttó termelés |
| Kapcsolt termelés | 286 TWh | CH: hővel együtt termelt villamos energia az Európai Unióban, 286 077 GWh |
| | 10,1 % | CH: 286 077 / 2 828 799 GWh teljes bruttó termelés |
| | 2,3 MWh hő minden MWh villamos energiához | CH: 2 366 572 TJ hő = 657 381 GWh; 657 381 / 286 077 = 2,30 |
| Átfolyós vízerőmű | 8,7 MW | EX: ρ·g·Q·H·η = 1000 · 9,81 · 110 m³/s · 9 m · 0,9 |
| | 90 % | EX: a turbina és a generátor együtt |
| | ≤ 10 perc | EIA: 3981 hagyományos vízerőművi gépből 2785 (70 %) ennyi idő alatt teljes terhelésű |
| Tározós vízerőmű | 350 MW | HR: Svartisen Francis-gépe; Bieudron Pelton-gépe 423 MW |
| | 94 % | EX: 350 MW / (1000 · 9,81 · 70 m³/s · 543 m) = 93,9 %; Bieudron 423 MW / (9,81 · 25 · 1869) = 92,3 % |
| | 87 TWh tárolás | NV: Norvégia nagyjából 1100 tározója együtt; ugyanez a forrás szerint Európa ilyen tárolásának kb. a fele |
| Árapály-erőmű | 240 MW | TI: La Rance, 24 bulbagép, egyenként 10 MW, 1966 óta |
| | 500 GWh évente | TI: kerekített közlés; az egyes évek 491 (2009), 523 (2010), 502 (2018) és 506 GWh (2023). 500 000 / (240 · 8760) = 24 %, ezért „a teljesítmény negyede” |
| | 8,2 m | TI: az átlagos árapály-különbség; a legnagyobb 13,5 m |
| Geotermikus erőmű | 3,5–120 MW | GT: a turai erőmű névleges teljesítménye (nettó 2,7 MW), illetve Valle Secolo két 60 MW-os gépe |
| | 125 °C | GT: a turai V-1A kút; a V-1 kút vize 127 °C, a régebbi közlések 129 °C-ot is írnak |
| | 20 TWh évente | GE: 150 erőmű, 3,53 GW 2025 végén, Törökországgal és Izlanddal; ebből az Európai Unióban 1,02 GW |
| Szivattyús tározó | 353 MW | EX: ρ·g·Q·H·η = 1000 · 9,81 · 100 m³/s · 400 m · 0,9 = 353,2 MW termeléskor; ugyanez a víz szivattyúzva ρ·g·Q·H/η = 392,4 / 0,88 = 445,9 MW |
| | 75 % oda-vissza (70–80 %) | DEA: „Pumped hydro storage” lap, nettó teljes hatásfok. A példagép 0,90 · 0,88 = 79,2 %-a a sáv felső részén van, mert a nyomócső vesztesége nincs benne; a lap ezt kiírja |
| | ≤ 10 perc | EIA: 150 amerikai szivattyús gépből 116 (77 %) ennyi idő alatt teljes terhelésű, 31 egy órán belül, 3 lassabban |
| | „az építése évekig tart” | DEA: 2–3 év építési idő, engedélyezés nélkül |
| Szárazföldi szélerőmű | 4,2 MW, 130 m rotor | DEA: jellemző új szárazföldi turbina |
| | 42 % | EX: a példagép teljesítménytényezője; az elméleti határ (Betz) 16/27 = 59,3 % |
| | 3 m/s | EX: indulási szélsebesség |
| Tengeri szélerőmű | 8,4 MW, 167 m rotor | DEA: „21 Offshore turbines” lap, 2020-as oszlop; a 2025-ös oszlop 15 MW és 236 m |
| | 50 % | DEA: 4400 teljes terhelésű óra (2020); 4400 / 8760 = 50,2 % |
| | 6° | EX: az úszó példagép legnagyobb tartós dőlése, 5,8° (lásd lent) |
| Egyenáramú összeköttetés | 1400 MW, ±525 kV | HV: a NordLink közölt adata |
| | 96 % | EX: 1400 MW-ból 1347 MW érkezik meg 600 km után (lásd lent) |
| | 765 km | HV: Viking Link, a lista leghosszabb kábele |
| Naperőmű | 40 MW | DEA: nagy, földre telepített naperőmű mérete |
| | 20,5 % | DEA: a modul hatásfoka |
| | 20 W/m² | EX: ennyi besugárzás alatt a példagép invertere nem táplál be |
| Naphőerőmű | 50 MW | CS: az Andasol 1 nettó teljesítménye |
| | 15 % éves átlagos hatásfok | számolt: 165 GWh nettó termelés / (510 120 m² tükör · 2136 kWh/m² évi közvetlen sugárzás) = 15,1 % |
| | 7,5 óra tárolás | CS: 1010 MWh hő, 28 500 tonna só; a turbina hőigénye 50 MW / 0,381 = 131 MW, ebből 7,7 óra jön ki |
| Akkumulátoros tároló | 20 MW, 41 MWh | EX: 22 konténeres példagép |
| | 91 % | DEA: lítiumion, oda-vissza, a váltakozó áramú oldalon |
| | 0,08 mp | DEA: üresjáratból teljes kisütésig |
| Sűrített levegős tározó | 321 MW, kb. 3 óra | EX: a példagép a huntorfi erőmű közölt adataihoz igazodik, lásd lent |
| | 0,7 + 1,6 kWh | EX: 1 kWh visszaadásához 0,70 kWh villamos energia és 1,55 kWh földgáz. Az eredeti, 290 MW-os huntorfi gépre 0,83 + 1,56 kWh a közölt érték |
| | 10–12 perc | DEA: a „161 CAES” lap G jegyzete, rendes indítás Huntorfban és McIntoshban; vészindítás kb. 5 perc |
| Alállomás | 40 MVA, 120 / 20 kV | EX: a példa-transzformátor |
| | 99,5 % | EX: 40 MVA · 0,95 = 38 MW átvitelnél 0,025 MW üresjárási és 0,15 MW terhelési veszteség |

## Melyik erőmű tartozik a rajzhoz

- A típus a `plants-eu.json` típuskódja. A rajz mindig egy típusra vonatkozik; ahol a típus tágabb a rajznál (minden atomerőmű, bármilyen reaktorral), azt a térkép alcíme kimondja.
- Magyar gázerőmű csak akkor „kombinált ciklusú”, ha a neve vagy a felsorolt gépei ezt igazolják. Ez ma Gönyű, Csepel és Kispest; a többi „egyéb gáztüzelésű”.
- A nyílt ciklusú gázturbinát a típuskód nem jelöli, ezért ott név szerinti lista van (`GFTech` `ids`), erőművenként forrással; lásd az E21a szakaszt.
- A reaktor típusát sem jelöli a lista: az EPR-, forralóvizes és CANDU-erőművek név szerint vannak felvéve, erőművenként a blokkok leírásával (`kinds`); lásd az E23 szakaszt. A többi atomerőmű a nyomottvizes lapra vezet.
- Az egyéb gáztüzelésű, az olaj- és az olajpala-tüzelésű típusnak rövid adatlapja van a katalógus alatt (`GFTech` `BRIEFS`), külön rajz nélkül; lásd az E28e szakaszt.

## Mennyit termel most

Az érték az ENTSO-E közölt, forrásonkénti termelése abból az órából, amelyről a legtöbb ország adott adatot (`GFEuropa.model`). Szélnél a szárazföldi és a tengeri együtt,
víznél az átfolyós és a tározós együtt, gáznál minden gáztüzelésű egység szerepel, mert az országonkénti adat ennél nem részletesebb; a lap ezt kiírja.
Amelyik ország nem közölt forrásonkénti adatot, az a „nincs friss adat” felsorolásban van, nem nullával a diagramon. Akkumulátoros tárolóra ma nincs országonkénti gyűjtés.

A szivattyús tározó külön fájlból (`storage.json`, E05) kapja a két irányt. A lap azt az órát mutatja, amelyre a legtöbb ország tárolási adata megérkezett; a nem közölt irány „–”, nem nulla.

## Szivattyús tározó (E15)

**Példagép** (`assets/gftour-phs.js`, `GFTour.phsPhysics`; a koncepció 10. fejezetének számpéldája): esés 400 m, vízhozam 100 m³/s, tározótérfogat 4 millió m³, turbina és generátor
együtt 90 %, szivattyú és motor együtt 88 %. Ebből 353,2 MW termelés, 445,9 MW szivattyúzás, 79,2 % oda-vissza, 3924 MWh, 11,1 óra, 39,2 bar a nyomócső alján. A nyomócső áramlási vesztesége
nincs benne, ezt a jelenet kimondja. További feltevések: a turbina legkisebb tartós terhelése 40 %; 9 póluspár, ebből 333,3 1/min; a szivattyú állandó fordulatszámú, ezért nem szabályozható.

**Üzemállapotok.** A csúszka a hálózat hiánya vagy többlete; a gép a legközelebbi megvalósítható pontot veszi fel. Reverzibilis gép: −445,9 MW, 0, vagy 141–353 MW. Háromgépes gépcsoport: ezeken felül
hidraulikus rövidzárban −305…−93 MW (teljes szivattyúzás és közben 40–100 % turbinaüzem).

**Melyik erőmű milyen géppel működik.** A gyártói és üzemeltetői oldalak a munkakörnyezetből nem voltak elérhetők, ezért a géptípust a keresőben olvasható kivonatuk alapján vettük át (2026. december 26.):
Dinorwig – hat reverzibilis Francis-gép ([Andritz](https://www.andritz.com/resource/blob/482358/c078c167763a90e6c02b59c1eece2da9/15-wales-dinorwig-data.pdf));
Coo – hat reverzibilis Francis-gép ([Wikipedia](https://en.wikipedia.org/wiki/Coo-Trois-Ponts_Hydroelectric_Power_Station));
Kopswerk II – három háromgépes gépcsoport hidraulikus rövidzárral ([Voith](https://voith.com/corp-en/industry-solutions/hydropower/pumped-storage-plants/limberg-ii-kopswerk-ii-austria.html));
Vianden – kilenc külön szivattyús gépcsoport és két reverzibilis gép ([RWE](https://benelux.rwe.com/en/locations/vianden-pumped-storage-power-plant)).

**A lélegző tározó** (`assets/gftarozo.js`). Az ablak addig nyúlik vissza, ameddig az `europe.json`-ban ár van (kb. három nap). Készletváltozás óránként: szivattyúzás · 0,88 − termelés / 0,90. Csak olyan,
megszakítás nélküli szakaszra készül, ahol mindkét irány legalább 24 órán át ismert. A valódi vízállást nem közlik, és a természetes hozzáfolyást a számítás nem látja; a lap mindkettőt kiírja.
Az átlagárak az energiával súlyozottak. Az országos adat több erőmű összege, ezért ugyanabban az órában termelés és szivattyúzás is lehet.

## Sűrített levegős tározó (E16)

**Példagép** (`assets/gftour-caes.js`, `GFTour.caesPhysics`). Két változat ugyanazokkal a gépekkel; csak a sűrítés hőjének sorsa más.

| Kiindulás | Érték | Forrás |
|---|---|---|
| Kavernák | 140 000 + 170 000 = 310 000 m³ | Crotogino és mtsai, 2001 (a DEA katalógusának is hivatkozása) |
| Légáram | 108 kg/s töltéskor, 417 kg/s kisütéskor | ugyanott |
| Üzemi nyomás | 48–66 bar | Succar és Williams, 2008; Crotogino a rendes üzemre 43–70 bart ír |
| Mélység | 650–800 m | Enayati és mtsai (Uniper), 2025 |
| Turbina belépő | 41,3 bar, 763 K, majd 12,8 bar, 1218 K | egyensúlyi modell a huntorfi erőműre (IJoT); más forrás 550 és 825 °C-ot közöl, vagyis a hőmérséklet nem egységesen közölt |
| Villamos gép két tengelykapcsolóval, forgó kompenzátor üzem | – | SSS Clutch esettanulmány |

Feltevések: kompresszor 0,80, turbina 0,89, villamos gép 0,985 hatásfok; 40 °C-os kavernalevegő; a gyors nyomásváltozás állandó hőcsere nélkül (γ = 1,4); a hőtárolóban 25 K hőfoklépcső.
Segédüzem és csővezetéki nyomásveszteség nincs benne, ezt a jelenet kiírja.

| Eredmény | Földgázzal (diabatikus) | Hőtárolóval (adiabatikus) |
|---|---|---|
| Használható levegő, töltés, kisütés | 4437 t, 11,4 óra, 2,96 óra | ugyanaz |
| Kompresszor | 55–61 MW, három fokozat | 60–67 MW, két fokozat |
| Turbina | 321 MW, közben 499 MW földgáz | 170 MW, tüzelés nélkül |
| 1 kWh visszaadásához | 0,70 kWh villamos energia és 1,55 kWh földgáz; 314 g CO₂ (56,1 kg/GJ) | 1,45 kWh villamos energia, vagyis 69 % körhatásfok |

**Ellenőrzés közölt adattal.** Teljesítmény: 321 MW (Uniper, Phoenix Contact). Idő: teljes teljesítményen 3 óra (Phoenix Contact). Kompresszor: 60 MW (DEA). Földgáz: 1,56 kWh kWh-nként (Energie-Lexikon).
A két bemenő energia összegéből 44 % adódna, a közölt érték 42 %. Hőtárolós változat: a svájci kísérletből becsült 63–74 % között van.

**Miért nincs egyetlen hatásfok a földgázos változatnál?** Villamos energiát és földgázt is felvesz. Az arányszám attól függ, hogyan számítjuk be a gázt: a DEA például 35 %-os erőművi hatásfokkal váltja át, és így
kap 60 %-ot. Ezért a lap a két energiát külön írja, és a szivattyús tározóval nem veti össze; a teszt ezt a szöveget ellenőrzi. A hőtárolós változat csak villamos energiát vesz fel, ott a körhatásfok értelmes szám.

**A példanap** szemléltető menetrend: töltés 1:00-tól 12:25-ig, kisütés 18:00-tól 20:57-ig. Nem mért üzem.

**Források.** A webes források a munkakörnyezetből nem voltak megnyithatók, ezért a keresőben olvasható kivonatuk alapján vettük át őket (2026. december 26.); a DEA katalógusa a teljes munkafüzet:
[Crotogino és mtsai: Huntorf CAES, More than 20 Years of Successful Operation](http://www.fze.uni-saarland.de/AKE_Archiv/AKE2003H/AKE2003H_Vortraege/AKE2003H03c_Crotogino_ea_HuntorfCAES_CompressedAirEnergyStorage.pdf);
[Succar és Williams, 2008](https://acee.princeton.edu/wp-content/uploads/2016/10/SuccarWilliams_PEI_CAES_2008April8.pdf);
[Uniper, SMRI 2025](https://smri.memberclicks.net/assets/docs/Spring2025/Tsession_Papers/14_MP2025S_Enayati.pdf);
[Phoenix Contact: Power to Pressure](https://update.phoenixcontact.com/en/power-to-pressure/);
[Energie-Lexikon](https://www.energie-lexikon.info/druckluftspeicherkraftwerk.html);
[SSS Clutch: Huntorf](https://www.sssclutch.com/en/case-studies/huntorf);
[a svájci kísérleti berendezés](https://www.sciencedirect.com/science/article/pii/S2352152X17305546) (alagút, kőágyas hőtároló, legfeljebb 550 °C, 63–74 % becsült körhatásfok);
[kínai, tüzelés nélküli erőművek](https://www.ess-news.com/2026/01/27/worlds-largest-compressed-air-storage-plant-switched-on-in-china/).

## Tengeri szél (E17)

**Példagép** (`assets/gftour-offshore.js`, `GFTour.offshorePhysics`). A nyilvános IEA 15 MW-os referencia-turbina; két alap ugyanazzal a géppel. Nem gyártói típus és nem mért üzem.

| Kiindulás | Érték | Forrás |
|---|---|---|
| Rotor, agymagasság | 241,35 m, 150 m | IEA-15-240-RWT, közölt táblázat |
| Teljesítmény, tolóerő, fordulat 3–25 m/s között | „Rotor Performance” lap | ugyanott; a jelenet ennek 32 pontját őrzi, köztük egyenes |
| Generátor | közvetlen hajtás, 95,7 %, 369 t | ugyanott |
| Cölöp | 10 m átmérő, 30 m víz, 45 m a talajban, 1310 t | ugyanott |
| Úszótest | VolturnUS-S: 200 m víz, 20 206 m³ vízkiszorítás, 3 lánc × 850 m, horgony 838 m-re | ugyanott, OpenFAST-modell |
| A csúcserő levágása | 80 % | ugyanott, a vezérlő `ps_percent` értéke |
| 220 kV-os kábel | 0,18 µF/km (1000 mm²) | Gustavsen és mtsai (SINTEF) |

Feltevések: 20 gépes park, minden gépen ugyanakkora szél (az egymásra vetett árnyék nélkül); 66 kV-os belső hálózat; 60 km-es parti kábel; a meddő áram nélkül számolt gépáram.

| Eredmény | Érték | Hogyan |
|---|---|---|
| Teljesítmény 10 m/s-nál | 12,4 MW | ½ · ρ · A · v³ · c = 241,35 m-es rotorral, 44,2 %-kal. A koncepció számpéldája (236 m, 45 %) ugyanezzel a képlettel 12,1 MW, a teszt ezt is ellenőrzi |
| Egy fordulat névlegesen | 33 kWh | 15 MW / 7,52 1/min |
| Legnagyobb tolóerő | 2,46 MN 10,7 m/s-nál; 24 m/s-nál már csak a harmada | közölt táblázat |
| Áram 15 MW-nál | gépenként 131 A 66 kV-on; 20 gép 787 A 220 kV-on | P / (√3 · U) |
| Töltőáram 60 km-en | 431 A, 164 Mvar | ω · C · U / √3 · hossz |
| Az úszó dőlése | legfeljebb 5,8° tartós szélben | (tolóerő · 164 m − a gépház ellensúlya, 64,6 MN·m) / 2,557 GN·m/rad |
| Az úszó saját lengésideje | 29,5 s | a közölt 0,213 rad/s-ból |

**Ellenőrzés közölt adattal.** A dőléssel szembeni merevséget a közölt felhajtóerőből, tömegekből és súlypontokból számoltuk. Ugyanebből a lengésidő 29,4 s; a referenciaplatform vezérlőjében 29,5 s-nak
megfelelő érték áll. A táblázat minden közölt pontját a teszt (`tests/test_gfoffshore.js`) visszaellenőrzi. A hullámok okozta mozgás és a kifáradás nincs a számításban.

**Meddig rögzített, honnan úszó?** A fix alap kb. 50–60 m vízmélységig megszokott (Európai Parlament kutatószolgálata, WindEurope). A norvég Hywind Tampen 260–300 m-es vízben, karcsú betonúszókon áll.

**Váltakozó vagy egyenfeszültség?** A határt a tanulmányok eltérően adják meg: régebben kb. 80 km, újabban 140–160 km. A lap ezért sávot ír. Az egyenfeszültségű összeköttetés rajza az E18 csomag.

**Mennyit termel most?** Az oldal az összes szélenergiát mutatja, mert a gyűjtő a szárazföldit és a tengerit együtt tárolja; a lap ezt kiírja.

**Források.** A referencia-turbina adatait a nyilvános tárolóból olvastuk; a többi webes forrást a keresőben olvasható kivonatuk alapján vettük át, mert a munkakörnyezetből nem voltak megnyithatók (2026. december 26.):
[IEA-15-240-RWT](https://github.com/IEAWindTask37/IEA-15-240-RWT) (Apache 2.0, 28ae083 változat; a leírása: [NREL/TP-5000-75698](https://www.nrel.gov/docs/fy20osti/75698.pdf), [NREL/TP-5000-76773](https://www.nrel.gov/docs/fy20osti/76773.pdf), ezeket nem nyitottuk meg);
[Gustavsen és mtsai](https://sintef.brage.unit.no/sintef-xmlui/bitstream/11250/2429848/2/Gustavsen2016vtv.pdf);
[Lauria és mtsai, 2016](https://iris.uniroma1.it/retrieve/handle/11573/870666/230003/Lauria_Very_2016.pdf) és [Chalmers](https://odr.chalmers.se/bitstreams/9fa2f2f6-00ed-405a-a23f-dda93301d661/download) (váltakozó vagy egyenfeszültség);
[EPRS, 2020](https://www.europarl.europa.eu/RegData/etudes/BRIE/2020/659313/EPRS_BRI(2020)659313_EN.pdf) és [WindEurope](https://windeurope.org/wp-content/uploads/files/about-wind/reports/Floating-offshore-statement.pdf) (vízmélység);
[Hywind Tampen](https://www.equinor.com/energy/hywind-tampen).

## Egyenáramú összeköttetés (E18)

**Példa** (`assets/gftour-hvdc.js`, `GFTour.hvdcPhysics`). A NordLink közölt adataihoz közeli összeköttetés; a veszteség számolt érték, nem mérés.

| Kiindulás | Érték | Forrás |
|---|---|---|
| Teljesítmény, feszültség, hossz | 1400 MW, ±525 kV, 600 km (a NordLink 623 km) | TenneT, Hitachi Energy |
| Kábel | réz, 1600 mm²; 0,0113 Ω/km 20 °C-on | egy közölt 525 kV-os, 2500 mm²-es kábel 0,0072 Ω/km-e a keresztmetszettel átszámítva |
| Üzemi hőmérséklet | 40 °C, így 0,0122 Ω/km | példaérték |
| Egy állomás vesztesége teljes terhelésen | modulos 1,0 %, tirisztoros 0,75 % | a szakirodalmi sáv: kb. 1 %, illetve 0,7–0,8 % |
| Tirisztoros állomás meddőigénye | a hatásos teljesítmény 60 %-a | tankönyvi közelítés |
| Tirisztoros állomás legkisebb teljesítménye | 10 % | példaérték, forrást nem találtunk rá |

- Kábelveszteség: 2 · I² · R · l = 2 · (1320 A)² · 0,0122 Ω/km · 600 km = 25,5 MW. A két állomással együtt 53 MW, vagyis 1347 MW érkezik meg (96,2 %).
- Az állomás vesztesége három részből áll: üresjárási, az árammal arányos és a négyzetével arányos rész. A három rész aránya feltevés.
- **Miért nem váltakozó áram?** Egy 400 kV-os, 0,2 µF/km-es kábel töltőárama 14,5 A kilométerenként. Egy 1200 A-es kábelt ez kb. 83 km után teljesen kitölt, ha csak az egyik végéről táplálják.
- **Hullámalak.** A tizenkét ütemű híd elvi áramában csak a 11., 13., 23., 25. felharmonikus marad, 1/11, 1/13… nagysággal; ezt a teszt Fourier-összegzéssel ellenőrzi.
- **Megfordítás.** A modulosnál az áram iránya, a tirisztorosnál a feszültség előjele vált.

**A lista** (`assets/gfhvdc.js`). A két végpontú, üzemelő, 300 MW-os és nagyobb összeköttetések, amelyek országhatárt vagy tengert kereszteznek. Nincs benne a tengeri szélparkok csatlakozása és a vezeték nélküli átalakító.
Az alap a PyPSA-Eur listája (CC BY 4.0, The PyPSA-Eur Authors); a 2017 utániaknál az üzemeltetők közlése. A helyek az átalakítóállomások. A hossz és az évszám forrásonként néhány százalékkal, illetve egy évvel eltérhet.

| Név | Határ | MW | kV | km | Első üzem | Átalakító |
|---|---|---|---|---|---|---|
| Western HVDC Link | GB, belföldi | 2200 | 600 | 422 | 2017 | LCC |
| IFA (Cross-Channel) | GB–FR | 2000 | 270 | 73 | 1986 | LCC |
| INELFE | FR–ES | 2000 | 320 | 64 | 2015 | VSC |
| Skagerrak 1–4 | DK–NO | 1700 | 500 | 244 | 1976 | LCC + VSC |
| NordLink | NO–DE | 1400 | 525 | 623 | 2020 | VSC |
| North Sea Link | NO–GB | 1400 | 515 | 720 | 2021 | VSC |
| Viking Link | DK–GB | 1400 | 525 | 765 | 2023 | VSC |
| Savoie–Piemont | FR–IT | 1200 | 320 | 190 | 2022 | VSC |
| Caithness–Moray | GB, belföldi | 1200 | 320 | 160 | 2018 | VSC |
| Fenno-Skan 1–2 | FI–SE | 1200 | 500 | 303 | 1989 | LCC |
| BritNed | GB–NL | 1000 | 450 | 260 | 2011 | LCC |
| SAPEI | IT, belföldi | 1000 | 500 | 435 | 2011 | LCC |
| Nemo Link | GB–BE | 1000 | 400 | 140 | 2019 | VSC |
| ALEGrO | BE–DE | 1000 | 320 | 90 | 2020 | VSC |
| IFA2 | FR–GB | 1000 | 320 | 204 | 2021 | VSC |
| ElecLink | GB–FR | 1000 | 320 | 72 | 2022 | VSC |
| Attica–Crete | GR, belföldi | 1000 | 500 | – | 2025 | VSC |
| Konti-Skan 1–2 | DK–SE | 715 | 285 | 149 | 1965 | LCC |
| NorNed | NO–NL | 700 | 450 | 580 | 2008 | LCC |
| NordBalt | SE–LT | 700 | 300 | 450 | 2015 | VSC |
| COBRAcable | DK–NL | 700 | 320 | 325 | 2019 | VSC |
| Estlink 2 | FI–EE | 650 | 450 | 171 | 2014 | LCC |
| Baltic Cable | SE–DE | 600 | 450 | 262 | 1994 | LCC |
| Kontek | DK–DE | 600 | 400 | 170 | 1996 | LCC |
| SwePol | SE–PL | 600 | 450 | 245 | 2000 | LCC |
| Storebælt | DK, belföldi | 600 | 400 | 56 | 2010 | LCC |
| MON.ITA | IT–ME | 600 | 500 | 445 | 2019 | LCC |
| Shetland HVDC | GB, belföldi | 600 | 320 | 260 | 2024 | VSC |
| GRITA | GR–IT | 500 | 400 | 310 | 2001 | LCC |
| Moyle | GB, belföldi | 500 | 250 | 64 | 2001 | LCC |
| East–West Interconnector | IE–GB | 500 | 200 | 261 | 2012 | VSC |
| Greenlink | IE–GB | 500 | 320 | 200 | 2025 | VSC |
| Cometa | ES, belföldi | 400 | 250 | 247 | 2011 | LCC |
| Estlink 1 | FI–EE | 350 | 150 | 105 | 2006 | VSC |
| SACOI 2 | IT, belföldi | 300 | 200 | 422 | 1992 | LCC |

- **Fenno-Skan:** 1200 MW a Fingrid mai adata; az első kábel csökkentett feszültséggel, 400 MW-tal jár.
- **Skagerrak:** a négy kábel névleges teljesítménye; a sajtó szerint a 2. kábel 2026 júniusa óta áll (−245 MW).
- **Viking Link:** a névleges 1400 MW-ot a dán hálózat korlátozhatja.
- **MON.ITA:** csak az első, 600 MW-os sarok üzemel.
- **Attika–Kréta:** a kábel hosszára egyértelmű adatot nem találtunk, ezért a lap nem ír hosszt.

**Mennyit visz most?** Az ENTSO-E fizikai határáramlása, csak azon a 14 határon, amelyet kizárólag egyenáramú kábel keresztez. Ahol váltakozó áramú vezeték is van (például Dánia–Németország, Franciaország–Spanyolország),
ott a mérés nem választja szét a kettőt, ezért kimarad. Az utolsó hat óra közül a legteljesebb látszik. 5 MW alatt „most nem visz energiát”; a hiányzó adat külön áll, nem nulla.
Ellenőrzés a 2026. december 26-i élő adattal: a tárolt órák legnagyobb mért átvitele a jól kihasznált határokon a névleges teljesítmény 89–108 %-a, tehát a hozzárendelés és a teljesítmények összhangban vannak a méréssel.

**Források.** A PyPSA-Eur fájljait a nyilvános tárolóból olvastuk; a többit a keresőben olvasható kivonatuk alapján vettük át, mert a munkakörnyezetből nem voltak megnyithatók (2026. december 26.):
[PyPSA-Eur](https://github.com/PyPSA/pypsa-eur) (CC BY 4.0);
NordLink: [TenneT](https://netztransparenz.tennet.eu/fileadmin/user_upload/Our_Grid/Interconnections/NordLink_Opening_Ceremony/Publications/21-015_FS-Nordlink_Technical-EN.pdf), [Hitachi Energy](https://www.hitachienergy.com/case-studies/nordlink);
[Viking Link](https://www.nationalgrid.com/national-grid-ventures/viking-link); [NorNed](https://www.hitachienergy.com/case-studies/norned); [Greenlink](https://www.eirgrid.ie/news/greenlink-interconnector-boost-ireland-and-uk-energy-resilience); [ElecLink](https://getlinkgroup.com/en/our-group/eleclink);
[Nemo Link](https://www.nationalgrid.com/stories/grid-at-work/nemo-link-open-business); [COBRAcable](https://en.energinet.dk/infrastructure-projects/finished-projects/cobracable); [Caithness–Moray és Shetland](https://www.hitachienergy.com/case-studies/caithness-moray-hvdc-link);
[Savoie–Piemont](https://www.rte-france.com/en/projects/savoie-piemont-190-km-of-european-solidarity-from-chambery-to-turin); [MON.ITA](https://balkangreenenergynews.com/italy-montenegro-undersea-power-interconnector-put-in-operation/); [Attika–Kréta](https://www.enerdata.net/publications/daily-energy-news/1-gw-attica-crete-interconnection-starts-operations-greece.html);
[Fenno-Skan](https://www.fingrid.fi/en/grid/construction/fenno-skan-3/); [Skagerrak 2](https://hvdcworld.com/news/skagerrak-2-cable-fault-cuts-norway-denmark-capacity-by-245-mw);
állomásveszteség: [áttekintés, Strathclyde](https://strathprints.strath.ac.uk/68378/1/Alassi_etal_RSER_2019_HVDC_transmission_technology_review_market_trends_and_future_outlook.pdf), [KwaZulu-Natal](https://researchspace.ukzn.ac.za/bitstreams/2e9bc523-91fe-4ed3-b86e-1a7e56cbe94b/download); a kábel ellenállása: [Prysmian](https://www.prysmian.com/staticres/525-kV-HVDC/8/); a tirisztoros átalakító: [Strathclyde, tankönyvi fejezet](https://personal.strath.ac.uk/barry.williams/Book/Chapter%2023.pdf).

## Naphőerőmű sóolvadékos tárolóval (E19)

A számítás az `assets/gftour-csp.js` `GFTour.cspDay` és `GFTour.cspPhysics` függvényében van, a független ellenőrzés a `tests/test_gfcsp.js`-ben.

| Adat | Vályús változat | Tornyos változat |
|---|---|---|
| Minta | Andasol 1 (ES) | Gemasolar (ES) |
| Villamos teljesítmény | 50 MW nettó | 19,9 MW |
| Tükörfelület | 510 120 m² | 2650 · 115 m² = 304 750 m² |
| Hőhordozó | olaj, 293 → 393 °C | olvadt só, 290 → 565 °C |
| Tároló | 1010 MWh hő, 28 500 t só, két tartály, 36 m átmérő, 14 m magas | 15 óra, ebből számolt 746 MWh hő, kb. 6400 t só |
| Turbina hatásfoka | 38,1 % (közölt) | 40 % (példaérték) |
| A mező legnagyobb hőteljesítménye | 400 MW (korlát, derült napon nem éri el) | 120 MW (közölt) |
| Tükör és elnyelő együtt | 70 % (példaérték) | 55 % (példaérték) |
| Hőveszteség | 20 MW (példaérték) | 5 MW (példaérték) |

**Levezetés.**
- A Nap magassága: sin h = sin φ · sin δ + cos φ · cos δ · cos ω, φ = 37,2°, δ = 23,45° · sin(360° · (284 + n) / 365). A csúszka valódi napidőt mutat, délben delel a Nap.
- Derült égbolt közvetlen sugárzása: 1353 · 0,7^(AM^0,678) W/m² (Meinel), a légtömeg Kasten és Young képletével.
- A vályú tengelye észak–déli, ezért a beesési szög koszinusza √(1 − s²), ahol s a napirány észak–déli összetevője. A sorok közötti távolság a tükörszélesség háromszorosa; ebből jön a reggeli és esti árnyékolás.
- A tornyos mező hatásfoka alacsony napállásnál csökken: 55 % · (1 − e^(−h/12°)).
- A turbina teljes teljesítményen megy, amíg a mező és a tároló együtt bírja. Ami a teli tárolóba nem fér, azt a tükrök elfordításával elengedik. Ötperces lépések, a nap a saját végéről indul újra.
- A só fajhője 1443 + 0,172 · T J/kgK (a SAM program nyilvános anyagjellemzői között). Ebből az Andasol hőtartalmához 25 800 t só kell; a közölt 28 500 t több, mert a tartály alján mindig marad só.

**Ellenőrzés a közölt éves termeléshez.** A modell egy év minden napját derültnek veszi, ezért az eredményt a közölt évi közvetlen sugárzásra (2136 kWh/m²) arányítjuk: a vályús erőmű 195 GWh, a tornyos 106 GWh.
A források az Andasolra 158–200 GWh-t, a Gemasolarra 80–110 GWh-t írnak. A lapon ezért csak egy derült nap értékei szerepelnek, „számolt érték” jelöléssel.

**Mennyit termel most?** Az ENTSO-E a naphőerőművet és a napelemet egy sorban közli, ezért külön érték nincs. A lap ezt hiányzó adatként írja ki, nem nullaként.

**Források** (a keresőben olvasható kivonatuk alapján, 2026. december 26.; az oldalak a munkakörnyezetből nem voltak megnyithatók, a SAM anyagjellemzőit a nyilvános kódból olvastuk):
Andasol: [SolarPACES/NREL](https://solarpaces.nrel.gov/andasol-1), [SAM-esettanulmány](https://sam.nrel.gov/images/web_page_files/sam_case_csp_physical_trough_andasol-1_2013-1-15.pdf), [Solar Millennium](http://large.stanford.edu/publications/power/references/docs/Andasol1-3engl.pdf), [üzemi tapasztalatok](https://sterg.sun.ac.za/wp-content/uploads/2018/07/Dinter-741.pdf), [Wikipédia](https://en.wikipedia.org/wiki/Andasol_solar_power_station);
Gemasolar: [SolarPACES/NREL](https://solarpaces.nrel.gov/project/gemasolar-thermosolar-plant-solar-tres), [SAM-esettanulmány](https://sam.nrel.gov/images/web_page_files/sam_case_csp_salt_tower_gemasolar_2013-1-15.pdf), [Sener](https://www.group.sener/en/?p=44362);
spanyol összkép: [Protermosolar](https://img.interempresas.net/docs-futur/FuturEnergy_Dic19-Ene20_85-87_protermosolar.pdf); a turbinák hatásfoka: [NREL ATB](https://atb.nrel.gov/electricity/2021/concentrating_solar_power); a só jellemzői: [NREL/ssc](https://github.com/NREL/ssc).

## Napkövető és kétoldalas napelem (E19a)

A számítás az `assets/gftour-solartrack.js` `GFTour.trackAt` és `GFTour.trackDay` függvényében van, a független ellenőrzés a `tests/test_gfsolartrack.js`-ben.

| Adat | Érték | Mi ez |
|---|---|---|
| Helyszín, nap | 37,2° északi szélesség; derült június 21. és december 21. | feltevés, ugyanaz, mint a naphőerőműnél |
| Példaerőmű | 5 MW<sub>p</sub>, a naperőmű-jelenet modulja és invertere | feltevés |
| Rögzített összehasonlító | délre néz, 30°-os dőlés | feltevés |
| Napkövető | észak–déli tengely, 2,3 m széles tábla, 1,5 m magas tengely, 6,6 m sorköz (sorkitöltés: 0,35), végállás 60° | feltevés; a 0,35 az NREL és a Sandia példaértéke is |
| Hátoldal | az előoldal hatásfokának 75 %-a | példaérték |
| Fényvisszaverés | fű 20 %, száraz homok 36 %, friss hó 82 % | közölt értékek (PVsyst, RatedPower) |

**Levezetés.**
- A tábla szöge a Nap kelet–nyugati síkra vetített iránya: tan θ = nyugati összetevő / függőleges összetevő, legfeljebb 60°.
- Visszabillenés: ha cos θ kisebb, mint a sorkitöltés, a tábla arccos(cos θ / 0,35) szöggel visszafordul. Így a fényre merőlegesen mérve a sorköz és a táblaszélesség épp egyenlő, a szomszéd nem kap árnyékot.
- Elölről: közvetlen sugárzás a beesési szöggel, 10 % szórt fény, és a talajról visszavert rész.
- Hátulról: a tábla öt pontjából 60 irányban nézzük, mit lát: napos talajt, árnyékos talajt, égboltot vagy szomszéd sort.
- A teljesítmény ugyanaz a képlet, mint a naperőmű-jelenetben (`GFTour.solarPhysics`).

**Eredmény egy 5 MW-os erőműre.**

| | Rögzített | Napkövető | Napkövető, kétoldalas (fű) |
|---|---|---|---|
| Derült júniusi nap | 33,7 MWh | 47,9 MWh (+42 %) | 49,8 MWh |
| Derült decemberi nap | 19,4 MWh | 15,9 MWh (−18 %) | 16,6 MWh |

**Ellenőrzés.** Az év minden tizedik napját derültnek véve a követés 15,7 %-kal, a kétoldalas modul füvön további 4,1 %-kal ad többet.
Az NREL mérések és számítások alapján 15–25 %-ot, illetve 4–15 %-ot közöl. Homokon és friss havon a modell 7, illetve 14–15 %-ot ad.
Egy spanyol mérés szintén azt találta, hogy a követő márciustól szeptemberig ad többet, a többi napon a rögzített.

**Mit nem veszünk figyelembe?** Felhős napokat, a szelet, a tartócső árnyékát a hátoldalon és az inverter teljesítménykorlátját. Ezek módosítják az éves többletet, ezért a lap a közölt sávot írja, nem a modell értékét.

**Források** (a keresőben olvasható kivonatuk alapján, 2026. december 26.; az oldalak a munkakörnyezetből nem voltak megnyithatók):
éves többlet: [Ayala Pelaez és mások, 2019 (NREL)](https://www.osti.gov/biblio/1514849); sorkitöltés: [Sandia](https://pvpmc.sandia.gov/download/3462); spanyol mérés: [Applied Sciences, 2025](https://mdpi.com/2076-3417/15/8/4571);
visszabillenés: [NREL](https://www.nrel.gov/docs/fy20osti/76626.pdf), [Sandia](https://pvpmc.sandia.gov/modeling-steps/1-weather-design-inputs/array-orientation/single-axis-tracki);
fényvisszaverés: [Sandia, a PVsyst értékei](https://pvpmc.sandia.gov/?p=313), [RatedPower](https://ratedpower.com/glossary/albedo/);
szélvédő állás: [Solar Power World](https://www.solarpowerworldonline.com/2023/06/the-importance-of-wind-testing-when-choosing-a-solar-tracker-supplier/).

## Kapcsolt hő- és villamosenergia-termelés (E20)

A számítás az `assets/gftour-chp.js` `GFTour.chpPhysics` függvényében van, a független ellenőrzés a `tests/test_gfchp_tour.js`-ben.

| Adat | Gőzturbinák | Gázmotorok |
|---|---|---|
| Legnagyobb hőteljesítmény | 130 MW | 13 gép, egyenként 10 MW |
| Villamos teljesítmény 130 MW hő mellett | 53 MW | 130 MW |
| Friss gőz | 100 bar, 540 °C (feltevés) | – |
| Belső hatásfok | 87 % a nagynyomású, 85 % a kisnyomású részen (feltevés) | 45 % villamos és 45 % hő (kerekített példaérték) |
| Kazán, generátor | 90 %, 98 % (feltevés) | – |
| Távhővíz | 95 °C-on indul, 55 °C-on tér vissza (feltevés) | ugyanaz |

**Levezetés.**
- A gőz állapotai a gőztáblázatból: 3477 kJ/kg belépéskor, 2577 kJ/kg 100 °C-on, 2207 kJ/kg a 30 °C-os kondenzátor előtt. A lecsapódott víz 419, illetve 126 kJ/kg.
- Ellennyomás: minden kilogramm gőz 900 kJ munkát végez, utána 2158 kJ hőt ad a távhőnek. Ezért 10 MW hőhöz 4,1 MW villamos teljesítmény tartozik.
- Gőzelvétel: ami a hőcserélőbe megy, az 370 kJ további munkáról mond le. 1 MW kieső villamos teljesítmény így 6 MW hőt ad. Hőigény nélkül 75 MW, teljes hőigénynél 53 MW a villamos teljesítmény.
- Megtakarítás: a tüzelőt ahhoz mérjük, amennyi külön termelve kellene, 53 %-os gázerőműben és 92 %-os kazánban ((EU) 2015/2402 és (EU) 2023/2104). Ugyanez a képlet van a kapcsolt számítóban (`assets/gfchp.js`), a teszt a kettőt összeveti.
- Eredmény: az ellennyomású gép 15 %-ot, a gázmotor 25 %-ot takarít meg. A gőzelvételes gép 0 és 15 % között, de kevés hőigénynél több tüzelőt használ, mint a külön termelés; a lap ezt is megmutatja.
- Hőtároló: 30 000 m³ víz, 40 °C különbséggel 1350 MWh. A kieli erőmű ugyanekkora tárolójára 1500 MWh fölötti értéket közölnek, mert ott nagyobb a hőmérséklet-különbség.

**Országonkénti adat.** A `plants-chp.json` fájlt a `scripts/build_chp_eu.py` készíti az Eurostat két táblájából; kézzel fut, a közzététel nem tölti le.
- A hővel együtt termelt villamos energia a `GEP_CHPM` sor, vagyis nem az erőművek teljes termelése: a gőzelvételes gép hő nélküli termelése nincs benne.
- A gépfajtákat az Eurostat a nagy és a kis hatásfokú egységekre külön közli; a kettő összege mindenhol kiadja a végösszeget.
- Az Egyesült Királyság, Svájc, Norvégia és a nyugat-balkáni országok nem szerepelnek, mert ebben a táblában nincs 2024-es adatuk. A lap ezt az uniós országokra szűkített szöveggel jelzi.
- A `plants-eu.json` erőműlista kapcsolt jelölését nem használjuk: olyan erőműveket is jelöl, amelyek nem adnak hőt.

**Mennyit termel most?** Az ENTSO-E nem választja szét a kapcsolt termelést, ezért pillanatnyi érték nincs. A lap ezt hiányzó adatként írja ki.

**Források** (az Eurostat tábláit közvetlenül olvastuk; a többit a keresőben olvasható kivonatuk alapján, 2026. december 26.):
országok: [Eurostat, nrg_chp_cpfe](https://ec.europa.eu/eurostat/databrowser/view/nrg_chp_cpfe/default/table), [Eurostat, nrg_ind_peh](https://ec.europa.eu/eurostat/databrowser/view/nrg_ind_peh/default/table);
Kiel, 20 gázmotor és hőtároló: [GE](https://www.ge.com/news/press-releases/centerpiece-kiel-coastal-power-plant-complete), [INNIO](https://www.innio.com/en/news-media/press-releases/germany-launches-one-of-europe-s-most-modern-gas-fired-power-plants-replacing-coal-fired-power-station/), [Stadtwerke Kiel](https://www.stadtwerke-kiel.de/fileadmin/user_upload/Medien/Dokumente/Publikationen/stadtwerke-kiel-unternehmensbroschueren-kuestenkraftwerk-kiel.pdf);
Avedøre 2 (49 % fűtés nélkül): [Power Technology](https://www.power-technology.com/projects/avedore/), [State of Green](https://stateofgreen.com/en/solutions/chp-multi-fuel-avedoere-2-in-copenhagen-design/).

## Árapály-erőmű (E28b)

A számítás az `assets/gftour-tidal.js` `GFTour.tideCycle` és `tideAt` függvényében van, az ellenőrzése a `tests/test_gftidal_tour.js`-ben. A csúszka a dagály óta eltelt idő; a rajz egy teljes árapályt jár végig.

**Honnan olvastuk.** A legtöbb forrást a munkagép hálózata nem engedte megnyitni, ezért az adatok a keresőben látható kivonatokból valók (2026. december 26.).

| Adat | Érték | Eredet |
|---|---|---|
| Gépek | 24 bulbagép, egyenként 10 MW | [EDF](https://edf.fr/la-rance), [Tethys](https://tethys.pnnl.gov/project-sites/la-rance-tidal-barrage) |
| Névleges pont | 5,65 m esés, 275 m³/s | [IGHEM-tanulmány](https://ighem.org/Papers_IGHEM/380.pdf) |
| Vízhozam 4 m-en | kb. 260 m³/s gépenként | ugyanott |
| Legkisebb esés; indulás | 3 m; 4 m | IGHEM; az [EDF tájékoztatója](https://www.edf.fr/sites/groupe/files/2023-08/memoguide%20La%20Rance%20FRA_f_0.pdf) |
| Beömlés nyitott gátnál | 9600 m³/s | EDF; hat kapu, egyenként 15 m széles és 10 m magas |
| Medence | 22 km², 184 millió m³ | EDF, [40 éves üzemi összefoglaló](https://tethys.pnnl.gov/sites/default/files/publications/La_Rance_Tidal_Power_Plant_40_year_operation_feedback.pdf) |
| Árapály | átlag 8,2 m, legnagyobb 13,5 m | EDF |
| Két dagály között | 12,42 óra | a Hold miatti félnapos árapály periódusa |
| A beömlés különbségfüggése | 9600 m³/s · √(H / 1,2 m), legfeljebb 9600 | feltevés: a közölt legnagyobb értéket 1,2 m-nél éri el |

**Levezetés.**
- Hatásfok: 10 MW / (1025 · 9,81 · 5,65 · 275) = 0,64. A névleges pont közölt adataiból jön ki; 5,65 m alatt a teljesítmény az eséssel és a vízhozammal csökken, fölötte 10 MW marad.
- A medence felülete a vízszinttel egyenletesen nő: 5,3 + 1,24 · z km². Ez adja a közölt 22 km²-t és 184 millió m³-t.
- A menet: dagálykor nyitott kapuk; a tetőzéskor zárás; 4 m különbségnél indulás; 3 m alatt leállás. A program percenként lép, és négy árapályt számol, hogy a menet önmagába térjen vissza.
- Átlagos árapálynál (8,2 m) 3,5 óra termelés, 630 MWh. Egy évben 706 dagály van: ez 445 GWh, a közölt 500 GWh 89 %-a. A különbség iránya helyes, mert az erőmű szivattyúz is, amit a számítás nem tartalmaz.
- 6 m-es árapálynál 309, 12 m-esnél 1249 MWh: négyszer annyi. A különbség és a beömlő víz mennyisége együtt nő.
- A szivattyúzás haszna: 5 m / 0,5 m = tízszeres, veszteségek nélkül. Példa, a lap ezt kiírja.

**Amit egyszerűsítettünk.** A tenger szintje a valóságban nem pontos szinuszgörbe, és az üzemeltető a gépeket az igényekhez igazítja. A Hold és a Nap helyzete és az árapály nagysága között a valóságban 1–2 nap késés van.

**Hol van Európában?** A `plants-eu.json` egyetlen tétele: `fr-la-rance`.

**Mennyit termel most?** Külön nincs adat: a gyűjtés az ENTSO-E „Marine” típusát az „egyéb” csoportba teszi, más forrásokkal együtt. Hiányzó adat, nem nulla.

## Geotermikus erőmű (E28c)

A számítás az `assets/gftour-geo.js` `GFTour.geoPhysics` függvényében van, az ellenőrzése a `tests/test_gfgeo_tour.js`-ben. A csúszka a kút mélysége.

**Honnan olvastuk.** A forrásokat a munkagép hálózata nem engedte megnyitni, ezért az adatok a keresőben látható kivonatokból valók (2026. december 27.).

| Adat | Érték | Eredet |
|---|---|---|
| Turai termelőkutak | V-1: 1489 m, 127 °C, 300 m³/h; V-1A: 1800 m, 125 °C, 700 m³/h | a bővítés környezetvédelmi iratai: [Magyar Geotermális Egyesület](https://mgte.hu/a-turai-geotermikus-eromu-tervezett-boviteserol/), [e-gépész](https://e-gepesz.hu/megkapta-a-kornyezetvedelmi-engedelyt-a-turai-geotermikus-eromu-a-bovitesre/) |
| Visszasajtoló kutak | T-1: 1952 m; Tu-4: 2093 m | ugyanott |
| Az erőműben a víz lehűl | átlagosan 64 °C-ra | ugyanott |
| A két kút vizéből | 7,7 MW, ebből nettó 5,9 MW | ugyanott; ez a tervezett Tura-2, a beépített teljesítménye 10,5 MW |
| A mai erőmű | 3,5 MW névleges, 2,7 MW nettó, 7 MW hő | [ThinkGeoEnergy](https://www.thinkgeoenergy.com/eia-documents-provide-details-on-planned-expansion-of-tura-geothermal-site-in-hungary/), [üzembe helyezés](https://www.thinkgeoenergy.com/commissioning-under-way-for-first-geothermal-heat-power-plant-hungary/) |
| Munkaközeg, gép | bután; a gyártó szerint csavarorsós expander | [Kaishan](https://www.thinkgeoenergy.com/kaishan-proud-to-see-its-first-geothermal-heat-and-power-plant-operating-in-hungary/) |
| Melegedés lefelé | Magyarország 45 °C/km, a világ 30 °C/km | [Pannon-medence, 2024](https://egusphere.copernicus.org/preprints/2024/egusphere-2024-308/egusphere-2024-308-manuscript-version4.pdf); a [Földtani Közlöny](https://ojs.mtak.hu/index.php/foldtanikozlony/article/view/3668) kb. 5 °C/100 m-t és másfélszeres arányt ír |
| Valle Secolo 2. gépe | 111,1 kg/s gőz, 5,5 bar, 204 °C, 0,08 bar, 57 MW, nettó 52,2 MW | [tervezési táblázat](https://es.scribd.com/document/36726082/Art-1); a [DergiPark-tanulmány](https://dergipark.org.tr/download/article-file/65842) ugyanezzel a gőzárammal számol |
| Valle Secolo | két 60 MW-os gép, 1991 | [Enel Green Power](https://www.enelgreenpower.com/our-projects/operating/geothermal-power-plant-larderello), [GEM](https://www.gem.wiki/Valle_Secolo_geothermal_power_plant) |
| Európa | 150 erőmű, 3,53 GW, kb. 20 TWh | [EGEC](https://www.egec.org/media-publications/egec-market-report-2025/) |
| Talaj és hűtés hőmérséklete | 11 °C és 12 °C | feltevés |

**Levezetés.**
- Melegedés Turán: (125 − 11) / 1,8 km = 63 °C kilométerenként. A csúszka végig ezzel számol.
- A víz hője: 1000 m³/h · 939 kg/m³ = 261 kg/s; 261 · 4,2 · (125 − 64) = 66,8 MW.
- Elvi legjobb hatásfok lehűlő forrásnál (háromszög-körfolyamat, DiPippo): (T − T₀)/(T + T₀) kelvinben, 125 °C-on 16,5 %. A közölt 7,7 MW ennek 70 %-a. Más hőmérsékletnél is ezt a 70 %-ot használjuk.
- Önfogyasztás: 7,7 − 5,9 = 1,8 MW, minden mélységnél ugyanennyi, mert ugyanannyi vizet kell mozgatni.
- Így 84 °C alatt a szivattyúk mindent elvinnének. Ez egyezik azzal, hogy ilyen erőművet 80–100 °C fölött szoktak építeni.
- Nettó hatásfok 125 °C-on: 5,9 / 66,8 = 8,8 %.
- Az üvegház 7 MW-ja a 261 kg/s vizet 64-ről 58 °C-ra hűti.
- A toszkánai gép ellenőrzése gőztáblázattal: 5,5 bar és 204 °C, 0,08 bar kondenzátor: 111,1 kg/s · 655 kJ/kg = 73 MW veszteségmentesen; a közölt 57 MW ennek 78 %-a.
- Európa: 20 TWh / (3,53 GW · 8760 óra) = 65 %, „az idő kétharmada”.

**Amit egyszerűsítettünk.** Egy termelőkutat rajzolunk a kettő helyett, és turbinát a csavaros gép helyett; a lap ezt kiírja. A turai hűtés módját nem ismerjük, ezért a rajzon „hűtő” áll. A valóságban a vízhozam is változik a mélységgel, erre nincs egyszerű szabály.

**Hol van Európában?** A `plants-eu.json` egyetlen tétele (`it-valle-secolo-geothermal`) és a magyar lista turai erőműve. A 100 MW-os alsó határ miatt a térkép nem teljes; a lap ezt kiírja.

**Mennyit termel most?** Külön nincs adat: a gyűjtés az ENTSO-E „Geothermal” típusát az „egyéb” csoportba teszi. Hiányzó adat, nem nulla.

## Biomassza-erőmű és biogáz (E28d)

A számítás az `assets/gftour-bio.js` `GFTour.bioPhysics` függvényében van, az ellenőrzése a `tests/test_gfbio_tour.js`-ben. A csúszka a faapríték nedvessége.

**Honnan olvastuk.** Az Eurostat-számokat a hivatalos felületről töltöttük le. A többi forrást a munkagép hálózata nem engedte megnyitni, azokból a keresőben látható kivonatot használtuk (2026. december 27.).

| Adat | Érték | Eredet |
|---|---|---|
| Pécs, faaprítékos blokk | 49,9 MW, fluidágyas kazán, évente kb. 330 GWh és 700 TJ hő | [Veolia](https://www.veolia.hu/en/pecs-power-plant) |
| Pécs, évi fafelhasználás | kb. 400 000 t | [Pécsi STOP](https://pecsistop.hu/regio/kornyezetbaratabb-tuzelanyaggal-ftik-a-pecsi-ermvel/502441) |
| Pécs, szalmatüzelésű blokk | 35 MW villamos, 72 MW hő, kb. 180 000 t/év, 2013 óta | Veolia; [Nyugat-magyarországi Egyetem](https://nyugegy.hu/4-1-231027-Pecsi%20Eromu.htm) |
| Távhő | több mint 31 000 lakás és 450 közintézmény | [Világgazdaság, 2013](https://www.vg.hu/vilaggazdasag/2013/12/pecs-lett-az-elso-teljesen-zold-tavhovel-futott-varos) |
| Połaniec | 205 MW nettó, 36,5 %; 80 % faapríték, 20 % mezőgazdasági maradék | [Sumitomo SHI FW](https://www.shi-fw.com/insights/projects/polaniec-power-station) |
| A homokágy hőmérséklete | 800–950 °C | [ASME](https://www.asme.org/topics-resources/content/fluidized-bed-combustors-for-biomass-boilers) |
| Fűtőérték a nedvességgel | H = H₀ · (1 − w) − 2,443 · w | [Åbo Akademi](https://blogs2.abo.fi/wp-content/uploads/sites/264/2025/04/Infosheet3_part1_Secure-Bio-Supply-eng.pdf) |
| Szén-dioxid egy GJ hőre | lignit 101, kőszén 94,6, földgáz 56,1 kg | IPCC 2006, a [2018/2066 rendelet](https://legislation.gov.uk/eur/2018/2066/annex/VI/2020-12-31/data.xht) VI. mellékletében |
| Biogáz | egy tehén évente 20 m³ trágyájából 500 m³ biogáz; 1 m³-ben 5,0–7,5 kWh | [FNR](https://biogas.fnr.de/daten-und-fakten/faustzahlen) |
| Szarvas | 4,17 MW, évente 135 000 t alapanyag és 26 GWh | [az üzem oldala](https://biogazszarvas.hu/) |
| Európai Unió, 2025 | szilárd biomassza 81,1 TWh, biogáz 51,2 TWh, összesen 2873,9 TWh | Eurostat `nrg_bal_peh`, 2026. december 17-i frissítés |
| Magyarország, 2025 | szilárd biomassza 1,95 TWh, biogáz 0,33 TWh, összesen 39,8 TWh | ugyanott |

**Feltevések.** A pécsi apríték átlagos nedvessége 40 %. Száraz fa: 19 MJ/kg, a tömegének fele szén. Légfelesleg 25 %, a füstgáz 150 °C-os a kéményben. Egy kamion 24 tonnát hoz. A gázmotor hatásfoka 40 %, egy köbméter biogáz 6 kWh.

**Levezetés.**
- Óraszám: 330 GWh / 49,9 MW = 6613 óra. Fa óránként: 400 000 t / 6613 = 60,5 t.
- 40 %-os nedvességnél egy kg fából 0,6 · 19 − 0,4 · 2,443 = 10,42 MJ lesz. A tűz: 60,5 / 3,6 · 10,42 = 175 MW, a hatásfok 49,9 / 175 = 28,5 %.
- Füstgáz egy kg száraz fából: 5,96 kg levegő · 1,25 + 1 = 8,45 kg. A kéményen 135 °C-kal melegebben megy ki, mint a levegő, és vele megy a víz gőze is.
- A gőznek jutó hőből mindig ugyanakkora rész (31 %) lesz villamos energia; ezt a pécsi számokból kaptuk, és minden nedvességnél ezzel számolunk.
- A láng elvi hőmérséklete 40 %-nál 1560 °C, 72 % fölött 850 °C alatt van. Itt mondja a rajz, hogy a tűz kialszik. A valódi határ a kazántól függ; a gyártó [Valmet](https://www.valmet.com/energyproduction/bfb-boilers/) buborékoló fluidágyas kazánjaiban 15–65 % nedvességű tüzelő ég, ezért a mi határunk az elvi felső érték.
- Szén-dioxid: 0,6 · 0,5 · 44 / 12 = 1,1 kg egy kg fából, 10,42 MJ-ra; ez 106 kg/GJ. Az IPCC alapértéke fára 112 kg/GJ.
- Biogáz: 500 m³ · 6 kWh · 0,4 = 1200 kWh tehenenként évente.

**Amit egyszerűsítettünk.** Távhő kivételekor kevesebb villamos energia készül; a rajz ezt nem számolja, mert a pécsi éves adat már a kettőt együtt tartalmazza. A szén-dioxid-ábra csak a kéményt mutatja: az erdő visszanövését és a szállítást nem. A lap kimondja, hogy a mérleg évtizedek alatt, új erdővel jön ki.

**Hol van Európában?** A `plants-eu.json` 37 tétele és a hazai lista biomassza-erőművei. A 100 MW-os alsó határ miatt a térkép nem teljes; a lap ezt kiírja.

**Mennyit termel most?** Az országok a biomasszát, a biogázt és a hulladékot egy csoportban közlik; a lap ezt kiírja.

## Gázhűtésű reaktor, AGR (E28i)

A modul az `assets/gftour-agr.js` (végigvezetett rajz) és az `assets/gfiso-agr.js` (térhatású rajz). Csúszka: a reaktor hőteljesítménye. Ellenőrzés: `tests/test_gfagr_tour.js`. Eddig a négy brit gázhűtésű erőmű a nyomottvizes rajzra mutatott; mostantól a saját lapjára.

| Adat | Érték | Eredet és levezetés |
|---|---|---|
| Hőteljesítmény, bruttó, nettó | 1623 MW, 682 MW, 605 MW (terv: 645) | [World Nuclear Association, Torness 2](https://world-nuclear.org/nuclear-reactor-database/details/TORNESS-2) |
| Hatásfok | bruttó 42 %, nettó 37 % | 682 / 1623 és 605 / 1623 |
| A gáz hőmérséklete a zóna után | 640 °C | [EDF Energy, Cambridge-i előadás](https://www-energies-mphils.eng.cam.ac.uk/sites/default/files/edf-energy-ng-cambridge-09022012.pdf) (650 °C) és [Wikipedia](https://en.wikipedia.org/wiki/Advanced_gas-cooled_reactor) (kb. 640 °C, tervezve 648 °C); az [ATOMICA](https://atomica.jaea.go.jp/data/pdf/ATOMICA_02-01-01-07.pdf.zip) a Tornessre kb. 635 °C-ot ír |
| A gáz hőmérséklete a kazán alján | 278 °C | Wikipedia, ugyanott |
| Gáznyomás, víznyomás a kazánban | 40 bar, 160 bar | EDF Energy, ugyanott |
| Gőz | 540 °C | EDF Energy, ugyanott; a Wikipedia 543 °C-ot ír |
| A nyomottvizes reaktor vize | kb. 325 °C | Wikipedia, ugyanott; a gőze (293 °C) az EPR közölt adata, lásd az E23 szakaszt |
| Keringő gáz | kb. 3,9 t/s | 1623 MW / (1,15 kJ/(kg·K) · 362 K); a fajhő feltevés |
| Saját fogyasztás | 77 MW | bruttó mínusz nettó |
| Meddig termelnek | 2030 márciusáig | [World Nuclear News, 2026. július](https://wnn.world-nuclear.org/articles/further-life-extension-of-two-uk-nuclear-power-stations) (Heysham 1, Hartlepool) és [2024. december](https://wnn.world-nuclear.org/articles/life-extensions-announced-for-four-uk-plants) (Heysham 2, Torness) |
| A grafit öregedése | leírás, szám nélkül | [ONR](https://www.onr.org.uk/our-work/what-we-regulate/operational-power-stations/current-issues/graphite-core-ageing) |

Az erőműlistában: `gb-torness`, `gb-heysham-b1` (Heysham 2), `gb-hartlepool-a1`, `gb-heysham-a1` (Heysham 1). A Sizewell B nyomottvizes, ezért az atomerőmű lapjára mutat. A közölt adatokat keresési kivonatból olvastuk (2026. december 27.). Az ATOMICA a gőzre 498 °C-ot ír; a lap az üzemeltető adatát használja.

## Hálózatkövető és hálózatképző inverter (E28q)

A modul az `assets/gftour-inv.js` (végigvezetett rajz) és az `assets/gfiso-inv.js` (térhatású rajz). Angolul: grid-following és grid-forming inverter. Csúszka: a hálózat ereje az inverter teljesítményéhez mérve (rövidzárási viszonyszám), 0–10. Ellenőrzés: `tests/test_gfinv_tour.js`.

| Adat | Érték | Eredet és levezetés |
|---|---|---|
| Erős és gyenge hálózat | 3 fölött erős, 2 és 3 között gyenge, 2 alatt nagyon gyenge | IEEE Std 1204-1997, [MedPower 2024](https://eprints.soton.ac.uk/495949/1/MedPower2024_full_paper_2576.pdf) idézi |
| A követő modellje | áramforrás, teljes terhelés, meddő betáplálás nélkül: 1 = u² + (i/s)², u·i = 1 | számolva; 2 alatt nincs megoldás, 2-nél 71 %, 3-nál 93 %, 8-nál 99 % a feszültség |
| A követő lekapcsolása | 90 % alatt | feltevés; a valóságban beállítás kérdése, és meddő betáplálással tovább bírja. A [CIGRE](https://cse.cigre.org/cse-n037/grid-forming-and-grid-following-inverters-a-dynamic-performance-evaluation-using-rms-emt-and-small-signal-analysis) szerint a jól behangolt követő sokszor hasonlóan teljesít |
| A hálózatképző modellje | feszültségforrás: p = s·sin δ, legfeljebb 45 fokig | feltevés; 1-nél 71 %, 2-től 100 % |
| A környék fogyasztása | az inverter teljesítményének 30 %-a | feltevés |
| Ütemugrás | a rajzon 40 fok = 2,2 ezredmásodperc | számolva: 50 hertznél egy fok 55,6 milliomod másodperc; a hullámok szemléltetések |
| A hálózatképző válasza | 5 ezredmásodpercen belül | [NESO, GC0137](https://www.neso.energy/document/289921/download); a meghatározást azóta pontosították |
| Gyors akkumulátoros szabályozás | legfeljebb 1 másodperc | [NESO, Dynamic Containment](https://www.neso.energy/industry-information/balancing-services/frequency-response-services/dynamic-services-dcdmdr) |
| Elsődleges tartalék (FCR) | teljesen 30 másodperc alatt | [2017/1485 EU-rendelet](https://eur-lex.europa.eu/eli/reg/2017/1485/oj) |
| Zárlati áram | forgó gép kb. 6-szoros, inverter 1,2–1,5-szeres | [NREL](https://www.nrel.gov/grid/protection), [SEL](https://selinc.com/api/download/141972/?lang=en) |
| Írország | egyszerre legfeljebb 75 % forgó gép nélkül; cél 95 % 2030-ra | [EirGrid, 2025–2035](https://cms.eirgrid.ie/sites/default/files/publications/EirGrid-SONI-Operational-Policy-Roadmap-2025-2035.pdf) és [2023-as terv](https://cms.eirgrid.ie/sites/default/files/2023-07/Shaping-Our-Electricity-Future-Roadmap_Version-1.1.pdf) |
| Blackhillock, Skócia | 200 MW, 2025 | [EDF](https://www.edfenergy.com/large-business/talk-power/blogs/zenobe_blackhillock) |
| Hornsdale és Dalrymple, Ausztrália | 150 MW (2022) és 30 MW (2018) | [ESIG](https://www.esig.energy/australian-landscape-of-grid-forming-batteries/) |
| Bordesholm, Németország | 10 MW, 2019; egy óráig a hálózatról leválasztva | [SMA](https://www.sma.de/en/large-scale/grid-forming-solutions), [Energy Storage News](https://www.energy-storage.news/german-town-disconnects-from-grid-goes-100-renewable-for-an-hour/) |
| Uniós szabály (NC RfG 2.0) | a bizottsági tervezet véleményezése 2026. augusztus 25-én zárult; az elfogadásáról nem találtunk forrást | [BDEW](https://www.bdew.de/media/documents/2026-08-25_BDEW-on-RfG2.0_and_ITC-Reg.pdf); az 1 MW-os határ [sajtóhír](https://www.pv-magazine.com/2025/11/12/europe-to-require-grid-forming-capability-for-new-storage-above-1-mw), a lap nem írja |
| Magyarország | 30 kVA-es kísérleti tároló terepi próbája | [Taczi és társai, 2026](https://real.mtak.hu/246506/) |

A 2025. áprilisi spanyol és portugál áramszünetet a lap nem említi: a záró jelentésről olvasott összefoglalók nem kötik a hálózatképző inverterhez. A közölt adatokat keresési kivonatból olvastuk (2026. december 27.).

## Úszó naperőmű és agrár-napelem (E28p)

A modul az `assets/gftour-dual.js` (végigvezetett rajz) és az `assets/gfiso-dual.js` (térhatású rajz). Csúszka: a lefedettség, a terület hány százaléka fölött van napelem. Ellenőrzés: `tests/test_gfdual_tour.js`.

| Adat | Érték | Eredet és levezetés |
|---|---|---|
| Napelem teljesítménye | 210 W/m² | feltevés: 21 %-os modul |
| Éves termelés | 1200 kWh kilowattonként | feltevés: magyarországi, kerekített érték |
| Termelés egy hektáron | 35 %-os lefedettségnél 0,7 MW, évi kb. 900 MWh | számolva a fentiekből |
| Szokásos naperőmű lefedettsége | 45 % (kb. 0,95 MW hektáronként) | feltevés, ehhez mérjük a villamos energiát |
| Termés | teljes lefedettségnél 55 %-kal kevesebb, arányosan | egyszerű becslés, az átlagos 2017-es évhez igazítva (18–19 % veszteség: [Hohenheimi Egyetem](https://uni-hohenheim.de/uploads/tx_newspmfe/pm_17-10_Agrophotovoltaik_-_Ernte_English_2017-11-27_status_10.pdf)) |
| Területhaszon, számolva | 81 + 78 = 159 % (35 %-os lefedettség) | saját számítás |
| Területhaszon, mérve | 160 % (2017), 186 % (2018, a burgonyával) | [Fraunhofer ISE](https://www.ise.fraunhofer.de/en/press-media/press-releases/2019/agrophotovoltaics-hight-harvesting-yield-in-hot-summer-of-2018.html); 194 kW, kb. harmad hektár, 5 m szabad magasság |
| Legkisebb termés | az összehasonlító termés 66 %-a | DIN SPEC 91434, [Rödl összefoglalója](https://roedl.com/insights/renewable-energy/2024/july/solar-package-1-agri-pv) |
| Párolgás | évi 90 cm, azaz 9000 m³ hektáronként | kerekített, magyarországi nagyságrend; sajtóforrásból a Balatonra |
| Megmaradó víz | 35 %-os lefedettségnél 2200 m³ hektáronként | feltevés: a takart részen 70 %-kal kisebb a párolgás; nem mért adat |
| Hűtés | 5–10 % többlet egy forrás szerint | [IFC](https://www.ifc.org:443/content/dam/ifc/doc/mgrt/ifc-energynotes-floatingsolar-web.pdf); a mérések eltérnek, ezért a lap nem ír számot |
| Elméleti lehetőség | évi 9434 TWh, 114 555 tározó 30 %-os lefedésével, tározónként legfeljebb 30 km² | [Nature Sustainability](https://www.nature.com/articles/s41893-023-01089-6) |
| A világ igénye | 31 779 TWh (2025), ennek 30 %-a a fenti | [Ember](https://ember-energy.org/latest-insights/global-electricity-review-2026/2025-in-review/) |
| Perthes, Franciaország | 74,3 MW úszó naperőmű, 2025 (a lapon 74) | [PV Tech](https://www.pv-tech.org/q-energy-powers-europes-largest-74-3mw-floating-pv-plant-in-france/); ebből 2 MW a parton áll |
| Tützpatz, Németország | 76 MW agrár-napelem, 2025 | [Vattenfall](https://group.vattenfall.com/press-and-media/newsroom/2024/farming-and-solar-energy-a-win-win-solution/) |
| Obourg, Belgium | 31 MW úszó, 2026 | [PV Tech](https://www.pv-tech.org/totalenergies-holcim-energise-31mw-belgian-floating-solar-plant/) |
| Alqueva, Portugália | 5 MW úszó kb. 4 hektáron, évi 7,5 GWh, szivattyús tározón | [EDP](https://www.edp.com/en/innovation/floating-pv-technology-portugal) |
| Magyarország | nagyobb ilyen telepről nem találtunk adatot | keresés, 2026. december |

A nappali–esti görbe szemléltetés, nem mérés. A közölt adatokat keresési kivonatból olvastuk (2026. december 27.).

## Szén-dioxid-leválasztás és -tárolás, CCS (E28o) – fejlesztés alatt

A modul az `assets/gftour-ccs.js` (végigvezetett rajz) és az `assets/gfiso-ccs.js` (térhatású rajz). Csúszka: a leválasztott hányad; nullánál a leválasztó áll. Ellenőrzés: `tests/test_gfccs_tour.js`. A kártya, a számok, a bevezető és a rajz alatti sor is kimondja, hogy a technológia fejlesztés alatt áll.

| Adat | Érték | Eredet és levezetés |
|---|---|---|
| Példaerőmű | 800 MW, 58 % hatásfok leválasztás nélkül | feltevés, korszerű kombinált ciklusú blokk |
| Földgáz CO₂-tartalma | 0,202 t/MWh hő | IPCC-alapérték: 56,1 kg/GJ |
| Kibocsátás leválasztás nélkül | 279 t óránként, 348 kg/MWh (a lapon 350) | 800 / 0,58 · 0,202 |
| Hatásfokromlás | 8 pont 90 %-os leválasztásnál, 58-ról 50 %-ra | [Manzolini és társai](https://re.public.polimi.it/retrieve/e0c31c0e-7d49-4599-e053-1705fe0aef77/Thermodynamic%20assessment%20of%20amine%20based%20CO2%20capture%20technologies_11311-834127_Manzolini.pdf): 7,6–8,4 pont; [Utrechti Egyetem](https://dspace.library.uu.nl/bitstream/handle/1874/27086/nws-e-2007-119.pdf?sequence=1): kb. 8 |
| Teljesítmény 90 %-nál | 690 MW; 87 MW a gőz, 23 MW a sűrítő | a romlást a leválasztott tonnával arányosnak vettük (0,44 MWh/t); sűrítés 93 kWh/t: [SINTEF](https://www.sintef.no/globalassets/project/recap/recap-deliverable-d4-appendix-a.pdf) |
| Több gáz | kb. 16 % ugyanannyi villamos energiához | 800 / 690 |
| Kibocsátás 90 %-nál | 40 kg/MWh | 27,9 t / 690 MW; csak a kémény, a gáz útja (metán) nélkül |
| Szénerőmű összevetésnek | 850 kg/MWh | 94,6 kg/GJ (IPCC, feketeszén), 40 % hatásfok |
| Leválasztott mennyiség | 251 t óránként, kb. 6000 t naponta, évi 1,5 millió t | évi 6000 üzemóra feltevés |
| Sűrűség | 1,9 és kb. 750 kg/m³, négyszázszoros különbség | anyagjellemzők 15 °C-on légköri nyomáson, illetve 110 bar és kb. 35 °C mellett, kerekítve |
| Northern Lights tároló, Norvégia | évi 1,5 millió t, 2600 m a tengerfenék alatt, 2025 augusztusa óta | [Equinor](https://www.equinor.com/news/20250825-first-CO2-volumes-stored-at-northern-lights) |
| Boundary Dam szénerőmű, Kanada | 2014 óta; 2025-ben 721 239 t (0,72 millió) | [SaskPower](https://saskpower.com/about-us/our-company/blog/2026/bd3-status-update-q4-2025) |
| Brevik cementgyár, Norvégia | 2025 júniusa óta; terv szerint évi 0,4 millió t, a gyár kibocsátásának fele | [Heidelberg Materials](https://www.heidelbergmaterials.com/en/node/522849) |
| Teesside gázerőmű, Anglia | épül; 742 MW, évi legfeljebb 2 millió t, indulás 2028 | [Net Zero Teesside](https://www.netzeroteesside.co.uk/), [GE Vernova](https://www.gevernova.com/gas-power/resources/case-studies/nzt-power) |
| A világ leválasztói | 113 telep, évi 68 millió t kapacitás (2026. július) | [Global CCS Institute](https://www.globalccsinstitute.com/global-status-of-ccs/); a kapacitás nem a ténylegesen leválasztott mennyiség |
| A világ kibocsátása | 38,1 milliárd t fosszilis CO₂, 2025 | [Carbon Brief](https://www.carbonbrief.org/analysis-fossil-fuel-co2-emissions-to-set-new-record-in-2025-as-land-sink-recovers/); 68 / 38 100 = 0,2 % |
| Magyarország | 2023-ig senki sem kért engedélyt; 12 lehetséges hely | [az Európai Bizottság országjelentése](https://ec.europa.eu/assets/clima/ccs/2023/policy_ccs_country_report_2023_hungary_en.pdf) |

A közölt adatokat keresési kivonatból olvastuk (2026. december 27.).

## Kis moduláris reaktor, SMR (E28n) – tervezett típus

A modul az `assets/gftour-smr.js` (végigvezetett rajz) és az `assets/gfiso-smr.js` (térhatású rajz). Csúszka: a teljesítmény; nullánál a reaktor áll, és a medence hűti. Ellenőrzés: `tests/test_gfsmr_tour.js`. A kártya, a számok és a bevezető is kimondja, hogy ez tervezett típus.

| Adat | Érték | Eredet és levezetés |
|---|---|---|
| Példa | BWRX–300: 300 MW villamos, 870 MW hő; természetes keringés; leállás után 7 nap hűtés külső energia nélkül | [GE Vernova](https://www.gevernova.com/nuclear/resources/article/bwrx-300-smr-proven-technology-for-reliable-power) |
| Darlington, Kanada | épül; négy blokkra 20,9 milliárd kanadai dollár, ebből az első 6,1, a közös létesítmények 1,6 milliárd | [World Nuclear News](https://www.world-nuclear-news.org/articles/what-is-the-budget-for-canadas-first-smr-project); a lap 7,7 milliárdot ír az elsőre, és (20,9 − 7,7) / 3 = 4,4 milliárdot a következőkre |
| Csúszás | az első blokk drágább lesz és később készül el, az új érték nem ismert (2026 ősze) | [World Nuclear News](https://www.world-nuclear-news.org/articles/opg-to-revise-timeline-and-cost-of-first-smr-unit) |
| Európai tervek | Wylfa (fejlesztési szerződés, 2026), Temelín (előkészítő szerződés, 2026), Włocławek (elvi döntés, együttműködési szerződés, 2026) | [ANS, Wylfa](https://www.ans.org/news/2026-04-15/article-7937/rollsroyce-gben-contract-kickstarts-uks-smr-plans-for-wylfa-site/), [ANS, Temelín](https://www.ans.org/news/2026-04-27/article-7984/rollsroyceez-smr-project-at-temeln-moves-forward/), [WNN, Włocławek](https://wnn.world-nuclear.org/articles/osge-signs-agreement-with-wloclawek-for-smr-plant); a brit és a cseh terv másik típus (Rolls-Royce SMR, 470 MW) |
| Magyarország | szándéknyilatkozat legfeljebb tíz blokk előkészítéséről, 2025 | [World Nuclear News](https://world-nuclear-news.org/articles/hungary-looking-at-deployment-of-us-small-modular-reactors) |
| Működő kis reaktorok | két erőmű: Oroszország (úszó, 2020) és Kína (2023) | [Stanford](https://understand-energy.stanford.edu/news/understand-small-modular-reactors); a kínai Linglong One indulásáról a források eltérnek |
| Maradékhő | 6 % a leálláskor, 1 % egy óra, 0,44 % (3,9 MW) egy nap, 0,24 % (2,1 MW) hét nap múlva | Way–Wigner-képlet: 0,0622 · (t^−0,2 − (t + T)^−0,2), T = 1 év |
| Elforrt víz | kb. 700 m³ hét nap alatt | a képlet összege 870 MW-tal / (0,31 + 2,26 MJ/kg); saját számítás, nem gyártói adat |
| Keringés | a hő köbgyökével nő | egyszerű becslés |
| Évi termelés | 2,4 TWh | 300 MW · 8760 óra · 90 % (feltevés); a magyar fogyasztás kb. 47 TWh, kerekítve |
| Összevetés | egy paksi blokk 500 MW, egy EPR 1600 MW | kerekített, közölt értékek |

A közölt adatokat keresési kivonatból olvastuk (2026. december 27.).

## Folyadékáramos akkumulátor (E28m)

A modul az `assets/gftour-flow.js` (végigvezetett rajz) és az `assets/gfiso-flow.js` (térhatású rajz). Csúszka: a töltöttség. Ellenőrzés: `tests/test_gfflow_tour.js`.

| Adat | Érték | Eredet és levezetés |
|---|---|---|
| Pfinztal | 2 MW, 20 MWh, egy 2 MW-os szélturbinával közös egyenáramú körön; próbaüzem 2025 júniusától | [Fraunhofer ICT](https://www.ict.fraunhofer.de/en/press_releases/2025/large-scale-battery-introduced-into-the-power-grid-on-demand.html) |
| Jimusaer, Kína | 200 MW, 1000 MWh, egy 1 GW-os naperőmű mellett; 2025. december 31-én jelentették be az indulását | [pv magazine](https://www.pv-magazine.com/2026/01/07/china-connects-worlds-largest-vanadium-flow-battery-project/) |
| Laufenburg, Svájc | terv: 1200 MW, 2100 MWh; 27 m mély gödör; indulás 2028 vagy 2029, a források eltérnek | [Energy-Storage.News](https://www.energy-storage.news/invinity-confirms-epc-contract-award-for-2-1gwh-landmark-flow-battery-in-switzerland/), [Swissinfo](https://www.swissinfo.ch/eng/climate-solutions/switzerland-builds-worlds-most-powerful-redox-flow-battery/91181119) |
| Energia egy literben | 25–35 Wh, lítiumionosnál 250 Wh vagy több | [Wevolver](https://www.wevolver.com/article/flow-battery-how-it-works-types-cost-and-lifespan); a Wikipedia 15–25 Wh-t ír, ezért a lap 25-tel számol |
| Hatásfok oda-vissza | 65–80 %, lítiumionosnál 80–95 % | Wevolver, illetve az [OSTI egyik összevetése](https://www.osti.gov/servlets/purl/1876722) |
| Egy cella | 1,25 V | [Wikipedia](https://en.wikipedia.org/wiki/Vanadium_redox_battery) |
| Élettartam | több mint 12 000–14 000 töltés | ugyanott; napi egy töltéssel 12 000 / 365 = 33 év |
| Folyadék | 800 m³ | 20 MWh / 25 Wh literenként; egy olimpiai medence 2500 m³ |
| Átfolyás | legalább 22 liter másodpercenként | 800 m³ / 10 óra; a szivattyúk ennél többet forgatnak |
| Cellák | 640 sorban | 800 V / 1,25 V; a 800 V feltevés |
| Időtartam szerinti ár | 4–8 óráig a lítiumionos olcsóbb | [Energy-Storage.News](https://www.energy-storage.news/flow-batteries-hold-potential-for-ldes-but-industry-shows-mixed-fortunes-so-far/); a lap számot nem ír róla |

A négy vanádiumállapot színe (lila, zöld, kék, sárga) általános kémiai ismeret; a köztes színek a rajzon egyszerű keverékek. A méretpanel három telepe kitalált példa. A közölt adatokat keresési kivonatból olvastuk (2026. december 27.).

## Hőtároló kőtorony (E28l)

A modul az `assets/gftour-heat.js` (végigvezetett rajz) és az `assets/gfiso-heat.js` (térhatású rajz). Csúszka: a tároló töltöttsége. Ellenőrzés: `tests/test_gfheat_tour.js`.

| Adat | Érték | Eredet és levezetés |
|---|---|---|
| Pornainen | 1 MW, 100 MWh hő, kb. 2000 t zúzott zsírkő, 13 m magas, 15 m széles; 2025 júniusában indult | [Energy-Storage.News](https://www.energy-storage.news/100mwh-sand-battery-goes-into-commercial-operation-in-finland/) |
| Meddig elég | közel egy hónap nyáron, közel egy hét télen | ugyanott; a lap 30, illetve 7 nappal számol |
| A helyi távhő kibocsátása | közel 70 %-kal kevesebb | ugyanott, tervezett érték |
| Kankaanpää | 4 m széles, 7 m magas, 100 t | [Vatajankoski](https://www.vatajankoski.fi/en/projects/sand-battery) |
| Legnagyobb hőmérséklet | 600 °C, Kankaanpää | [UNRIC](https://unric.org/en/sand-warms-up-the-finnish-polar-night/) |
| Vääksy | 2 MW, 250 MWh, 2027 nyarára ígérik | [Polar Night Energy, 2026. június](https://polarnightenergy.com/news/lahti-energias-sand-battery-construction-progresses-on-schedule/) |
| Varanto, Vantaa | 90 GWh, 1,1 millió m³, három barlang, 140 °C, 2030-ra ígérik | [Vantaan Energia](https://www.vantaanenergia.fi/en/about-us/projects/varanto-the-cavern-thermal-energy-storage/) és a cég 2025-ös éves jelentése |
| Sóolvadék | 1010 MWh, Andasol 1 | a naphőerőmű lapja |
| Átlagos fölmelegedés | 180 °C | 100 MWh / (2000 t · 1 kJ/kgK); a fajhő feltevés |
| Hő köbméterenként | kő 44 kWh, víz 45 kWh | 100 MWh / 2297 m³ (külső méret); víz: 970 kg/m³ · 4,19 · 40 °C (50 és 90 °C között, feltevés) |
| Felület a térfogathoz | a kis toronynál 3,1-szer annyi | (2/h + 4/d) hányadosa |
| Napi töltés | télen 14, nyáron 3 óra | 100 MWh / 7 nap, illetve 30 nap, 1 MW-os töltéssel; a töltőteljesítmény feltevés |
| Vissza villamos energiává | kb. 35 % | feltevés, kis gőzturbinával; ilyen kőtorony nem működik |
| Hőszivattyú | háromszoros | feltevés, nagyságrend |

A Pornainenre közölt oda-vissza hatásfokot nem találtunk, ezért a lap nem ír ilyet, és a hőveszteséget nem számolja. Az árgörbe elvi rajz. A közölt adatokat keresési kivonatból olvastuk (2026. december 27.).

## Lendkerekes tároló (E28k)

A modul az `assets/gftour-fly.js` (végigvezetett rajz) és az `assets/gfiso-fly.js` (térhatású rajz). Csúszka: a fordulatszám a legnagyobb százalékában. Ellenőrzés: `tests/test_gffly_tour.js`.

| Adat | Érték | Eredet és levezetés |
|---|---|---|
| A korong | 5000 kg, kb. 2,6 m, legföljebb kb. 1800 fordulat percenként | [ABB, az S4 Energy KINEXT gépe](https://new.abb.com/news/detail/93092/regenerative-drives-and-motors-unlock-the-power-of-flywheel-energy-storage-to-stabilize-europes-grids) |
| Teljesítmény | 1 MW | az S4 Energy szerint szükség esetén több mint 1 MW; hat gépre együtt viszont 3 MW-ot közölnek. A példa az egy gépre közölt értékkel számol |
| Hatásfok, élettartam | 92 % fölött, 20 év vagy 1 000 000 ciklus | az S4 Energy közlése, nem független mérés |
| Tárolt energia | 20,8 kWh | fél · J · ω²; J = fél · 5000 · 1,3² = 4225 kg·m² (feltevés: tömör, egyenletes korong), ω = 188,5 1/s |
| Peremsebesség | 882 km/h | π · 2,6 · 1800 / 60 = 245 m/s |
| Teljes teljesítmény ideje | 56 s | az energia háromnegyede 1 MW-on; feltevés: fél fordulatig ad teljes teljesítményt |
| Gyors, könnyű gép | 1150 kg, 16 000 fordulat percenként, 25 kWh, 100 kW | [Beacon Power, amerikai energiaügyi minisztérium](https://www.energy.gov/oe/articles/fact-sheet-beacon-power-20-mw-flywheel-frequency-regulation-plant-august-2013); a tömegben a motor is benne van |
| Nagy telep | 20 MW, kétszáz lendkerék, Hazle, Pennsylvania | ugyanott |
| Veszteség magára hagyva | két óra alatt 20–50 %, egyszerű csapágyakkal | [Wikipedia](https://en.wikipedia.org/wiki/Flywheel_energy_storage); mágneses csapágyra nem találtunk óránkénti értéket |
| Hat óra múlva | 51 %, illetve 13 % marad | 0,8³ és 0,5³ |
| Az almelói és a heerhugowaardi telep | a lendkerekes telepet nagyobb akkumulátorra építették át | [S4 Energy, Almelo](https://www.s4-energy.com/projects/almelo/) és [Heerhugowaard](https://www.s4-energy.com/projects/heerhugowaard/) |
| Háztartás fogyasztása | 8 kWh naponta | feltevés, nagyságrend |

A hálózat igényének gyors és lassú része elvi rajz, nem mért görbe. A közölt adatokat keresési kivonatból olvastuk (2026. december 27.).

## Folyékonylevegős tároló, LAES (E28j)

A modul az `assets/gftour-laes.js` (végigvezetett rajz) és az `assets/gfiso-laes.js` (térhatású rajz). Csúszka: egy példanap órája. Ellenőrzés: `tests/test_gflaes_tour.js`.

| Adat | Érték | Eredet és levezetés |
|---|---|---|
| Az első nagy telep | 50 MW, 300 MWh, 6 óra | [Highview Power, Carrington](https://www.businesswire.com/news/home/20250923277288/en/Highview-Power-Announces-Two-Long-Duration-Energy-Storage-Projects-Eligible-for-Support-Under-UK-Governments-Cap-and-Floor-Scheme) |
| Carrington állapota | épül, a tároló 2027-re várható | [CurrentCells, 2026. november](https://currentcells.com/article/highview-power-company-profile), a Highview Power közleményeire hivatkozva; üzembe helyezésről nem találtunk hírt |
| Bemutató telep | 5 MW, 15 MWh, Pilsworth, 2018 | [Power Magazine](https://www.powermag.com/grid-scale-liquid-air-energy-storage-plant-is-launched/) |
| Térfogat | 700 liter levegőből 1 liter folyadék (1 : 700) | [Highview Power, ismertető](https://www.highviewpower.com/wp-content/uploads/2020/04/HighviewPower-LiquidAirEnergyStorage-Brochure1.4.pdf) |
| Hőmérséklet | −196 °C | Highview Power, ugyanott |
| Oda-vissza hatásfok, nagy telep | 50–60 % | [Energies 2023, 16, 6216](https://doi.org/10.3390/en16176216); becslés, nagy telepen még nem mérték |
| Oda-vissza hatásfok, kis kísérleti berendezés | 25 % | [Physics Today](https://physicstoday.aip.org/news/liquid-air-used-for-electricity-generation) |
| A hő újrahasznosítása | közel megduplázza a hatásfokot | [Morgan és mások, Applied Energy 137](https://doi.org/10.1016/j.apenergy.2014.07.109) |
| Összehasonlítás | szivattyús tározó 75 %, hidrogénlánc 35 % | a katalógus másik két lapjának értéke |
| Felvett energia a példanapon | 545 MWh | 300 / 0,55 |
| A töltés hossza | kb. 11 óra | 545 MWh / 50 MW; a töltőteljesítmény feltevés |
| Egy kilogramm folyékony levegő | 0,112 kWh | feltevés: 70 bar, négy fokozat, 190 °C-os belépő levegő, 0,88 turbina-, 0,75 szivattyú- és 0,97 generátorhatásfok |
| Tárolt mennyiség | kb. 2700 t, 3180 m³, 16 m széles és magas tartály | 300 MWh / 0,112 kWh/kg; sűrűség: 1,2 kg/m³ · 700 |

Ellenőrzés: a számolt 94 kWh/m³ a folyékony levegőre közölt elvi felső határ (kb. 170 kWh/m³, Cambridge-i Egyetem) alatt marad, a töltés fajlagos energiaigénye pedig 0,20 kWh/kg. A közölt adatokat keresési kivonatból olvastuk (2026. december 27.).

## Fázistoló transzformátor (E28h)

A modul az `assets/gftour-pst.js` (végigvezetett rajz) és az `assets/gfiso-pst.js` (térhatású rajz). Csúszka: az elfordítás, 0–24°. Ellenőrzés: `tests/test_gfpst_tour.js`.

| Adat | Érték | Eredet és levezetés |
|---|---|---|
| Névleges teljesítmény | 1420 MVA, 410 kV | [Siemens Energy, a német TenneT nyolc készüléke](https://www.siemens-energy.com/global/en/offerings/references/phase-shifting-transformers-for-the-german-energy-transition.html) |
| Legnagyobb elfordítás | ±24° | ugyanott |
| Üzemi tömeg | 940 t | [Reinhausen, Würgau](https://reinhausen.com/impulses/affordable-energy-transition-and-co2-reduction/940-tons-of-power-regulation) |
| Késés | 24° = 1,3 ms | α / 360° · 20 ms (50 Hz) |
| A hozzáadott feszültség | 24°-nál 42 % | 2 · sin(α/2), a feszültség nagyságát nem változtató készülékre |
| Fokozatok Mikułowában | 65 | [szakcikk a mikułowai készülékek szabályozásáról](https://yadda.icm.edu.pl/baztech/element/bwmeta1.element.baztech-5d976a19-912f-406e-a6e1-997cb8bef8f2/c/f688db7f_Opala_Automatic_Adjustment_of_.pdf) |
| Hol állnak | Hradec 4, Röhrsdorf 2, Mikułowa 4, Vierraden 4 (ebből 2 a lap készültekor még terv) | [ENTSO-E technológiai adatlap](https://www.entsoe.eu/technopedia/techsheets/phase-shifting-transformers/) |
| Körforgás Lengyelországon és Csehországon át | leírás, szám nélkül | ugyanott és [Clean Energy Wire](https://www.cleanenergywire.org/factsheets/loop-flows-why-wind-power-northern-germany-putting-east-european-grids-under-pressure) |
| Példahálózat | 2400 MW, 100 és 250 km, 0,3 Ω/km, vezetékenként 1400 MW, a készülék reaktanciája 10 % | feltevések |

A megoszlás veszteség nélkül számolódik: P1 = U²/X1 · sin(θ − α), P2 = U²/X2 · sin θ, ahol X1-ben a készülék reaktanciája is benne van, és P1 + P2 = 2400 MW. Készülék nélkül a közvetlen útra 2400 · 75 / 105 = 1714 MW jutna; a készülékkel elfordítás nélkül 1548, 12°-nál 1288, 24°-nál 1041 MW. A közölt adatokat keresési kivonatból olvastuk (2026. december 27.). A teljesítménycsökkenés mért értékét a határokon nem találtuk meg, ezért a lap nem ír ilyet.

## Szinkronkompenzátor és STATCOM (E28g)

A modul az `assets/gftour-syn.js` (végigvezetett rajz) és az `assets/gfiso-syn.js` (térhatású rajz). Csúszka: a hálózat feszültsége, 95–105 %. Ellenőrzés: `tests/test_gfsyn_tour.js`.

| Adat | Érték | Eredet és levezetés |
|---|---|---|
| Forgási energia | 4000 MWs | [Siemens Energy, Moneypoint](https://www.siemens-energy.com/global/en/home/stories/irelands-great-grid-stabilizer.html); 4000 / 3600 = 1,1 MWh |
| A gép teljesítménye esésnél | 160 MW | P = 2·E·(df/dt)/f = 2 · 4000 · 1 / 50, másodpercenként 1 Hz esésnél (példa) |
| Fél hertz esés alatt leadott energia | 80 MWs, a készlet 2 %-a | E·(1 − (49,5/50)²) |
| STATCOM teljesítménye | ±300 Mvar | [Siemens-adatlap, Kusenhorst](https://assets.new.siemens.com/siemens/assets/api/uuid:906ca370-98f2-41ee-835e-4f0e677ae87a/Factsheet-STATCOM-Kusenhorst-EN.pdf) |
| A forgó gép teljesítménye | ±300 Mvar | feltevés, hogy a kettő összevethető legyen |
| Szabályozás | a teljes ±300 Mvar 3 % eltérésnél | feltevés; közte arányos. Telítésben a STATCOM teljesítménye a feszültséggel arányos |
| A készülék hulláma | U + x·q/U, x = 10 % | feltevés; a rajzon az eltérés ötszörös |
| Szabályozási idő | STATCOM 20–40 ms, forgó gép 1–3 s | [GE Vernova, 2026](https://www.gevernova.com/power-conversion/sites/default/files/2026-02/GEA35590_Power-Stability_WP_Hybrid-Synchronous-Condenser-Solutions_EN_20260216.pdf), gyártói adat |
| Zárlatkor | a STATCOM legfeljebb a névlegeset adja | [CIGRE-előadás, TU Graz](https://www.tugraz.at/fileadmin/user_upload/tugrazExternal/f560810f-089d-42d8-ae6d-8e82a8454ca9/files/lf/Session_B3/236_LF_Neumann_Robert.pdf) és [ABB](https://library.e.abb.com/public/a3c3e8b124244a7598aa1b450526784c/synchronous%20condensers%20webinar_9AKK108191_dec2020pdf.pdf) |
| Opladen | ±300 Mvar, hálózatképző; a zárlati teljesítmény 25 %-ánál is tartotta a feszültséget | [Hitachi Energy](https://www.hitachienergy.com/news-and-events/customer-stories/strengthening-system-stability-with-europe-s-first-grid-forming-transmission-statcom), gyártói közlés |

A közölt adatokat keresési kivonatból olvastuk (2026. december 27.). A moneypointi lendkerék tömegéről a források eltérnek (130 és 177 tonna), ezért a lap nem ír tömeget. Magyarországi példát nem találtunk, ezért a lap nem is említ.

## Hidrogénlánc (E28f)

A modul az `assets/gftour-h2.js` (végigvezetett rajz) és az `assets/gfiso-h2.js` (térhatású rajz). Csúszka: a fölösleges villamos teljesítmény, 0–100 MW. Ellenőrzés: `tests/test_gfh2_tour.js`. Példarendszer: Európában ilyen teljes lánc nagyban még nem működik, ezt a lap kimondja.

| Adat | Érték | Eredet és levezetés |
|---|---|---|
| Villamos energia egy kg hidrogénhez | 52 kWh | a koncepció 10. fejezete |
| Alsó fűtőérték | 33,33 kWh/kg | ugyanott |
| Elektrolizáló hatásfoka | 64 % | 33,33 / 52 |
| Gázturbinás (kombinált ciklusú) erőmű | 55 % | a koncepció feltevése |
| Körhatásfok | 35,3 % | 0,641 · 0,55, sűrítés és tárolás nélkül |
| Víz és oxigén | 8,9 és 7,9 kg egy kg hidrogénhez | 2 H₂O → 2 H₂ + O₂; moláris tömegek: 18,015, 2,016, 15,999 g/mol |
| Sókaverna készlete | több mint 1000 t, a példában 1000 t | [HySecure, 1. szakasz](https://assets.publishing.service.gov.uk/media/5e4ab9bee5274a6d34ddadc9/Phase_1_-_Inovyn_-_HySecure.pdf): több mint 300 000 m³; 1000 t · 33,33 = 33 GWh |
| Villamos energia egy teli kavernából | 18 GWh | 33,33 · 0,55 |
| Sűrítés | kb. 0,9 kWh/kg | számolva: állandó hőmérsékletű sűrítés 30-ról 170 barra 300 K-en, 65 %-os hatásfokkal (feltevés); a 170 bar az [etzeli kísérlet](https://www.energieforschung.de/en/home/news/salt-caverns-hydrogen-storage-facilities-h2cast) nyomása |
| Teesside | 1970 óta tárolnak hidrogént, három kavernában | [Catapult](https://es.catapult.org.uk/insight/hydrogen-salt-cavern-storage/) |
| Ludwigshafen | 54 MW, 72 köteg, 2025. augusztus óta | [CETO, JRC144106](https://table.media/assets/europe/20260116_europe_jrc144106_01.pdf). Egy piaci jelentés szerint a lingeni 100 MW-os üzem 2025 decemberében elindult; hivatalos forrás ezt nem erősítette meg, ezért a lap nem ír „legnagyobbat” |
| Próbaturbina | 12 MW, 100 % hidrogénnel is járt | HYFLEXPOWER, Saillat: [CORDIS](https://cordis.europa.eu/article/id/442831-advancing-the-hydrogen-way-to-renewable-electricity-supply), [Siemens Energy](https://www.siemens-energy.com/us/en/home/press-releases/hyflexpower-consortium-successfully-operates-a-gas-turbine-with-.html) |
| Összehasonlítás | szivattyús tározó 75 %, akkumulátor 91 % | Dán Energiaügynökség, lásd az akkumulátornál és a tározónál |

A közölt adatokat keresési kivonatból olvastuk (2026. december 27.). Nincs a rajzban: a víztisztítás és a hűtés fogyasztása, a kavernában maradó párnagáz és a szivárgás.

## Rövid adatlapok: egyéb gáztüzelés, olaj, olajpala (E28e)

Szövegük és számaik az `assets/gftech.js` `BRIEFS` listájában vannak, az Erőművek oldal katalógusa alatt látszanak. Ellenőrzés: `tests/test_gftech.js`, „rövid adatlapok”.

| Adat | Érték | Eredet és levezetés |
|---|---|---|
| Földgáz az unió termelésében | 16,9 % | Eurostat `nrg_bal_peh`, 2025: 486,6 / 2873,9 TWh, minden géptípus |
| Kohógáz és más ipari gáz | 22 TWh | ugyanott, „Manufactured gases” (C0350–0370): 22,1 TWh, ebből Németország 8,5 TWh; a kokszolói és a pala-gáz is benne van |
| Szén-dioxid | kohógáz 260, földgáz 56,1, olajpala 107, kőszén 94,6 kg/GJ | IPCC 2006, a [2018/2066 rendelet](https://legislation.gov.uk/eur/2018/2066/annex/VI/2020-12-31/data.xht) VI. melléklete |
| Fűtőérték | kohógáz 2,47, földgáz 48,0, olajpala 8,9, kőszén 25,8 MJ/kg | ugyanott; ebből a „huszadannyi” (48 / 2,47 = 19) és a „harmadannyi” (25,8 / 8,9 = 2,9) |
| A kohógáz szén-monoxid-tartalma | 21–28 % | [EMEP/EEA-kézikönyv](https://www.eea.europa.eu/publications/EMEPCORINAIR3/B323vs2.1.pdf) |
| Ciprus | 73 % olajból | Eurostat, 2025: 4293 / 5898 GWh |
| Olaj az unióban | 1,6 % | Eurostat, 2025: 44,6 / 2873,9 TWh |
| Olajos gépek hatásfoka | 30–42 % | [EAC, Dekelia](https://pilot.eac.com.cy/en/generation/power-plant-capacity/dhekelia-power-station/): gőzös egység kb. 30 %, dízelmotor kb. 42 % |
| Észtország | 18 % olajpalából | Eurostat, 2025: 1135 / 6144 GWh; 2023-ban 1970 / 5745 GWh = 34 %. A palaolaj-gyártás gáza külön tétel (803 GWh) |
| Az olajpala hamuja | 49,1 % | [Oil Shale, 2013](https://kirj.ee/public/oilshale_pdf/2013/issue_2S/Oil-2013-2S-294-304.pdf) |

Az Eurostat-számokat a hivatalos felületről töltöttük le, a többit keresési kivonatból olvastuk (2026. december 27.).

## Hulladékhasznosító mű (E28a)

A számítás az `assets/gftour-wte.js` `GFTour.wtePhysics` függvényében van, a független ellenőrzés a `tests/test_gfwte_tour.js`-ben. A csúszka a távhőigény: a tűz közben egyformán ég, mert a hulladék folyamatosan érkezik.

**Honnan olvastuk.** Az itt felsorolt forrásokat a munkagép hálózata nem engedte megnyitni, ezért az adatok a keresőben látható kivonatokból valók (2026. december 26.). Ahol a kivonatok eltértek, az eltérést leírjuk.

| Adat | Érték | Eredet |
|---|---|---|
| Kazánok | 4 db, egyenként 15 t/h | a [budapesti mű éves jelentése](https://kormanyhivatalok.hu/system/files/dokumentum/pest/2025-04/mohu_hhm_hulladekegeto-jelentes_2024.pdf) |
| Fűtőérték | 9,8 MJ/kg | európai átlag, [CEWEP](https://www.cewep.eu/wp-content/uploads/2017/11/372_LCA_Jan_Manders.pdf) |
| Friss gőz | 45 bar, 400 °C | a korrózió miatti szokásos határ, [DTU](https://backend.orbit.dtu.dk/ws/files/5150732/Final%20resume%20report.pdf); Budapesten 40 bar, 405 °C |
| A kazán hatásfoka | 82 % | feltevés |
| Nettó villamos hatásfok távhő nélkül | 22 % | a [KU Leuven](https://lirias.kuleuven.be/retrieve/529212) 22–28 %-os sávjának alja |
| Önfogyasztás | 0,1 MWh/t | az uniós útmutató (BREF, 2006) 0,062–0,257 MWh/t sávjából |
| Legnagyobb távhő | 80 MW | feltevés; a gőz 74 %-a kell hozzá |
| A távhő villamos „ára” | 0,18 MW / MW | számolt, lásd lent |
| Salak | 21 % | budapesti közlés; más cikkek 20–25 %-ot, a nemzetközi források 15–25 %-ot írnak |
| Szűrőmaradék | 50 kg/t | az uniós útmutató 40–65 kg/t sávjából, félszáraz tisztításra |
| Szén-dioxid | 1 t/t, ebből 63 % növényi eredetű | a tömeg feltevés (27 % széntartalom), a növényi rész a CEWEP európai átlaga |

**Levezetés.**
- A tűz hője: 60 t/h · 9,8 MJ/kg / 3,6 = 163,3 MW. A gőznek ebből 133,9 MW jut.
- Gőz: 3205 kJ/kg (45 bar, 400 °C) mínusz 546 kJ/kg (130 °C-os tápvíz) = 2659 kJ/kg, vagyis 181 t/h. Ez 3 tonna gőz egy tonna hulladékra; Budapesten 40/15 = 2,7, kisebb fűtőértékkel.
- A távhő ára: a 2,5 bar-on kivett gőz a kondenzátorig még kb. 390 kJ/kg munkát adna, a hőcserélőben viszont 2140 kJ/kg hőt ad le. A hányados 0,18. A teszt ezt gőztáblázati értékekből külön számolja ki.
- Távhő nélkül 35,9 MW jut a hálózatra, legnagyobb távhőnél 21,5 MW és 80 MW hő: a hasznosítás 22-ről 62 %-ra nő.
- Fosszilis szén-dioxid: 60 t/h · 0,37 = 22,2 t/h, tonnánként 370 kg. A közölt sáv 260–780 kg/t. Egy hasznos MWh-ra 618, illetve 219 kg. A hasznos energia itt a villamos energia és a hő egyszerű összege; a lap ezt kiírja.

**Amit egyszerűsítettünk.** Egy kazánt rajzolunk a négy helyett. A salakból kivont vas mennyiségére nem találtunk közölt adatot, ezért a lap nem ír számot. A budapesti mű hűtésének módját sem tudjuk, a rajzon ezért csak „hűtés” áll.

**Hol van Európában?** A `plants-eu.json` hét, legalább 100 MW-os tétele.
- Az angliai Edmonton Ecopark kikerült a listából: a 125 MW-ból [55 MW működik](https://www.gem.wiki/Edmonton_Ecopark_power_station), a többi épül.
- A szintén angliai Riverside 126 MW-ja helyes: a második blokk [2026 decemberében](https://waste-management-world.com/waste-to-energy/kanadevia-inova-hands-over-riverside-2-waste-to-energy-plant-to-cory-group/) átadva.
- A stuttgarti telepen földgázt is égetnek; a hulladékos rész külön teljesítménye nyitott pont.

**Mennyit termel most?** Az ENTSO-E biomassza-, biogáz- és hulladékcsoportja együtt, mert a gyűjtés egy értékként tárolja őket.

## Szén- és lignitblokk (E21)

A számítás az `assets/gftour-coal.js` `GFTour.coalPhysics` függvényében van, a független ellenőrzés a `tests/test_gfcoal_tour.js`-ben.

| Adat | Kőszén (RDK 8 mintájára) | Lignit (Neurath F/G mintájára) |
|---|---|---|
| Bruttó / nettó teljesítmény | 912 MW közölt / 850 MW kerekítve | 1100 MW közölt / 1050 MW kerekítve |
| Nettó hatásfok teljes terhelésen | 46 % közölt | 43 % közölt |
| Friss gőz, újrahevítés | 275 bar, 600 °C; 620 °C közölt | 272 bar, 600 °C; 605 °C közölt |
| Fűtőérték | 27,3 MJ/kg | 8,85 MJ/kg |
| Víztartalom | 8 % (nem írjuk ki) | 55 % (példaérték; a lausitzi lignité 57 %) |
| Kéntartalom | 1 % (példaérték) | 0,5 % (példaérték) |
| Füstgázzal távozó hő | 6 % (feltevés) | 10 % (feltevés) |
| Legkisebb terhelés | 25 % (feltevés) | 40 % (feltevés) |
| Hidegindítás | kb. 6 óra | kb. 9 óra |

**Levezetés.**
- Tüzelőhő: a teljes terhelés igénye szorozva (0,06 + 0,94 · terhelés) értékkel. A 6 % állandó rész feltevés; ebből 50 %-os terhelésen 43,4, illetve 40,6 % hatásfok adódik.
- Kőszén teljes terhelésen: 850 / 0,46 = 1848 MW; 1848 / 27,3 = 67,7 kg/s, vagyis 244 t/h. Lignit: 1050 / 0,43 = 2442 MW, 993 t/h, ebből 546 t víz.
- Szén-dioxid: 94,3 és 113,1 kg/GJ (UBA) alapján 627 és 994 t/h, vagyis 738 és 947 kg/MWh. Visszaszámolva a kőszén 70, a nedves lignit 27 tömegszázaléka szén; ez megfelel az ismert összetételnek, a teszt ezt is nézi.
- Az összehasonlító gázerőmű 59 %-os, kombinált ciklusú, 56,1 kg/GJ tényezővel: 342 kg/MWh.
- Ezek a kémény adatai. A lapok más részén a szén 820 g/kWh-s értéke szerepel: az IPCC AR5 életciklus-középértéke, amelyben a bányászat és a szállítás is benne van, ezért a kettő nem egyezik.
- Kén-dioxid: a kén tömegének kétszerese, 97 %-os leválasztással (a dán technológiai adatlap értéke).
- A hűtővízzel távozó hő a mérleg maradéka: 45 % mindkét blokknál.

**Amit egyszerűsítettünk.** A neurathi blokkok füstgáza a valóságban a hűtőtoronyban távozhat; a rajzon mindkét változatnak kéménye van. Részterhelésen a gőz nyomása is csökken, ezért a lap a gőzadatokat teljes terhelésre írja ki.

**Hol van Európában?** A `plants-eu.json` 71 kőszén- és 52 lignittüzelésű, legalább 100 MW-os erőműve, és a Mátrai Erőmű a magyar listából. A tartalékban állók is benne vannak, külön jelöléssel.

**Mennyit termel most?** Az ENTSO-E négy csoportja együtt: kőszén, lignit, tőzeg, olajpala. A gyűjtés egy értékként tárolja őket.

**Források** (a keresőben olvasható kivonatuk alapján, 2026. december 26.):
RDK 8: [EnBW](https://www.enbw.com/media/konzern/docs/energieerzeugung/broschuere-rheinhafen-dampfkraftwerk-karlsruhe.pdf), [Power Magazine](https://www.powermag.com/the-world-class-coal-power-efficiency-of-rheinhafen-dampfkraftwerk-block-8/);
Neurath F és G: [RWE](https://www.rwe.com/en/the-group/countries-and-locations/neurath-power-plant/), [NS Energy](https://www.nsenergybusiness.com/features/featureneurath-f-and-g-set-new-benchmarks/), 500 MW változás 15 perc alatt: [IEEE Spectrum](https://spectrum.ieee.org/quicker-coal-power), [Modern Power Systems](https://www.modernpowersystems.com/news/neurath-f-g-lignite-units-inaugurated-with-a-special-demonstration-of-speed/);
szén-dioxid-tényezők: [UBA, 2024. december](https://umweltbundesamt.de/sites/default/files/medien/3630/bilder/dateien/7_tab_emissionsfaktoren_2024-12-17_1.pdf);
fűtőértékek: [Dr. Web, Braunkohle](https://www.drweb.de/braunkohle/); hidegindítás: [arXiv 1502.00120](https://arxiv.org/abs/1502.00120).

## Nyílt ciklusú gázturbina (E21a)

A számítás az `assets/gftour-ocgt.js` `GFTour.ocgtPhysics` függvényében van, a független ellenőrzés a `tests/test_gfocgt_tour.js`-ben.

| Adat | Ipari gép (a litéri PG 9171 E mintájára) | Hajtóműből készült gép (LM2500XPRESS mintájára, Biblis) |
|---|---|---|
| Teljesítmény | 120 MW közölt (engedély) | 34 MW közölt |
| Hatásfok | 33,8 %: a géptípus közölt 10 650 kJ/kWh hőfogyasztásából | 39,5 % közölt, legfeljebb |
| Teljes terhelésig | 12,5 perc: a sajószögedi erőmű közölt adata, a szakaszok hossza feltevés | 5 perc: a gyártó közlése hideg gépre, a szakaszok hossza feltevés |
| Nyomásviszony | 12,6 (jellemző érték) | 23 (jellemző érték) |
| Levegő | 400 kg/s (kerekített példaérték) | 92 kg/s (kerekített példaérték) |
| Kompresszor hatásfoka | 90 % politropikus (feltevés) | 90 % politropikus (feltevés) |
| Egyéb veszteség | a tüzelőhő 2 %-a (feltevés) | a tüzelőhő 2 %-a (feltevés) |

**Levezetés.**
- Tüzelőhő: 120 / 0,338 = 355 MW, illetve 34 / 0,395 = 86 MW. 50 MJ/kg fűtőértékkel ez 7,1, illetve 1,7 kg földgáz másodpercenként. Terhelés nélkül, teljes fordulaton a gép a teljes tüzelő negyedét fogyasztja (feltevés).
- Sűrítés: 288 K · 12,6^(0,2857 / 0,9) = 644 K, vagyis 371 °C; ehhez 400 kg/s · 1,01 kJ/kgK · 356 K = 144 MW kell. A második gépnél 506 °C és 46 MW.
- A turbina a kompresszor és a generátor teljesítményének összegét adja: 264, illetve 80 MW.
- Távozó hő: 355 − 120 − 7 = 228 MW, ettől a füstgáz 533 °C-os. A géptípus közölt értéke 540 °C körül van, a számított érték ezt közelíti.
- Szén-dioxid: 56,1 kg/GJ · 3,6 / 0,338 = 598 kg minden megawattórára; a kombinált ciklus 342 kg/MWh.
- Az év: 0,36 TWh / 1850 MW = 195 óra, vagyis 8,1 nap teljes terhelésen; 195 · 13 / 921 = 2,7 óra indításonként. A biblisi engedély évi 1500 órát enged, ez 62,5 nap.

**Amit egyszerűsítettünk.** A valóságban a hajtóműből készült gép kompresszorának fordulata nem 3000, és terheléssel változik; a rajz ezt nem írja ki. Az ipari gépek egy részét nem a generátor, hanem külön motor vagy dízelgép forgatja meg.

**Hol van Európában?** Az erőműlista (`plants-eu.json`) nem jelöli megbízhatóan, hogy egy gáz- vagy olajtüzelésű erőmű nyílt ciklusú gázturbina-e: a legtöbbet gőzturbinásnak írja. Ezért a térképen csak az a 24 erőmű van, amelyről külön forrás ezt mondja. A lap kimondja, hogy a térkép nem teljes. Nem vettük fel, mert nem tudtuk igazolni: Huutokoski, Olkiluoto, Lahall, Kimstad, Stallbacka, Ahrensfelde. Millbrook és Progress még nem üzemel.

| Erőmű | Azonosító | Forrás |
|---|---|---|
| Litér | `liter` | [kormányhivatali engedély, 2025](https://kormanyhivatalok.hu/system/files/dokumentum/veszprem/2025-12/7765-12-25_alairt.pdf), [2026](https://www.kormanyhivatalok.hu/system/files/dokumentum/veszprem/2026-08/5934-15-26_alairt.pdf) |
| Sajószöged | `sajoszoged` | [kormányhivatali engedély, 2025](https://kormanyhivatalok.hu/system/files/dokumentum/borsod-abauj-zemplen/2025-05/bo-32-03049-13-2025.pdf) |
| Lőrinci | `lorinci` | [egységes környezethasználati engedély, 2026](https://kormanyhivatalok.hu/system/files/dokumentum/heves/2026-03/kvo_00041-13_2026_mvm-balance_ekhe_modegyseges-szerk_alairt.pdf) |
| Biblis | `de-biblis` | [GE](https://www.ge.com/news/press-releases/rwes-300-mw-biblis-grid-stability-power-plant-powered-by-ges-aeroderivative), [RWE](https://www.rwe.com/en/the-group/countries-and-locations/biblis-gas-turbine-power-plant) |
| Leipheim | `de-leipheim` | [ZfK](https://www.zfk.de/energie/strom/netzstabilisierung-leag-gaskraftwerk-leipheim-geht-in-betrieb) |
| Hirwaun | `gb-hirwaun` | [Drax](https://www.drax.com/uk/what-we-do/hirwaun-power/) |
| Indian Queens | `gb-indian-queens` | [Triton Power](https://tritonpower.co.uk/indian-queens) |
| Cowes | `gb-cowes` | [RWE](https://uk.rwe.com/locations/ocgt-power-plants-and-gas-engine-power-plants) |
| Taylor's Lane | `gb-taylor-s-lane` | [Global Energy Monitor](https://www.gem.wiki/Taylor's_Lane_GT_power_station) |
| Castlelost | `ie-castlelost` | [az ír környezetvédelmi hivatal engedélye](https://epawebapp.epa.ie/licences/lic_eDMS/090151b280866415.pdf) |
| Cushaling (Edenderry) | `ie-cushaling` | [EirGrid](https://cms.eirgrid.ie/sites/default/files/publications/TSO-Connected-Non-Renewable-Generation%281%29.pdf) |
| Rhode, Tawnaghmore | `ie-rhode`, `ie-tawnaghmore` | [SSE](https://ssethermal.com/flexible-generation/operational/rhode), [SSE](https://ssethermal.com/flexible-generation/operational/tawnaghmore) |
| Vaires, Montereau, Vitry-Arrighi, Gennevilliers, Brennilis, Dirinon | `fr-vaires`, `fr-montereau`, `fr-vitry-arrighi`, `fr-gennevilliers`, `fr-brennilis`, `fr-dirinon` | [EDF, 2026: 13 gép, 6 telephely, 1850 MW](https://edf.fr/sites/groupe/files/2026-04/Dossier%20de%20presse%20CCG%20Bl%C3%A9nod%202026.pdf) |
| Forssa | `fi-forssa` | [Fingrid](https://fingrid.fi/en/electricity-market/reserves_and_balancing/reserve-power-plants) |
| Kellosaari | `fi-kellosaari` | [Helen](https://prod.helen.fi/en/company/energy/energy-production/power-plants/kellosaari-stand-by-power-plant) |
| Halmstad | `se-halmstad` | [Uniper](https://www.uniper.energy/sv/sverige/kraftverk-i-sverige/gasturbiner) |
| Brestanica | `si-brestanica` | [The Slovenia Times](https://sloveniatimes.com/25336/brestanica-thermal-plant-inaugurates-new-gas-fired-unit) |
| Larino | `it-larino` | [az olasz környezetvédelmi minisztérium](https://va.mite.gov.it/File/Documento/256913) |

**Mennyit termel most?** Az ENTSO-E tüzelő szerint összesít, a nyílt ciklusú gépekről nincs külön adat. A lap ezt kiírja, nullát nem mutat.

**További források** (minden itt felsorolt oldalt a keresőben olvasható kivonata alapján használtunk, 2026. december 26.; a gyártói és hatósági oldalak közvetlenül innen nem nyithatók meg):
az 5 perces indulás és a 39,5 %: [GE, Biblis](https://www.ge.com/news/press-releases/ge-debuts-worlds-first-lm2500xpress-power-plant-for-rwes-grid-stability-power-plant), [GE Vernova](https://www.gevernova.com/gas-power/resources/case-studies/rwe-generation/de);
40–125 MW és 42 %, a kombinált ciklus 59 %-a: a dán technológiai katalógus „04 Gas turb. simple cycle, L” lapja;
egy- és kéttengelyes gépek: [Texas A&M, Tutorial 7](https://turbolab.tamu.edu/wp-content/uploads/2018/08/Tutorial_7.pdf);
a földgáz szén-dioxid-tényezője: UBA, mint a szénnél.

## Tározós vízerőmű: Francis és Pelton (E22)

A számítás az `assets/gftour-hydrores.js` `GFTour.hydroresPhysics` függvényében van, a független ellenőrzés a `tests/test_gfhydrores.js`-ben. A csúszka a vízhozam a teljes érték százalékában.

| Adat | Francis (Svartisen mintájára) | Pelton (Bieudron mintájára) |
|---|---|---|
| teljesítmény | 350 MW ([SNL](https://snl.no/Svartisen_kraftverk), NTNU) | 423 MW, három gép ([Cleuson-Dixence füzet](https://grande-dixence.ch/files/CLEUSON_brochure_technique_A5_EN_BD.pdf)) |
| teljes esés | 585 m (Statkraft, SNL) | 1883 m |
| nettó esés | 543 m ([NTNU, H. Brekke: Hydraulic Turbines](https://www.ntnu.no/documents/381182060/1267681377/HYDRAULIC+TURBINES_Hermod+Brekke+-+2015.pdf/656e691a-f52f-4c0d-a6b1-eaf069c08ef5)) | 1869 m ([ABB Review 2/1998](https://library.e.abb.com/public/cb5623640cdeec6ac1256ec2004dc266/48-50.pdf)) |
| vízhozam | legfeljebb 70 m³/s ([Statkraft](https://explained.statkraft.com/about-statkraft/where-we-operate/norway/svartisen-hydropower-plant/)) | 25 m³/s gépenként (75 m³/s három gépnek), öt fúvóka |
| fordulat | 333 percenként (NTNU), ebből 9 póluspár | 428,6 percenként (ABB), ebből 7 póluspár |
| tározó | Storglomvatn, 3506 millió m³ ([lokalhistoriewiki](https://lokalhistoriewiki.no/wiki/Storglomvatnet)) | Lac des Dix, 400 millió m³ ([Grande Dixence](https://www.grande-dixence.ch/files/GD_Brochure_technique_A5_FR_BD.pdf)) |

Ezekből számolva:

- **Hatásfok teljes terhelésen:** P / (ρ·g·Q·H) = 93,9 %, illetve 92,3 %. A svartiseni vízhozam „legfeljebb” érték, ezért a Francis-szám közelítés.
- **Vízsugár:** v = √(2·g·H) = 191,5 m/s (689 km/h); az ABB ugyanezt közli. Sugaranként 5 m³/s, ebből 18 cm átmérő.
- **Pelton-kerék:** a kanál sebessége a sugár 0,47-szerese (feltevés, az elméleti legjobb érték 0,5), ebből 4,0 m átmérő.
- **Nyomás a cső alján:** 57,4 és 184,7 bar, álló vízre.
- **Egy kilowattóra vize:** 0,72 m³, illetve 0,21 m³. A 9 m esésű folyami példagépnél 45 m³.
- **A tó napjai:** 3506 millió m³ / 70 m³/s = 580 nap; 400 millió m³ / 25 m³/s = 185 nap, egy géppel, hozzáfolyás nélkül. A valóságban több gép és erőmű osztozik a vízen, a lap ezt kiírja.
- **Turbinaválasztás:** a fajlagos fordulat (n·√Q / H^0,75) 24,8, illetve sugaranként 3,4. Mindkettő a saját turbinafajtája szokásos sávjában van.

**Hatásfok részterhelésen:** a 10, 20 és 30 %-os pontok az athéni műszaki egyetem jegyzetéből valók (Francis 30 %-on 0,77; Pelton 0,78, 0,86 és 0,88; [NTUA](https://www.itia.ntua.gr/el/getfile/2050/7/documents/06_SmallHydroSupplementary.pdf)), kis vízerőművekre.
A többi pont kerekített feltevés, a végpont a fenti számított érték. A lap „jellemző görbék, nem egy gép mérése” megjegyzéssel mutatja. A legkisebb vízhozam (30 és 10 %) szintén példaérték.

**Sugárelterelő:** vészleálláskor az elterelő gyorsan félretolja a sugarat, a tű utána lassan zár, így nincs káros nyomáslökés ([Perućica-tanulmány](https://dlib.si/stream/URN:NBN:SI:doc-WH8YKD2M/e7eab2d0-6925-45b8-92f3-9b7fd07a0256/TEXT)). Zárási időt nem írunk, mert nincs rá forrásunk.

**Norvégia tározói:** 87 TWh, nagyjából 1100 tározó, Európa tározóinak kb. a fele ([Energifakta Norge](https://energifaktanorge.no/en/norsk-energiforsyning/kraftproduksjon/)).

**A térkép:** a lista „tározós” típusa, 293 erőmű. A lista nem mondja meg, melyikben milyen turbina van, ezért a lap sem.
Javítások a listában: a Dnyipro 2024 óta nem termel; a Vaskapu I. szerb fele átfolyós, mint a román; három hibás indulási év és három név. Indoklás és forrás: `plants-eu-fixes.json`.

A gyártói, üzemeltetői és egyetemi oldalakat keresőkivonatból olvastuk, nem az eredeti dokumentumból.

## Atomerőmű-család: EPR, forralóvizes, CANDU (E23)

A számítás az `assets/gftour-reactors.js` `GFTour.reactorPhysics` függvényében van, a független ellenőrzés a `tests/test_gfreactors.js`-ben. A csúszka a reaktor hője a teljes érték százalékában.

| Adat | EPR (Olkiluoto 3 mintájára) | Forralóvizes (Olkiluoto 1 mintájára) | Nehézvizes, CANDU 6 (Cernavodă 1 mintájára) |
|---|---|---|---|
| hő | 4300 MW ([TVO](https://www.tvo.fi/uploads/File/OL3perustiedot-ENG(1).pdf)) | 2500 MW ([TVO](https://www.tvo.fi/en/index/production/plantunits/ol1andol2/structureandtechnicaldata.html)) | 2064 MW, a gőznek átadott hő ([CANDU 6 összefoglaló](https://canteach.candu.org/content%20library/candu6_technicalsummary-s.pdf)) |
| nettó villamos teljesítmény | 1600 MW (TVO; a WNA 1575–1600 MW-ot ír) | 890 MW (TVO) | 650 MW ([WNA](https://world-nuclear.org/nuclear-reactor-database/details/Cernavoda-1)) |
| gőz | 2443 kg/s, 78 bar, 293 °C | 1260 kg/s, 67 bar, 283 °C | 1033 kg/s, 47 bar, 260 °C |
| reaktor nyomása | 155 bar, 296 → 329 °C, 23 135 kg/s | 70 bar | kb. 99 bar, a kilépő nehézvíz 310 °C ([nuceng.ca](https://www.nuceng.ca/canteach-rev2/library/19980102.pdf)) |
| fordulat | 1500 percenként | 3000 percenként; a Forsmark 3 1500 ([Vattenfall](https://group.vattenfall.com/se/siteassets/sverige/forsmark/produktion/forsmarks-reaktorer-i-siffror-2016.pdf)) | 1500 percenként ([nuceng.ca](https://ww.nuceng.ca/canteach-rev2/library/20054407.pdf)) |
| zóna | 241 kazetta | 500 kazetta, 121 kereszt alakú rúd | 380 csatorna, egyenként 12 köteg |
| kiégés | 45 MWnap/kg urán (TVO) | 45 MWnap/kg ([INIS](https://inis.iaea.org/records/02a5z-8h556)) | 7,5 MWnap/kg ([Essential CANDU](https://unene.ca/essentialcandu/pdf/TheEssentialCANDU-Vol1.pdf)) |

Ezekből számolva:

- **Hatásfok:** 1600 / 4300 = 37,2 %, 890 / 2500 = 35,6 %, 650 / 2064 = 31,5 %. A CANDU-nál a moderátorba jutó hő nincs benne a nevezőben; azzal együtt kb. 30 % lenne. A lap kiírja, hogy a gőznek átadott hőre számol.
- **Ellenőrzés gőztáblával:** a közölt gőzmennyiség, nyomás és tápvíz-hőmérséklet mindhárom gépnél 1 %-on belül a közölt hőt adja; a gőzhőmérséklet a telítési hőmérséklet (IAPWS-IF97).
- **Urán naponta:** hő / kiégés = 96, 56 és 286 kg. Évente ez kb. 32 tonna és 19 tonna; a TVO 32 és kb. 20 tonnát közöl. A CANDU-nál a moderátor hője is benne van: napi 15 köteg (18,7 kg urán kötegenként), a közölt érték 16–18.
- **Moderátor:** a gőznek átadott hőn felül kb. 4 %, azaz 83 MW ([Rouben-jegyzet](https://canteach.candu.org/Content%20Library/20031111.pdf)); kb. 70 °C, nincs nyomás alatt.
- **Maradékhő:** azonnal 6,5 %, egy óra múlva 1,5 %, egy nap múlva 0,4 %, egy hét múlva 0,2 % ([Decay heat](https://en.wikipedia.org/wiki/Decay_heat), [BASE](https://base.bund.de/shareddocs/glossareintraege/en/D/decay-heat.html)). Kerekített arányok; a Way–Wigner-képlettel nagyságrendben egyeznek.
  A paksi lap eddig 1 %-ot és 0,5 %-ot írt; most ugyanezeket az arányokat használja.

**Biztonság:** négy külön rendszer négy épületben, kettős fal ([TVO](https://www.tvo.fi/en/index/production/plantunits/ol3/safetyfeatures.html), [STUK](https://stuk.fi/documents/150192312/163596711/OL3_contruction_safety_assessment.pdf)); az olvadékcsapda 170 m² ([ASNR](https://recherche-expertise.asnr.fr/page/irsn-research-program-assessment-spreading-core-catchers)).
Forralóvizes: hat belső szivattyú, alulról mozgatott rudak, kondenzációs medence, nitrogénnel töltött védőtartály (TVO). CANDU: két független leállító rendszer, közönséges vizes szabályozó rekeszek, tetőtartály ([nuceng.ca](https://ww.nuceng.ca/canteach-rev2/library/19980105.pdf)).

**Késés:** Olkiluoto 3 építése 2005-ben kezdődött, 2009-re tervezték, 2023-ban kezdte a kereskedelmi üzemet ([Statista](https://www.statista.com/chart/36138/cost-overruns-and-construction-delays-of-epr-nuclear-reactors-in-europe/)); Flamanville 3 építése 2007-ben kezdődött, négy évet terveztek, és 2024. december 21-én kapcsolták először a hálózatra
([NEI](https://www.neimagazine.com/news/further-flamanville-delays-echo-problems-at-olkiluoto-3-10451582/), [WNN](https://wnn.world-nuclear.org/articles/delay-in-flamanville-3-attaining-full-power)). A blokkok mostani üzemállapotát a lap nem írja ki.

**A térkép:** a lista nem jelöli a reaktor típusát, ezért hét erőművet név szerint vettünk fel. Az összeg a teljes erőműé, más típusú blokkokkal együtt.

| Azonosító | Blokkok | Forrás |
|---|---|---|
| `fi-olkiluoto` | egy EPR és két forralóvizes | TVO |
| `fr-flamanville` | egy EPR és két régebbi nyomottvizes | [EDF](https://www.edf.fr/en/the-edf-group/dedicated-sections/journalists/all-press-releases/update-on-the-flamanville-epr-the-reactor-has-reached-100-of-nuclear-thermal-power) |
| `se-forsmark` | három forralóvizes | Vattenfall, [Nordisk Kärnkraft](https://www.nordiskkarnkraft.se/en/se) |
| `se-oskarshamn` | egy forralóvizes | Nordisk Kärnkraft |
| `ch-leibstadt` | egy forralóvizes | [WNA](https://world-nuclear.org/nuclear-reactor-database/details/LEIBSTADT) |
| `es-cofrentes` | egy forralóvizes | [Foro Nuclear](https://www.foronuclear.org/wp-content/uploads/energia2024/cap.3/03.14.htm) |
| `ro-cernavoda` | két nehézvizes (CANDU 6) | WNA |

**Feltevések:** 25 %-os legkisebb teljesítmény, állandó hatásfok részterhelésen. A kazetták elrendezése és az éves átrakási ábra elvi; a kazetták, csatornák és rudak száma a közölt.

Az üzemeltetői, gyártói és hatósági oldalakat keresőkivonatból olvastuk, nem az eredeti dokumentumból.

## Mi hova került az Erőművek oldalon

| Korábban | Most |
|---|---|
| Magyarország térképe, erőműlista, típuskártyák | `eromuvek.html`, Magyarország erőművei, „Térkép és lista” fül |
| „Működés közben” rajz a kijelölt erőműhöz | ugyanott, „Működés közben” fül; a lista „Működési séma” gombja ide visz |
| Termelés típusonként és egységenként (lenyíló) | ugyanott, „Termelési adatok” fül |
| Kapcsolt hő- és villamosenergia-termelés | ugyanott, „Hő és villamos energia együtt” fül |
| Műszaki rajzok: sémarajz, végigvezetett sémarajz, 3D animáció | `technologia.html?t=…`, „Végigvezetve” szakasz; a régi `#engHead` és `#engHost` hivatkozás is oda visz |
| – | új: Európa erőműtérképe szűrővel és kereséssel, kameraút, technológiai katalógus |
