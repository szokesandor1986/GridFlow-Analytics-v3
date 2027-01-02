# 41 – Európai elemzések (A1–A4, A6–A8)

Hol látszik: `elemzesek.html#europai-kerdesek`. A számolás az `assets/gfeuan.js` (A1–A4) és az
`assets/gfeuan2.js` (A6–A8), az ellenőrzése a `tests/test_gfeuan.js`, a `tests/test_gfeuan2.js` és a `tests/test_euan_browser.py`. A kérdéseket a koncepció 7. fejezete adja. Minden válasz a letöltött adatból készül, a
böngészőben, és minden adatfrissítéssel újraszámolódik. Kézzel írt állítás nincs benne.

## Közös szabályok

- **A hiányzó óra nem nulla.** A hiányos nap vagy ország kimarad, és a lap név szerint kiírja.
- **Mindenhol ott van** az időszak, a lefedettség, a számítás módja és a forrás, és minden érték táblázatban is.
- **Az együttmozgás nem bizonyít okot.** A naphullámnál ez a válasz része.

## Hogyan számolunk

| Kérdés | Adat | Számítás | Mi marad ki |
|---|---|---|---|
| A1 Szivattyús tározók | `storage.json`, másnapi ár | Az energiával súlyozott ár szivattyúzáskor és termeléskor; óránkénti átlag: termelés mínusz szivattyúzás. Megtérül, ha az eladási ár legalább 1 / (0,90 · 0,88) = 1,26-szoros (a példagép hatásfoka, docs/17). | Ahol valamelyik irányban 500 MWh-nál kevesebb a közölt energia, vagy nincs ár |
| A2 Naphullám | `countries.json`, `engineer.json`, másnapi ár | A naptermelés súlypontja: az órák energiával súlyozott átlaga, Σ(óra közepe × termelés) / Σ termelés, a nappali órákból (nem medián). Mellette a számított delelés (NOAA-képlet). Déli ár: a súlypont körüli három óra átlaga mínusz a napi átlag. | 100 MW-nál kisebb csúcs; hiányos nappali óra; ahol a közölt naptermelés több mint 10 %-a sötétben van |
| A3 Nettó import | `countries.json`, Magyarország: `data.json` | Nettó import osztva a fogyasztással, az utolsó hét teljes nap. A vonal a legkisebb és a legnagyobb nap. | Ahol nem minden határ ismert, vagy négynél kevesebb a megbízható nap |
| A4 Esti rámpa | `countries.json`, `engineer.json` | A maradék terhelés (fogyasztás mínusz nap és szél) legnagyobb háromórás növekedése helyi idő szerint 14 és 22 óra között, osztva a nap átlagfogyasztásával; a napok középső értéke. | Háromnál kevesebb teljes nap |
| A6 Árak együttmozgása | `history.json` | Havonta az óránkénti másnapi árak Pearson-korrelációja a magyar árral (`corr`, a gyűjtő számolja), majd az utolsó tizenkét teljes hónap átlaga. Mellette az átlagárak különbsége és az azonos árú órák aránya. | Kilencnél kevesebb hónap |
| A7 CO₂-intenzitás | `countries.json`, Magyarország: `engineer.json`, `data.json` | Az erőműfajták energiája szorozva az IPCC AR5 életciklus-tényezőivel, osztva az összes termeléssel; az utolsó hét teljes nap. A különbség oka: cov(hozzájárulás, intenzitás) / var(intenzitás) forrásonként, ezek összege 100 %. | Négynél kevesebb teljes nap; ahol a termelés és az import a fogyasztás 85 %-át sem éri el |
| A8 Forgó tömeg | `hist/m/<zóna>/inertia.json`, `inv_gen.json` | H = becsült mozgási energia / közölt termelés, másodpercben, havi átlagokból. Megszámoljuk, hány hónap van 2 s alatt az utolsó tizenkettőből. | Kilencnél kevesebb hónap; az órák 70 %-ánál hiányosabb hónap; az A7-ben hiányosnak talált termelés |

