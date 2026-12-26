"""coverage.py: országonkénti lefedettség kitalált fájlokból és a demó adatokból (E07).
Futtatás: python -I tests/test_coverage.py"""
import copy
import datetime as dt
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
import coverage as C  # noqa: E402

FAILS = []


def check(cond, msg):
    print(("  ok   " if cond else "  HIBA ") + msg)
    if not cond:
        FAILS.append(msg)


NOW = dt.datetime(2026, 1, 10, 12, 30, tzinfo=C.UTC)
TS = [(NOW.replace(minute=0) + dt.timedelta(hours=h)).strftime("%Y-%m-%dT%H:%M:%SZ") for h in range(-71, 13)]     # az utolsó 72 óra és 12 óra előre
N = len(TS)


def upto(last, v=5.0, holes=()):
    """Érték az első órától a mostanihoz képest `last` óráig; holes: hiányzó órák (szintén a mostanihoz képest)."""
    return [None if h > last or h in holes else v for h in range(-71, 13)]


# ---- egy adatsor
s = lambda *rows, **k: C.stream(TS, list(rows), NOW, **k)  # noqa: E731
check(s(upto(-1)) == {"s": "ok", "l": "2026-01-10T11:00Z", "p": 100}, "friss, hiánytalan sor")
check(s(upto(-12))["s"] == "ok" and s(upto(-13))["s"] == "old", "tizenkét órán túl késik")
check(s(upto(-1, holes=range(-20, -10)))["s"] == "part" and s(upto(-1, holes=range(-20, -10)))["p"] == 79, "tíz hiányzó óra: hiányos")
check(s([None] * N) == {"s": "none"} and s(None) == {"s": "none"}, "végig hiányzó sor: nincs adat, nem 0")
check(s(upto(-1, 0.0))["s"] == "ok", "a közölt 0 érték adat")
check(s(upto(-1), [None] * N)["p"] == 100, "a soha nem közölt típus nem teszi hiányossá a többit")
check(s(upto(-1), upto(-1, holes=range(-30, 0)))["s"] == "part", "ha egy közölt típus kiesik, az óra hiányos")
check(s(upto(-1), ahead=True)["s"] == "old" and s(upto(0), ahead=True)["s"] == "ok", "az előre közölt adatnak a mostani órát is fednie kell")

