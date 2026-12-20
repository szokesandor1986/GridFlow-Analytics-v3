"""Az europe.json hiányos állapotának felismerése és a rosszabb új fájl elutasítása (hálózat nélkül).
Egy ENTSO-E időtúllépés után a fájl nem maradhat órákra „frissnek” megjelölve: a hiányos fájlt hamarabb újra kell kérni.
Futtatás: python -I tests/test_wide_retry.py"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import collector  # noqa: E402

N = 0


def check(c, m):
    global N
    assert c, m
    N += 1
    print("  ok  ", m)


zones_all = list(collector.ALL_ZONES)
full = {"zones": {z: [1.0] for z in zones_all}, "flows": [{"a": "HU", "b": "AT", "mw": [1]}]}
# a 2026-12-20 20:07-es eset: 18 zóna ára megvan, a magyar és szomszédos zónák és minden áramlás hiányzik
broken = {"zones": {z: [1.0] for z in zones_all[-18:]}, "flows": []}

check(collector.europe_quality(full) == (len(zones_all), 1), "a minőség: zónák és áramlásos párok száma")
check(collector.europe_quality({}) == (0, 0) and collector.europe_quality(None) == (0, 0), "üres vagy hibás dokumentum: (0, 0)")
check(not collector.europe_degraded(full), "a teljes fájl nem hiányos")
check(collector.europe_degraded(broken), "18 zóna és nulla áramlás: hiányos")
check(collector.europe_degraded({"zones": full["zones"], "flows": []}), "minden ár megvan, de nincs áramlás: hiányos (az áramlási térkép eltűnne)")
few = {"zones": {z: [1.0] for z in zones_all[: int(0.7 * len(zones_all))]}, "flows": full["flows"]}
check(collector.europe_degraded(few), "a zónák 70 %-ára van ár: hiányos")
most = {"zones": {z: [1.0] for z in zones_all[: int(0.9 * len(zones_all))]}, "flows": full["flows"]}
check(not collector.europe_degraded(most), "a zónák 90 %-ára van ár: nem hiányos (egyes zónák tartósan nem közölnek)")

check(collector.europe_worse(broken, full), "a hiányos új fájl rosszabb a teljesnél")
check(not collector.europe_worse(full, broken), "a teljes új fájl jobb a hiányosnál")
check(not collector.europe_worse(full, full), "azonos minőség: nem rosszabb (felülírható, friss időbélyeggel)")
check(collector.europe_worse({"zones": full["zones"], "flows": []}, full), "ugyanannyi zóna, de elveszett az áramlás: rosszabb")

# a --wide-retry paraméter létezik, alapértelmezése 30 perc, és a --wide-every-nél kisebb
import argparse  # noqa: E402,F401
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "collector.py"), encoding="utf-8").read()
check('"--wide-retry", type=int, default=30' in src, "a --wide-retry alapértelmezése 30 perc")
print(f"{N} ellenőrzés rendben.")
