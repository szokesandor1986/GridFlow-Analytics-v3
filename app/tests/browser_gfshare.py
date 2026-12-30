"""Kép készítése és megosztás előkészítése valós böngészőben, demo adattal.
Fejezetenként ott a fényképezőgomb; kattintásra párbeszédablak jön 1920×1080-as előnézettel, szerkeszthető szöveggel, PNG-letöltéssel,
LinkedIn-hivatkozással; a gomb nem küld semmit; HU/EN; sötét/világos; 1440 és 390 px; nincs túlcsordulás és oldalhiba.
Használat: python3 tests/browser_gfshare.py http://127.0.0.1:8765"""
import sys
from playwright.sync_api import sync_playwright

fails = []
# melyik fejezet melyik főoldalon van (E02), és az adott oldalon hány fejezetnek van fényképezőgombja
PAGE = {"piac": ("piac.html", 2), "europa": ("piac.html", 2), "forgotomeg": ("stabilitas.html", 2), "gaz": ("magyar-foldgaz.html", 1)}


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
    file, n_cam = PAGE[sec]
    page.goto(f"{base}/{file}?demo&lang={lang}#{sec}", wait_until="networkidle")
    page.wait_for_timeout(1800)
    cams = page.locator("main section.spa-sec .gf-cam").count()
    check(cams == n_cam, f"{tag}: az oldal minden fejezetének van fényképezőgombja ({cams})")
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
    check(d.suggested_filename.startswith(f"europhase-{sec}-") and d.suggested_filename.endswith(".png"), f"{tag}: a letöltött fájl neve {d.suggested_filename}")
    with open(d.path(), "rb") as f:
        head = f.read(8)
    check(head == b"\x89PNG\r\n\x1a\n", f"{tag}: a letöltés valódi PNG")
    # SVG-export: valódi SVG, a böngésző képként be tudja tölteni, mérete a PNG-vel egyezik
    check(page.evaluate("document.querySelector('[data-act=svg]').disabled") is False, f"{tag}: az SVG-letöltés elérhető")
    with page.expect_download() as sdl:
        page.locator('[data-act="svg"]').click()
    sd = sdl.value
    check(sd.suggested_filename.startswith(f"europhase-{sec}-") and sd.suggested_filename.endswith(".svg"), f"{tag}: az SVG neve {sd.suggested_filename}")
    with open(sd.path(), encoding="utf-8") as f:
        svgtxt = f.read()
    check(svgtxt.startswith("<?xml") and f'viewBox="0 0 {want[0]} {want[1]}"' in svgtxt and "Szőke Sándor" in svgtxt and ">EuroPhase<" in svgtxt, f"{tag}: az SVG tartalmazza a méretet, az arculatot és a készítőt")
    sv = page.evaluate("""(t)=>new Promise(res=>{const i=new Image();i.onload=()=>res([i.naturalWidth,i.naturalHeight]);i.onerror=()=>res(null);i.src=URL.createObjectURL(new Blob([t],{type:'image/svg+xml'}))})""", svgtxt)
    check(sv == want, f"{tag}: az SVG képként betölthető és {want} méretű ({sv})")
    if tag.startswith("1440px dark"):
        page.evaluate("""(t)=>{const i=new Image();i.id='svgchk';i.style.cssText='position:fixed;left:0;top:0;width:960px;z-index:99999;background:#fff';i.src=URL.createObjectURL(new Blob([t],{type:'image/svg+xml'}));document.body.appendChild(i)}""", svgtxt)
        page.wait_for_timeout(500)
        page.screenshot(path="/tmp/gfshare_svg_check.png")
        page.evaluate("document.getElementById('svgchk').remove()")
    # hivatkozásmásolás és Reddit
    rd = page.locator('[data-act="rd"]').get_attribute("href")
    check(rd.startswith("https://www.reddit.com/submit?url=") and ("%23" + sec) in rd and "demo" not in rd and "title=" in rd, f"{tag}: a Reddit-hivatkozás a fejezet hivatkozását viszi, demó jelző nélkül")
    page.locator('[data-act="link"]').click()
    page.wait_for_timeout(200)
    nt = page.locator(".gfsh-note").inner_text()
    check(("#" + sec) in nt or "vágólapon" in nt or "copied" in nt.lower(), f"{tag}: a hivatkozásmásolás visszajelez ({nt[:60]})")
    check(not [u for u in requests[n0:] if "reddit" in u], f"{tag}: nincs automatikus Reddit-hívás")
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


