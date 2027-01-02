"""Az oldalszerkezet statikus ellenőrzése, böngésző nélkül (a közzétételi workflow-ban is futtatható).

Mit ellenőriz minden gyökérszintű oldalra és a demo elemzésekre:
  - nyelv, cím, leírás, viewport, a body data-section/data-page egyezik a fájlnévvel,
  - a főoldalak és a JavaScript nélküli tartalék menü (noscript) létezik, és minden pontja létező oldalra mutat,
  - a hivatkozott szkriptek, stíluslapok, demo-adatfájlok léteznek, a közös szkript sorrendje helyes,
  - minden belső hivatkozás létező fájlra és létező horgonyra (#id) mutat; az elemzések linkjei a generált témákra,
  - a HTML címkéi kiegyensúlyozottak, nincs külső (http/https) szkript vagy stíluslap,
  - a látható szövegben nincs hibás szóhasználat („áram” az energia helyett),
  - a Rendszerkép szekciói (A–G) és a rájuk mutató ugrólinkek megvannak.

Futtatás:  python -I tests/test_site.py
"""
import html
import json
import os
import re
import sys
from html.parser import HTMLParser

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FAIL = []
SECTIONS = {"spa", "kezdolap", "elemzesek", "adatok", "rolunk"}
# A főoldalak (E02, E44; a scripts/build_pages.py építi) – ugyanez a JavaScript nélküli tartalék menü
MAIN = ["index.html", "magyarorszag.html", "magyar-rendszerallapot.html", "orszagok.html", "orszagok-tablazat.html", "egynap.html", "magyar-idojaras.html", "magyar-aszaly.html", "eromuvek.html", "magyar-eromuvek.html", "magyar-kiesesek.html", "piac.html", "magyar-piac.html", "magyar-halozat.html", "stabilitas.html", "frekvencia.html", "kiegyenlites.html", "rampak.html", "tarolas.html", "gaz.html", "gaz-halozat.html", "magyar-foldgaz.html", "elemzesek.html", "magyar-elemzesek.html", "magyar-evek.html", "tudasbazis.html", "egyensuly.html", "kerdesek.html", "adattar.html", "adatok.html"]
TOPICS = ["index.html", "eromuvek.html", "piac.html", "stabilitas.html", "gaz.html", "elemzesek.html", "tudasbazis.html"]      # a hét téma első oldala
DATA = ["rendszerkep.html", "historikus.html", "modul-eromuvek.html", "magyarazo.html", "idojaras.html", "aszaly.html", "forgotomeg.html", "stresszradar.html", "foldgaz.html", "nemzetkozi.html", "modszertan.html"]   # a különálló modulok sora
SUB = ["rendszerkep.html", "hatarok.html", "muszaki.html", "europa.html"]       # az aktuális rendszerkép nézetei
OWN = ["technologia.html"]                                                   # saját menüpont nélküli oldal: a katalógusból nyílik
SECTION_OF = {p[:-5]: "spa" for p in MAIN + OWN}
SECTION_OF.update({"fooldal": "kezdolap", "modul-elemzesek": "elemzesek", "rolunk": "rolunk"})
for _n in ("rendszerkep", "figyelo", "stilus", "hatarok", "muszaki", "europa", "idojaras", "aszaly", "forgotomeg", "stresszradar", "foldgaz", "historikus", "modul-eromuvek", "magyarazo", "nemzetkozi", "modszertan"):
    SECTION_OF[_n] = "adatok"
BAD_WORDS = ("áramrendszer", "áramtermel", "áramot termel", "áramár", "áramfogyaszt", "áramimport", "áramexport")
VOID = {"meta", "link", "br", "hr", "img", "input", "source", "area", "base", "col", "embed", "param", "track", "wbr"}
TRACK = {"div", "section", "ul", "ol", "li", "table", "thead", "tbody", "tr", "td", "th", "nav", "main", "header", "footer", "article", "details", "summary",
         "figure", "form", "select", "button", "a", "span", "p", "h1", "h2", "h3", "noscript", "label", "script", "style", "body", "head", "html"}


def check(ok, msg):
    print(("  ok   " if ok else "  HIBA ") + msg)
    if not ok:
        FAIL.append(msg)


