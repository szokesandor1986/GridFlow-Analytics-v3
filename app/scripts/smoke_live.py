#!/usr/bin/env python3
"""Csak olvasó füstpróba a közzétett oldalon: a valós JSON-ok épsége és frissessége, demófájl hiánya, böngészőben
konzolhiba és 404, és a fő nettó importérték egyezése a data.json-nal. Semmit nem ír és nem indít.

Futtatás:  python scripts/smoke_live.py [--base https://.../] [--no-browser] [--screenshots MAPPA]
Kilépési kód: 0 ha minden ellenőrzés rendben, 1 ha van hiba.
"""
import argparse
import json
import sys
import urllib.error
import urllib.request
from datetime import datetime, timezone

BASE = "https://europhase.eu/"
# fájl -> legfeljebb ennyi órás lehet (a gyűjtés üteméhez mért, tűréssel)
MAX_AGE_H = {"data.json": 3, "engineer.json": 3, "europe.json": 6, "countries.json": 8, "history.json": 48,
             "hist/manifest.json": 48, "weather.json": 6, "gas.json": 48, "frequency.json": 6}
# A főoldalak; a nettó import számát a Magyarország oldal írja ki
PAGES = ("index.html", "magyarorszag.html", "orszagok.html", "egynap.html", "magyar-idojaras.html", "magyar-aszaly.html", "eromuvek.html", "magyar-eromuvek.html", "piac.html", "magyar-piac.html", "magyar-halozat.html", "stabilitas.html", "frekvencia.html", "kiegyenlites.html", "rampak.html", "tarolas.html", "gaz.html", "magyar-foldgaz.html", "elemzesek.html", "magyar-elemzesek.html", "magyar-evek.html", "tudasbazis.html", "egyensuly.html", "kerdesek.html", "orszagok-tablazat.html", "adatok.html", "technologia.html")
DEMO_PATHS = ("demo-data.json", "demo-history.json", "demo-frequency.json", "demo-hist/manifest.json")


def strict(body):
    def bad(c):
        raise ValueError("nem szabványos JSON-érték: " + c)
    return json.loads(body.decode("utf-8-sig"), parse_constant=bad)


def get(url, timeout=60):
    """(státusz, törzs); hálózati hiba: (None, üzenet)."""
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"Cache-Control": "no-cache"}), timeout=timeout) as r:
            return r.status, r.read()
    except urllib.error.HTTPError as e:
        return e.code, b""
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        return None, str(e).encode()


def check_json(base, fail, now):
    docs = {}
    for name, limit in MAX_AGE_H.items():
        st, body = get(base + name)
        if st != 200:
            fail(f"{name}: HTTP {st}")
            continue
        try:
            doc = strict(body)
        except (ValueError, UnicodeDecodeError) as e:
            fail(f"{name}: hibás JSON ({e})")
            continue
        docs[name] = doc
        if isinstance(doc, dict) and doc.get("demo"):
            fail(f"{name}: demó jelölés")
        stamp = doc.get("generated_utc") if isinstance(doc, dict) else None
        if not stamp:
            fail(f"{name}: nincs generated_utc")
            continue
        age = (now - datetime.fromisoformat(stamp.replace("Z", "+00:00"))).total_seconds() / 3600
        print(f"  {name}: {len(body) // 1024} KiB, {age:.1f} órás, hibasorok: {len(doc.get('errors') or [])}")
        if age > limit:
            fail(f"{name}: {age:.1f} órás (határ: {limit})")
    for path in DEMO_PATHS:
        st, _ = get(base + path)
        if st == 200:
            fail(f"demófájl elérhető az éles oldalon: {path}")
    return docs


def headline(data):
    """(időbélyeg, nettó import MW) a data.json utolsó teljes órájára, vagy None."""
    ts = data.get("last_complete_ts")
    if not ts or ts not in (data.get("hourly_ts") or []):
        return None
    v = data["net_import_mw"][data["hourly_ts"].index(ts)]
    return None if v is None else (ts, v)


def formats(v):
    n = f"{abs(round(v)):,}"
    return {n, n.replace(",", " "), n.replace(",", " "), n.replace(",", " "), n.replace(",", "")}


def check_browser(base, docs, fail, shots):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for width, lang, name in [(w, l, n) for w, l in ((1440, "hu"), (390, "en")) for n in PAGES]:
            page = browser.new_page(viewport={"width": width, "height": 900 if width > 700 else 844}, locale="hu-HU",
                                    timezone_id="Europe/Budapest")
            errors, missing = [], []
            page.on("console", lambda m: errors.append(m.text[:200]) if m.type == "error" else None)
            page.on("pageerror", lambda e: errors.append(str(e)[:200]))
            page.on("response", lambda r: missing.append(r.url) if r.status >= 400 else None)
            page.goto(f"{base}{'en/' if lang == 'en' else ''}{name}", wait_until="load", timeout=120000)
            page.wait_for_timeout(5000)
            text = page.evaluate("() => document.body.innerText")
            over = page.evaluate("() => document.documentElement.scrollWidth - document.documentElement.clientWidth")
            head = headline(docs.get("data.json") or {}) if name == "magyarorszag.html" else None
            shown = head is not None and any(s in text for s in formats(head[1]))
            print(f"  {name} {width}px {lang}: konzolhiba {len(errors)}, 4xx/5xx {len(missing)}, vízszintes túlcsordulás {over} px"
                  + (f", nettó import ({head[1]} MW) látszik: {shown}" if head else ""))
            for e in errors[:5]:
                fail(f"{name} {width}px konzol: {e}")
            for u in missing[:5]:
                fail(f"{name} {width}px hiányzó erőforrás: {u}")
            if over > 1:
                fail(f"{name} {width}px: vízszintes túlcsordulás {over} px")
            if head and not shown:
                fail(f"{width}px: a data.json utolsó teljes órájának nettó importja ({head[1]} MW) nem látszik az oldalon")
            if shots:
                page.screenshot(path=f"{shots}/live-{name[:-5]}-{width}-{lang}.png")
            page.close()
        browser.close()


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--base", default=BASE)
    ap.add_argument("--no-browser", action="store_true")
    ap.add_argument("--screenshots", default="")
    args = ap.parse_args()
    base = args.base.rstrip("/") + "/"
    now = datetime.now(timezone.utc)
    failures = []
    print(f"Füstpróba: {base} · {now:%Y-%m-%d %H:%M} UTC")
    docs = check_json(base, failures.append, now)
    if not args.no_browser:
        check_browser(base, docs, failures.append, args.screenshots)
    print("\nMINDEN ELLENŐRZÉS RENDBEN" if not failures else "\n%d HIBA:\n  - %s" % (len(failures), "\n  - ".join(failures)))
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
