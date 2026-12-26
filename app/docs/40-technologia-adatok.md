# 40. Technológiai adatok és az Erőművek oldal felépítése (E13)

Ez a fájl a `technologia.html` „jellemző értékeinek” levezetése. A számok az `assets/gftech.js` `nums` mezőjében vannak; a `tests/test_gftech.js` ellenőrzi, hogy
a kiírt érték itt is szerepel, és hogy a példagép számai a végigvezetett animációk képleteivel is kijönnek. A lapon minden szám „jellemző érték”, nem mérés.

## Források

| Jel | Forrás | Mit jelent | Honnan olvastuk (2026. december 26.) |
|---|---|---|---|
| DEA | Dán Energiaügynökség és Energinet: Technology Data, a 2020-as oszlop | új, ma megépíthető egység műszaki adata | a katalógus munkafüzetei, a PyPSA/technology-data tárolóban őrzött példány |
| EIA | U.S. EIA, EIA-860 adatlap, 2025-ös adatév | az üzemelő amerikai egységek üzemeltetői önbevallása | PUDL-adatbázis (Catalyst Cooperative, CC BY 4.0), generátorszintű tábla |
| EX | az oldal végigvezetett animációjának példagépe | közölt feltevésekből számolt érték | `assets/gftour*.js` |

Az indítási időnél azért az amerikai adat szerepel, mert egységenkénti, nyilvános európai kimutatást nem találtunk. A lapon ezt a megjegyzés mondja ki.

## Levezetés technológiánként

| Technológia | Kiírt érték | Honnan |
|---|---|---|
| Atomerőmű | 505 MW bruttó | EX: 1485 MW hőteljesítmény × 34 % |
| | 34 % bruttó hatásfok | EX: a példagép feltevése (VVER-440) |
| | > 12 óra | EIA: hideg állapotból teljes terhelésig 96 blokkból 95 „12 óra fölött” jelölésű |
| Kombinált ciklusú gázerőmű | 100–500 MW | DEA: egy blokk jellemző mérete |
| | 59 % | DEA: nettó hatásfok névleges terhelésen (éves átlagban 56 %) |
| | 1–2,5 óra | DEA: meleg indítás 1 óra, hideg 2,5 óra. Az EIA szerint 1941 amerikai egységből 1571 indul 1–12 óra alatt, ez összhangban van vele |
| Átfolyós vízerőmű | 8,7 MW | EX: ρ·g·Q·H·η = 1000 · 9,81 · 110 m³/s · 9 m · 0,9 |
| | 90 % | EX: a turbina és a generátor együtt |
| | ≤ 10 perc | EIA: 3981 hagyományos vízerőművi gépből 2785 (70 %) ennyi idő alatt teljes terhelésű |
| Szivattyús tározó | 353 MW | EX: ρ·g·Q·H·η = 1000 · 9,81 · 100 m³/s · 400 m · 0,9 = 353,2 MW termeléskor; ugyanez a víz szivattyúzva ρ·g·Q·H/η = 392,4 / 0,88 = 445,9 MW |
| | 75 % oda-vissza (70–80 %) | DEA: „Pumped hydro storage” lap, nettó teljes hatásfok. A példagép 0,90 · 0,88 = 79,2 %-a a sáv felső részén van, mert a nyomócső vesztesége nincs benne; a lap ezt kiírja |
| | ≤ 10 perc | EIA: 150 amerikai szivattyús gépből 116 (77 %) ennyi idő alatt teljes terhelésű, 31 egy órán belül, 3 lassabban |
| | „az építése évekig tart” | DEA: 2–3 év építési idő, engedélyezés nélkül |
| Szárazföldi szélerőmű | 4,2 MW, 130 m rotor | DEA: jellemző új szárazföldi turbina |
| | 42 % | EX: a példagép teljesítménytényezője; az elméleti határ (Betz) 16/27 = 59,3 % |
| | 3 m/s | EX: indulási szélsebesség |
| Naperőmű | 40 MW | DEA: nagy, földre telepített naperőmű mérete |
| | 20,5 % | DEA: a modul hatásfoka |
| | 20 W/m² | EX: ennyi besugárzás alatt a példagép invertere nem táplál be |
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
- Rajz nélküli típusok (tározós vízerőmű, tengeri szél, szén, olaj, biomassza és más): a térképen és a szűrőben megvannak, a katalógus kimondja, hogy rajzuk még nincs. Ezek az E17–E23 csomagokra várnak.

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

## Mi hova került az Erőművek oldalon

| Korábban | Most |
|---|---|
| Magyarország térképe, erőműlista, típuskártyák | `eromuvek.html`, Magyarország erőművei, „Térkép és lista” fül |
| „Működés közben” rajz a kijelölt erőműhöz | ugyanott, „Működés közben” fül; a lista „Működési séma” gombja ide visz |
| Termelés típusonként és egységenként (lenyíló) | ugyanott, „Termelési adatok” fül |
| Kapcsolt hő- és villamosenergia-termelés | ugyanott, „Hő és villamos energia együtt” fül |
| Műszaki rajzok: sémarajz, végigvezetett sémarajz, 3D animáció | `technologia.html?t=…`, „Végigvezetve” szakasz; a régi `#engHead` és `#engHost` hivatkozás is oda visz |
| – | új: Európa erőműtérképe szűrővel és kereséssel, kameraút, technológiai katalógus |
