# 10 – Adatfrissülés: diagnózis (2026-12-15, este)

Kérdés: miért nem frissülnek rendesen az adatok? Csak olvasó vizsgálat történt: a v2 gyűjtő futásai a GitHub API-n, a v2 élő `status.json` és `engineer.json` fájlja, a v3 előnézet munkafolyamata. A diagnózis idején éles beállítást nem módosítottam, és semmit nem indítottam el.

## Státusz (2026-12-16, a tulajdonos jóváhagyásával)

A javaslatok közül kettő megvalósult, a többi nyitott. A diagnózis többi része változatlan, a kiindulási állapotot írja le.

- **v2 szívverés** (`.github/workflows/heartbeat.yml`, v2 `main`, commit `f192783`): 12. és 42. percben megnézi, fut-e az `update.yml`, és mikor volt az utolsó sikeres ütemezett vagy kézi gyűjtés. Ha nem fut és az utolsó sikeres 15 percnél régebbi, kézi indítással elindítja. Maga nem gyűjt és nem publikál.
- **v3 őrszem** (`.github/workflows/data-refresh.yml`, v3 `main`, commit `43f08fa`): a 21. és 51. percben összeveti a v2 és a v3 `status.json` `generated_utc` értékét. Ha a v2 legalább 40 perccel újabb és nem épül előnézet, a `development/v3-source-port` ágon elindítja a `preview.yml`-t. A v3 kódját nem érinti.
- **Ellenőrizve:** a v2 szívverés kézi indítása elindította a gyűjtőt, ami 23 perc alatt sikeresen lefutott. A v3 őrszem kézi indítása 743 perc lemaradást talált, elindította az építést, az sikeres volt, a v3 `status.json` ideje ezután egyezett a v2-ével (2026-12-16 04:31 UTC). Második kézi futásnál nulla perc előnynél nem indított semmit.
- **Még nem ellenőrizve:** az ütemezett (`event=schedule`) önálló indulás. A két új workflow első ütemezett futása az első órában nem jelent meg. Ha a GitHub tartósan kihagyja, külső időzítő (pl. egy másik szolgáltatás, amely óránként `workflow_dispatch`-et hív) a következő lépés.
- **Változatlanul nyitott:** az aFRR/mFRR 400-as hiba (4. fejezet) és a „honest display" javaslat (a v3 felületén jelezni a lemaradást).

## Rövid válasz

1. **A v2 fő gyűjtő ütemezése nem fut le a kívánt gyakorisággal.** Az `update.yml` cron-ja `7,27,47 * * * *`, vagyis naponta 72 futásnak kellene lennie. A tényleges ütemezett futások száma napról napra csökkent, 12-13-tól napi 1–2 db (alább a táblázat). A hiányt eddig kézi indítások (`workflow_dispatch`) töltötték be. Ha senki nem indítja kézzel, az adat órákig áll.
2. **A v3 előnézet statikus pillanatkép.** A `preview.yml` nem tartalmaz ütemezést, csak push-ra vagy kézi indításra épül újra. Az adata legfeljebb olyan friss, mint a v2 adata a legutóbbi építés pillanatában.
3. **Másodlagos, adathiányt okozó hiba:** a régi ENTSO-E 17.1.E lekérdezés (aktivált aFRR/mFRR energia, Magyarország) 400-as hibát ad. A gyűjtő ettől függetlenül „rendben" állapotot jelent.

## 1. Ütemezett futások a v2 `update.yml`-ben (UTC napok)

| Nap | Ütemezett, sikeres | Ütemezett, megszakított | Kézi (sikeres) |
|---|---|---|---|
| 12-01 | 10 | 1 | 2 |
| 12-02 | 11 | 0 | 6 |
| 12-03 | 11 | 0 | 3 |
| 12-04 | 19 | 1 | 8 |
| 12-05 | 24 | 0 | 11 |
| 12-06 | 18 | 6 | 8 |
| 12-07 | 16 | 4 | 18 |
| 12-08 | 19 | 3 | 17 |
| 12-09 | 13 | 3 | 19 |
| 12-10 | 14 | 0 | 18 |
| 12-11 | 13 | 3 | 16 |
| 12-12 | 7 | 4 | 11 |
| 12-13 | 2 | 0 | 4 |
| 12-14 | 1 | 0 | 9 |
| 12-15 (22:30-ig) | 1 | 0 | 3 |

Vagyis még a „jó" napokon is legfeljebb 24 ütemezett futás volt a várt 72-ből, 12-13 óta pedig gyakorlatilag nincs.

Ugyanebben a repóban az ritkább cron-ok rendben futnak (`wxgrid` `17 */3 * * *`, `ovf-update` `23 */3 * * *`, `hist-update` `41 3 * * *`, `gas` napi kétszer). A gond tehát a sűrű (óránként háromszori) ütemezéssel van, nem az egész repóval.