def run_analysis(browser, base, width, lang, name, inline):
    """Az adatvezérelt elemzés saját gombja: külön megnyitott oldalon és a főoldalon belül; a kép és a szöveg az elemzésé."""
    tag = f"{width}px {lang} {'az Elemzések oldalon belül' if inline else 'külön oldal'} {name}"
    ctx = browser.new_context(viewport={"width": width, "height": 900 if width > 600 else 844}, reduced_motion="reduce", accept_downloads=True)
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    if inline:
        page.goto(f"{base}/elemzesek.html?demo=1&lang={lang}#elemzesek", wait_until="networkidle")
        link = page.locator(f'#elemzesek a[href*="adatelemzesek/{name}.html"]').first   # a lista hivatkozása; a „Kérdések Európáról” rész linkje külön oldalra visz
        link.wait_for(state="attached", timeout=30000)
        link.evaluate("a => a.click()")
        root = ".an-inline"
    else:
        page.goto(f"{base}/adatelemzesek/{name}.html?demo=1&lang={lang}", wait_until="networkidle")
        root = "main.an"
    btn = page.locator(f"{root} .an-hero .gf-cam")
    btn.wait_for(state="attached", timeout=30000)
    page.wait_for_timeout(3000)
    check(btn.count() == 1, f"{tag}: egy megosztás-gomb az elemzés fejlécében")
    label = btn.get_attribute("aria-label")
    check(("analysis" in label.lower()) if lang == "en" else ("elemzésről" in label), f"{tag}: a gomb neve az elemzésről szól ({label})")
    title = page.evaluate(f"(document.querySelector('{root} .an-hero h1, {root} .an-hero .mod-title')||{{}}).textContent")
    btn.click()
    page.wait_for_selector(".gfsh-pv img", timeout=60000)
    dims = page.evaluate("(()=>{const i=document.querySelector('.gfsh-pv img');return [i.naturalWidth,i.naturalHeight]})()")
    want = [1080, 1350] if width < 700 else [1920, 1080]
    check(dims == want, f"{tag}: az előnézeti kép mérete {want} ({dims})")
    ta = page.locator("#gfshTxt").input_value()
    lines = ta.split("\n")
    check(lines[0] == title.strip(), f"{tag}: a posztszöveg az elemzés címével kezdődik ({lines[0][:50]})")
    url = next((ln for ln in lines if "http" in ln), "")
    check(url.endswith(f"/adatelemzesek/{name}.html"), f"{tag}: az elemzés saját hivatkozása, demó jelző és horgony nélkül ({url[-60:]})")
    period = ("Period:", "Data") if lang == "en" else ("Időszak:", "Adatok állása:")
    check(all(x in ta for x in period) and "DEMO" in ta, f"{tag}: forrás, időszak, adatállás és demójelölés a szövegben")
    with page.expect_download() as sdl:
        page.locator('[data-act="svg"]').click()
    with open(sdl.value.path(), encoding="utf-8") as f:
        svgtxt = f.read()
    check(sdl.value.suggested_filename.startswith(f"europhase-elemzes-{name}-") and all(x in svgtxt for x in period) and "DEMO" in svgtxt,
          f"{tag}: az SVG lábléce is viszi az időszakot és a demójelölést")
    page.keyboard.press("Escape")
    check(page.locator(".gfsh").count() == 0, f"{tag}: az Esc bezárja a párbeszédablakot")
    over = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    check(over <= 1 and not errors, f"{tag}: nincs túlcsordulás és oldalhiba ({over}, {errors[:1]})")
    ctx.close()


def main():
    base = sys.argv[1].rstrip("/")
    with sync_playwright() as p:
        b = p.chromium.launch()
        for width, theme, lang, sec in [(1440, "dark", "hu", "piac"), (1440, "light", "en", "forgotomeg"), (390, "dark", "hu", "europa"), (390, "light", "en", "gaz")]:
            run(b, base, width, theme, lang, sec)
        for width, lang, name, inline in [(1440, "hu", "nap-es-szel", False), (390, "en", "arak-europaban", False),
                                          (1440, "en", "arak-europaban", True), (390, "hu", "energiamerleg-es-nap", True)]:
            run_analysis(b, base, width, lang, name, inline)
        b.close()
    print("MINDEN OK" if not fails else f"{len(fails)} HIBA")
    sys.exit(1 if fails else 0)


main()
