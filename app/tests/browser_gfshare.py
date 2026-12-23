"""Kép készítése és megosztás előkészítése valós böngészőben, demo adattal.
Fejezetenként ott a fényképezőgomb; kattintásra párbeszédablak jön 1920×1080-as előnézettel, szerkeszthető szöveggel, PNG-letöltéssel,
LinkedIn-hivatkozással; a gomb nem küld semmit; HU/EN; sötét/világos; 1440 és 390 px; nincs túlcsordulás és oldalhiba.
Használat: python3 tests/browser_gfshare.py http://127.0.0.1:8765"""
import sys
from playwright.sync_api import sync_playwright

fails = []
IDS = ["halozat", "eromuvek", "piac", "europa", "forgotomeg", "idojaras", "gaz", "elemzesek", "adattar", "modszertan"]


def check(ok, msg):
    print(("ok   " if ok else "HIBA ") + msg)
    if not ok:
        fails.append(msg)


def run(browser, base, width, theme, lang, sec):
    tag = f"{width}px {theme} {lang} {sec}"
    ctx = browser.new_context(viewport={"width": width, "height": 900 if width > 600 else 844}, reduced_motion="reduce", accept_downloads=True)
    ctx.add_init_script("try{localStorage.setItem('gf-theme','%s')}catch(e){}" % theme)
    page = ctx.new_page()
    errors, requests = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("request", lambda r: requests.append(r.url))
    page.goto(f"{base}/index.html?demo&lang={lang}#{sec}", wait_until="networkidle")
    page.wait_for_timeout(1800)
    cams = page.locator("main section.spa-sec .gf-cam").count()
    check(cams == len(IDS), f"{tag}: minden fejezetnek van fényképezőgombja ({cams})")
    btn = page.locator(f"#{sec} .gf-cam")
    name = btn.get_attribute("aria-label")
    check(("image" in name.lower()) if lang == "en" else ("kép" in name.lower()), f"{tag}: a gomb elérhető neve a nyelven szól ({name})")
    n0 = len(requests)
    btn.click()
    page.wait_for_selector(".gfsh-pv img", timeout=60000)
    dims = page.evaluate("(()=>{const i=document.querySelector('.gfsh-pv img');return [i.naturalWidth,i.naturalHeight]})()")
    want = [1080, 1350] if width < 700 else [1920, 1080]
    check(dims == want, f"{tag}: az előnézeti kép mérete {want} ({dims})")
    # nem üres kép: a vászonról mintát veszünk (a háttértől eltérő pixelek)
    var = page.evaluate("""()=>new Promise(res=>{const i=document.querySelector('.gfsh-pv img'),c=document.createElement('canvas');c.width=192;c.height=Math.round(192*i.naturalHeight/i.naturalWidth);const g=c.getContext('2d');g.drawImage(i,0,0,c.width,c.height);
      const d=g.getImageData(0,0,c.width,c.height).data,b=[d[0],d[1],d[2]];let n=0;for(let k=0;k<d.length;k+=4){if(Math.abs(d[k]-b[0])+Math.abs(d[k+1]-b[1])+Math.abs(d[k+2]-b[2])>60)n++}res(n)})""")
    check(var > 400, f"{tag}: a kép tartalmaz rajzolt elemeket ({var} px)")
    ta = page.locator("#gfshTxt").input_value()
    check(("#" + sec) in ta and ("demo" not in ta) and ("lang=" not in ta), f"{tag}: a posztszöveg a fejezet hivatkozását tartalmazza, demó jelző nélkül")
    check(("Source:" in ta) if lang == "en" else ("Adatforrás:" in ta), f"{tag}: a posztszöveg a nyelven szól")
    li = page.locator('[data-act="li"]').get_attribute("href")
    check(li.startswith("https://www.linkedin.com/feed/?shareActive=true&text="), f"{tag}: a LinkedIn-gomb a saját szerkesztőt nyitja")
    check(page.evaluate("document.querySelector('.gfsh-p').disabled") is False, f"{tag}: a letöltés elérhető")
    with page.expect_download() as dl:
        page.locator('[data-act="dl"]').click()
    d = dl.value
    check(d.suggested_filename.startswith(f"gridflow-{sec}-") and d.suggested_filename.endswith(".png"), f"{tag}: a letöltött fájl neve {d.suggested_filename}")
    with open(d.path(), "rb") as f:
        head = f.read(8)
    check(head == b"\x89PNG\r\n\x1a\n", f"{tag}: a letöltés valódi PNG")
    check(not [u for u in requests[n0:] if "linkedin" in u], f"{tag}: a kép készítése és a letöltés nem hív LinkedIn-t (nincs automatikus közzététel)")
    # a gomb ott van a látható területen, és a párbeszédablak a képernyőn belül marad
    box = page.evaluate("(()=>{const r=document.querySelector('.gfsh').getBoundingClientRect();return [r.left,r.right,innerWidth]})()")
    check(box[0] >= -1 and box[1] <= box[2] + 1, f"{tag}: a párbeszédablak befér a képernyőre")
    page.keyboard.press("Escape")
    check(page.locator(".gfsh").count() == 0, f"{tag}: az Esc bezárja a párbeszédablakot")
    focused = page.evaluate(f"document.activeElement===document.querySelector('#{sec} .gf-cam')")
    check(focused, f"{tag}: bezárás után a fókusz a gombra tér vissza")
    over = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    check(over <= 1, f"{tag}: nincs vízszintes túlcsordulás ({over})")
    check(not errors, f"{tag}: nincs oldalhiba {errors[:1]}")
    ctx.close()


def main():
    base = sys.argv[1].rstrip("/")
    with sync_playwright() as p:
        b = p.chromium.launch()
        for width, theme, lang, sec in [(1440, "dark", "hu", "piac"), (1440, "light", "en", "forgotomeg"), (390, "dark", "hu", "europa"), (390, "light", "en", "gaz")]:
            run(b, base, width, theme, lang, sec)
        b.close()
    print("MINDEN OK" if not fails else f"{len(fails)} HIBA")
    sys.exit(1 if fails else 0)


main()
