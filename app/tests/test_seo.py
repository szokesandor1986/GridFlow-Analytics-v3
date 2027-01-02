"""A keresőoptimalizáló lépés (scripts/seo.py) a valódi oldalakból összeállított próbacsomagon. Hálózat nélkül.
Futtatás:  python -I tests/test_seo.py"""
import json
import pathlib
import re
import shutil
import sys
import tempfile
import xml.dom.minidom

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import seo  # noqa: E402

CHECKS = 0


def check(c, m):
    global CHECKS
    CHECKS += 1
    assert c, m


with tempfile.TemporaryDirectory() as tmp:
    dist = pathlib.Path(tmp)
    for p in ROOT.glob("*.html"):
        shutil.copy(p, dist / p.name)
    shutil.copytree(ROOT / "adatelemzesek", dist / "adatelemzesek")
    shutil.copytree(ROOT / "en", dist / "en")
    (dist / "elemzesek").mkdir()
    (dist / "elemzesek" / "proba.html").write_text(
        '<!doctype html><html lang="hu"><head><title>Próba „elemzés” – EuroPhase</title><meta name="description" content="Leírás &amp; adat"></head><body><h1>Próba</h1></body></html>',
        encoding="utf-8")
    urls = seo.apply(dist)

    xml.dom.minidom.parse(str(dist / "sitemap.xml"))
    check(urls[0] == seo.BASE and len(urls) == len(set(urls)), "a főoldal az első, nincs duplikátum")
    check(all(u.startswith(seo.BASE) for u in urls), "csak a saját, HTTPS címek")
    check(all((dist / seo.file_of(u)).is_file() for u in urls), "minden sitemap-cím létező fájl")
    check(not any(x in u for u in urls for x in ("demo", "stilus", "fooldal", "404")), "demó, belső, duplikált és hibaoldal nincs benne")
    check(seo.BASE + "elemzesek/proba.html" in urls and sum("/adatelemzesek/" in u for u in urls) >= 6, "az elemzések benne vannak")
    robots = (dist / "robots.txt").read_text(encoding="utf-8")
    check("noindex" in (dist / "404.html").read_text(encoding="utf-8"), "a hibaoldal elkészül, és nem indexelhető")
    check("Sitemap: https://europhase.eu/sitemap.xml" in robots and "Disallow" not in robots, "robots.txt a sitemap helyével")

    english = [u for u in urls if u.startswith(seo.BASE + "en/")]
    check(len(english) == 31 and seo.BASE + "en/" in urls and not any(u.endswith("index.html") for u in urls), "mind a harmincegy angol cím a sitemapban, az angol főoldal fájlnév nélkül")
    check(all(seo.BASE + u[len(seo.BASE) + 3:] in urls for u in english), "minden angol címnek ott van a magyar párja")
    check('href="/en/"' in (dist / "404.html").read_text(encoding="utf-8"), "a hibaoldalról az angol főoldal is elérhető")

    titles, descriptions = [], []
    for u in urls:
        head = (dist / seo.file_of(u)).read_text(encoding="utf-8").split("</head>")[0]
        canon = re.findall(r'<link[^>]+rel="canonical"[^>]+href="([^"]+)"', head)
        check(canon == [u], u + ": pontosan egy, saját canonical")
        for prop in ("og:title", "og:description", "og:url", "og:image"):
            check(len(re.findall('property="%s"' % prop, head)) == 1, u + ": egy " + prop)
        titles.append(seo._find(r"<title>(.*?)</title>", head))
        descriptions.append(seo._find(r'<meta\s+name="description"\s+content="([^"]*)"', head))
    check(all(titles) and len(set(titles)) == len(titles), "minden címnek egyedi, nem üres címe van")
    check(all(descriptions) and len(set(descriptions)) == len(descriptions), "minden oldalnak egyedi leírása van")

    redirecting = [p for p in dist.glob("*.html") if seo.REDIRECT.search(p.read_text(encoding="utf-8"))]
    check(len(redirecting) >= 15, "az átirányító modul-oldalak felismerése (%d)" % len(redirecting))
    check(not [p.name for p in redirecting if seo.BASE + p.name in urls], "átirányító oldal nincs a sitemapban")
    for p in redirecting:
        text = p.read_text(encoding="utf-8")
        target = seo.REDIRECT.search(text).group(1)
        check(seo.BASE + target in urls and 'rel="canonical" href="%s"' % (seo.BASE + target) in text, p.name + ": a canonical az a főoldal, amelyre átirányít (%s)" % target)

    fooldal = (dist / "fooldal.html").read_text(encoding="utf-8")
    check('rel="canonical" href="https://europhase.eu/magyarorszag.html"' in fooldal, "a régi főoldal tartalma a Magyarország oldalon él tovább")
    main_pages = ["", "orszagok.html", "magyarorszag.html", "eromuvek.html", "piac.html", "gaz.html", "gaz-halozat.html", "stabilitas.html", "elemzesek.html", "tudasbazis.html", "egyensuly.html", "kerdesek.html", "orszagok-tablazat.html", "adatok.html", "magyar-halozat.html", "magyar-idojaras.html", "magyar-aszaly.html", "magyar-evek.html", "frekvencia.html", "kiegyenlites.html", "rampak.html", "tarolas.html"]
    check(all(seo.BASE + m in urls for m in main_pages + ["technologia.html", "egynap.html", "magyar-eromuvek.html", "magyar-piac.html", "magyar-foldgaz.html", "magyar-elemzesek.html", "magyar-halozat.html", "magyar-idojaras.html", "magyar-aszaly.html", "magyar-evek.html", "frekvencia.html", "kiegyenlites.html", "rampak.html"]), "minden oldal a sitemapban van")
    images = [seo._find(r'property="og:image"\s+content="([^"]*)"', (dist / (m or "index.html")).read_text(encoding="utf-8")) for m in main_pages]
    check(len(set(images)) == len(main_pages), "minden főoldalnak saját megosztóképe van")
    check(all((ROOT / i[len(seo.BASE):]).is_file() for i in images), "a megosztóképek léteznek")
    home = (dist / "index.html").read_text(encoding="utf-8")
    ld = re.findall(r'<script type="application/ld\+json">(.*?)</script>', home, re.S)
    check(len(ld) == 1 and json.loads(ld[0])["url"] == seo.BASE, "egy érvényes WebSite JSON-LD a főoldalon")
    before = {p: p.read_bytes() for p in dist.rglob("*") if p.is_file()}
    check(seo.apply(dist) == urls and all(p.read_bytes() == b for p, b in before.items()), "újrafuttatva nem változik")

print(f"test_seo: {CHECKS} ellenőrzés OK")
