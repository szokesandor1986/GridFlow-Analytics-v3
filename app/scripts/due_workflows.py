#!/usr/bin/env python3
"""A kimaradt gyűjtő workflow-k elindítása (a gyujto-heartbeat.yml hívja).

A GitHub saját ütemezése ezen a tárhelyen megbízhatatlan, ezért a szívverést egy külső ütemező is hívhatja (20 percenként).
A döntés a futáslistából jön (gh run list); adatot és titkot nem érint, csak workflow_dispatch indítást ad ki a mainen.
Kilépési kód 1, ha egy workflow frissen másodszor is elbukott, vagy a lekérdezés/indítás nem sikerült (a GitHub értesít).
"""
import datetime as dt
import json
import os
import subprocess
import sys

# workflow -> ennyi percenként esedékes a legutóbbi futás indulásától. A 20 perces ütem miatt a tervezett periódusnál
# kicsit kisebb, hogy ne csússzon egy teljes ütemet. A kézi egyszeri visszatöltő (hist-backfill) szándékosan nincs itt.
INTERVAL_MIN = {
    "gyujto-update.yml": 15,            # 20 percenként
    "gyujto-wxgrid.yml": 175,           # 3 óránként
    "gyujto-ovf-update.yml": 175,
    "gyujto-outlook-update.yml": 175,
    "gyujto-gas.yml": 710,              # naponta kétszer
    "gyujto-hist-update.yml": 1430,     # naponta
    "gyujto-history.yml": 10070,        # hetente
    "gyujto-wx-update.yml": 10070,
}
ALARM_WINDOW_MIN = 25       # egy ismétlődő hibáról egyszer szólunk, nem minden ütemben


def _time(stamp):
    return dt.datetime.fromisoformat(str(stamp).replace("Z", "+00:00"))


def decide(runs, interval_min, now):
    """runs: a `gh run list` elemei, a legújabb elöl. Vissza: (indítsuk-e, friss ismétlődő hiba-e)."""
    done = [r for r in runs if r.get("status") == "completed" and r.get("conclusion") != "cancelled"]
    alarm = (len(done) >= 2 and done[0]["conclusion"] == done[1]["conclusion"] == "failure"
             and (now - _time(done[0]["updatedAt"])).total_seconds() < ALARM_WINDOW_MIN * 60)
    if any(r.get("status") != "completed" for r in runs):
        return False, alarm
    if not runs:
        return True, alarm
    return (now - _time(runs[0]["createdAt"])).total_seconds() >= interval_min * 60, alarm


def gh(*args):
    return subprocess.run(["gh", *args], check=True, capture_output=True, text=True).stdout


def main(now=None, run=gh):
    now = now or dt.datetime.now(dt.timezone.utc)
    lines, failed = [], False
    for workflow, minutes in INTERVAL_MIN.items():
        try:
            runs = json.loads(run("run", "list", "--workflow", workflow, "--limit", "10",
                                  "--json", "status,conclusion,createdAt,updatedAt"))
            start, alarm = decide(runs, minutes, now)
            if start:
                run("workflow", "run", workflow, "--ref", "main")
            lines.append(f"- {workflow}: {'elindítva' if start else 'nincs teendő'}{' · KÉTSZER ELBUKOTT' if alarm else ''}")
            failed = failed or alarm
        except (subprocess.CalledProcessError, ValueError, KeyError) as error:
            lines.append(f"- {workflow}: HIBA: {(getattr(error, 'stderr', None) or str(error)).strip()}")
            failed = True
    report = "### Szívverés\n" + "\n".join(lines)
    print(report)
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a", encoding="utf-8") as fh:
            fh.write(report + "\n")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