# ---- ország, zónák, határok
full = {"load": {"actual": upto(-1)}, "generation": {"solar": upto(-1), "nuclear": [None] * N}, "solar_wind_forecast": {"solar": upto(10), "wind": None}, "net_import_mw": upto(-1), "net_borders": [3, 3]}
FILES = {
    "countries": {"generated_utc": TS[70], "hourly_ts": TS, "zones": {"AT": full, "DE_LU": full, "SE": full, "SK": dict(full, net_borders=[2, 4], net_import_mw=None), "IT_NORD": full, "FR": dict(full, net_borders=[0, 5], net_import_mw=None)}},
    "europe": {"ts": TS, "zones": {"AT": upto(10), "SE_1": upto(10), "SE_2": upto(10), "DE_LU": upto(10)}, "flows": [{"a": "UA", "b": "MD", "mw": [1.0]}, {"a": "XK", "b": "AL", "mw": [None]}, {"a": "SE_1", "b": "SE_2", "mw": [4.0]}]},
    "engineer": dict(full, hourly_ts=TS), "data": {"hourly_ts": TS, "net_import_mw": upto(-1), "complete": [True] * N},
    "storage": {"hourly_ts": TS, "zones": {"AT": {"gen": upto(-1), "pump": upto(-1)}, "FR": {"gen": upto(-1), "pump": [None] * N}}, "no_data": ["SK"], "failed": []},
    "eurostat-el": {"sets": {"gen": {"periods": ["2025-10", "2025-11"], "data": {"AT": {"total": [1, None]}, "SK": {"total": [1, 2]}}}, "cap": {"periods": ["2024"], "data": {"AT": {"total": [9]}}}}},
    "plants-eu": {"plants": [{"c": "AT"}, {"c": "AT"}]}, "plants3": {"plants": [{}] * 5},
    "manifest": {"zones": {"AT": {"cats": {k: {"years": [2019, 2026]} for k in C.HIST}}, "FR": {"cats": {"inv_gen": {"years": [], "cov": {"2019": .9, "2026": .8}}}}, "IT": {"cats": {"inv_gen": {"years": [], "cov": {"2021": .9}}}}, "UA": {"cats": {k: {"years": [2019, 2022]} for k in C.HIST}},
                           "RS": {"cats": {"load": {"years": [2020, 2026]}, "generation": {"years": [2020, 2026]}}}}},
}
OUT = C.cover(FILES, NOW)
D = {c["c"]: c["d"] for c in OUT["countries"]}
check(len(D) == 42 and sum(c["eu"] for c in OUT["countries"]) == 27, "42 ország, közte az EU-27")
check(all(set(d) == {k[0] for k in C.KINDS} and all(v["s"] in ("ok", "part", "old", "none", "miss", "off", "na") for v in d.values()) for d in D.values()), "minden országnál minden adatfajtának van állapota")
check(D["AT"]["price"]["s"] == D["AT"]["load"]["s"] == D["AT"]["gen"]["s"] == D["AT"]["fc"]["s"] == "ok", "Ausztria: minden megvan")
check(D["DE"]["price"] == D["LU"]["price"] and D["DE"]["load"]["s"] == "ok", "Németország és Luxemburg közös árzónája")
check((D["SE"]["price"]["s"], D["SE"]["price"]["have"], D["SE"]["price"]["all"]) == ("part", 2, 4), "Svédország: négyből két zóna ára, hiányos")
check(D["SE"]["load"]["s"] == "ok" and "have" not in D["SE"]["load"], "Svédország: az összesített zóna számít, ha megvan")
check((D["IT"]["load"]["s"], D["IT"]["load"]["have"], D["IT"]["load"]["all"]) == ("part", 1, 7), "Olaszország: hétből egy zóna, hiányos")
check((D["SK"]["flow"]["s"], D["SK"]["flow"]["have"], D["SK"]["flow"]["all"]) == ("part", 2, 4), "Szlovákia: négyből két határ")
check(D["AT"]["flow"]["s"] == "ok" and D["FR"]["flow"] == {"s": "none"}, "teljes határkészlet; ismeretlen határok: nincs adat")
check(D["UA"]["flow"] == {"s": "part", "have": 1, "unit": "border"} and D["XK"]["flow"]["s"] == "none", "határ csak az európai térképről; üres sor nem számít")
check(D["GB"]["price"]["s"] == D["GB"]["load"]["s"] == "none", "ahol nincs adat, ott nincs adat")
check(D["HU"]["load"]["s"] == D["HU"]["flow"]["s"] == "ok" and D["HU"]["plants"] == {"s": "ok", "n": 5}, "Magyarország a saját fájljaiból")
check(D["AT"]["storage"]["s"] == "ok" and D["FR"]["storage"]["s"] == "part" and D["SK"]["storage"]["s"] == "none" and D["HU"]["storage"]["s"] == "na", "tározó: két irány, egy irány, nem közöl, nem értelmezhető")
check(D["AT"]["hist"] == {"s": "ok", "l": "2019"} and D["FR"]["hist"] == {"s": "part", "l": "2019", "unit": "inv"} and D["UA"]["hist"]["s"] == "old" and D["RS"]["hist"]["have"] == 2, "többéves adat: teljes, csak a forgó tömeghez, megszakadt, ár nélkül")
check(D["IT"]["hist"] == {"s": "part", "l": "2021", "unit": "inv"} and D["BE"]["hist"] == {"s": "none"}, "Olaszország az országos sorból; ami nincs a tárban, az nincs")
check(D["AT"]["stat"] == {"s": "ok", "l": "2025-10"} and D["SK"]["stat"]["s"] == "part" and D["FR"]["stat"]["s"] == "none", "Eurostat: az utolsó valódi hónap; csak havi adat; nincs")
check(D["AT"]["plants"] == {"s": "ok", "n": 2} and D["MT"]["plants"] == {"s": "none"}, "erőművek száma")
# ---- kimaradt lekérdezés: a gyűjtő jelzi, mire kapott „nincs adat” választ; ami abban sincs benne, azt meg sem kérdeztük (elfogyott az idő) vagy hibára futott
missed = copy.deepcopy(FILES)
missed["countries"]["missing"] = ["fogyasztás GB", "nap/szél előrejelzés BE", "termelés SK"]
missed["europe"]["missing"] = ["ár GB"]
for z in ("AT", "SK"):
    missed["countries"]["zones"][z] = {k: v for k, v in full.items() if k != "solar_wind_forecast" and (z, k) != ("SK", "generation")}
