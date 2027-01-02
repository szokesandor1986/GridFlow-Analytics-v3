"""A többoldalas váz (E02) böngésző nélküli ellenőrzése:
  - a tárban lévő főoldalak, a gf.js menüje és minden JavaScript nélküli menü pontosan az, amit a scripts/build_pages.py ír,
  - a publish.py menüje ugyanez,
  - minden főoldalnak saját címe, leírása, kérdése és megosztóképe van, magyarul és angolul,
  - az egyoldalas felület MINDEN horgonya és minden modulfájl létező célra visz (a lista itt rögzített, nem az építőből jön),
  - minden oldal betölti a moduljai szkriptjeit, és nem tölt be fölösleges nagy fájlt.
Futtatás:  python -I tests/test_oldalak.py"""
import contextlib
import io
import json
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path[:0] = [str(ROOT / "scripts"), str(ROOT)]
import build_pages as bp                                                     # noqa: E402

FAIL, COUNT = [], 0

# A 2026-12-25-i egyoldalas felület (main, 7d7a4a6 előtti index.html) horgonyai: menüpontok, álnevek, a szövegben hivatkozott dobozok.
LEGACY = {
    "magyarorszag.html": ["most", "rendszerallapot", "figyelo", "integrated-map", "napigorbek", "nowHost", "nowMapBox", "nowWatch",
                          "rzHost", "magyar-nap"],
    "magyar-rendszerallapot.html": ["reszletes", "nowDailyTitle"],
    "magyar-kiesesek.html": ["outHost"],
    "magyar-halozat.html": ["halozat", "net", "netMap", "cnHost", "hatarok"],
    "magyar-idojaras.html": ["idojaras", "wxHost"],
    "magyar-aszaly.html": ["aszaly"],
    "magyar-eromuvek.html": ["eromuvek", "pvHost", "plant-production", "chpHost"],
    "technologia.html": ["engHead", "engHost"],
    "piac.html": ["piac", "terkepek", "prHost", "europa", "tabPiacEu", "piacEu"],
    "magyar-piac.html": ["tabPiacHu", "piacHu", "gfPriceCal", "gfOutlook"],
    "magyar-foldgaz.html": ["gaz", "gzHost", "gzOutHost"],
    "stabilitas.html": ["forgotomeg"],
    "elemzesek.html": ["ar-film", "europai-kerdesek", "eaHost"], "tarolas.html": ["akku", "nowBattery", "kerdes-tarozo", "tarozo"],
    "magyar-elemzesek.html": ["elemzesek", "anReader"], "rampak.html": ["flexHost"], "kiegyenlites.html": ["regHost"],
    "tudasbazis.html": ["katalogus", "polc-tar", "polc-hal"], "egyensuly.html": ["magyarazo"], "kerdesek.html": ["osszes-kerdes"], "orszagok-tablazat.html": ["allapot"],
    "adattar.html": ["adattar", "historikus", "archive-browser", "gfHistoryCompare"],
    "adatok.html": ["modszertan"],
}
# Modulfájl -> hová visz, ha közvetlenül nyitják meg (a régi hivatkozások és a keresők miatt)
MODULES = {
    "fooldal.html": "magyarorszag.html#most", "figyelo.html": "magyarorszag.html#most", "muszaki.html": "magyar-rendszerallapot.html#tipusonkent",
    "rendszerkep.html": "magyarorszag.html#napi", "idojaras.html": "magyar-idojaras.html#idojaras", "aszaly.html": "magyar-aszaly.html#aszaly",
    "foldgaz.html": "magyar-foldgaz.html#gaz", "hatarok.html": "magyar-halozat.html#hatarok", "europa.html": "piac.html#europa",
    "nemzetkozi.html": "orszagok.html#orszagtabla", "forgotomeg.html": "stabilitas.html#forgotomeg", "stresszradar.html": "kiegyenlites.html#kiegyenlites",
    "magyarazo.html": "egyensuly.html#magyarazo", "historikus.html": "adattar.html#adattar", "modszertan.html": "adatok.html#modszertan",
    "rolunk.html": "adatok.html#rolunk", "modul-eromuvek.html": "magyar-eromuvek.html#eromuvek", "modul-elemzesek.html": "magyar-elemzesek.html#elemzesek",
}


def check(ok, msg):
    global COUNT
    COUNT += 1
    if not ok:
        FAIL.append(msg)
        print("  HIBA " + msg)


def read(name):
    return (ROOT / name).read_text(encoding="utf-8")


def ids_of(name):
    return re.findall(r'<[^>]*?\sid="([^"]+)"', re.sub(r"<script\b.*?</script>|<!--.*?-->", "", read(name), flags=re.S))


