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

## Nyelvi címek (E29, az `epites/europa` ágon; élesben az átállás után)

- Mind a tizenegy főoldalnak két címe van: `/piac.html` magyar, `/en/piac.html` angol. Az angol főoldal címe `/en/`.
- Az angol lapok HTML-je már angolul készül (`scripts/build_pages.py`, `scripts/angol_oldal.py`), nem a böngészőben fordul le.
  Az álló szövegek fordítása a `scripts/pages/en.json`; hiányzó fordításnál az építés megáll.
- Mindkét lap a saját címére mutató `canonical` címkét és ugyanazt a három `hreflang` hivatkozást adja (hu, en, `x-default`).
  Az `x-default` az angol: aki egyik nyelvet sem kéri, annak ezt ajánljuk.
- A nyelvváltó gomb nem tölt újra: helyben vált, és átírja a címet. A régi `?lang=en` hivatkozás és a megjegyzett választás is az
  angol címre visz.
- A sitemapban mind a két nyelv címei benne vannak.
- Az önálló elemzéseknek (`adatelemzesek/`) és a módszertannak nincs külön angol címe: ezek továbbra is `?lang=en` jelzővel váltanak.

Ellenőrzés: `python tests/test_angol_cimek.py`, `python tests/test_angol_browser.py`.

## Nem ellenőrizhető a tárból

`www.europhase.eu` átirányítása és a HTTPS-kényszerítés a GitHub Pages és a DNS beállítása; a régi `github.io` cím
301-gyel a `europhase.eu`-ra mutat (a workflow ezért `curl -L`-t használ).

## Fontos korlát: a modul-oldalak átirányítanak (2026-12-25)

A foldgaz.html, eromuvek.html és a többi modul-oldal megnyitáskor a főoldal megfelelő fejezetére ugrik. A kereső ezt
átirányításnak veszi, ezért ezek **nincsenek a sitemapban**, a canonicaljuk a főoldal. Ma a főoldal és az elemzések
(adatelemzesek/) indexelhetők külön. Ha a fejezetek is önállóan kereshetők legyenek, az átirányítást meg kell szüntetni
(vagy önálló tartalmi oldalakat kell készíteni) – ez szerkezeti döntés.
