#!/usr/bin/env python3
"""Keresőoptimalizálás a kész csomagon (dist/): canonical, közösségi előnézet, robots.txt és sitemap.xml.

A forrás- és a generált HTML-t nem kell kézzel szerkeszteni: minden oldal a saját <title> és meta description
szövegéből kapja a hiányzó címkéket. A meglévő címkéket nem írja felül, ezért újrafuttatható.
Nem ír lastmod dátumot (a közzététel ideje nem tartalmi módosítás), és nem hív hálózatot.

Futtatás:  python scripts/seo.py dist
"""
import html
import json
import pathlib
import re
import sys
from xml.sax.saxutils import escape

BASE = "https://europhase.eu/"
SITE = "EuroPhase – European Energy Intelligence"
IMAGE = BASE + "assets/og-europhase.png"
AUTHOR = {"@type": "Person", "name": "Szőke Sándor",
          "url": "https://www.linkedin.com/in/sandor-szoke-%F0%9F%87%AD%F0%9F%87%BA-%F0%9F%87%AA%F0%9F%87%BA-455774105"}
FOLDERS = ("", "en", "adatelemzesek", "elemzesek")   # en: a főoldalak angol címei; a hreflang és a canonical a build_pages.py-ból jön
# Egy másik oldal másolatának számító cím -> a saját canonical helyett erre mutat (nem kerül a sitemapba).
DUPLICATE_OF = {"fooldal.html": BASE + "magyarorszag.html"}


# A GitHub Pages ezt adja nem létező címre. A csomagba itt kerül, mert nem modul-oldal (nincs szkriptje és menüje).
NOT_FOUND = """<!DOCTYPE html>
<html lang="hu" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex">
<title>Az oldal nem található – EuroPhase</title>
<link rel="icon" type="image/svg+xml" href="/assets/europhase-icon.svg">
<style>
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0d1117;color:#e6edf3;font:16px/1.6 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:34rem;padding:2rem}
h1{font-size:1.6rem;margin:0 0 .5rem}
a{color:#3fd8e8}
p{margin:.5rem 0}
</style>
</head>
<body>
<main>
  <h1>Az oldal nem található</h1>
  <p>A keresett cím nem létezik vagy megszűnt. <a href="/">Vissza az EuroPhase főoldalára</a>.</p>
  <p lang="en">Page not found. <a href="/en/">Back to the EuroPhase home page</a>.</p>
</main>
</body>
</html>
"""


# A modul-oldalak megnyitáskor a tartalmukat adó főoldal megfelelő szakaszára ugranak (data-spa-skip átirányítás): a kereső számára ez
# átirányítás, ezért nem kerülnek a sitemapba, és a canonical az a főoldal. A közösségi előnézet a saját címük és leírásuk marad.
REDIRECT = re.compile(r'<script data-spa-skip>[^<]*location\.replace\("([\w-]+\.html)"')


def url_of(rel):
    return BASE + re.sub(r"(^|/)index\.html$", r"\1", rel)


def file_of(url):
    """A sitemap címéhez tartozó fájl a csomagban."""
    rel = url[len(BASE):]
    return rel + "index.html" if not rel or rel.endswith("/") else rel


def _find(pattern, text):
    m = re.search(pattern, text, re.S | re.I)
    return html.unescape(m.group(1).strip()) if m else ""


def noindex(head):
    return bool(re.search(r'<meta[^>]+name="robots"[^>]+noindex', head, re.I))


def tags(rel, head, canonical, og_url=None):
    """A fejlécből hiányzó címkék."""
    title = _find(r"<title>(.*?)</title>", head)
    desc = _find(r'<meta\s+name="description"\s+content="([^"]*)"', head)
    article = rel.startswith(("adatelemzesek/", "elemzesek/"))
    q = lambda s: html.escape(s, quote=True)
    out = []
    if not re.search(r'<link[^>]+rel="canonical"', head, re.I):
        out.append('<link rel="canonical" href="%s">' % q(canonical))
    props = [("og:type", "article" if article else "website"), ("og:site_name", SITE), ("og:locale", "en_GB" if rel.startswith("en/") else "hu_HU"),
             ("og:title", title), ("og:description", desc), ("og:url", og_url or canonical), ("og:image", IMAGE),
             ("og:image:width", "1200"), ("og:image:height", "630"), ("og:image:alt", "EuroPhase: " + title)]
    for name, value in props:
        if value and not re.search(r'property="%s"' % re.escape(name), head):
            out.append('<meta property="%s" content="%s">' % (name, q(value)))
    if not re.search(r'name="twitter:card"', head):
        out.append('<meta name="twitter:card" content="summary_large_image">')
    if rel == "index.html" and "application/ld+json" not in head:
        data = {"@context": "https://schema.org", "@type": "WebSite", "name": "EuroPhase",
                "alternateName": "European Energy Intelligence", "url": BASE, "inLanguage": ["hu", "en"], "author": AUTHOR}
        out.append('<script type="application/ld+json">%s</script>' % json.dumps(data, ensure_ascii=False).replace("<", "\\u003c"))
    return out


def pages(dist):
    for folder in FOLDERS:
        yield from sorted((dist / folder).glob("*.html"))


def apply(dist):
    """Kiegészíti az oldalakat, megírja a robots.txt-t és a sitemap.xml-t. Visszaadja a sitemap címeit."""
    dist = pathlib.Path(dist)
    (dist / "404.html").write_text(NOT_FOUND, encoding="utf-8", newline="\n")
    listed = []
    for path in pages(dist):
        rel = path.relative_to(dist).as_posix()
        text = path.read_text(encoding="utf-8")
        head_end = text.lower().find("</head>")
        if head_end < 0 or rel == "404.html":
            continue
        head = text[:head_end]
        if noindex(head):
            continue
        redirects = REDIRECT.search(head)
        canonical = DUPLICATE_OF.get(rel, url_of(redirects.group(1)) if redirects else url_of(rel))
        missing = tags(rel, head, canonical, url_of(rel) if redirects and rel not in DUPLICATE_OF else canonical)
        if missing:
            path.write_text(head + "\n".join(missing) + "\n" + text[head_end:], encoding="utf-8", newline="\n")
        if canonical == url_of(rel):
            listed.append(canonical)
    listed.sort(key=lambda u: (u != BASE, u))
    (dist / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "".join("  <url><loc>%s</loc></url>\n" % escape(u) for u in listed) + "</urlset>\n", encoding="utf-8", newline="\n")
    (dist / "robots.txt").write_text("User-agent: *\nAllow: /\n\nSitemap: %ssitemap.xml\n" % BASE, encoding="utf-8", newline="\n")
    return listed


if __name__ == "__main__":
    urls = apply(sys.argv[1] if len(sys.argv) > 1 else "dist")
    print("SEO: %d cím a sitemapban" % len(urls))
