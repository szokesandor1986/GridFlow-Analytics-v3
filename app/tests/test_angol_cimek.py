#!/usr/bin/env python3
"""Az angol címek (/en/…, E29) kész lapjai, böngésző nélkül.
  - mind a tizenhat főoldalnak van angol párja, ugyanazzal a szerkezettel (elemek, azonosítók, osztályok sorrendben);
  - a fej angol: nyelv, cím, leírás, saját canonical, és mindkét lap ugyanazt a hreflang-hármast adja;
  - nem maradt magyar szöveg (a tulajdonnevek kivételével), és minden lefordított szövegnek megvan a magyar eredetije a visszaváltáshoz;
  - főoldal az /en/ alatt marad, minden más hivatkozás létező fájlra mutat a gyökérben;
  - a scripts/pages/en.json szövegei egyeznek a gfi18n.js szótárával, és nincs köztük fölösleges.
Futtatás:  python tests/test_angol_cimek.py
"""
import html
import json
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import angol_oldal as ao                                                      # noqa: E402
import build_pages as bp                                                      # noqa: E402

CHECKS = 0
HUNGARIAN = re.compile(r"[áéíóöőúüű]", re.I)
# tulajdonnév és hivatalos megnevezés: angolul is így áll
NAMES = re.compile(r"Szőke Sándor|Országos Vízügyi Főigazgatóság|Türkiye")
TAG = re.compile(r"<(/?)([a-z][\w-]*)([^>]*)>", re.I)


def check(c, m):
    global CHECKS
    CHECKS += 1
    assert c, m


def head_of(text):
    return text[:text.index("</head>")]


def tag_value(pattern, text, what):
    found = re.findall(pattern, text)
    assert len(found) == 1, "%s: %d darab" % (what, len(found))
    return html.unescape(found[0])


def skeleton(text):
    """Elemek sorrendben, az azonosítóval és az osztállyal: a két nyelv lapja csak szövegben különbözhet."""
    body = re.sub(r"<!--.*?-->|<script\b.*?</script>", "", text[text.index("<body"):], flags=re.S)
    return [(m.group(1), m.group(2).lower(), ao.attribute(m.group(0), "id"), ao.attribute(m.group(0), "class")) for m in TAG.finditer(body)]


print("[a fordító]")
words, missing = {"Ár": "Price", "Tovább": "Next", "Nyelv": "Language", "Óra": "Hour"}, set()
src = ('<body><a href="piac.html?x=1#ar" data-en="Market">Piac</a><p class="a">Ár <b>12 %</b></p><button aria-label="Tovább"><img src="assets/x.svg" alt=""></button>'
       '<a href="modszertan.html#gaz">Óra</a><a href="#ar">Ár</a><a href="https://pelda.hu/a.html">CO₂</a><noscript><p>Nyelv</p></noscript><script>var a = "Ár";</script></body>')
out = ao.english(src, words, {"piac.html"}, missing)
check(not missing and '<a href="piac.html?x=1#ar" data-en="Market" data-hu="Piac">Market</a>' in out, "a [data-en] elem angol, a magyar a data-hu-ban: " + out)
check('<p class="a" data-orig="[[&quot;&quot;,&quot;Price&quot;,&quot;Ár&quot;]]">Price <b>12 %</b></p>' in out, "az álló szöveg fordítva, az eredeti a data-origban")
check('aria-label="Next" data-orig="[[&quot;aria-label&quot;,&quot;Next&quot;,&quot;Tovább&quot;]]"' in out and '<img src="../assets/x.svg" alt="">' in out, "felirat és kép")
check('href="../modszertan.html?lang=en#gaz"' in out and 'href="#ar"' in out and 'href="https://pelda.hu/a.html">CO₂<' in out, "hivatkozás a gyökérbe, horgony, külső cím")
check("<noscript><p>Language</p></noscript>" in out and 'var a = "Ár";' in out, "JavaScript nélküli rész fordítva, a szkript érintetlen")
ao.english("<body><p>Ismeretlen szöveg</p><i title=\"Másik\"></i></body>", words, set(), missing)
check(missing == {"Ismeretlen szöveg", "Másik"}, "a hiányzó fordítás kiderül: %s" % missing)

