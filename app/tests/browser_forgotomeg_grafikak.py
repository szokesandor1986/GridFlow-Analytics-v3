"""Forgó tömeg grafikák (hőtérkép és zónasáv) valós böngészőben, demo adattal:
a hőtérkép mezőiben ott az érték, a legnagyobb és a legkisebb mező kerettel jelölt, a jelmagyarázat magyarázza a kereteket,
a magyarázó szöveg nem a témától függő „sötétebb” szót használja, a zónasávban a magyar sor kiemelt;
HU/EN, sötét/világos, 1440/390 px, nincs oldalszintű túlcsordulás és oldalhiba.
Használat: python3 tests/browser_forgotomeg_grafikak.py http://127.0.0.1:8765"""
import sys
from playwright.sync_api import sync_playwright

ACC = "áéíóöőúüű"
fails = []


def check(ok, msg):
    print(("ok   " if ok else "HIBA ") + msg)
    if not ok:
        fails.append(msg)


def run(browser, base, width, theme, lang):
    tag = f"{width}px {theme} {lang}"
    ctx = browser.new_context(viewport={"width": width, "height": 900 if width > 600 else 844}, reduced_motion="reduce")
    ctx.add_init_script("try{localStorage.setItem('gf-theme','%s')}catch(e){}" % theme)
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(f"{base}/stabilitas.html?demo&lang={lang}#forgotomeg", wait_until="networkidle")
    page.wait_for_selector("#forgotomeg #cHeat svg", timeout=30000, state="attached")
    page.wait_for_selector("#forgotomeg #cZones .zr", timeout=30000, state="attached")
    page.locator("#tInLong").click()        # a hőtérkép a „Hosszabb távon”, a zónasáv a „Zónák” fülön van (E12)
    check(page.locator("#forgotomeg #cHeat").is_visible(), f"{tag}: a hőtérkép a saját fülén látszik")
    if width >= 600:  # a hőtérkép a kész elrendezés szélességéhez igazodik; megvárjuk az újrarajzolást
        page.wait_for_function("document.querySelectorAll('#forgotomeg #cHeat svg')[0].querySelectorAll('text[aria-hidden=true]').length>=192", timeout=15000)
    page.wait_for_timeout(600)
    heat = page.locator("#forgotomeg #cHeat")
    chart = heat.locator("svg").first
    texts = chart.locator("text").evaluate_all("els=>els.filter(e=>/^[\\d,.\\s\u00a0]+$/.test(e.textContent.trim()) && e.getAttribute('aria-hidden')==='true').map(e=>e.textContent)")
    wide = width >= 600
    if wide:
        check(len(texts) >= 24 * 8, f"{tag}: a hőtérkép mezőiben ott az érték ({len(texts)} db)")
    else:
        check(len(texts) == 0, f"{tag}: keskeny kijelzőn nincs szám a mezőkben (olvashatatlan lenne)")
    rects = chart.locator("rect[style*='stroke-width:2']").count()
    check(rects == 2, f"{tag}: két szélsőérték-keret ({rects})")
    dashed = chart.locator("rect[style*='stroke-dasharray']").count()
    check(dashed == 1, f"{tag}: a legkisebb mező szaggatott keretű")
    legend = heat.locator(".legend").inner_text().lower()
    want = ("largest", "smallest") if lang == "en" else ("legnagyobb", "legkisebb")
    check(all(w in legend for w in want), f"{tag}: a jelmagyarázat magyarázza a kereteket")
    hint = heat.inner_text().lower()
    check("sötétebb" not in hint and "darker" not in hint, f"{tag}: a szöveg nem a témától függő „sötétebb” szót használja")
    if lang == "en":
        check(not any(c in ACC for c in legend), f"{tag}: nincs magyar maradék a jelmagyarázatban")
    page.locator("#tInZone").click()
    me = page.locator("#forgotomeg #cZones .zr.me")
    check(me.count() == 1, f"{tag}: a zónasávban pontosan egy kiemelt sor")
    if me.count() == 1:
        name = me.inner_text().lower()
        check("hungary" in name if lang == "en" else "magyarország" in name, f"{tag}: a kiemelt sor Magyarország")
    over = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    check(over <= 1, f"{tag}: nincs vízszintes túlcsordulás ({over})")
    check(not errors, f"{tag}: nincs oldalhiba {errors[:1]}")
    ctx.close()


def main():
    base = sys.argv[1].rstrip("/")
    with sync_playwright() as p:
        b = p.chromium.launch()
        for width, theme, lang in [(1440, "dark", "hu"), (1440, "light", "en"), (390, "dark", "hu"), (390, "light", "en")]:
            run(b, base, width, theme, lang)
        b.close()
    print("MINDEN OK" if not fails else f"{len(fails)} HIBA")
    sys.exit(1 if fails else 0)


main()
