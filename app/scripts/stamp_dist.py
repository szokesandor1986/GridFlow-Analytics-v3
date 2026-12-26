#!/usr/bin/env python3
"""A közzététel utolsó ellenőrzése és megjelölése: az éles csomagban nincs demóadat, az adatfájlok olvashatók, a lábléc
a valós build-azonosítót és az adatcsomagok frissességét mutatja. Kimenet a csomagban: build.json.

Használat (a közzétételi workflow-ból):  python scripts/stamp_dist.py dist --sha "$GITHUB_SHA" [--data-sha COMMIT] [--run ID]
Hiba (kilépési kód 1) = a közzététel kimarad, az élő oldal előző változata marad: demófájl vagy demóadat van a csomagban,
vagy a data.json hiányzik / olvashatatlan. Más olvashatatlan adatfájlt kiveszünk (az oldal "nincs adat"-ot mutat).
"""
import argparse
import html
import json
import pathlib
import re
import sys
from datetime import datetime, timezone

SWITCH = "var DEMO_ALLOWED = true;"
FOOT = re.compile(r'(<p class="gf-foot-build" id="gfBuild">).*?(</p>)', re.S)
VER = re.compile(r'(<p [^>]*id="ver">).*?(</p>)', re.S)      # a különálló modul-lapok verziósora
# a láblécben felsorolt adatcsomagok: fájl, magyar megnevezés (az angol a gfi18n.js szótárában)
PACKAGES = [
    ("data.json", "áramlások és termelés"), ("engineer.json", "mérnöki adatok"), ("europe.json", "európai árak"),
    ("countries.json", "országadatok"), ("history.json", "havi idősorok"), ("hist/manifest.json", "órás archívum"),
    ("frequency.json", "frekvencia"), ("weather.json", "időjárás"), ("gas.json", "földgáz"),
]


def reject(constant):
    raise ValueError(f"nem szabványos JSON-érték: {constant}")


def read_json(path):
    with open(path, encoding="utf-8-sig") as f:
        return json.load(f, parse_constant=reject)


def stamp_text(value):
    """'2026-12-23T21:38:24Z' -> '2026-12-23 21:38' (UTC); None, ha nem időbélyeg."""
    try:
        when = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    except ValueError:
        return None
    if when.tzinfo is None:
        return None
    return when.astimezone(timezone.utc).strftime("%Y-%m-%d %H:%M")


def check_data(dist):
    """(hibák, figyelmeztetések, {fájl: generated_utc}). Az olvashatatlan, nem kötelező fájlokat törli a csomagból."""
    errors, warnings, stamps = [], [], {}
    demo = sorted(p.relative_to(dist).as_posix() for p in dist.rglob("demo-*"))
    if demo:
        errors.append(f"demófájl a közzétételi csomagban: {', '.join(demo[:5])}")
    files = sorted(dist.glob("*.json")) + [p for p in [dist / "hist" / "manifest.json"] if p.exists()]
    for p in files:
        name = p.relative_to(dist).as_posix()
        try:
            doc = read_json(p)
        except (OSError, ValueError) as exc:
            if name == "data.json":
                errors.append(f"a data.json nem olvasható: {exc}")
            else:
                warnings.append(f"{name} nem olvasható, kimarad a közzétételből: {exc}")
                p.unlink()
            continue
        if isinstance(doc, dict):
            if doc.get("demo") not in (None, False):
                errors.append(f"{name}: demóadat (demo={doc.get('demo')!r})")
            if doc.get("generated_utc"):
                stamps[name] = doc["generated_utc"]
    if not (dist / "data.json").exists():
        errors.append("hiányzik a data.json")
    return errors, warnings, stamps


