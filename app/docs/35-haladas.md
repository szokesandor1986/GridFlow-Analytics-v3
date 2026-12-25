# 35 – Haladási napló: európai átépítés

A terv: [34-europai-koncepcio.md](34-europai-koncepcio.md). Ide kerül minden csomag rövid terve, eredménye, mérése és nyitott
pontja. Ami itt „ellenőrizve”, azt lefuttattuk vagy megnéztük; ami nem, azt külön jelöljük.

## Döntésre vár

| # | Mi | Hol | Mi függ tőle |
|---|---|---|---|
| 1 | Az E00 élesítése | [#82](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/82) a `main`-re | semmi, a mostani oldalt javítja |

## Állapot

| Csomag | Állapot | Pull request |
|---|---|---|
| E00 Két hiba | kész, a `main`-re jóváhagyásra vár; a gyűjtőágban benne van | [#82](https://github.com/szokesandor1986/GridFlow-Analytics-v3/pull/82) |
| E01 Szabályok | kész | – |

## Napló

### E00 – Két hiba (2026-12-25)

**Terv:** a menü töréspontjainak összehangolása; a 0,1-es ugráshatár teljesítése minden mobil szélességen; mindkettőre teszt.

- A menügomb 980 px-ig, a rejtett menü 1100 px-ig tartott, köztük egyik sem látszott. Most mindkettő 1100 px-ig tart.
- A mobil jelzősáv és a betöltés alatti helyfoglalás 600 helyett 1100 px-ig érvényes, a D5 döntés szerint. A „Mozgás” gomb
  helye már a HTML-ben megvan, a menü az első megjelenés előtt illeszkedik.
- Mérés (demó adat, lassított hálózat, magyarul): 320 px 0,13 → 0,001; 820 px 0,83 → 0,002; 1024 px 0,83 → 0,001.
- **Nem teljesül:** 1440 px-en 0,38 marad, mert jelzéskor a Figyelő korábbi tulajdonosi döntés szerint a lap tetejére kerül;
  angolul 1024 px-en 0,41, a szótáras fordítás miatt. Mindkettő a mostani főoldalé, az újon nem lesz ilyen elem.
- Teszt: `tests/test_menu_browser.py` (új), `tests/test_perf_browser.py` (a határ 0,25 → 0,1).

### E01 – Szabályok (2026-12-25)

**Terv:** a jóváhagyott döntések az `app/AGENTS.md`-be; a szabályt adó régi leírásoknál jelzés, melyik érvényes; napló.

- Ellentmondást négy helyen találtunk: `app/AGENTS.md` (egy összefüggő oldal, csomagonkénti átnézés), a hosszú távú koncepció
  (csomagsorrend), a 16-os (menüsorrend) és az `app/README.md` (egyoldalas szerkezet). Az első javítva, a többi érvényességi
  jelzést kapott, mert a mostani élő oldalra még igazak.
- A történeti naplók (18, stabilizációs napló, átadások) változatlanok: az akkori állapotot rögzítik.
