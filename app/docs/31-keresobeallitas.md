# 31 – Keresőbeállítás (02/Z): mi történik automatikusan, és mi a tulajdonos teendője

Állapot: 2026-12-25. A kód fejlesztői ágon van; élesben csak a `main` összeolvasztása és a közzététel után hat.

## Automatikus (minden közzétételkor, `scripts/seo.py`)

- `robots.txt` a sitemap címével, `sitemap.xml` a kanonikus, indexelhető oldalakkal (`lastmod` szándékosan nincs).
- Hiányzó `canonical`, Open Graph és Twitter címkék minden oldalon, a saját cím és leírás alapján.
- A főoldalon `WebSite` JSON-LD (név, cím, nyelvek, készítő).
- Kimarad: demó, `stilus.html` (noindex), `404.html`; a `fooldal.html` a főoldalra mutat.

Ellenőrzés: `python -I tests/test_seo.py`; közzététel után `https://europhase.eu/sitemap.xml` és `/robots.txt`.

## Google Search Console – a tulajdonos lépései

1. <https://search.google.com/search-console/> → **Add property** → **Domain** (nem „URL prefix”) → `europhase.eu`.
2. A Google ad egy `google-site-verification=…` TXT értéket. A domain DNS-kezelőjében vegyél fel **új** TXT rekordot
   a gyökérre (`@`). A GitHub Pages meglévő TXT rekordját **ne** írd át és ne töröld: a kettő egymás mellett él.
3. Néhány perc (ritkán 1–2 nap) múlva **Verify**.
4. **Sitemaps** menü → `https://europhase.eu/sitemap.xml` → **Submit**.
5. **URL inspection** → `https://europhase.eu/` → **Request indexing**; ugyanez 2–3 fontos elemzésre.
6. Néhány hét múlva: **Performance** (megjelenések, kattintások, CTR, nyelv és ország), **Pages** (indexelt címek),
   **Core Web Vitals**. Az indexelés nem garantálható.

Bing (nem kötelező): <https://www.bing.com/webmasters> → importálható a Search Console-ból.

Nem kell hozzá analitika, süti vagy fizetős szolgáltatás.

## Nyelvi címek (javaslat, jóváhagyásra vár)

Ma egy címen él a két nyelv (`?lang=hu|en`, böngészőoldali fordítás), ezért `hreflang` nincs: nincs két önállóan
bejárható nyelvi oldal. Angol kereséshez a minimális, visszafelé kompatibilis megoldás:

- a közzétételkor előállított `/en/…` statikus változat **csak az elemzésoldalakra** (a generátorok angol sablonjával),
  a magyar címek változatlanul maradnak;
- páronként kölcsönös `hreflang` (hu, en, `x-default` = magyar), angol `lang`, `title`, `description`, `canonical`;
- a főoldal és a modulok akkor kerülhetnek sorra, ha a fordítási audit teljes.

Ez URL-szerkezetet bővít, ezért megvalósítás előtt tulajdonosi döntés kell.

## Nem ellenőrizhető a tárból

`www.europhase.eu` átirányítása és a HTTPS-kényszerítés a GitHub Pages és a DNS beállítása; a régi `github.io` cím
301-gyel a `europhase.eu`-ra mutat (a workflow ezért `curl -L`-t használ).

## Fontos korlát: a modul-oldalak átirányítanak (2026-12-25)

A foldgaz.html, eromuvek.html és a többi modul-oldal megnyitáskor a főoldal megfelelő fejezetére ugrik. A kereső ezt
átirányításnak veszi, ezért ezek **nincsenek a sitemapban**, a canonicaljuk a főoldal. Ma a főoldal és az elemzések
(adatelemzesek/) indexelhetők külön. Ha a fejezetek is önállóan kereshetők legyenek, az átirányítást meg kell szüntetni
(vagy önálló tartalmi oldalakat kell készíteni) – ez szerkezeti döntés.
