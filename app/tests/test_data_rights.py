"""Offline regression tests for the conservative planning and publication checker."""
import hashlib
import json
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import data_rights as dr


class RightsTests(unittest.TestCase):
    def setUp(self):
        self.r = dr.load_registry()
        self.a = {"source": "ENTSO-E Transparency Platform", "material_url": "https://transparency.entsoe.eu/",
                  "license_url": "https://creativecommons.org/licenses/by/4.0/", "changes": "None", "notices_preserved": True}
        self.base = dict(source="entsoe_tp", provider="MAVIR", provider_verified=True, evidence_ref="test_fixture",
                         zone="HU", category="LOAD_DA", list_item=1, attribution=self.a)
    def allow(self, action="display", **changes):
        return dr.decision(self.r, self.base | changes, action)[0]
    def test_candidate_not_blanket_approval(self):
        self.assertTrue(self.allow())
        for changes in (dict(zone="UNKNOWN"), dict(category="LOAD"), dict(category="PRICE"), dict(provider_verified=False),
                        dict(evidence_ref=""), dict(attribution={}), dict(list_item=2), dict(provider="mavir"),
                        dict(list_item=[]), dict(category="BAL_OLD")):
            self.assertFalse(self.allow(**changes), changes)
        self.assertFalse(self.allow("collect"))
        self.assertTrue(self.allow("collect", api_conditions_verified=True))
    def test_exceptions(self):
        for zone in ("MD","TR"):
            self.assertFalse(self.allow(zone=zone))
            self.assertFalse(self.allow(category="FLOW", list_item=18, other_zone=zone))
        self.assertFalse(self.allow(zone="UA", category="BAL_BIDS", list_item=26))
        self.assertTrue(self.allow(zone="UA", category="LOAD_DA"))
        self.assertFalse(self.allow(provider="IFA"))
        self.assertFalse(self.allow(provider="NEMO_LINK"))
        self.assertFalse(self.allow(provider="BRITNED", category="BAL_BIDS", list_item=26))
        self.assertTrue(self.allow(category="FLOW", list_item=18, other_zone="AT"))
        self.assertFalse(self.allow(category="FLOW", list_item=18, other_zone="GB"))
        self.assertFalse(self.allow(category="FLOW", list_item=18))
    def test_fingrid(self):
        f = dict(source="fingrid_open_data", provider="FINGRID", zone="FI", category="LOAD", dataset_id="124",
            attribution=self.a | {"source":"Fingrid Open Data", "material_url":"https://data.fingrid.fi/en/datasets/124"})
        self.assertTrue(self.allow(**f))
        self.assertFalse(self.allow(**(f | {"source":"entsoe_tp"})))
        self.assertFalse(self.allow(**(f | {"dataset_id":"999"})))
        self.assertFalse(self.allow(**(f | {"category":"GEN"})))
        self.assertFalse(self.allow(**(f | {"attribution":self.a})))
        self.assertFalse(self.allow(**(f | {"provider_verified":False})))
        self.assertFalse(self.allow(zone="FI", category="PRICE"))
    def test_scoped_grant(self):
        g = dict(source="entsoe_tp", zone="FI", category="PRICE", provider="EXCHANGE", evidence_ref="fixture",
                 actions=["display"], valid_from="2025-01-01", valid_until="2030-01-01", license_url=self.a["license_url"])
        self.r["grants"].append(g)
        self.assertTrue(self.allow(zone="FI", category="PRICE", provider="EXCHANGE"))
        self.assertFalse(self.allow("csv", zone="FI", category="PRICE", provider="EXCHANGE"))
        self.assertFalse(self.allow(zone="NO", category="PRICE", provider="EXCHANGE"))
    def test_audit(self):
        with tempfile.TemporaryDirectory() as td:
            p = Path(td)/"data.json"
            p.write_text("{}")
            self.assertTrue(dr.audit(self.r, td, {"artifacts":{}}))
            m = {"artifacts":{"data.json":{"sha256":hashlib.sha256(p.read_bytes()).hexdigest(),"inputs":[self.base]}}}
            self.assertEqual([],dr.audit(self.r,td,m))
            m["artifacts"]["data.json"]["inputs"].append(self.base | {"category":"PRICE"})
            self.assertTrue(dr.audit(self.r,td,m))
    def test_export(self):
        self.assertEqual(dr.EXPORT.read_text(), dr.export(self.r))
        p = dr.public_view(self.r)
        self.assertNotIn("grants",p)
        self.assertNotIn("contact_progress",p)
        self.assertEqual(p["matrix"]["TR"]["LOAD_DA"],"excluded")
        self.assertEqual(p["matrix"]["FI"]["PRICE"],"pending")


if __name__ == "__main__":
    unittest.main()
