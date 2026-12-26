"""Az új oldal előnézete (/uj/): a mostani oldal közzétételét semmilyen hiba nem állíthatja meg (E01a). Hálózat nélkül.
Futtatás:  python -I tests/test_build_preview.py"""
import hashlib
import json
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
SCRIPT = ROOT / "scripts" / "build_preview.py"
FLOW = (ROOT.parent / ".github" / "workflows" / "gyujto-update.yml").read_text(encoding="utf-8")
CHECKS = 0


def check(c, m):
    global CHECKS
    CHECKS += 1
    assert c, m


def write(path, text):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")


def digest(folder, skip="uj"):
    out = {}
    for p in sorted(folder.rglob("*")):
        rel = p.relative_to(folder)
        if p.is_file() and rel.parts[0] != skip:
            out[rel.as_posix()] = hashlib.sha256(p.read_bytes()).hexdigest()
    return out


def run(src, dist, sha="abcdef1234567"):
    return subprocess.run([sys.executable, "-I", str(SCRIPT), "--src", str(src), "--dist", str(dist), "--sha", sha], capture_output=True, text=True, encoding="utf-8")


# --- 1. a workflow: az előnézet a mostani oldal minden lépése és a végső ellenőrzés után, önállóan bukhat
start = FLOW.index("- name: Az új oldal előnézete (/uj/)")
step = FLOW[start:FLOW.index("      - name:", start + 10)]
check("continue-on-error: true" in step and re.search(r"timeout-minutes: [1-5]\n", step), "az előnézet hibája és lassúsága nem állítja meg a közzétételt")
order = [FLOW.index(x) for x in ("scripts/seo.py dist", "scripts/stamp_dist.py dist", "scripts/build_preview.py", "actions/upload-pages-artifact")]
check(order == sorted(order), "sorrend: oldaltérkép, végső ellenőrzés, előnézet, feltöltés")
check("secrets." not in step, "az előnézeti lépés nem kap titkot")
runs = re.findall(r"^\s+(python|bash|node|sh|pip|npm)\b.*$", step, re.M)
check(len(runs) == 1 and "python scripts/build_preview.py" in step, "az előnézeti ágról semmilyen program nem fut: %s" % runs)
check("ref: epites" not in FLOW and FLOW.count("actions/checkout") == 1, "a közzététel továbbra is a saját kódjából fut")

