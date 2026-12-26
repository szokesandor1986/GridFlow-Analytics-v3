# 41 – Európai elemzések (A1–A4)

Hol látszik: `elemzesek.html#europai-kerdesek`. A számolás az `assets/gfeuan.js`, az ellenőrzése a `tests/test_gfeuan.js` és a
`tests/test_euan_browser.py`. A kérdéseket a koncepció 7. fejezete adja. Minden válasz a letöltött utolsó napokból készül, a
böngészőben, és minden adatfrissítéssel újraszámolódik. Kézzel írt állítás nincs benne.

## Közös szabályok

- **A hiányzó óra nem nulla.** A hiányos nap vagy ország kimarad, és a lap név szerint kiírja.
- **Mindenhol ott van** az időszak, a lefedettség, a számítás módja és a forrás, és minden érték táblázatban is.
- **Az együttmozgás nem bizonyít okot.** A naphullámnál ez a válasz része.

## Hogyan számolunk

| Kérdés | Adat | Számítás | Mi marad ki |
|---|---|---|---|
| A1 Szivattyús tározók | `storage.json`, másnapi ár | Az energiával súlyozott ár szivattyúzáskor és termeléskor; óránkénti átlag: termelés mínusz szivattyúzás. Megtérül, ha az eladási ár legalább 1 / (0,90 · 0,88) = 1,26-szoros (a példagép hatásfoka, docs/17). | Ahol valamelyik irányban 500 MWh-nál kevesebb a közölt energia, vagy nincs ár |
| A2 Naphullám | `countries.json`, `engineer.json`, másnapi ár | A naptermelés energiával súlyozott középideje a nappali órákból. Mellette a számított delelés (NOAA-képlet). Déli ár: a közép körüli három óra átlaga mínusz a napi átlag. | 100 MW-nál kisebb csúcs; hiányos nappali óra; ahol a közölt naptermelés több mint 10 %-a sötétben van |
| A3 Nettó import | `countries.json`, Magyarország: `data.json` | Nettó import osztva a fogyasztással, az utolsó hét teljes nap. A vonal a legkisebb és a legnagyobb nap. | Ahol nem minden határ ismert, vagy négynél kevesebb a megbízható nap |
| A4 Esti rámpa | `countries.json`, `engineer.json` | A maradék terhelés (fogyasztás mínusz nap és szél) legnagyobb háromórás növekedése helyi idő szerint 14 és 22 óra között, osztva a nap átlagfogyasztásával; a napok középső értéke. | Háromnál kevesebb teljes nap |

**A mérleg próbája (A3).** Egy nap csak akkor számít, ha a termelés, a nettó import és a fogyasztás legfeljebb 15 %-kal nyitott.
2026-12-26-án ez szűrte ki Bosznia-Hercegovinát, Montenegrót, Észak-Macedóniát és Hollandiát. Montenegró határadata például egyik
óráról a másikra 1173 MW-ról 114 MW-ra esett, miközben a termelés és a fogyasztás nem változott.

**Lehetetlen érték a tárolási adatban.** 2026-12-26-án 18 és 19 óra közé (budapesti idő) a forrás Ausztriára 60 061 MW szivattyúzást
közölt. A közös modell (`gfeuropa.js`, `credible`) hiánynak veszi, ami 15 000 MW fölött van, vagy legalább 1000 MW és a sor szokásos
nagy értékének ötszörösénél is több. A lap kiírja a kiszűrt értéket. A gyűjtő és a tárolt adat nem változott.

**Az ellenőrzés egyik módja.** A naptermelés mért közepe és a számított delelés két külön adatból jön. A 2026-12-26-i adattal
mind a 19 országban 20 percen belül egyeztek, 16-ban 10 percen belül.

## Mi hiányzik még

- **A3, évek közti változás:** ehhez az Eurostat-gyűjtés kell (E06), amely jóváhagyásra vár. Addig a hét napjainak szórása látszik,
  és egy hivatkozás a 2020 óta tartó magyar idősorra.
- **Írország, Egyesült Királyság, Ukrajna, Olaszország** az A3-ban: hiányzik a fogyasztás vagy valamelyik határ.
