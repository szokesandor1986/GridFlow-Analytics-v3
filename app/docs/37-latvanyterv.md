# 37 – Látványterv (E03)

Három oldal terve: főoldal, országoldal, technológiaoldal. **A tulajdonos 2026-12-26-án elfogadta.** Az E08–E10 és az E13 csomag ezt valósítja meg.

A terv működő oldal, nem csak kép: `docs/latvanyterv/europa.html`, `orszag.html?z=AT`, `technologia.html`. A `docs/` mappa nem kerül ki az
éles oldalra. A számok valódiak: 2026. december 24., 20:00, a `data` ág tárolt adataiból (`scripts/build_latvanyterv.py`).

## Főoldal

![Főoldal asztalon, sötét és világos](latvanyterv/kepek/fooldal-asztali.webp)

- A térkép a teljes szélességet kitölti; a cím és a kereső az óceán fölött, a fő számok a térkép jobb szélén.
- Egy réteg egy szín: a nagyobb érték erősebb árnyalat. A hiányzó ország sraffozott, soha nem „0”.
- A „Mi a különös ma?” három mondatát szabály írja a számokból, kézi szöveg nélkül.

![Rétegek: ár és áramlás](latvanyterv/kepek/retegek-1.webp)
![Rétegek: CO₂ és erőművek](latvanyterv/kepek/retegek-2.webp)
![Főoldal telefonon, 390 és 320 px](latvanyterv/kepek/fooldal-telefon.webp)

## Országoldal

![Ausztria asztalon](latvanyterv/kepek/orszag-asztali.webp)

- A fő ábra az energiaút: a szalag szélessége a teljesítmény, a pontok az irányt mutatják. Telefonon fentről lefelé fut.
- Egy sablon készül minden országhoz. Franciaországról a mintában kevés adat van: ugyanaz az oldal ekkor is érthető marad.

![Kevés adattal: Franciaország](latvanyterv/kepek/orszag-hianyos-asztali.webp)
![Országoldal telefonon](latvanyterv/kepek/orszag-telefon.webp)
![Kevés adattal, telefonon](latvanyterv/kepek/orszag-hianyos-telefon.webp)

## Technológiaoldal

![Atomerőmű asztalon](latvanyterv/kepek/technologia-asztali.webp)
![Atomerőmű telefonon](latvanyterv/kepek/technologia-telefon.webp)

- A hét elem a koncepció sorrendjében. A térhatású rajz és a nyolclépéses animáció a mostani, kész modul.
- Telefonon az animáció áttekintő lépésében nincs felirat (ma 4 képpontos lenne); a ráközelítésekben a tárgyalt rész neve olvasható.

## Mérés

| Oldal | Asztali képernyő (határ) | Mobil (határ) | Legkisebb felirat 390 px-en | Túlcsordulás 320 px-en |
|---|---|---|---|---|
| Főoldal | 1,8 (4) | 3,5 (3,6) | 11,5 px | nincs |
| Ország, teljes adattal | 2,2 (6) | 3,4 (4,4) | 12,5 px | nincs |
| Ország, kevés adattal | 2,4 (6) | 3,6 (4,8) | 12,5 px | nincs |
| Technológia | 2,8 (6) | 4,3 (5,6) | az áttekintésben nincs felirat | nincs |

## Amit a minta nem tud megmutatni

- **Órás ár** csak kilenc országra van tárolva, ezért az árréteg december 1–23. átlagát mutatja, dátummal. Az élő gyűjtő minden zónát lekér.
- **Határáramlás** csak a magyar határokra van tárolva, ezért a pontok csak itt futnak, és az „Áramlás” nézet ide közelít.
- **Frekvencia** nincs a tárolt adatok között.
- **Az atomerőmű indítási idejére** nem találtunk igazolt forrást; a terv ezt kiírja, nem becsül.
- A terv csak magyar. Az oldalak magyarul és angolul készülnek.

## Döntés (2026-12-26)

1. A tulajdonos elfogadta a három oldal elrendezését és hangulatát.
2. A főoldal a **Termelés** réteggel nyílik (nap és szél aránya), mert erre van a legtöbb országból óránkénti adat. Ez a mi javaslatunk volt; később
   egyetlen beállítással átírható.
