"""A szívverés esedékességi döntése (scripts/due_workflows.py). Hálózat és gh nélkül.
Futtatás:  python -I tests/test_due_workflows.py"""
import json
import os
import pathlib
import sys
from datetime import datetime, timedelta, timezone

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import due_workflows as dw  # noqa: E402

CHECKS = 0
NOW = datetime(2026, 12, 24, 21, 0, tzinfo=timezone.utc)


def check(c, m):
    global CHECKS
    CHECKS += 1
    assert c, m


def run(minutes_ago, status="completed", conclusion="success"):
    stamp = (NOW - timedelta(minutes=minutes_ago)).strftime("%Y-%m-%dT%H:%M:%SZ")
    return {"status": status, "conclusion": conclusion if status == "completed" else "", "createdAt": stamp, "updatedAt": stamp}


def test_decide():
    check(dw.decide([], 15, NOW) == (True, False), "még nem futott: indítjuk")
    check(dw.decide([run(5)], 15, NOW) == (False, False), "friss futás: nincs teendő")
    check(dw.decide([run(20)], 15, NOW) == (True, False), "lejárt időköz: indítjuk")
    check(dw.decide([run(500, "in_progress")], 15, NOW) == (False, False), "futó mellé nem indít másikat")
    two = [run(10, conclusion="failure"), run(200, conclusion="failure")]
    check(dw.decide(two, 175, NOW) == (False, True), "két egymás utáni friss hiba: jelzés, az időközön belül nem indít")
    old = [run(60, conclusion="failure"), run(200, conclusion="failure")]
    check(dw.decide(old, 175, NOW)[1] is False, "régi hibáról nem szól újra")
    mixed = [run(10, conclusion="failure"), run(30, conclusion="cancelled"), run(200)]
    check(dw.decide(mixed, 175, NOW)[1] is False, "egy hiba még nem ismétlődés, a megszakított futás nem számít")


def test_table_matches_workflows():
    folder = ROOT.parent / ".github" / "workflows"
    listed = set(dw.INTERVAL_MIN)
    present = {p.name for p in folder.glob("gyujto-*.yml")}
    check(listed == present - {"gyujto-heartbeat.yml", "gyujto-hist-backfill.yml"}, "minden gyűjtő szerepel: %s" % (listed ^ present))
    for name in listed:
        check("workflow_dispatch" in (folder / name).read_text(encoding="utf-8"), name + " kézzel indítható")


def test_main():
    calls = []

    def fake(*args):
        calls.append(args)
        if args[:2] != ("run", "list"):
            return ""
        return json.dumps([run(20)])

    check(dw.main(NOW, fake) == 0, "hibátlan kör")
    started = [a[2] for a in calls if a[:2] == ("workflow", "run")]
    check(started == ["gyujto-update.yml"], "20 perc után csak a 20 percenkénti esedékes: %s" % started)


if __name__ == "__main__":
    test_decide()
    test_table_matches_workflows()
    os.environ.pop("GITHUB_STEP_SUMMARY", None)   # a szimulált indítás ne jelenjen meg a CI-futás összesítőjében, mintha valódi volna
    test_main()
    print(f"test_due_workflows: {CHECKS} ellenőrzés OK")