def js_object(name):
    return json.loads(re.search(r"var %s = (.*);\n" % name, read("assets/gf.js")).group(1))


print("[a kimenet az építő kimenete]")
stale = [p.relative_to(ROOT).as_posix() for p, t in bp.outputs().items() if p.read_text(encoding="utf-8") != t]
check(not stale, "elavult fájl, futtasd: python scripts/build_pages.py %s" % stale[:5])
with contextlib.redirect_stdout(io.StringIO()):
    check(bp.main(["--check"]) == 0, "a --check mód rendben")
import publish                                                               # noqa: E402
check(publish.ns_nav("../") == bp.noscript_nav("../"), "a publish.py menüje azonos az építőével")
M = bp.fomenu
check([t["t"][0] for t in M.TOPICS] == ["Rendszerkép", "Erőművek", "Piac és hálózat", "Stabilitás", "Földgáz", "Elemzések", "Tudásbázis"], "a hét téma, a jóváhagyott sorrendben (docs/EUROPHASE_NAVIGACIOS_AUDIT.md 5.2)")
check(set(M.PAGES) == {p["file"] for p in bp.PAGES}, "minden oldalnak van témája és menüpontja")
codes = lambda t: [c for k in ("panel", "row", "eu", "hu") for c in t.get(k, "").split()] + list(t.get("pair", ()))
primary = {c for t in [*M.TOPICS, M.OTHER] for c in codes(t) if c[0] != "~"}
related = {c[1:] for t in M.TOPICS for c in codes(t) if c[0] == "~"}
check(set(M.HOME) == primary and related <= primary, "minden pontnak egy elsődleges helye van; a kapcsolódó pontoké egy másik témában %s" % sorted(related - primary))
shown = primary | set(M.FOOT) | set(M.HUNGARY)
check(set(M.ITEMS) == shown, "minden felvett pont szerepel a menüben, a láblécben vagy a magyar kártyák között %s" % sorted(set(M.ITEMS) ^ shown))
check(all(M.ITEMS[c]["href"].split("#")[0].split("?")[0] in M.PAGES for c in set(M.ITEMS) - set(M.HOME)), "a csak kártyáról vagy láblécből elérhető pont olyan oldalra visz, amelynek van helye a menüben")
for t in M.TOPICS:
    panel, name = t["panel"].split(), t["t"][0]
    check(4 <= len(panel) <= 6 and panel[0] == t["first"], "%s: a panel rövid, négy–hat cél, az első a téma nyitóoldala (%d)" % (name, len(panel)))
    check(not any(re.search(r"Egyéb|További|Other|More", " ".join(M.ITEMS[c]["t"])) for c in panel), name + ": nincs gyűjtőnevű pont")
    rows = [t["row"].split()] if "row" in t else [[t["pair"][i], *t[side].split()] for i, side in enumerate(("eu", "hu"))]
    check({c for page, c in M.PAGES.items() if M.HOME[c][0] == t["id"]} <= {c for r in rows for c in r}, name + ": a téma minden oldala elérhető a második sorból")
    check(set(panel) <= {c.lstrip("~") for r in rows for c in r}, "%s: a panel minden célja a második sorban is ott van %s" % (name, sorted(set(panel) - {c.lstrip("~") for r in rows for c in r})))
    if "pair" in t:
        eu, hu = (M.ITEMS[c]["href"] for c in t["pair"])
        check("magyar" not in eu and "magyar" in hu, "%s: a területváltó valódi európai–magyar pár (%s ↔ %s)" % (name, eu, hu))
menu = M.template()
check(not re.search("mm-foot|gfCountries", menu) and all(menu.count('href="%s"' % M.ITEMS[c]["href"]) == int(c == M.ARCHIVE) for c in M.FOOT if c[0] == "A"), "a panelekben nincs ismétlődő alsó sor: az Adattár egyszer, a többi közös hivatkozás az Adatok oldalon és a láblécben van")
check(all('href="%s"' % M.ITEMS[c]["href"] in read("piac.html").split("<footer", 1)[1] for c in M.FOOT), "a lábléc minden közös hivatkozást tartalmaz")
for code, x in M.ITEMS.items():
    check(all(x["t"]) and (x["area"] is None or all(x["area"])), code + ": magyar és angol név")
    check(not re.search(r"áram(?!l|k)|GridFlow", " ".join(x["t"])), code + ": helyes szóhasználat")