M = {c["c"]: c["d"] for c in C.cover(missed, NOW)["countries"]}
check(M["AT"]["fc"] == {"s": "miss"} and M["BE"]["fc"] == {"s": "none"}, "kimaradt lekérdezés nem „nincs adat”")
check((M["GB"]["load"]["s"], M["GB"]["gen"]["s"], M["SK"]["gen"]["s"], M["GB"]["price"]["s"], M["BE"]["price"]["s"]) == ("none", "miss", "none", "none", "miss"), "fogyasztás, termelés, ár: ugyanígy")
check(M["SE"]["price"]["s"] == "part" and M["IT"]["load"]["s"] == "part" and M["AT"]["load"]["s"] == "ok", "a részleges és a teljes adat állapota nem változik")
part = copy.copy(FILES)
part.update({"storage": None, "eurostat-el": None, "engineer": None})
P = {c["c"]: c["d"] for c in C.cover(part, NOW)["countries"]}
check(P["AT"]["storage"]["s"] == P["AT"]["stat"]["s"] == P["HU"]["load"]["s"] == "off" and P["HU"]["storage"]["s"] == "na", "hiányzó fájl: még nem gyűjtjük")

# ---- egyezés a többi listával
import collector  # noqa: E402
import eurostat_el  # noqa: E402
import storage  # noqa: E402
zones = {z for c in C.COUNTRIES for z in C.zones_of(c)}
whole = {row[3] for row in C.COUNTRIES.values() if len(row) > 3}
check(zones | whole == set(collector.ALL_ZONES), "minden gyűjtött zóna tartozik egy országhoz, és fordítva")
check(all(collector.ALL_ZONES[c] == C.COUNTRIES[c][0] for c in C.COUNTRIES if c in collector.ALL_ZONES), "az országnevek a gyűjtőével azonosak")
check(C.EU27 == set(eurostat_el.EU27) and set(C.COUNTRIES) - {"BY"} <= eurostat_el.KNOWN, "az EU-27 lista és az országkódok az Eurostat-gyűjtőével azonosak")
owner = {z: c for c in C.COUNTRIES for z in [*C.zones_of(c), *([C.COUNTRIES[c][3]] if len(C.COUNTRIES[c]) > 3 else [])]}
check({owner[z] for z in storage.STORAGE_ZONES} | {"DE", "LU", "GB"} == C.PUMPED, "tározós országok: a storage.py listája, és Nagy-Britannia, amely nem közöl")
with open(os.path.join(ROOT, "plants-eu.json"), encoding="utf-8") as fh:
    check({p["c"] for p in json.load(fh)["plants"] if p["t"] == "phs"} <= C.PUMPED, "minden ország, ahol az erőműlistában szivattyús tározó van, szerepel")

# ---- a tárolt demó fájl a mostani programból való
files = C.load(ROOT, "demo-")
with open(os.path.join(ROOT, "demo-coverage.json"), encoding="utf-8") as fh:
    check(json.load(fh) == C.cover(files, C.when(files["countries"]["generated_utc"])), "a demo-coverage.json naprakész (python coverage.py --prefix demo- --out demo-coverage.json)")

print("\nHIBÁS: %d" % len(FAILS) if FAILS else "\nMINDEN OK")
sys.exit(1 if FAILS else 0)