A `status.json` naplója szerint a leghosszabb szünetek a gyűjtés között (a legutóbbi bejegyzésekből): 12-13 09:52 → 21:37 (kb. 11,8 óra), 12-14 09:56 → 19:27 (kb. 9,5 óra), 12-14 23:40 → 12-15 07:24 (kb. 7,7 óra), 12-15 07:24 → 14:50 (kb. 7,4 óra). Az utolsó állapotfájl 12-15 16:07 UTC-kor készült, ez e jelentés írásakor több mint 6 órája volt.

**Mi biztos és mi nem.** Biztos: a futások száma (API-ból). Nem bizonyítható kívülről: miért nem indítja el őket a GitHub. A GitHub dokumentációja szerint az ütemezett futások nagy terhelésnél késhetnek vagy kimaradhatnak. A minta (sűrű cron kimarad, ritka cron megy) ezzel egyezik, de ez feltevés. Azt sem vizsgáltam, hogy a cron-sor valamikor megváltozott-e.

## 2. Javaslatok a v2-höz (éles beállítás, ezért NEM alkalmaztam – tulajdonosi jóváhagyás kell)

**A. „Szívverés" munkafolyamat (nem kell hozzá titok).** Óránként egyszer, ritka cron-nal (ami megbízhatóan fut) kézi indítást ad a gyűjtőnek. A `GITHUB_TOKEN`-nel kiadott `workflow_dispatch` a GitHub szabálya szerint új futást indít.

```yaml
name: Szívverés – adatfrissítés indítása
on:
  schedule:
    - cron: "37 * * * *"
  workflow_dispatch:
permissions:
  actions: write
jobs:
  kick:
    runs-on: ubuntu-latest
    steps:
      - run: gh workflow run update.yml --repo "$GITHUB_REPOSITORY"
        env:
          GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}
```

Az `update.yml` `concurrency: pages` beállítása miatt az átfedő futások nem ütköznek. Kipróbálatlan: az első futás után ellenőrizni kell, hogy tényleg megjelenik-e az `update.yml` futása.

**B. Külső ütemező** (pl. egy ingyenes cron-szolgáltatás vagy Cloudflare Worker), amely a GitHub API-n keresztül indítja a `workflow_dispatch`-et. Ehhez az `Actions: write` jogú, csak erre a repóra szóló token kell, amit te hozhatsz létre. Megbízhatóbb, mint az A, de külső függőség.

**C. Őszinte megjelenítés (már részben megvan).** A fejléc kiírja az egységadat, az európai árak és a több éves adatok keletkezési idejét. Érdemes az „elavult" állapotot (pl. 3 óránál régebbi órás adat) vizuálisan is jelezni.

## 3. A v3 előnézet frissessége

- A `preview.yml` push-ra (`app/**/*.html`, `app/assets/**`, a munkafolyamat fájlja) vagy kézi indításra épül. Építéskor klónozza a v2 `data` ágat, és letölti a v2 élő JSON fájljait.
- A legutóbbi építés 12-15 22:21 UTC, az adatág akkori csúcsa `ee6e005` (12-15 15:34 UTC). A v3 tehát pontosan olyan friss, mint a v2 adatága, de csak az építés pillanatában.
- Ütemezett frissítés a v3 oldalnak nyilvános telepítést jelent, ezért tulajdonosi döntés. Ha kell, külön, könnyű „csak adat" munkafolyamat javasolt (a böngészős füsttesztet kihagyva), nem a teljes `preview.yml` időzítése.

## 4. Szabályozási energia (aFRR/mFRR): a 400-as hiba

- A `collector.py` régi 17.1.E ágát (`documentType=A83`) a kód saját megjegyzése szerint egy 12.3.E aggregált ajánlatok ág váltja ki, a régi csak tartalék. A kódban az újrapróbálás `processType=A16`-tal „ELLENŐRIZETLEN" jelzésű.
- Az élő `engineer.json` szerint az `errors` két bejegyzése (aFRR, mFRR) ebből az ágból származik; a tokent a gyűjtő `***`-re cseréli (ellenőriztem, mindkét előfordulásnál).
- Az `*_offered` (ajánlott) sorozatokban van adat, az aktivált `afrr_up`, `afrr_down`, `mfrr_up`, `mfrr_down` sorozatok viszont üresek, az `aktivált energia ára mfrr` a hiányzók között szerepel. Ezeket **hiányzónak**, nem nullának kell kezelni (a v3 szabálya).
- A `status.json` a hibaüzenetet kb. 150 karakternél vágja, így az ENTSO-E válaszszövege nem látszik. Javaslat: 300 karakterig, a kérés URL-je nélkül tárolni.
- A `collector.ok: true` akkor is „rendben", ha adatkör hibázik. Javaslat: külön `partial` jelző.

## 5. Ami nem hiba

- A `price_da_hu.last_ts` a következő napra szóló (day-ahead) ár vége, ezért a generálás idejénél későbbi. Ez a piaci rend szerint várható, de a fájl magyarázata nem mondja ki.