hungarian = {"magyarorszag.html", "magyar-eromuvek.html", "magyar-piac.html", "magyar-foldgaz.html", "magyar-elemzesek.html", "magyar-halozat.html", "magyar-idojaras.html", "magyar-aszaly.html", "magyar-evek.html", "magyar-rendszerallapot.html", "magyar-kiesesek.html"}
check(hungarian - {"magyarorszag.html"} <= {M.ITEMS[c]["href"].split("#")[0] for c in M.HUNGARY} and all(M.ITEMS[c]["ask"] for c in M.HUNGARY), "a Magyarország minden oldala lista teljes")
for name in ("piac.html", "eromuvek.html", "gaz.html", "gaz-halozat.html", "elemzesek.html"):                                  # az európai oldalakon nincs magyar szakasz és magyar modul
    body = read(name).split('<main', 1)[1].split("</main>")[0]
    body = re.sub(r'<div class="mod" data-notitle data-only="#gz_cNb,#gz_cLng" data-scope="eu" data-src="foldgaz\.html">', "", body)       # az országos tároló- és LNG-táblázatok európai kivitele (E61)
    check(not re.search(r'data-src="(hatarok|stresszradar|forgotomeg|foldgaz|modul-eromuvek)\.html"|id="(gfPriceCal|gfOutlook|dayHost|pvHost|pvRun|gzHost|gzOutHost)"', body), name + ": csak európai tartalom")
check('id="piacEu" data-scope="eu"' in read("piac.html") and 'id="prHost" data-scope="eu"' in read("piac.html"), "a Piac oldal az európai kivitelt kéri")

print("[cím, leírás, kérdés, megosztókép]")
DEEP = bp.deep(bp.bodies())
for field in ("menu", "h1", "title", "desc"):
    for i, lang in enumerate(("magyar", "angol")):
        values = [p[field][i] for p in bp.PAGES]
        check(all(values) and len(set(values)) == len(values), "%s (%s): mind kitöltött és egyedi" % (field, lang))
for p in bp.PAGES:
    text = read(p["file"])
    head = text.split("</head>")[0]
    for i in (0, 1):
        check(len(p["title"][i]) <= 75, "%s: a cím elfér a találati listában (%d)" % (p["file"], len(p["title"][i])))
        check(60 <= len(p["desc"][i]) <= 190, "%s: a leírás hossza rendben (%d)" % (p["file"], len(p["desc"][i])))
        check(not re.search(r"áram(?!l|k)|GridFlow", p["title"][i] + p["desc"][i] + p["h1"][i]), p["file"] + ": helyes szóhasználat")
    url = bp.BASE if p["file"] == "index.html" else bp.BASE + p["file"]
    check(head.count('rel="canonical"') == 1 and '<link rel="canonical" href="%s">' % url in head, p["file"] + ": saját canonical")
    check('data-title-en="%s"' % bp.esc(p["title"][1]) in head, p["file"] + ": angol cím")
    check((ROOT / "assets" / "og" / (p["image"] + ".jpg")).read_bytes()[:2] == b"\xff\xd8", p["file"] + ": megosztókép")
    check(text.count('id="gfBuild"') == 1, p["file"] + ": pontosan egy verziósor")
    h1 = len(re.findall(r"<h1\b", text))
    check(h1 == (0 if p["file"] == "magyarorszag.html" else 1), p["file"] + ": egy h1 (a Magyarország oldalét a gfnow.js adja)")
    ids = ids_of(p["file"])
    check(len(ids) == len(set(ids)), "%s: nincs ismétlődő azonosító %s" % (p["file"], sorted({i for i in ids if ids.count(i) > 1})))
    lost = [i for i, _, _ in p.get("nav", ()) if i not in DEEP.get(p["file"], {}) and i not in ids and i not in bp.RUNTIME.get(p["file"], {})]
    check(not lost, p["file"] + ": az ugrósor minden pontja létezik (az oldalon, egy látható modulkártyán vagy a futó kódból) %s" % lost)
    english = re.findall(r'data-en="([^"]*)"', text)
    check(len(english) >= 13 and all(e.strip() for e in english), p["file"] + ": a váz szövegeinek van angol párja")

print("[régi horgonyok és modulfájlok]")
routes, alias = js_object("ROUTES"), js_object("ALIAS")
runtime = {i for ids in bp.RUNTIME.values() for i in ids}
gfnow = read("assets/gfnow.js")
for page, anchors in LEGACY.items():
    have = set(ids_of(page))
    for a in anchors:
        to = alias.get(a, a)
        check(routes.get(to) == page, "#%s a(z) %s oldalra visz (%s)" % (a, page, routes.get(to)))
        check(to in have or (to in runtime and re.search(r'id="%s"' % to, gfnow)), "#%s -> %s#%s létező elem" % (a, page, to))
