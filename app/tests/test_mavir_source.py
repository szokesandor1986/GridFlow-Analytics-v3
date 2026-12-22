"""Synthetic tests only; no external MAVIR data or network requests."""
import pathlib
import sys
import unittest
from dataclasses import replace

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent.parent))
from mavir_source import Profile, normalize_csv, compare_pv_basis, balancing_regime

P = Profile("time", "value", "Europe/Budapest", "interval_start", 15, "MW", ";", ",")
START = "2026-12-01T00:00Z"
END = "2026-12-01T01:00Z"


def report(text, p=P, dataset="pv_estimated_total", start=START, end=END):
    return normalize_csv(dataset, "time;value\n" + text, p, start, end)


class MavirTests(unittest.TestCase):
    def test_gap_zero_decimal_and_metadata(self):
        r = report("2026-12-01T01:00;0\n2026-12-01T01:15;12,5\n2026-12-01T01:45;\n")
        self.assertEqual([x["mw"] for x in r["rows"]], [0, 12.5, None, None])
        self.assertEqual((r["valid_intervals"], r["expected_intervals"], r["missing_intervals"]), (2, 4, 2))
        self.assertEqual(r["source_terms_status"], "permission_pending")
        for key in ("source_contract_verified", "publish_allowed", "eligible_for_inertia"):
            self.assertFalse(r[key])

    def test_interval_end_and_energy(self):
        r = report("2026-12-01T00:15Z;10\n", replace(P, timestamp_label="interval_end", unit="MWh"))
        self.assertEqual(r["rows"][0], {"utc": "2026-12-01T00:00:00Z", "mw": 40})

    def test_dst(self):
        for timestamp in ("2026-10-25T02:00", "2026-03-29T02:00"):
            with self.assertRaisesRegex(ValueError, "Ambiguous or nonexistent"):
                report(timestamp + ";1\n")
        r = report("2026-10-25T02:00+02:00;1\n2026-10-25T02:00+01:00;2\n",
                   start="2026-10-24T22:00Z", end="2026-10-25T23:00Z")
        self.assertEqual(r["expected_intervals"], 100)
        self.assertEqual(r["valid_intervals"], 2)
        r = report("", start="2026-03-28T23:00Z", end="2026-03-29T22:00Z")
        self.assertEqual(r["expected_intervals"], 92)

    def test_duplicates_and_invalid(self):
        for raw in ("2026-12-01T00:00Z;1\n2026-12-01T00:00Z;1\n",
                    "2026-12-01T00:01Z;1\n", "2026-12-01T01:00Z;1\n",
                    "2026-12-01T00:00Z;NaN\n", "2026-12-01T00:00Z;-2\n",
                    "2026-12-01T00:00Z;1;2\n", "2026-12-01T00:00Z\n",
                    "2026-12-01T00:00Z;1.5\n"):
            with self.subTest(raw=raw), self.assertRaises(ValueError):
                report(raw)

    def test_profile_and_window(self):
        for p in (replace(P, value_column="bad"), replace(P, timestamp_label="instant"),
                  replace(P, unit="kW"), replace(P, interval_minutes=0)):
            with self.assertRaises(ValueError):
                report("", p)
        for end in ("2026-12-05T00:00Z", "2026-12-01T00:00Z",
                    "2026-12-01T00:07Z", "2026-12-01T01:00"):
            with self.assertRaises(ValueError):
                report("", end=end)

    def test_distinct_bases(self):
        a = report("2026-12-01T00:00Z;100\n2026-12-01T00:15Z;0\n")
        b = report("2026-12-01T00:00Z;80\n2026-12-01T00:15Z;3\n2026-12-01T00:30Z;5\n",
                   dataset="pv_measured_feed_in")
        d = compare_pv_basis(a, b)
        self.assertEqual([x["estimated_minus_feed_in_mw"] for x in d["rows"]], [20, -3, None, None])
        self.assertEqual(d["paired_intervals"], 2)
        self.assertEqual(d["interpretation"], "not_self_consumption_or_measured_loss")
        self.assertFalse(d["publish_allowed"])
        with self.assertRaises(ValueError):
            compare_pv_basis(b, a)
        with self.assertRaises(ValueError):
            compare_pv_basis(a, report("", replace(P, interval_minutes=60), dataset="pv_measured_feed_in"))

    def test_regime_boundary(self):
        self.assertEqual(balancing_regime("2026-09-30T21:59Z"), "pre_2026_10_01")
        self.assertEqual(balancing_regime("2026-09-30T22:00Z"), "from_2026_10_01_mari_picasso")
        with self.assertRaises(ValueError):
            balancing_regime("2026-10-01T00:00")


if __name__ == "__main__":
    unittest.main(verbosity=2)
