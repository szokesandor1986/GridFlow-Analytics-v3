"""A készítői blokk és a téma-javítások böngészős ellenőrzése: python3 tests/browser_gfcreator.py <url>
- lábléc és Rólunk-kártya HU/EN, a Rólunk-link megnyitja a kártyát, nincs oldalhiba és vízszintes túlcsordulás (1440, 390),
- világos és sötét témában a lábléc és a „Napi terhelés” szakasz címe eléri a 4,5:1 kontrasztot,
- üres LinkedIn-konfigurációnál nincs LinkedIn-hivatkozás, érvényesnél van, biztonságos attribútumokkal."""
import sys
from playwright.sync_api import sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000").rstrip("/")
CONTRAST = """(sel) => { const e = document.querySelector(sel); if (!e) return null;
  const P = c => { const m = c.match(/rgba?\\(([^)]+)\\)/)[1].split(/[ ,\\/]+/).map(Number); return {r: m[0], g: m[1], b: m[2], a: m.length > 3 ? m[3] : 1}; };
  const L = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
  let bg = null, x = e; while (x) { const c = P(getComputedStyle(x).backgroundColor); if (c.a > 0) { bg = c; break; } x = x.parentElement; }
  if (!bg) bg = P(getComputedStyle(document.documentElement).backgroundColor); if (bg.a === 0) bg = {r: 255, g: 255, b: 255, a: 1};
  const fg = P(getComputedStyle(e).color), a = L(fg), b = L(bg); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); }"""
fails = []


def check(ok, msg):
    print(("  ok   " if ok else "  HIBA ") + msg)
    if not ok: fails.append(msg)


def scroll_bottom(pg):
    h0 = 0
    for _ in range(8):
        pg.evaluate("window.scrollTo(0, document.body.scrollHeight)"); pg.wait_for_timeout(900)
        h = pg.evaluate("document.body.scrollHeight")
        if h == h0: break
        h0 = h


with sync_playwright() as p:
    b = p.chromium.launch()
    for w, theme in ((1440, "light"), (1440, "dark"), (390, "light")):
        ctx = b.new_context(viewport={"width": w, "height": 820}, reduced_motion="reduce")
        ctx.add_init_script("try{localStorage.setItem('gf-theme','%s')}catch(e){}" % theme)
        pg = ctx.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto(BASE + "/magyarorszag.html?demo", wait_until="networkidle")
        tag = f"{w}-{theme}"
        scroll_bottom(pg)
        foot = pg.locator("footer.site [data-gf-creator=footer]")
        txt = foot.text_content()
        check("Szőke Sándor" in txt and "Készítette" in txt and "Rólunk" in txt, f"{tag}: HU lábléc-blokk ({txt[:40]!r})")
        check(pg.locator("footer.site a[href*=linkedin]").count() == 1 and "455774105" in pg.locator("footer.site a[href*=linkedin]").get_attribute("href"), f"{tag}: a beállított LinkedIn-profil megjelenik a láblécben")
        pg.evaluate("GFCreator.config.linkedin='';document.dispatchEvent(new CustomEvent('gf-language'))"); pg.wait_for_timeout(200)
        check(pg.locator("footer.site a[href*=linkedin]").count() == 0, f"{tag}: üres konfigurációnál nincs LinkedIn-hivatkozás")
        check(pg.evaluate(CONTRAST, "footer.site .gf-foot-brand") >= 4.5, f"{tag}: lábléc-szöveg kontrasztja")
        check(pg.evaluate(CONTRAST, "footer.site .gf-foot-src") >= 4.5, f"{tag}: lábléc-forráslista kontrasztja")
        if w == 1440:
            pg.locator("#napigorbek").scroll_into_view_if_needed(); pg.wait_for_selector("#h-day", timeout=15000)      # a napi görbék modulja a közelébe érve töltődik
            pg.evaluate("document.getElementById('h-day').scrollIntoView()"); pg.wait_for_timeout(1200)
            check(pg.evaluate(CONTRAST, "#h-day") >= 4.5, f"{tag}: „Napi terhelés” cím kontrasztja")
        pg.evaluate("GFCreator.config.linkedin='https://www.linkedin.com/in/pelda-profil/';document.dispatchEvent(new CustomEvent('gf-language'))")
        scroll_bottom(pg)
        li = pg.locator("footer.site a[href*=linkedin]")
        check(li.count() == 1 and "noopener" in (li.get_attribute("rel") or "") and li.get_attribute("target") == "_blank", f"{tag}: érvényes URL-nél biztonságos LinkedIn-hivatkozás")
        pg.evaluate("GFI18n.set('en')"); pg.wait_for_timeout(600)
        t2 = foot.text_content()
        check("Created by" in t2 and "About us" in t2 and "Készít" not in t2, f"{tag}: EN lábléc-blokk")
        pg.evaluate("GFI18n.set('hu')"); pg.wait_for_timeout(400)
        pg.locator("footer.site [data-gf-about]").click(); pg.wait_for_timeout(2500)
        card = pg.locator("#keszito")
        check(card.count() == 1 and card.is_visible() and "Szőke Sándor" in card.inner_text(), f"{tag}: a Rólunk-link megnyitja a Készítő kártyát")
        check(pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"{tag}: nincs vízszintes túlcsordulás")
        check(not errs, f"{tag}: nincs oldalhiba {errs[:1]}")
        ctx.close()
    b.close()
print("minden ellenőrzés rendben" if not fails else f"{len(fails)} hiba")
sys.exit(1 if fails else 0)