**A mérleg próbája (A3).** Egy nap csak akkor számít, ha a termelés, a nettó import és a fogyasztás legfeljebb 15 %-kal nyitott.
2026-12-26-án ez szűrte ki Bosznia-Hercegovinát, Montenegrót, Észak-Macedóniát és Hollandiát. Montenegró határadata például egyik
óráról a másikra 1173 MW-ról 114 MW-ra esett, miközben a termelés és a fogyasztás nem változott.

**Lehetetlen érték a tárolási adatban.** 2026-12-26-án 18 és 19 óra közé (budapesti idő) a forrás Ausztriára 60 061 MW szivattyúzást
közölt. A közös modell (`gfeuropa.js`, `credible`) hiánynak veszi, ami 15 000 MW fölött van, vagy legalább 1000 MW és a sor szokásos
nagy értékének ötszörösénél is több. A lap kiírja a kiszűrt értéket. A gyűjtő és a tárolt adat nem változott.

**Az ellenőrzés egyik módja.** A naptermelés mért közepe és a számított delelés két külön adatból jön. A 2026-12-26-i adattal
mind a 19 országban 20 percen belül egyeztek, 16-ban 10 percen belül.

## A6–A8: amit tudni kell róluk

**A 2 másodperces határ (A8).** Az ENTSO-E „Project Inertia” második szakasza országonként legalább 2 s-ot ajánl arra az esetre, ha
a közös hálózat szétesik. Az eredeti anyagot innen nem lehetett megnyitni (az entsoe.eu tiltott), a számot két másodlagos forrás
keresőkivonata adja: a [CIGRE cikke a holland hálózatról](https://cse.cigre.org/cse-n038/inertia-in-the-dutch-power-grid-trends-and-implications)
és az [Artelys–Trinomics–Tractebel tanulmány](https://www.artelys.com/app/uploads/2025/09/assessment-of-policy-options-for-securing-inertia.pdf).
Az ajánlás a gépek névleges teljesítményéhez is viszonyíthat, mi a közölt termeléshez viszonyítunk. Ezért a lap tájékoztató
határnak nevezi. Teendő: az eredeti ENTSO-E anyaggal összevetni, amikor elérhető.

**Bizonytalanság (A8).** A sáv ugyanaz a ±10 %, mint a Forgó tömeg oldalon (`gfinertia.js`, `SENS`). A teszt a két számot összeveti.

**Területek (A8).** Norvégia és Svédország a területei összegéből áll. Nyugat- és Kelet-Dánia két külön szinkronhálózat része, ezért
külön sor. Ahol egy terület hónapja hiányzik, az egész ország hónapja hiányzik.

**Betöltés (A8).** Havonta egy érték, zónánként két kis fájl, összesen kb. 200 kB tömörítve. Csak akkor töltődik, amikor a látogató
a kérdés közelébe ér.

**2026-12-26-i eredmények** (külön Python-számítással is ellenőrizve): A6 Horvátország 0,97, Finnország 0,30. A7 Koszovó 820, Magyarország
223, Svájc 18 g/kWh; a közös átlag 202; a különbségek 83 %-át a szén magyarázza. A8 Nyugat-Dánia mind a 11 hónapban 2 s alatt;
Magyarország átlaga 4,7 s, legkisebb hónapja 3,5 s.

**Hiány az élő archívumban.** A `history.json` 2024-es hónapjaiban a legtöbb zónánál hiányzik a magyar árral számolt korreláció, bár
az óránkénti árak a `hist/` tárban megvannak. A lap a 2024-es évet hiányként mutatja és ki is írja. A pótlása az élő archívum
újraszámolása lenne, ahhoz tulajdonosi jóváhagyás kell.

## Mi hiányzik még

- **A5 (megújuló kapacitás növekedése) és L6 (az átalakulás filmje):** mindkettőhöz az Eurostat-gyűjtés kell (E06), amely
  jóváhagyásra vár.

- **A3, évek közti változás:** ehhez az Eurostat-gyűjtés kell (E06), amely jóváhagyásra vár. Addig a hét napjainak szórása látszik,
  és egy hivatkozás a 2020 óta tartó magyar idősorra.
- **Írország, Egyesült Királyság, Ukrajna, Olaszország** az A3-ban: hiányzik a fogyasztás vagy valamelyik határ.