# Az angol lapok (en/) build-sora: angolul áll a HTML-ben, a data-orig a visszaváltáshoz őrzi a magyar szöveget (scripts/angol_oldal.py)
ENGLISH = {
    "Oldalverzió:": "Site version:", "kód": "code", "közzétéve": "published", "adattár": "data snapshot",
    "Adatcsomagok készítési ideje:": "Data packages generated:", "áramlások és termelés": "flows and generation",
    "mérnöki adatok": "engineering data", "európai árak": "European prices", "országadatok": "country data",
    "havi idősorok": "monthly series", "órás archívum": "hourly archive", "frekvencia": "frequency",
    "időjárás": "weather", "földgáz": "natural gas",
}


def english(line):
    """A build-sor angolul; ismeretlen címkére hibával megáll (KeyError)."""
    def one(m):
        en = ENGLISH[m.group(1)]
        return '<span data-orig="%s">%s</span>' % (html.escape(json.dumps([["", en, m.group(1)]], ensure_ascii=False)), html.escape(en))
    return re.sub(r"<span>([^<]*)</span>", one, line)


def version(sha, built):
    esc = html.escape
    return [f'<span>Oldalverzió:</span> v3', f'<span>kód</span> <code>{esc(sha[:7])}</code>',
            f'<span>közzétéve</span> <time datetime="{esc(built)}">{esc(stamp_text(built))} UTC</time>']


def footer(sha, built, data_sha, stamps):
    esc = html.escape
    head = version(sha, built)
    if data_sha:
        head.append(f'<span>adattár</span> <code>{esc(data_sha[:7])}</code>')
    packages = [f'<span>{label}</span> <time datetime="{esc(stamps[name])}">{esc(stamp_text(stamps[name]))} UTC</time>'
                for name, label in PACKAGES if name in stamps and stamp_text(stamps[name])]
    return " · ".join(head) + ('<br><span>Adatcsomagok készítési ideje:</span> ' + " · ".join(packages) if packages else "")


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("dist")
    ap.add_argument("--sha", required=True)
    ap.add_argument("--data-sha", default="")
    ap.add_argument("--run", default="")
    a = ap.parse_args(argv)
    dist = pathlib.Path(a.dist)

    errors, warnings, stamps = check_data(dist)
    gf = dist / "assets" / "gf.js"
    code = gf.read_text(encoding="utf-8")
    # a főoldalak (data-gf-page): mindegyik lábléce ugyanazt a build-sort kapja
    pages = {p: p.read_text(encoding="utf-8") for p in sorted(dist.glob("*.html")) + sorted((dist / "en").glob("*.html"))}
    main_pages = {p: t for p, t in pages.items() if p.name == "index.html" or " data-gf-page=" in t}
    if code.count(SWITCH) != 1:
        errors.append("assets/gf.js: a DEMO kapcsoló nem található pontosan egyszer")
    if dist / "index.html" not in main_pages:
        errors.append("index.html: hiányzik a csomagból")
    for p, text in main_pages.items():
        if len(FOOT.findall(text)) != 1:
            errors.append(p.relative_to(dist).as_posix() + ": a build-sor (gfBuild) nem található pontosan egyszer")
    for w in warnings:
        print(f"::warning::{w}")
    if errors:
        for e in errors:
            print(f"::error::{e}")
        return 1

    built = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    gf.write_text(code.replace(SWITCH, "var DEMO_ALLOWED = false;"), encoding="utf-8", newline="\n")
    for p, text in main_pages.items():
        line = footer(a.sha, built, a.data_sha, stamps)
        if p.parent.name == "en":
            line = english(line)
        p.write_text(FOOT.sub(lambda m: m.group(1) + line + m.group(2), text), encoding="utf-8", newline="\n")
    line = " · ".join(version(a.sha, built))
    for p, text in pages.items():
        if p not in main_pages and VER.search(text):
            p.write_text(VER.sub(lambda m: m.group(1) + line + m.group(2), text), encoding="utf-8", newline="\n")
    (dist / "build.json").write_text(json.dumps({"app_sha": a.sha, "built_utc": built, "data_sha": a.data_sha or None,
                                                  "run_id": a.run or None, "data": stamps}, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"Build: {a.sha[:7]} · {built} · adatcsomagok: {len(stamps)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