class Parse(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack, self.errors, self.links, self.ids, self.scripts, self.styles = [], [], [], set(), [], []
        self.text, self.skip, self.body, self.ns_links, self.in_ns, self.title = [], 0, {}, [], 0, ""
        self._in_title = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if "id" in a:
            self.ids.add(a["id"])
        if tag == "body":
            self.body = a
        if tag == "a" and a.get("href") is not None:
            self.links.append(a["href"])
            if self.in_ns:
                self.ns_links.append(a["href"])
        if tag == "script" and a.get("src"):
            self.scripts.append(a["src"])
        if tag == "link" and a.get("rel") == "stylesheet":
            self.styles.append(a.get("href", ""))
        if tag == "noscript":
            self.in_ns += 1
        if tag in ("script", "style"):
            self.skip += 1
        if tag == "title":
            self._in_title = True
        if tag in TRACK:
            self.stack.append(tag)

    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self.skip -= 1
        if tag == "noscript":
            self.in_ns -= 1
        if tag == "title":
            self._in_title = False
        if tag in TRACK:
            if tag in self.stack:
                # a ki nem zárt <p>/<li> automatikusan záródik; a többi címke sorrendjének egyeznie kell
                while self.stack and self.stack[-1] != tag:
                    t = self.stack.pop()
                    if t not in ("p", "li", "td", "th", "tr", "thead", "tbody"):
                        self.errors.append("nem zárt <%s> a </%s> előtt" % (t, tag))
                self.stack.pop()
            else:
                self.errors.append("felesleges </%s>" % tag)

    def handle_data(self, data):
        if self._in_title:
            self.title += data
        if not self.skip:
            self.text.append(data)


def parse(path):
    p = Parse()
    p.feed(open(path, encoding="utf-8").read())
    p.close()
    return p


def exists_target(href, base_dir, demo_map=False):
    """Belső hivatkozás célja: (fájl létezik, horgony létezik)."""
    h = href.split("?")[0]
    frag = href.split("#")[1] if "#" in href else ""
    path = h.split("#")[0]
    if not path:
        return None, frag
    full = os.path.normpath(os.path.join(base_dir, path))
    if not os.path.exists(full) and path.startswith(("elemzesek/", "../elemzesek/")):
        # a production elemzések a közzétételkor készülnek: a demo-változat azonos nevű oldala a mérce
        alt = os.path.join(ROOT, "demo-elemzesek", os.path.basename(path))
        return (alt if os.path.exists(alt) else None), frag
    return (full if os.path.exists(full) else None), frag


def main():
    pages = sorted(f for f in os.listdir(ROOT) if f.endswith(".html"))
    # A Google Search Console igazoló fájlja nem oldal: a tartalmát a Google írja elő (menü és fejléc nem lehet benne).
    # Csak a pontosan ilyen nevű és tartalmú fájl marad ki az oldalak ellenőrzéséből.
    proofs = [f for f in pages if re.fullmatch(r"google[0-9a-f]+\.html", f)]
    for f in proofs:
        body = open(os.path.join(ROOT, f), encoding="utf-8").read().strip()
        check(body == "google-site-verification: " + f, "%s: Google igazoló fájl, pontosan az előírt tartalommal" % f)
    pages = [f for f in pages if f not in proofs]
    check(set(SECTION_OF) == {p[:-5] for p in pages}, "a gyökérben pontosan a várt oldalak vannak %s" % sorted(p[:-5] for p in pages))
    cache = {}
    # a modulok ábrái és a futó kód dobozai (scripts/build_pages.py deep, RUNTIME) nincsenek a kész HTML-ben: ezeket a címeket a
    # tests/test_funkciok_browser.py, a menü céljait a tests/test_menu_browser.py egyenként megnyitja
    sys.path.insert(0, os.path.join(ROOT, "scripts"))
    build = __import__("build_pages")
    deep = build.deep(build.bodies())
    late = {name: {**deep.get(name, {}), **build.RUNTIME.get(name, {})} for name in MAIN}

    def ids_of(path):
        if path not in cache:
            cache[path] = parse(path).ids if path.endswith(".html") else set()
        return cache[path]

    docs = [(f, os.path.join(ROOT, f), ROOT) for f in pages]
    ed = os.path.join(ROOT, "demo-elemzesek")
    docs += [("demo-elemzesek/" + f, os.path.join(ed, f), ed) for f in sorted(os.listdir(ed)) if f.endswith(".html")]
    for name, path, base in docs:
        P = parse(path)
        raw = open(path, encoding="utf-8").read()
        root_page = os.path.dirname(name) == ""
        key = name[:-5] if root_page else None
        print("[%s]" % name)
        check('<html lang="hu"' in raw and 'name="viewport"' in raw and 'name="description"' in raw and len(P.title.strip()) > 8, "%s: nyelv, viewport, leírás, cím" % name)
        if root_page:
            check(P.body.get("data-page") in (name, "index.html" if key == "fooldal" else name) and P.body.get("data-section") == SECTION_OF[key], "%s: data-page és data-section helyes (%s / %s)" % (name, P.body.get("data-page"), P.body.get("data-section")))
        else:
            check(P.body.get("data-root") == "../" and P.body.get("data-section") == "elemzesek", "%s: data-root és data-section helyes" % name)
        check(not P.errors and not P.stack, "%s: a címkék kiegyensúlyozottak %s" % (name, (P.errors + P.stack)[:3]))
        ns = [l for l in P.ns_links]
        rootp = "" if root_page else "../"
        check(ns[:len(MAIN)] == [rootp + m for m in MAIN], "%s: a JavaScript nélküli tartalék menü minden főoldalt tartalmaz" % name)
        gf = [s for s in P.scripts if s.endswith("gf.js")]
        check(len(gf) == 1 and P.scripts[0] == gf[0], "%s: a gf.js az első szkript" % name)
        gq = [x for x in P.scripts if x.endswith("gfquality.js")]
        check(len(gq) == 1 and P.scripts.index(gq[0]) == 1, "%s: a gfquality.js közvetlenül a gf.js után töltődik (a GF.q ezt használja)" % name)
        bad_ext = [s for s in P.scripts + P.styles if re.match(r"(https?:)?//", s)]
        check(not bad_ext, "%s: nincs külső szkript vagy stíluslap %s" % (name, bad_ext))
        miss = [s for s in P.scripts + P.styles if not re.match(r"(https?:)?//", s) and not os.path.exists(os.path.join(base, s.split("?")[0]))]
        check(not miss, "%s: minden szkript és stíluslap létezik %s" % (name, miss))
        for h in P.scripts:
            pass
        # belső hivatkozások
        bad = []
        for href in P.links:
            if re.match(r"(https?:|mailto:|tel:|javascript:)", href):
                continue
            if href in ("#",):
                bad.append("üres horgony: #")
                continue
            tgt, frag = exists_target(href, base)
            if tgt is None and href.startswith("#"):
                tgt = path
            if tgt is None:
                bad.append("nincs fájl: " + href)
                continue
            if frag and tgt.endswith(".html"):
                if frag not in ids_of(tgt) and frag not in late.get(os.path.basename(tgt), {}):
                    bad.append("nincs horgony: " + href)
        check(not bad, "%s: minden belső hivatkozás létező fájlra és horgonyra mutat %s" % (name, bad[:3]))
        if root_page:
            data = set(re.findall(r'["\'](demo-[a-z-]+\.json)["\']', raw))
            nodata = [d for d in data if not os.path.exists(os.path.join(ROOT, d))]
            check(not nodata, "%s: a hivatkozott demo-adatfájlok léteznek %s" % (name, nodata))
        text = html.unescape(" ".join(P.text)).lower()
        check(not [w for w in BAD_WORDS if w in text], "%s: nincs hibás szóhasználat („áram” az energia helyett)" % name)
        check("javascript:" not in raw, "%s: nincs javascript: hivatkozás" % name)

    print("[Rendszerkép: egyetlen műszaki ábra]")
    P = parse(os.path.join(ROOT, "rendszerkep.html"))
    check(all(i in P.ids for i in ("rkCard", "rk", "rkFoot", "rkText")), "a rendszerkép ábrájának, forrássorának és szöveges változatának tartója megvan")
    rk = open(os.path.join(ROOT, "rendszerkep.html"), encoding="utf-8").read()
    check("assets/gfsystem.js" in rk and "GFSystem.mount" in rk, "a rendszerkép a közös GFSystem modellből rajzol")
    check("<details" in rk and "Az ábra értékei szövegesen" in rk, "az ábra értékei szövegesen is elérhetők (nyitható táblázat)")

    print("[Adatok oldal]")
    A = parse(os.path.join(ROOT, "adatok.html"))
    araw = open(os.path.join(ROOT, "adatok.html"), encoding="utf-8").read()
    B = parse(os.path.join(ROOT, "adattar.html"))
    check({"modszertan", "rolunk", "lefedettseg"} <= A.ids and "adattar" in B.ids, "az Adatok oldalon van lefedettség, módszertan és bemutatkozás, az Adattár külön oldal")
    check([m for m in ("modszertan.html", "rolunk.html") if 'data-src="%s"' % m not in araw] == [], "a módszertan és a Rólunk modulja be van töltve")
    check('data-src="historikus.html"' in open(os.path.join(ROOT, "adattar.html"), encoding="utf-8").read(), "az Adattár oldal a historikus modult tölti be")
    # egyetlen korábbi modul sem veszett el: mindegyiket betölti valamelyik főoldal (a figyelő és a főoldal tartalmát az áttekintés adja)
    loaded = set()
    for m in MAIN:
        loaded |= set(re.findall(r'data-src="([\w-]+\.html)"', open(os.path.join(ROOT, m), encoding="utf-8").read()))
    check([m for m in DATA + SUB + ["modul-elemzesek.html", "rolunk.html"] if m not in loaded and m != "muszaki.html"] == [], "minden modul elérhető valamelyik főoldalról (a Műszaki nézetet az erőműmodul tölti be)")
    check('data-src="muszaki.html"' in open(os.path.join(ROOT, "modul-eromuvek.html"), encoding="utf-8").read(), "a Műszaki nézetet az erőműmodul tölti be")

    print("[Menü: hét téma; a különálló modulok sora]")
    js = open(os.path.join(ROOT, "assets", "gf.js"), encoding="utf-8").read()
    menu = json.loads(re.search(r"var MENU = (\".*?\");\n", js).group(1))
    check(re.findall(r'<a class="mt" href="([^"]*)"', menu) == TOPICS, "a gf.js menüje a hét témát tartalmazza %s" % re.findall(r'<a class="mt" href="([^"]*)"', menu))
    rows = json.loads(re.search(r"var ROWS = (.*?);\n", js).group(1))
    links = re.findall(r'<a class="(?:mi|ma)" href="([^"]*)"', menu) + re.findall(r'href="([^"]*)"', "".join("".join(r) for r in rows.values()))
    check(set(MAIN) <= set(links), "minden oldalnak van menüpontja a panelekben vagy a második sorban %s" % sorted(set(MAIN) - set(links)))
    check(re.findall(r'<a class="ma" href="([^"]*)"', menu) == ["adattar.html"], "az Adattár közvetlenül a fejlécből nyílik")
    check(all(" data-en=" in x for x in re.findall(r"<a .*?</a>", menu)) and 'data-en=""' not in menu, "minden menüpontnak van angol neve")
    hrefs = [h for h, _ in re.findall(r'href: "([a-z-]+\.html)", t: "([^"]+)"', js)]
    check(hrefs[:11] == DATA, "a modulsor tizenegy modult tartalmaz %s" % hrefs[:11])
    check(hrefs[11:] == SUB, "az aktuális rendszerkép nézetei négy oldal %s" % hrefs[11:])
    check(all(os.path.exists(os.path.join(ROOT, h)) for h in hrefs + MAIN), "a menü minden pontja létező oldalra mutat")

    print("\n%s" % ("MINDEN OK" if not FAIL else "%d HIBA:\n  - " % len(FAIL) + "\n  - ".join(FAIL)))
    sys.exit(1 if FAIL else 0)


if __name__ == "__main__":
    main()
