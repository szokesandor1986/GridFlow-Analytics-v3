#!/usr/bin/env python3
"""Az új oldal előnézete: az epites/europa ág statikus fájljai a kész csomag uj/ mappájába kerülnek (https://europhase.eu/uj/).

Használat (a közzétételi workflow legutolsó lépése):
  python scripts/build_preview.py --src ../elonezet/app --dist dist --sha <commit>

Szabályok:
- Csak másol és szöveget cserél: az előnézeti ágról SEMMILYEN programot nem futtat, titkot nem lát.
- A csomag uj/ mappán kívüli részéhez nem nyúl. Hiba esetén nem marad félkész uj/ mappa, a mostani oldal változatlanul kimegy.
- Saját gyűjtés nincs: az adatfájlokat a főoldalról olvassa (preview_shim.js). Demófájl nem kerülhet bele.
- Minden oldala noindex; nincs canonical címkéje és nincs az oldaltérképben.
"""
import argparse
import html
import json
import pathlib
import re
import shutil
import sys

HERE = pathlib.Path(__file__).resolve().parent
NAME = "uj"
EXTENSIONS = {".html", ".js", ".css", ".json", ".svg", ".png", ".jpg", ".webp", ".woff2", ".ico"}
SKIP_DIRS = {"tests", "scripts", "data-src", "deploy", "docs", "dist", "__pycache__", "hist", "wx", "elemzesek", NAME}
MAX_BYTES = 60_000_000
SWITCH = ("var DEMO_ALLOWED = true;", "var DEMO_ALLOWED = false;")
HEAD = re.compile(r"<head[^>]*>", re.I)
CHARSET = re.compile(r"\s*<meta\s+charset=[^>]*>", re.I)
DROP = re.compile(r'[ \t]*<(?:link[^>]*\brel="canonical"|meta[^>]*\bname="(?:robots|google-site-verification)"|meta[^>]*\bproperty="og:url")[^>]*>\n?', re.I)
FOOT = re.compile(r'(<p class="gf-foot-build" id="gfBuild">).*?(</p>)', re.S)
BODY_END = re.compile(r"</body>", re.I)
BADGE = ('<a href="{home}" id="gfPreviewBadge" data-i18n-ignore style="position:fixed;left:8px;bottom:8px;z-index:99;padding:7px 12px;border-radius:8px;'
         'background:#01122a;color:#fff;font:600 12.5px/1.3 system-ui,sans-serif;text-decoration:none;border:1px solid #03fafc">'
         'Előnézet · készülő oldal / Preview · work in progress</a>\n')


def sources(src):
    """Az előnézetbe kerülő fájlok (relatív út), rendezve. Szimbolikus link, demó, program és belső fájl kimarad."""
    out = []
    for p in sorted(src.rglob("*")):
        rel = p.relative_to(src)
        if p.is_symlink() or not p.is_file() or any((src / part).is_symlink() for part in rel.parents):
            continue
        if any(part in SKIP_DIRS or part.startswith((".", "demo-")) for part in rel.parts):
            continue
        if p.suffix.lower() in EXTENSIONS:
            out.append(rel)
    return out


def shared_names(dist, own):
    """A főoldal azon adatfájljai és adatmappái, amelyek az előnézetben nincsenek meg: ezeket a főoldalról olvassa."""
    names = [p.name for p in dist.iterdir() if (p.is_dir() or p.suffix == ".json") and p.name not in (NAME, "assets")]
    return sorted(n for n in names if n not in own)


def page(text, depth, names, shim):
    """Egy HTML-oldal előnézeti változata: noindex, canonical nélkül, a főoldal adatfájljaira irányítva, megjelölve."""
    if not HEAD.search(text):
        return text
    text = DROP.sub("", text)
    root = "../" * depth or "./"
    script = shim.replace("__ROOT__", root).replace("__NAMES__", json.dumps(names))
    m = HEAD.search(text)
    charset = CHARSET.match(text, m.end())
    at = charset.end() if charset else m.end()
    text = text[:at] + '\n<meta name="robots" content="noindex,nofollow">\n<script data-spa-skip>\n' + script + "</script>" + text[at:]
    return BODY_END.sub(lambda e: BADGE.format(home=root + "../") + e.group(0), text, count=1)


def build(src, dist, sha):
    src, dist = pathlib.Path(src), pathlib.Path(dist)
    if not (src / "index.html").is_file():
        raise ValueError(f"az előnézeti ágban nincs index.html: {src}")
    if not dist.is_dir():
        raise ValueError(f"nincs kész csomag: {dist}")
    files = sources(src)
    size = sum((src / f).stat().st_size for f in files)
    if size > MAX_BYTES:
        raise ValueError(f"az előnézet túl nagy: {size / 1e6:.0f} MB (határ: {MAX_BYTES / 1e6:.0f} MB)")
    shim = (HERE / "preview_shim.js").read_text(encoding="utf-8")
    names = shared_names(dist, {f.parts[0] for f in files})
    tmp, out = dist.parent / (dist.name + "-" + NAME + "-tmp"), dist / NAME
    shutil.rmtree(tmp, ignore_errors=True)
    try:
        for rel in files:
            target = tmp / rel
            target.parent.mkdir(parents=True, exist_ok=True)
            if rel.suffix == ".html":
                text = page((src / rel).read_text(encoding="utf-8"), len(rel.parts) - 1, names, shim)
                text = FOOT.sub(lambda m: m.group(1) + f"<span>Előnézet</span> · <span>kód</span> <code>{html.escape(sha[:7])}</code>" + m.group(2), text)
                target.write_text(text, encoding="utf-8", newline="\n")
            elif rel.suffix == ".json":
                json.loads((src / rel).read_text(encoding="utf-8-sig"))      # olvashatatlan adatfájl nem mehet ki
                shutil.copyfile(src / rel, target)
            elif rel.as_posix() == "assets/gf.js":
                code = (src / rel).read_text(encoding="utf-8")
                if code.count(SWITCH[0]) != 1:
                    raise ValueError("assets/gf.js: a DEMO kapcsoló nem található pontosan egyszer")
                target.write_text(code.replace(*SWITCH), encoding="utf-8", newline="\n")
            else:
                shutil.copyfile(src / rel, target)
        if out.exists():
            shutil.rmtree(out)
        tmp.replace(out)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    return len(files), size, names


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--src", required=True)
    ap.add_argument("--dist", required=True)
    ap.add_argument("--sha", default="")
    a = ap.parse_args(argv)
    try:
        count, size, names = build(a.src, a.dist, a.sha)
    except (OSError, ValueError) as exc:
        print(f"::warning::Az új oldal előnézete kimarad, a mostani oldal közzététele folytatódik: {exc}")
        return 1
    print(f"Előnézet: {count} fájl, {size / 1e6:.1f} MB, a főoldalról olvasva: {', '.join(names)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
