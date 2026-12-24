# Adatminőségi audit – történeti adattár (2026-12-24)

Vizsgált állapot: `data` ág `3667906` (187 MB), `hist/` órás és negyedórás partíciók, 3473 sorozat-év. **Csak olvasás**,
az adatágon nem történt módosítás. Szerkezetileg minden rácskezdet és hossz a budapesti naptári évhez illik.

## 1. Súlyos: a magyar eltérési és kiegyenlítő árak forintban vannak, „€/MWh” felirattal

- `imb_price` és `bal_price` (HU) 2026. szeptember 30-ig forintértéket tárol. Bizonyíték: az ENTSO-E felületén a
  2022-06-15-i eltérési ár oszlopfejléce **HUF/MWh**; a tárban a 2022-es medián 84 ezer, a váltás pontosan
  2026-10-01 00:00-kor látszik (41 668 → 165,91).
- Hatás: a **Stresszradar** a mai eurós értéket a forintos múlthoz méri. 2026-12-23-ra az eltérési ár napi átlagának
  percentilise 17,5 a helyes 77,5 helyett, a napi csúcsáré 2,3 a helyes 50,5 helyett, ezért magas árat nem jelez.
  A Historikus adatok grafikonjai és CSV-letöltése a forintértéket adják €/MWh-ként.
- Ok: a gyűjtő `entsoe_fixes` szűrője, amely a nem eurós eltérési árat kihagyja, 2026-12-24-én került be; a
  korábban begyűjtött forint a tárban maradt. Az aktivált energia árát a szűrő nem érinti.
- Javítás (ezen az ágon): `eur_only.py` a közzététel példányán az EURO_FROM előtti órákat MNB-középárfolyamon
  átváltja, és az összesítéseket újraszámolja; a `data` ág változatlan. Valós adaton: 190 659 órás érték átváltva,
  árfolyam híján törölt 0.

## 2. Közepes: a 2024–2025-ös magyar eltérési és aktivált energiaárak hiányoznak

A tárban 2016, 2020–2023 (a `bal_price` 2023-ban csak 1537 óra) és 2026 van. A Stresszradar oldala „2024 óta” mért
történetről ír. Pótlás célzott visszatöltéssel lehetséges (**tulajdonosi jóváhagyás kell**). Ehhez ezen az ágon a
visszatöltő a forintos eltérési árat is eltárolja (eddig kihagyta volna), a közzététel pedig átváltja.

## 3. Ellenőrizendő: menetrend szerinti csere a fizikai korlátok fölött (`flow_scheduled`, HU)

| Határ | Példa | Érték | Ugyanakkor a fizikai áramlás |
|---|---|---|---|
| SK | 2026-01-01 21:00 | 8641 MW | ~3000 MW |
| SI | 2026-01-01 21:00 | −4362 MW | −106 MW |
| AT | 2025-10-06 02:00 | 3936 MW | 32 MW |

2025–2026-ban összesen néhány tucat óra. Nem ellenőriztem, hogy a forrás közli-e így, vagy az összesítés duplázza;
a nettó import a fizikai áramlásból számol, ezt nem érinti.

## 4. Kisebb, forrásból eredő hibák

- **0 MW fogyasztás** (lehetetlen, hiánynak kellene lennie): SK 2019–2021 összesen 13 óra, RS 2026-03-29 00:00, UA
  2020 1 óra.
- **Szlovénia:** néhány órában a fogyasztás a medián 7–10%-a (pl. 2023-11-07 93 MW).
- **Szerbia:** a biomassza és a gáz hónapokig változatlan kis érték (pl. 30 MW egész évben) – feltehetően helykitöltő
  a forrásban.
- **Víz negatív** (AT, CZ, DE-LU, HR, SK): a lekérés nettó (szivattyúzás levonva), ez szándékos, de a felület nem
  mondja ki. Érdemes a feliratot vagy a Módszertant pontosítani.

## 5. Nem hiba

- A magyar naperőművi termelés 2019. augusztus 29-től jelenik meg (addig a forrás nem közölte), ezért a 2019-es
  maradék terhelés csak 34%-os lefedettségű.
- Ukrajna fogyasztás- és termelésadata 2022-től nem érkezik.
- A fogyasztás-előrejelzésből 58 teljes nap hiányzik (főleg Ukrajna és Szlovénia), ebből 11 óraátállási nap. A magyar
  2020-10-25-ét az ENTSO-E felületén is ellenőriztem: ott is „N/A”, tehát a forrás nem közli. A többi napot nem
  néztem meg egyenként. A rácsok UTC-alapúak, a 23 és 25 órás napok hossza minden évben helyes.
