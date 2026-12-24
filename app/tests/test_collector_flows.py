"""Fizikai áramlás részleges lekérési hibánál: a hibás irány nem nulla, az előző futás értéke megjelölve marad meg.
Futtatás:  python -I tests/test_collector_flows.py"""
import pathlib
import sys

import pandas as pd

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
import collector as col  # noqa: E402

CHECKS = 0
NOW = pd.Timestamp("2026-12-23T12:10:00Z")


def check(c, m):
    global CHECKS
    CHECKS += 1
    assert c, m


class NoMatchingDataError(Exception):
    pass


class Client:
    """Minden határon import 100, export 40 MW; fail: hibázó (a, b) párok; empty: nincs közölt adat."""
    def __init__(self, fail=(), empty=()):
        self.fail, self.empty = set(fail), set(empty)

    def query_crossborder_flows(self, a, b, start, end, **kw):
        if (a, b) in self.fail:
            raise RuntimeError("599 Server Error")
        if (a, b) in self.empty:
            raise NoMatchingDataError()
        ix = pd.date_range(start, min(end, NOW.floor("h")), freq="h", inclusive="left")
        return pd.Series(40.0 if a == col.HOME else 100.0, index=ix)

    def query_day_ahead_prices(self, zone, start, end):
        raise NoMatchingDataError()


def run(client, previous=None, now=NOW):
    return col.collect(client, now=now, hours=6, budget_s=30, workers=4, previous=previous)


def border(data, code):
    return next(b for b in data["borders"] if b["code"] == code)


n = len(col.NEIGHBOURS)
full = run(Client())
i = full["hourly_ts"].index(full["last_complete_ts"])
check(full["net_import_mw"][i] == n * 60 and full["complete"][i] and "held" not in full, "hibátlan futás: teljes összeg")

# egy irány hibás, nincs előzmény: a határ-óra ismeretlen (nem 100 MW nettó import), az óra nem teljes
bad = run(Client(fail=[(col.HOME, "AT")]))
at = border(bad, "AT")
check(all(v is None for v in at["import_mw"] + at["export_mw"]) and at["last_ts"] is None, "a fél irány nem látszik nettónak")
check(not any(bad["complete"]) and bad["last_complete_ts"] is None, "egyetlen óra sem teljes")
check(any("áramlás AT export" in e for e in bad["errors"]), "a hiba látszik")

# mindkét irány hibás: a határ nem tűnhet el csendben a teljességből
gone = run(Client(fail=[(col.HOME, "AT"), ("AT", col.HOME)]))
check(not any(gone["complete"]), "kieső határ mellett nincs teljes óra")

# egy órával későbbi futás hibás iránnyal: az előző értékek a saját órájukra megmaradnak, megjelölve
later = run(Client(fail=[(col.HOME, "AT")]), previous=full, now=NOW + pd.Timedelta(hours=1))
j = later["hourly_ts"].index(full["last_complete_ts"])
check(later["held"]["AT export"]["from_utc"] == full["generated_utc"] and later["held"]["AT export"]["hours"] > 0, "a megőrzés forrása látszik")
check(border(later, "AT")["export_mw"][j] == 40 and later["complete"][j] and later["net_import_mw"][j] == n * 60, "megőrzött óra teljes")
check(later["last_complete_ts"] == full["last_complete_ts"], "az új óra a hibás iránnyal nem lesz teljes")
demo = run(Client(fail=[(col.HOME, "AT")]), previous=dict(full, demo=True))
check("held" not in demo, "demó előzményből nem veszünk át semmit")

# „nincs adat” (nem hiba): marad a korábbi szabály, a közölt irány számít
nodata = run(Client(empty=[(col.HOME, "AT")]))
k = nodata["hourly_ts"].index(nodata["last_complete_ts"])
check(nodata["net_import_mw"][k] == n * 60 + 40, "nem közölt ellenirány: a közölt érték a nettó")

# európai térkép: hibás iránynál a pár nem számolódik félből; előzményből megjelölve marad
pair = col.EUROPE_PAIRS[0]
prev_eu = col.collect_europe(Client(), now=NOW, budget_s=60, workers=8)
eu = col.collect_europe(Client(fail=[pair]), now=NOW, budget_s=60, workers=8)
check(not any((p["a"], p["b"]) == pair for p in eu["flows"]), "előzmény nélkül a pár kimarad")
eu = col.collect_europe(Client(fail=[pair]), now=NOW, budget_s=60, workers=8, previous=prev_eu)
kept = next(p for p in eu["flows"] if (p["a"], p["b"]) == pair)
old = next(p for p in prev_eu["flows"] if (p["a"], p["b"]) == pair)
check(kept["mw"] == old["mw"] and kept["held_from_utc"] == prev_eu["generated_utc"], "az előző nettó marad, forrásidővel")

# több egymás utáni hibás futás: a megőrzött érték az eredeti lekérés idejét viseli, nem az utolsó futásét
third = run(Client(fail=[(col.HOME, "AT")]), previous=later, now=NOW + pd.Timedelta(hours=2))
check(third["held"]["AT export"]["from_utc"] == full["generated_utc"], "láncban az eredeti forrásidő")
eu3 = col.collect_europe(Client(fail=[pair]), now=NOW + pd.Timedelta(hours=1), budget_s=60, workers=8, previous=eu)
check(next(p for p in eu3["flows"] if (p["a"], p["b"]) == pair)["held_from_utc"] == prev_eu["generated_utc"], "európai lánc: eredeti forrásidő")

print(f"test_collector_flows: {CHECKS} ellenőrzés OK")
