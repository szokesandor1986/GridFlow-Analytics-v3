"""A v3 nem függ a GridFlow v2 projekttől (tulajdonosi döntés, 2026-12-24): az élő kódban, a workflow-kban és a szkriptekben
nincs hivatkozás a v2 tárra vagy oldalra (GridFlow-Analytics-v2), és nincs olyan workflow, amely v2 adatot vesz át vagy a v2 állapotát figyeli.
A docs/ mappa (történeti jegyzőkönyvek) és a README-k nem tartoznak ide. A tesztfájl és a test_gfself.js szándékosan említi a nevet.
Futtatás:  python -I tests/test_no_v2.py
"""
import pathlib
import re
import sys

APP = pathlib.Path(__file__).resolve().parent.parent
REPO = APP.parent
SKIP_DIRS = {"docs", "node_modules", "__pycache__", ".git"}
SKIP_FILES = {"test_no_v2.py", "test_gfself.js"}
EXT = {".py", ".js", ".html", ".css", ".sh", ".yml", ".yaml", ".bat", ".json"}
PAT = re.compile(r"GridFlow-Analytics-v2|GridFlow-Analytics/2|github\.io/GridFlow-Analytics/", re.I)

fails = []
n = 0


def scan(base):
    global n
    for p in base.rglob("*"):
        if not p.is_file() or p.suffix.lower() not in EXT or p.name in SKIP_FILES:
            continue
        if SKIP_DIRS & set(p.relative_to(REPO).parts):
            continue
        if p.stat().st_size > 3_000_000:      # a nagy adatfájlok nem kódok
            continue
        n += 1
        try:
            text = p.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            continue
        for m in PAT.finditer(text):
            line = text.count("\n", 0, m.start()) + 1
            fails.append(f"{p.relative_to(REPO)}:{line}: {m.group(0)}")


scan(REPO / ".github")
scan(APP)

# a v2-től átvételt vagy v2-figyelést végző workflow-k kivezetve
for name in ("preview.yml", "data-refresh.yml"):
    if (REPO / ".github" / "workflows" / name).exists():
        fails.append(f".github/workflows/{name}: kivezetett, v2-függő workflow")

if fails:
    print("HIBA: v2-hivatkozás maradt:")
    for f in fails[:40]:
        print("  " + f)
    sys.exit(1)
print(f"OK  {n} fájl ellenőrizve: nincs hivatkozás a v2-re, a v2-függő workflow-k kivezetve")
