#!/usr/bin/env python3
"""A kérdések előnézeti képei a saját rajzainkból és térképeinkből: assets/elonezet/<név>-<dark|light>.webp, illetve <név>.webp, ha a rajz mindkét témában sötét (E55, E81).

Kézzel futtatandó, ha egy rajz változik (Playwright és Pillow kell hozzá, ezért nem része a közzétételnek):
    python scripts/build_previews.py            # mind
    python scripts/build_previews.py nuclear phs
A képek elvi rajzok és állandó térképek: a feliratokat elrejtjük (így magyarul és angolul is ugyanaz a kép jó), mért adatot nem tartalmaznak, ezért nem évülnek el.
Ami friss adatból készül, azt az assets/gfkerdes.js rajzolja a böngészőben.
"""
import io
import pathlib
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / "assets" / "elonezet"
W, H, PORT = 760, 428, 8897
ISO = "nuclear ccgt chp coal hydro hydrores wind solar geo ocgt offshore tidal csp wte battery phs h2 fly hvdc pst syn inv".split()
NEXT = '#cTour button:has-text("Tovább")'
TOUR = "#cTour svg.tr-svg"


def shot(url, sel, clicks=(), one=False, fit="fill", part=None, first=False, block=None):
    """url, a rajz helye, mit kell előtte megnyomni; one: mindkét témában sötét, egy kép elég; fit: fill = a kártya arányára vágva, box = a rajz köré vágva, körben üres hellyel;
    part: a kivágás (bal, fent, szélesség) a rajz méretéhez képest; first: nem a legnagyobb, hanem az első rajz;
    block: adatfájl, amelyet nem kap meg az oldal (így a térképre nem kerül mért adat)"""
    return dict(url=url, sel=sel, clicks=clicks, one=one, fit=fit, part=part, first=first, block=block)


SHOTS = {n: shot(f"technologia.html?t={n}&demo", "#tcPic > svg", fit="box") for n in ISO}
SHOTS.update({
    "kieses": shot("stabilitas.html?demo#cTour", TOUR, [NEXT] * 2, one=True),
    "kieses3000": shot("stabilitas.html?demo&dp=3000#cTour", TOUR, [NEXT] * 1, one=True),
    "lanc": shot("stabilitas.html?demo#cTour", TOUR, [NEXT] * 6, one=True),
    "forgoresz": shot("stabilitas.html?demo#cAnim", "#cAnim svg", fit="box", first=True),
    "phs-rajz": shot("technologia.html?t=phs&demo", "#engHost .tr-main svg", one=True),
    "battery-rajz": shot("technologia.html?t=battery&demo", "#engHost .tr-main svg", one=True),
    "villamos": shot("technologia.html?t=nuclear&nezet=villamos&demo", "#engHost svg", fit="box"),
    "napkoveto": shot("technologia.html?t=solar&demo#napkoveto", "#napkoveto .tr-main svg", one=True),
    "eromuterkep": shot("index.html?demo#europa-most", "#euMap svg", part=(0.17, 0.2, 0.6)),
    "halozat": shot("index.html?r=grid&demo#europa-most", "#euMap svg", part=(0.17, 0.2, 0.6)),
    "gazhalozat": shot("gaz-halozat.html?demo#gaz-halozat", "#gaz-halozat .at-map canvas", part=(0.14, 0.02, 0.72), block="demo-gas.json"),
})


def frame(png, s, theme):
    from PIL import Image, ImageChops
    im = Image.open(io.BytesIO(png)).convert("RGB")
    if s["part"]:
        x, y, w = s["part"]
        x, y, w = x * im.width, y * im.height, w * im.width
        im = im.crop((int(x), int(y), int(x + w), int(y + w * H / W)))
    elif s["fit"] == "box":
        back = im.getpixel((3, 3))
        box = ImageChops.difference(im, Image.new("RGB", im.size, back)).convert("L").point(lambda v: 255 if v > 14 else 0).getbbox() or (0, 0, *im.size)
        im = im.crop(box)
        k = min(W * 0.93 / im.width, H * 0.9 / im.height)
        im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        out = Image.new("RGB", (W, H), back)
        out.paste(im, ((W - im.width) // 2, (H - im.height) // 2))
        return out
    w = min(im.width, im.height * W / H)
    h = w * H / W
    x, y = (im.width - w) / 2, (im.height - h) / 2
    return im.crop((int(x), int(y), int(x + w), int(y + h))).resize((W, H), Image.LANCZOS)


def work(jobs):
    """Egy szál: saját böngésző, a neki jutó képekkel."""
    from playwright.sync_api import sync_playwright
    bad = []
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--no-proxy-server"])
        for name, theme in jobs:
            s = SHOTS[name]
            page = browser.new_page(viewport={"width": 1366, "height": 900}, reduced_motion="reduce", device_scale_factor=2)
            page.add_init_script(f"localStorage.setItem('gf-theme', '{theme}');CanvasRenderingContext2D.prototype.fillText=CanvasRenderingContext2D.prototype.strokeText=()=>{{}}")
            if s["block"]:
                page.route("**/" + s["block"] + "*", lambda r: r.abort())
            try:
                page.goto(f"http://127.0.0.1:{PORT}/{s['url']}", wait_until="load")
                page.wait_for_selector(s["sel"], timeout=20000)
                for c in s["clicks"]:
                    page.locator(c).first.click()
                    page.wait_for_timeout(200)
                page.wait_for_timeout(1500)
                # a legnagyobb rajz a megadott helyen; a fejléc és a lebegő gombok nem takarhatnak bele
                page.evaluate("""([s,first])=>{const L=[...document.querySelectorAll(s)].filter(e=>e.getBoundingClientRect().width>60);if(!first)L.sort((a,b)=>{const A=a.getBoundingClientRect(),B=b.getBoundingClientRect();return B.width*B.height-A.width*A.height});L[0].setAttribute('data-shot','1')}""", [s["sel"], s["first"]])
                page.add_style_tag(content="body *{visibility:hidden!important}[data-shot],[data-shot] *{visibility:visible!important}[data-shot] text,[data-shot] foreignObject{visibility:hidden!important}")
                page.locator("[data-shot]").scroll_into_view_if_needed()
                page.wait_for_timeout(300)
                file = OUT / (name + ("" if s["one"] else "-" + theme) + ".webp")
                frame(page.locator("[data-shot]").screenshot(), s, theme).save(file, "WEBP", quality=80, method=6)
                print(file.name, file.stat().st_size // 1024, "kB", flush=True)
            except Exception as e:                                           # egy hibás kép miatt a többi elkészül
                bad.append(f"{name}-{theme}: {str(e)[:160]}")
            page.close()
        browser.close()
    return bad


def main(names):
    OUT.mkdir(parents=True, exist_ok=True)
    jobs = [(n, t) for n in (names or SHOTS) for t in (("dark",) if SHOTS[n]["one"] else ("dark", "light"))]
    server = subprocess.Popen([sys.executable, str(ROOT / "tests" / "serve_demo.py"), str(PORT)], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        import time
        time.sleep(1.5)
        with ThreadPoolExecutor(4) as pool:
            bad = sum(pool.map(work, [jobs[i::4] for i in range(4)]), [])
    finally:
        server.terminate()
    for b in bad:
        print("HIBA", b)
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