print("[a kész lapok]")
twins, titles, used = {p["file"] for p in bp.PAGES}, set(), set()
check(len(twins) == 29 and {p.name for p in (ROOT / "en").iterdir()} == twins, "huszonkilenc angol lap, más nincs a mappában")
for p in bp.PAGES:
    name = p["file"]
    hu, en = (ROOT / name).read_text(encoding="utf-8"), (ROOT / "en" / name).read_text(encoding="utf-8")
    h, e = head_of(hu), head_of(en)
    check('<html lang="hu"' in hu and '<html lang="en"' in en, name + ": a lap nyelve")
    title = tag_value(r"<title>(.*?)</title>", e, name + " title"); titles.add(title)
    desc = tag_value(r'<meta name="description" content="([^"]*)"', e, name + " leírás")
    check(title != tag_value(r"<title>(.*?)</title>", h, name) and not HUNGARIAN.search(title + desc), name + ": angol cím és leírás")
    check(tag_value(r'property="og:title" content="([^"]*)"', e, "og") == title and 'property="og:locale" content="en_GB"' in e, name + ": angol közösségi előnézet")
    hu_url, en_url = bp.address(p), bp.address(p, 1)
    check(tag_value(r'rel="canonical" href="([^"]*)"', h, name) == hu_url and tag_value(r'rel="canonical" href="([^"]*)"', e, name) == en_url
          and en_url == hu_url.replace("europhase.eu/", "europhase.eu/en/"), name + ": mindkét nyelvnek saját canonical címe van")
    alt = dict(re.findall(r'<link rel="alternate" hreflang="([\w-]+)" href="([^"]+)">', h))
    check(alt == {"hu": hu_url, "en": en_url, "x-default": en_url} and alt == dict(re.findall(r'<link rel="alternate" hreflang="([\w-]+)" href="([^"]+)">', e)), name + ": a hreflang oda-vissza egyezik")
    a, b = skeleton(hu), skeleton(en)
    diff = next((i for i, (x, y) in enumerate(zip(a, b)) if x != y), None)
    check(a == b, "%s: eltérő szerkezet: %s" % (name, None if diff is None else (a[diff], b[diff])))
    # szöveg és felirat: a data-hu és a data-orig a magyar eredeti, a nyelvváltó gomb felirata a másik nyelvé
    body = re.sub(r"<script\b.*?</script>|<!--.*?-->", "", en[en.index("<body"):], flags=re.S)
    for m in re.finditer(r'\sdata-orig="([^"]*)"', body):
        for label, new, old in json.loads(html.unescape(m.group(1))):
            used.add(old); check(new != old and new, name + ": " + old)
    body = re.sub(r'\sdata-(?:orig|hu|title-hu)="[^"]*"|<button[^>]*id="gfLangBtn".*?</button>', "", body, flags=re.S)
    left = [x for x in re.findall(r">([^<]+)<", body) + re.findall(r'\s(?:%s)="([^"]*)"' % "|".join(ao.LABELS), body) if HUNGARIAN.search(NAMES.sub("", html.unescape(x)))]
    check(not left, "%s: magyar szöveg az angol lapon: %s" % (name, left[:5]))
    check('lang="hu" aria-label="HU – Váltás magyar nyelvre">HU</button>' in en, name + ": a nyelvváltó gomb")
    # JavaScript nélkül egy-egy hivatkozás vált nyelvet
    check('<a href="../%s" lang="hu" hreflang="hu">Magyarul</a>' % name in en and '<a href="en/%s" lang="en" hreflang="en">In English</a>' % name in hu, name + ": a másik nyelv JavaScript nélkül")
    for kind, url in re.findall(r'\s(href|src)="([^"]*)"', re.sub(r"<script(?![^>]*\ssrc=).*?</script>", "", en, flags=re.S).replace('<a href="../%s" lang="hu"' % name, "")):
        url = html.unescape(url)
        if re.match(r"[a-z][a-z0-9+.-]*:|#|$", url, re.I):
            continue
        path = (ROOT / "en" / re.split(r"[?#]", url)[0]).resolve()
        # az elemzesek/ lapjait a közzététel (publish.py) készíti, a tárban nincsenek
        check(path.is_file() or path.parent == ROOT / "elemzesek", "%s: nem létező cél: %s" % (name, url))
        if path.parent == ROOT / "en":
            check(path.name in twins and "lang=" not in url, "%s: főoldal az /en/ alatt: %s" % (name, url))
        elif path.suffix == ".html":
            check("lang=en" in url and path.name not in twins, "%s: gyökérbeli lap angolul nyílik: %s" % (name, url))
check(len(titles) == 29, "minden angol cím egyedi")

print("[forrássorok]")
sources = 0                                                                   # a modulok kártyái alatt álló forrássor angolul is megvan (gf.css: attr(data-src-en))
for f in sorted(ROOT.glob("*.html")):
    for tag in re.findall(r"<[a-z]+\b[^>]*\sdata-src=\"[^>]*>", f.read_text(encoding="utf-8")):
        if re.search(r'class="(?:[^"]*\s)?card[\s"]', tag):
            sources += 1
            own = re.search(r'data-src-en="([^"]+)"', tag)
            check(own and not HUNGARIAN.search(re.sub(r"Győr|Pécs", "", NAMES.sub("", own[1]))), "%s: a forrássornak nincs angol párja: %s" % (f.name, tag[:160]))
check(sources >= 80, "kevés forrássor: %d" % sources)

print("[szótár]")
words = json.loads((ROOT / "scripts" / "pages" / "en.json").read_text(encoding="utf-8"))
js = """const vm=require("vm"),fs=require("fs");const w={};vm.runInNewContext(fs.readFileSync(process.argv[1],"utf8"),{window:w,document:{readyState:"complete",documentElement:{},body:null,getElementById(){return null},addEventListener(){},dispatchEvent(){}},location:{href:"https://x.test/?lang=en"},URL,history:{},localStorage:{getItem(){return null}},MutationObserver:class{observe(){}},CustomEvent:class{},console});
const d=JSON.parse(fs.readFileSync(0,"utf8"));process.stdout.write(JSON.stringify(Object.keys(d).filter(k=>w.GFI18n.t(k)!==d[k]).map(k=>[k,d[k],w.GFI18n.t(k)])))"""
done = subprocess.run(["node", "-e", js, str(ROOT / "assets" / "gfi18n.js")], input=json.dumps(words), capture_output=True, text=True, encoding="utf-8", check=True)
check(json.loads(done.stdout) == [], "az angol lap és a nyelvváltó gomb ugyanazt írja: %s" % done.stdout[:400])
extra = {k for k in words if k not in used and not any(k in (ROOT / "en" / n).read_text(encoding="utf-8") or html.escape(words[k], quote=False) in (ROOT / "en" / n).read_text(encoding="utf-8") for n in twins)}
check(not extra, "fölösleges szöveg az en.json-ban: %s" % sorted(extra))
print("OK · %d ellenőrzés" % CHECKS)