for a in ("nowSystemTitle", "nowMix"):                                                                  # E61: a technológiánkénti termelés egy helyen, a Magyar erőművek oldalon
    check(alias.get(a) == "magyar-eromuvek.html#h-tech" and "h-tech" in DEEP["magyar-eromuvek.html"], "#%s a technológiák szakaszára visz" % a)
loose = [t for t in alias.values() if not (t in routes or ("#" in t and t.split("#")[1] in set(ids_of(t.split("#")[0])) | set(DEEP.get(t.split("#")[0], {}))) or any(t in d for d in DEEP.values()) or t in runtime)]
check(not loose, "minden álnév célja ismert %s" % loose)
section_of = dict(re.findall(r'"([\w-]+\.html)": "([\w-]+)"', re.search(r"var SECTION_OF = \{(.*?)\};", read("assets/gfspa.js"), re.S).group(1)))
for name, target in MODULES.items():
    page, anchor = target.split("#")
    m = re.search(r'<script data-spa-skip>[^<]*location\.replace\("([^"]+)"\+location\.search(?:\.replace\([^)]*\))?\+"#([\w-]+)"\)', read(name))
    check(bool(m) and m.groups() == (page, anchor), "%s -> %s (%s)" % (name, target, m and m.groups()))
    check(anchor in ids_of(page), "%s: a cél létezik" % target)
    check(section_of.get(name) == anchor and routes.get(anchor) == page, "%s: a modulok közti hivatkozás ugyanoda visz" % name)
others = {f.name for f in ROOT.glob("*.html")} - {p["file"] for p in bp.PAGES} - set(MODULES) - {"stilus.html"}
check(all(re.fullmatch(r"google[0-9a-f]+\.html", o) for o in others), "nincs más, átirányítás nélküli oldal %s" % sorted(others))

print("[nem definiált gyökérváltozó]")
# a szkriptek egy része `root` néven kapja a window-t, más része nem: ahol használja, ott meg is kell kapnia (a gfnetwork-modes.js ezen bukott el)
for f in sorted((ROOT / "assets").glob("*.js")):
    code = f.read_text(encoding="utf-8")
    if re.search(r"\broot\.", code):
        check(re.search(r"function\s*\([^)]*\broot\b[^)]*\)|\b(?:var|let|const)\s[^;\n]*\broot\b|\broot\s*=>|\(root\)\s*=>", code), f.name + ": a root változó definiált")
    # szakaszra mutató hivatkozás csak a GF.href-en át: a puszta horgony a többi oldalon sehova sem visz (a Rendszerkép két hivatkozása ezen bukott el)
    check(not re.search(r"\.href\s*=\s*[\"']#[\"']\s*\+(?!\s*main\.id)", code), f.name + ": nincs puszta horgony változó szakaszra")

print("[szkriptek oldalanként]")
sizes = {}
for p in bp.PAGES:
    text = read(p["file"])
    scripts = re.findall(r'<script src="assets/([\w.-]+)"', text)
    check(len(scripts) == len(set(scripts)), p["file"] + ": minden szkript egyszer")
    check(scripts[:2] == ["gf.js", "gfquality.js"], p["file"] + ": a két alapszkript az első")
    for module in re.findall(r'data-src="([\w-]+\.html)"', text):
        need = set(re.findall(r'<script[^>]*\bsrc="assets/([\w.-]+)"', read(module)))
        check(need <= set(scripts), "%s: a(z) %s modul szkriptjei megvannak %s" % (p["file"], module, sorted(need - set(scripts))))
    order = [s for s in bp.HEAD_SCRIPTS + [n + ".js" for n in bp.BODY_SCRIPTS] if s in scripts]
    check(order == scripts[2:], p["file"] + ": a betöltési sorrend a függőségek sorrendje")
    sizes[p["file"]] = sum((ROOT / "assets" / s).stat().st_size for s in scripts) // 1024
everything = sum((ROOT / "assets" / s).stat().st_size for s in ["gf.js", "gfquality.js"] + bp.HEAD_SCRIPTS + [n + ".js" for n in bp.BODY_SCRIPTS]) // 1024
check(sizes["index.html"] <= everything * 0.3, "a kezdőoldal a kód legfeljebb 30%%-át tölti be (%d / %d KB)" % (sizes["index.html"], everything))
check(max(sizes.values()) <= everything * 0.75, "egyik oldal sem tölt be mindent %s" % sizes)

print("test_oldalak: %d ellenőrzés, %d hiba; szkriptek (KB): %s" % (COUNT, len(FAIL), sizes))
sys.exit(1 if FAIL else 0)
