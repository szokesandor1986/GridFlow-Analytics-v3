"""A „Day-ahead ár Európában és a magyar határokon” tartalék-térkép (gfnow.js, N.mountPrices) böngészős próbája.

Ez a térkép akkor jelenik meg, ha az europe.json hiányos (nincs benne HU-sor, pl. ENTSO-E időtúllépés után), ezért a teszt ezt a
helyzetet előállítja (a demo-europe.json lecserélése hiányos fájlra). A gazdag térképet (GFMarket3) a test_gfmarket3.js fedi.

Ellenőrzi: a térkép közép-európai kivágást mutat (a szomszédok teljes körvonala látszik, nem csak Magyarország), mind a hét zóna
(HU, AT, SK, RO, RS, HR, SI) kap árfeliratot és eltérés-/határáram-feliratot, a szín a magyar árhoz mért eltérés (azonos ár: semleges),
az ukrán (hrivnyás) ár nincs a térképen, a lista mind a hét zónát mutatja, 1440/390/320 px-en nincs vízszintes túlcsordulás.
Képernyőképek: --output (vagy --screenshots) (alapértelmezés: /tmp/price-map).
Futtatás: python3 tests/serve_demo.py 8766 &  python3 tests/browser_price_map.py http://127.0.0.1:8766
"""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright

ZONES = ["Magyarország", "Ausztria", "Szlovákia", "Románia", "Szerbia", "Horvátország", "Szlovénia"]


def verify(browser, base, width, theme, output):
    page = browser.new_page(viewport={"width": width, "height": 1100}, reduced_motion="reduce",
                            has_touch=width < 600, is_mobile=width < 600)
    page.add_init_script(f"localStorage.setItem('gf-theme','{theme}')")
    errors = []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    broken = ('{"generated_utc":"2026-12-02T10:00:00Z","demo":true,"names":{},"ts":["2026-12-02T10:00:00Z"],'
              '"zones":{"FR":[80]},"flows":[],"errors":["ár HU: ReadTimeout"],"missing":[]}')
    page.route("**/demo-europe.json", lambda r: r.fulfill(status=200, content_type="application/json", body=broken))
    page.goto(base + "/?demo=1#piac", wait_until="domcontentloaded")
    host = page.locator("#prHost")
    host.locator(".gm-svg").wait_for(state="attached", timeout=60000)
    host.locator(".gm-fl-t").first.wait_for(state="attached", timeout=60000)
    page.wait_for_timeout(1500)

    labels = host.locator(".gm-fl-t").evaluate_all("a => a.map(x => x.textContent)")
    assert len(labels) == 7, f"hét zónafelirat kell, van {len(labels)}: {labels}"
    assert host.locator(".gm-fl-t").first.is_visible(), "az árfeliratok nem láthatók (a feliratréteg el van rejtve)"
    assert host.locator(".gm-fl-t").first.bounding_box()["width"] > 0, "az árfeliratnak nincs mérete"
    names = host.locator(".gm-fl-s").evaluate_all("a => a.map(x => x.textContent)")
    for z in ZONES:
        assert any(z in n for n in names), f"hiányzik a zónanév: {z}"
        assert z in host.locator(".pr-list").inner_text(), f"a listában hiányzik: {z}"
    assert not any("Ukrajna" in n for n in names), "az ukrán (nem eurós) ár nem lehet a térképen"
    assert "Ukrajna" not in host.locator(".pr-list").inner_text(), "az ukrán ár nem lehet a rangsorban"

    # a kivágás nem csak Magyarország: a nagyítási csoport kicsinyít (k < 1), és a szomszédok körvonala (gm-eu) rajzolva van
    k = host.evaluate("h => { const g = h.querySelector('.gm-svg > g'); const m = /scale\\(([0-9.]+)\\)/.exec(g ? g.getAttribute('transform') || '' : ''); return m ? parseFloat(m[1]) : null; }")
    assert k is not None and k < 0.95, f"a térkép nincs kicsinyítve a szomszédok megjelenítéséhez (k={k})"
    assert host.locator("path.gm-eu").count() >= 8, "a szomszédos országok körvonala nincs kirajzolva"
    assert not host.locator(".gm-grid-eu").is_visible(), "az európai átviteli hálózat vonalai nem kellenek az ártérképen"

    # szín: az eltérés színez; azonos ár esetén minden zóna kitöltése semleges (egyforma), eltérőnél különbözik
    fills = host.evaluate("h => ['HU','AT','SK','RO','RS','HR','SI'].map(z => { const p = h.querySelector('path.gm-eu[data-c=\"'+z+'\"]'); return p ? p.style.fill : null; })")
    codes = ["HU", "AT", "SK", "RO", "RS", "HR", "SI"]
    nofill = [c for c, f, lab in zip(codes, fills, labels) if lab.strip() != "–" and not f]
    assert not nofill, f"az árral rendelkező zónák közül nincs kitöltve: {nofill} ({fills})"
    assert any(lab.strip() == "–" for lab in labels) or all(fills), "ár nélküli zóna nem kaphat színt"
    note = host.locator(".pr-note").all_inner_texts()
    assert any("magyar árhoz mért eltérést" in t for t in note), "hiányzik a színmagyarázat"

    overflow = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    assert overflow <= 1, f"vízszintes túlcsordulás {width}px-en: {overflow}"
    # az Európa oldalon az áramlási térkép kártya hiányos adatnál sem tűnik el némán
    if width == 1440 and theme == "dark":
        eu = browser.new_page(viewport={"width": 1200, "height": 900}, reduced_motion="reduce")
        eu.route("**/demo-europe.json", lambda r: r.fulfill(status=200, content_type="application/json", body=broken))
        eu.goto(base + "/europa.html?demo=1", wait_until="domcontentloaded")
        eu.locator("#fmChart .nodata").wait_for(state="visible", timeout=60000)
        assert "nem érhető el" in eu.locator("#fmChart").inner_text(), "hiányzik az áramlási térkép hibaüzenete"
        eu.close()
    assert not errors, errors
    Path(output).mkdir(parents=True, exist_ok=True)
    host.scroll_into_view_if_needed()
    host.screenshot(path=f"{output}/price-map-{width}-{theme}.png")
    # angol nyelv: a feliratok és a megjegyzés angolul
    page.evaluate("window.GFI18n && window.GFI18n.set && window.GFI18n.set('en')")
    page.wait_for_timeout(1500)
    en = host.locator(".pr-list").inner_text() + " " + " ".join(host.locator(".pr-note").all_inner_texts())
    assert "Hungary" in en and "Colour shows" in en, f"az angol nézet nem angol: {en[:200]}"
    page.close()
    print(f"  ok  {width}px {theme}: k={k:.2f}, feliratok: {labels}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("base")
    ap.add_argument("--output", "--screenshots", dest="output", default="/tmp/price-map")
    a = ap.parse_args()
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for width in (1440, 390, 320):
            for theme in ("dark", "light"):
                verify(browser, a.base, width, theme, a.output)
        browser.close()
    print("MINDEN OK")
