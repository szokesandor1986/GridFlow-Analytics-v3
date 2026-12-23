# Audit nyitott pontjai (01. csomag folytatása)

Állapot: **megvalósítva, helyben tesztelve; nincs közzétéve.** A [20-01-vizualis-audit.md](20-01-vizualis-audit.md) 7., 8., 12. és 13. pontja.

| Pont | Változás | Ellenőrzés |
|---|---|---|
| 7. Rangsor-sáv felirata (Forgó tömeg) | A szegmens háttere `color-mix(… 66 %, #000)`, a fehér felirat változatlan. A jelmagyarázat-pontok és a táblázat az eredeti színt használják. | Mért kontraszt: sötét 5,85–7,41:1, világos 5,6–9,9:1 (canvasból feloldott színekkel) |
| 8. „Mozgás: ki (rendszer)” gomb | A letiltott állapot átlátszósága .75 → .92 | Az audit-mérés a világos témában már nem jelzi |
| 12. Kis betűméret | Márka-alcím, kis jelzők, jelmagyarázat és vezérlő-feliratok 11 → 12 px; `small`, `sub` alsó korlátja 11,5 px | A 11,5 px alatti szöveg-csomópontok kb. 85-ről 68-ra csökkentek (sötét téma, 1440 px); a maradék főleg ábra-tengelyfelirat (óra-skálák), ezeket szándékosan nem nagyítottam, mert az ábrák elrendezését érintené |
| 13. Címsor-ugrás | A „A rendszer összetevői” alatti elemcímek `h4` → `h3` | Az audit-mérés: 0 ugrás, 1 `h1`, 138 címsor |

## Javaslat, nem döntés (tulajdonosi jóváhagyást igényel)

- **Ismétlődő forrássor** a Piac és határok, valamint az Európa fejlécében: vagy egy közös helyre kerül (pl. a két szakasz fölé), vagy a két szakasz eltérő, a saját adatára vonatkozó szöveget kap. Én az utóbbit javaslom (a szerkezet marad, a szöveg pontosabb).
- **Mobil fejléc**: a 3 soros fejléc helyett a márka és a „Menü” egy sorba kerülhetne, a kezelőgombok a menü tetejére. Ez navigációs változtatás, ezért nem hajtottam végre.

## Nyitott, de nem hiba
- „← Előző” gomb a vezetett animáció első lépésén (2,9:1) letiltott állapot, a WCAG kivételt ad.
- Kikapcsolt rétegkapcsoló („110–150 kV”, kikapcsolt állapot) szándékosan halvány.
