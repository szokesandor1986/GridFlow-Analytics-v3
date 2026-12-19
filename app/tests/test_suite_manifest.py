"""A tesztlista (tests/suite.txt) épsége: a helyi futtató és a GitHub CI ugyanazt a listát használja (10/H).
Bukik, ha: egy teszt fájl kimaradt a listából, a lista nem létező fájlra mutat, egy fájl kétszer szerepel,
egy kizárt tesztnek nincs indoka, a CI saját (glob-os) tesztlistát vezet, vagy a CI matrix eltér a listától.
Futtatás: python -I tests/test_suite_manifest.py   (csak a szabványos könyvtárat használja)"""
import glob, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REPO = os.path.dirname(ROOT)
WORKFLOW = os.path.join(REPO, ".github", "workflows", "v3-review-tests.yml")
GROUPS = {"offline", "browser", "ci-yaml", "excluded"}
FAIL = []

def check(c, m):
    print(("  ok   " if c else "  HIBA ") + m)
    if not c: FAIL.append(m)

def parse(text):
    rows = []
    for n, line in enumerate(text.splitlines(), 1):
        if not line.strip() or line.lstrip().startswith("#"): continue
        body, _, note = line.partition("#")
        parts = body.split()
        rows.append((n, parts, note.strip()))
    return rows

def main():
    rows = parse(open(os.path.join(ROOT, "tests", "suite.txt"), encoding="utf-8").read())
    check(all(len(p) == 2 for _, p, _ in rows), "minden sor pontosan két mező: csoport és fájl %s" % [n for n, p, _ in rows if len(p) != 2][:3])
    rows = [(n, p, note) for n, p, note in rows if len(p) == 2]
    check(all(p[0] in GROUPS for _, p, _ in rows), "csak ismert csoportok szerepelnek %s" % sorted({p[0] for _, p, _ in rows} - GROUPS))
    files = [p[1] for _, p, _ in rows]
    check(len(files) == len(set(files)), "egy fájl legfeljebb egyszer szerepel %s" % sorted({f for f in files if files.count(f) > 1}))
    missing = [f for f in files if not os.path.isfile(os.path.join(ROOT, f))]
    check(not missing, "a lista minden fájlja létezik %s" % missing)
    on_disk = sorted(os.path.relpath(f, ROOT).replace(os.sep, "/") for pat in ("test_*.py", "test_*.js", "browser_*.py") for f in glob.glob(os.path.join(ROOT, "tests", pat)))
    unlisted = [f for f in on_disk if f not in files]
    check(not unlisted, "minden tesztfájl szerepel a listában (offline, browser, ci-yaml vagy indokolt excluded) %s" % unlisted)
    noreason = [p[1] for _, p, note in rows if p[0] == "excluded" and len(note) < 15]
    check(not noreason, "minden kizárt tesztnek van indoka %s" % noreason)
    check(not [p[1] for _, p, _ in rows if p[0] == "excluded" and "PLACEHOLDER" in _], "nincs kitöltetlen indok")

    # a futtató a listát olvassa, nincs benne második, kézi lista
    sh = open(os.path.join(ROOT, "scripts", "run_tests.sh"), encoding="utf-8").read()
    check("tests/suite.txt" in sh and not re.search(r"^\s*(python -I|node) tests/test_", sh, re.M), "a scripts/run_tests.sh a suite.txt-t olvassa, nincs benne kézi tesztlista")

    if not os.path.isfile(WORKFLOW):
        print("  KIHAGYVA: a CI-fájl nincs a csomagban (%s)" % WORKFLOW)
    else:
        y = open(WORKFLOW, encoding="utf-8").read()
        check(not re.search(r"for\s+\w+\s+in\s+tests/test_", y), "a CI nem vezet saját glob-os tesztlistát")
        check("scripts/run_tests.sh" in y and "--node" in y and "--browser" in y, "a CI a run_tests.sh-t hívja (offline, --node, --browser)")
        m = re.search(r"test:\s*\[([^\]]*)\]", y)
        matrix = sorted(x.strip() for x in m.group(1).split(",") if x.strip()) if m else []
        listed = sorted(re.match(r"tests/browser_(.+)\.py$", p[1]).group(1) for _, p, _ in rows if p[0] == "ci-yaml" and p[1] != "tests/browser_gridflow.py")
        check(matrix == listed, "a CI matrix pontosan a ci-yaml sorok (browser_gridflow.py nélkül) %s vs %s" % (matrix, listed))
        check("browser_gridflow.py" in y, "a browser_gridflow.py-ra hivatkozik a CI")
    print("\n%s" % ("MINDEN OK" if not FAIL else "%d HIBA:\n  - " % len(FAIL) + "\n  - ".join(FAIL)))
    sys.exit(1 if FAIL else 0)

if __name__ == "__main__":
    main()
