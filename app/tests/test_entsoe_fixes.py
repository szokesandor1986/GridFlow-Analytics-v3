"""A 12.3.E feldolgozó javítása (entsoe_fixes.py), kézzel írt XML-lel, hálózat nélkül. Futtatás: python -I tests/test_entsoe_fixes.py"""
import importlib.util
import pathlib
import sys

import pandas as pd

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
spec = importlib.util.spec_from_file_location("entsoe_fixes", ROOT / "entsoe_fixes.py")
fx = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fx)
import entsoe.parsers as parsers  # noqa: E402


def point(pos, q, activated=None):
    a = "" if activated is None else f"<secondaryQuantity>{activated}</secondaryQuantity>"
    return f"<Point><position>{pos}</position><quantity>{q}</quantity>{a}</Point>"


def period(start, end, points):
    return (f"<Period><timeInterval><start>{start}</start><end>{end}</end></timeInterval><resolution>PT60M</resolution>"
            + "".join(points) + "</Period>")


def doc(curve, *periods, direction="A01", mrid=1):
    return (f"<Balancing_MarketDocument><TimeSeries><mRID>{mrid}</mRID><flowDirection.direction>{direction}</flowDirection.direction>"
            f"<curveType>{curve}</curveType>" + "".join(periods) + "</TimeSeries></Balancing_MarketDocument>")


H0, H4, H6 = "2026-12-01T00:00Z", "2026-12-01T04:00Z", "2026-12-01T06:00Z"
original = parsers._parse_aggregated_bids_timeseries
whole = doc("A01", period(H0, H4, [point(1, 10, 1), point(2, 20, 2), point(3, 30, 3), point(4, 40, 4)]))
a = parsers.parse_aggregated_bids(whole)
gappy = doc("A03", period(H0, H4, [point(1, 10, 1), point(3, 30)]))      # 2. = 1. ismétlése; 4. = 3. ismétlése (nincs aktivált)
broken = parsers.parse_aggregated_bids(gappy)
assert broken[("Up", 1, "Offered")].tolist()[1] == 30, "a könyvtár elcsúsztatja az értéket (a hiba reprodukálva)"
print("1 OK  a hiba reprodukálható a könyvtárral")

fx.apply()
try:
    b = parsers.parse_aggregated_bids(whole)
    pd.testing.assert_frame_equal(b.astype(float), a.astype(float), check_freq=False)
    print("2 OK  teljes (A01) közlésnél ugyanaz az eredmény, mint a könyvtáré")

    g = parsers.parse_aggregated_bids(gappy)
    assert g[("Up", 1, "Offered")].tolist() == [10, 10, 30, 30], g
    act = g[("Up", 1, "Activated")].tolist()
    assert act[:2] == [1, 1] and pd.isna(act[2]) and pd.isna(act[3]), "a nem közölt aktivált érték nem lesz nulla vagy másolat"
    print("3 OK  A03: a kihagyott pozíció az előző ismétlése, az időpontok a helyükön")

    h = parsers.parse_aggregated_bids(doc("A01", period(H0, H4, [point(1, 10), point(4, 40)])))
    assert h[("Up", 1, "Offered")].isna().tolist() == [False, True, True, False]
    two = parsers.parse_aggregated_bids(doc("A01", period(H0, H4, [point(1, 1)]), period(H4, H6, [point(1, 5), point(2, 6)])))
    assert two.index[-1] == pd.Timestamp("2026-12-01T05:00Z") and two[("Up", 1, "Offered")].tolist()[-2:] == [5, 6]
    print("4 OK  hiányzó pont hiányzó marad; a 2. időszakasz sem vész el")
finally:
    parsers._parse_aggregated_bids_timeseries = original
print("MINDEN TESZT ÁTMENT")
