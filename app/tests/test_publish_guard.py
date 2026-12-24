"""A közzétételi workflow biztonsági korlátai és a demó kizárása. Hálózat nélkül.
Futtatás:  python -I tests/test_publish_guard.py"""
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
FLOW = (ROOT.parent / ".github" / "workflows" / "gyujto-update.yml").read_text(encoding="utf-8")
CHECKS = 0


def check(c, m):
    global CHECKS
    CHECKS += 1
    assert c, m


job = int(re.search(r"runs-on: ubuntu-latest\n(?:\s*#.*\n)*\s*timeout-minutes: (\d+)", FLOW).group(1))
step = re.search(r"- name: Adatgyűjtés az ENTSO-E-ről\n((?:\s+(?:#.*|timeout-minutes: \d+|continue-on-error: true)\n)+)", FLOW).group(1)
limit = re.search(r"timeout-minutes: (\d+)", step)
check(limit is not None and "continue-on-error: true" in step, "az ENTSO-E lépésnek saját időkorlátja van, és a hibája nem állítja le a közzétételt")
check(job - int(limit.group(1)) >= 20, "a gyűjtés korlátja mellett marad idő a tesztekre és a közzétételre (%s / %s perc)" % (limit.group(1), job))
check("--exclude='demo-*'" in FLOW, "a demófájlok nem kerülnek a közzétett csomagba")
check("stamp_dist.py dist" in FLOW, "a közzététel előtti ellenőrzés lefut")
legacy = (ROOT / "scripts" / "build_dist.sh").read_text(encoding="utf-8")
check(not re.search(r"^\s*cp [^#\n]*demo", legacy, re.M), "a régi build_dist.sh sem másol demót a csomagba")

print(f"test_publish_guard: {CHECKS} ellenőrzés OK")