with tempfile.TemporaryDirectory() as folder:
    tmp = pathlib.Path(folder)
    dist, src = tmp / "dist", tmp / "src"
    write(dist / "index.html", "<html><head></head><body>mostani</body></html>")
    for name in ("data.json", "hupx.json", "plants3.json"):
        write(dist / name, '{"generated_utc":"2026-12-25T10:00:00Z"}')
    write(dist / "hist" / "manifest.json", "{}")
    write(dist / "elemzesek" / "index.json", "{}")
    write(dist / "sitemap.xml", "<urlset><loc>https://europhase.eu/</loc></urlset>")
    before = digest(dist)

    # --- 2. hiányzó vagy hibás előnézeti ág: figyelmeztetés, nincs félkész mappa, a mostani oldal bájtra azonos
    r = run(tmp / "nincs", dist)
    check(r.returncode == 1 and "::warning::" in r.stdout and not (dist / "uj").exists() and digest(dist) == before, "hiányzó ág: a mostani oldal érintetlen")
    write(src / "index.html", '<!doctype html>\n<html lang="hu">\n<head>\n<meta charset="utf-8">\n<title>Új</title>\n<link rel="canonical" href="https://europhase.eu/">\n<meta name="google-site-verification" content="x">\n<script src="assets/gf.js"></script>\n</head>\n<body><p class="gf-foot-build" id="gfBuild">helyi</p></body>\n</html>\n')
    write(src / "assets" / "gf.js", "var DEMO_ALLOWED = true;")
    write(src / "plants3.json", "{}")
    write(src / "rossz.json", "{ez nem json")
    r = run(src, dist)
    check(r.returncode == 1 and not (dist / "uj").exists() and digest(dist) == before, "olvashatatlan adatfájl: nincs félkész előnézet")
    check(not list(tmp.glob("dist-*")), "a munkamappa nem marad ott")
    (src / "rossz.json").unlink()

    # --- 3. ép előnézet
    write(src / "adatelemzesek" / "a.html", '<html><head><meta charset="utf-8"><meta name="robots" content="index"></head><body></body></html>')
    write(src / "demo-data.json", '{"demo":true}')
    write(src / "demo-hist" / "m.json", "{}")
    write(src / "tests" / "t.html", "<html></html>")
    write(src / "gyujto.py", "raise SystemExit('nem futhat')")
    write(src / "robots.txt", "User-agent: *")
    (src / "titok.json").symlink_to(tmp / "dist" / "data.json")
    (src / "kint").symlink_to(tmp / "dist", target_is_directory=True)
    r = run(src, dist)
    uj = dist / "uj"
    check(r.returncode == 0, r.stdout + r.stderr)
    check(sorted(digest(uj, skip=None)) == ["adatelemzesek/a.html", "assets/gf.js", "index.html", "plants3.json"], "csak a statikus fájlok: %s" % sorted(digest(uj, skip=None)))
    check(digest(dist) == before, "a mostani oldal fájljai bájtra azonosak, az oldaltérkép is")
    page = (uj / "index.html").read_text(encoding="utf-8")
    sub = (uj / "adatelemzesek" / "a.html").read_text(encoding="utf-8")
    for name, text in (("index", page), ("aloldal", sub)):
        check(text.count('name="robots"') == 1 and 'content="noindex,nofollow"' in text, name + ": pontosan egy robots címke, noindex")
        check('rel="canonical"' not in text and "google-site-verification" not in text, name + ": nincs canonical és igazoló címke")
        check(text.count('id="gfPreviewBadge"') == 1, name + ": az előnézet felirat látszik")
    check(page.index("GFPreview") < page.index("assets/gf.js"), "az átirányító réteg az első modul előtt fut")
    check(page.index("<meta charset") < page.index("GFPreview"), "a karakterkódolás az első helyen marad")
    names = json.loads(re.search(r'\}\)\(window, "\./", (\[.*?\])\);', page).group(1))
    check(names == ["data.json", "elemzesek", "hist", "hupx.json"], "a saját plants3.json nem, a főoldal többi adata igen: %s" % names)
    check('(window, "../", ' in sub, "az aloldal egy szinttel feljebb keresi a gyökeret")
    check('href="./../"' in page and 'href="../../"' in sub, "a felirat a mostani oldalra visz")
    check("DEMO_ALLOWED = false" in (uj / "assets" / "gf.js").read_text(encoding="utf-8"), "a demó ki van kapcsolva")
    check("<code>abcdef1</code>" in page and "helyi" not in page, "a lábléc az előnézet kódját mutatja")

    # --- 4. későbbi hiba nem rontja el a már kész előnézetet sem
    good = digest(uj, skip=None)
    write(src / "assets" / "gf.js", "// nincs kapcsoló")
    r = run(src, dist)
    check(r.returncode == 1 and digest(uj, skip=None) == good and digest(dist) == before, "hibás kód: az előző előnézet és a mostani oldal is marad")

    # --- 5. a valódi alkalmazás is összeáll, demó nélkül
    real = tmp / "valodi"
    real.mkdir()
    write(real / "data.json", "{}")
    r = run(ROOT, real)
    check(r.returncode == 0, r.stdout + r.stderr)
    built = list((real / "uj").rglob("*"))
    check(not [p for p in built if p.name.startswith("demo-") or p.suffix in (".py", ".sh", ".md", ".yml")], "a valódi csomagban nincs demó, program és belső leírás")
    pages = [p for p in built if p.suffix == ".html"]
    check(len(pages) > 10 and all("noindex" in p.read_text(encoding="utf-8") for p in pages), "minden oldala noindex (%d)" % len(pages))
    shutil.rmtree(real)

print(f"test_build_preview: {CHECKS} ellenőrzés OK")
