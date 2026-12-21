"""Offline-only tests for the independent source and DK diagnostic."""
import copy
from datetime import timedelta
import json
from pathlib import Path
import sys
import tempfile

import pandas as pd

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import energinet as e
import dk_probe as dk

N = 0


def ok(cond, label):
    global N
    assert cond, label
    N += 1
    print("OK:", label)


def error(fn, cls, label):
    try:
        fn()
    except cls:
        ok(True, label)
    else:
        raise AssertionError(label)


s = e.utc_hour("2026-10-25T00:00:00Z")
end = s + timedelta(hours=4)
grid = e.hours(s, end)
meta = {"datasetName": e.DATASET, "resolution": "1 hour (PT1H)", "filterColumn": "TimeUTC",
        "caution": "Provider warning: nighttime solar", "comment": "Revision notes",
        "columns": [{"dbColumn": k, "unit": "MWh" if k in e.FIELDS else ""} for k in ("TimeUTC", "PriceArea", "Version", *e.FIELDS)]}


def row(t, z, version="Initial", **kw):
    d = {k: 0. for k in e.FIELDS}
    d.update({"TimeUTC": e.stamp(t).removesuffix("Z"), "PriceArea": z, "Version": version,
              "OffshoreWindPower": 100., "OnshoreWindPower": 200., "SolarPower": 40.,
              "FossilGas": 120., "Biomass": 50., "Biogas": 10., "SolarPowerSelfCon": 20., "GrossCon": 700.})
    d.update(kw)
    return d


payload = {"dataset": e.DATASET, "records": [
    row(grid[0], "DK1", "Initial"), row(grid[1], "DK1", "Preliminary", SolarPower=None),
    row(grid[2], "DK1", "Final"), row(grid[2], "DK1", "Initial", SolarPower=12),
    row(grid[0], "DK2", "Final", OffshoreWindPower=0, OnshoreWindPower=0, SolarPower=0),
    row(grid[1], "DK2", ["invalid"]), row(grid[2], "DK2", FossilGas=-12),
    row(grid[3], "DK2"), row(grid[0] - timedelta(hours=1), "DK1"),
    row(grid[0], "DK3"), dict(row(grid[0], "DK1"),TimeUTC="bad"),
]}
orig = copy.deepcopy(payload)
r = e.build_report(meta, payload, s, end, retrieved_at=s)
a, b = r["zones"]["DK_1"], r["zones"]["DK_2"]
ok(payload == orig, "source rows unchanged")
ok(r["source"]["quality"] == "provider_caution" and not r["source"]["eligible_for_inertia"] and not r["source"]["eligible_for_entsoe_fallback"], "provider caution propagated; no fallback or inertia")
ok(r["source"]["attribution"] == e.ATTRIBUTION and r["source"]["source_unit"] == "MWh", "licence and units retained")
ok(len(a["hours"]) == len(b["hours"]) == 4 and len({q["time_utc"] for q in a["hours"]}) == 4, "UTC grid correctly includes both repeated Danish DST hours")
ok(a["hours"][0]["eds_reported_grid_categories_mean_mw"] == 520 and a["hours"][0]["eds_wind_grid_solar_mean_mw"] == 340, "MWh / one hour; behind-meter PV excluded")
ok(a["hours"][0]["source_mwh"]["SolarPowerSelfCon"] == 20 and a["hours"][0]["source_mwh"]["GrossCon"] == 700, "self-consumed PV and gross consumption separate")
ok(a["hours"][1]["eds_reported_grid_categories_mean_mw"] is None and a["hours"][1]["eds_wind_grid_solar_mean_mw"] is None, "missing PV is not zero or partial sum")
ok(a["hours"][2]["record_status"] == "duplicate_hour" and a["hours"][2]["version"] is None, "duplicate ambiguous revisions rejected")
ok(a["hours"][3]["record_status"] == "missing" and a["hours"][3]["eds_reported_grid_categories_mean_mw"] is None, "missing time explicitly present")
ok(b["hours"][0]["eds_wind_grid_solar_mean_mw"] == 0, "source-reported zero preserved")
ok(b["hours"][1]["record_status"] == "unknown_version" and b["hours"][1]["eds_reported_grid_categories_mean_mw"] is None, "malformed/new version cannot masquerade as confirmed")
ok(b["hours"][2]["record_status"] == "partial" and b["hours"][2]["source_mwh"]["FossilGas"] is None and b["hours"][2]["eds_wind_grid_solar_mean_mw"] == 340, "negative fuel value invalid, independent wind/solar remains available")
ok(a["received_unique_hours"] == 2 and a["complete_category_hours"] == 1 and a["versions"] == {"Initial":1, "Preliminary":1}, "coverage and revision counts")
ok(r["rows_outside_window"] == 1 and r["rows_rejected_invalid"] == 2, "padded and invalid rows counted separately")
bad = copy.deepcopy(meta)
next(c for c in bad["columns"] if c["dbColumn"] == "SolarPower")["unit"] = "kWh"
error(lambda: e.build_report(bad, payload, s, end), e.SourceError, "unit change rejects ingestion")
bad = dict(meta, resolution="15 minutes")
error(lambda: e.build_report(bad, payload, s, end), e.SourceError, "nonhourly dataset rejected")
error(lambda: e.build_report(meta, payload, s, end, limit=len(payload["records"])), e.SourceError, "potential truncation rejected")
bad = dict(payload, total=999)
error(lambda: e.build_report(meta, bad, s, end, limit=1000), e.SourceError, "reported missing pages rejected")
error(lambda: e.hours(s, s + timedelta(hours=73)), ValueError, "no bulk request")
error(lambda: e.utc_hour("2026-10-25T00:00"), ValueError, "naive requested time rejected")
params = e.query_parameters(s, end)
ok(0 < params["limit"] <= 160 and json.loads(params["filter"]) == {"PriceArea":["DK1","DK2"]}, "bounded request to two zones")

class LimitHttp:
    def __init__(self): self.calls = []
    def get(self, path, *args):
        self.calls.append(path)
        if path.startswith("/meta/"): return meta
        raise e.SourceError("http_429")
http = LimitHttp()
lim = e.fetch(s,end,http)
ok(len(http.calls) == 2 and lim["status"] == "unavailable" and lim["reason"] == "http_429" and lim["source"]["quality"] == "provider_caution", "429 stops; no retry or loss of metadata")
ok(lim["zones"] == {}, "unavailable source produces no invented rows")
class BadMetaHttp(LimitHttp):
    def get(self,path,*args):
        self.calls.append(path)
        return dict(meta,resolution="15min")
http=BadMetaHttp()
error(lambda:e.fetch(s,end,http),e.SourceError,"invalid metadata fails closed")
ok(len(http.calls)==1,"no records request after incompatible metadata")

with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    part = root / "h" / "DK_1" / "2026" / "inv_gen.json"
    part.parent.mkdir(parents=True)
    ref = {"zone":"DK_1","year":2026,"cat":"inv_gen","unit":"MW","step":3600,"t0":int(s.timestamp()),"n":4,
           "series":{"gen":[500,400,None,777],"inv":[300,250,None,222]}}
    part.write_text(json.dumps(ref))
    old = part.read_bytes()
    compare = e.compare_reference(r, e.archive_reference(root,s,end))
    ok(compare["zones"]["DK_1"]["comparison"]["generation"] == {"overlap_hours":1,"mean_signed_difference_mw":20.,"mean_absolute_difference_mw":20.}, "strict overlapping hours only")
    ok(compare["zones"]["DK_2"]["comparison"]["generation"]["overlap_hours"] == 0, "missing reference not replaced")
    ok(part.read_bytes() == old, "existing archive unchanged")
    dest = root/"diagnostic.json"
    e.write_report(dest,compare)
    error(lambda:e.write_report(dest,compare),FileExistsError,"refuses overwriting an existing file")
    ok(json.loads(dest.read_text())["source"]["eligible_for_inertia"] is False,"serialized report is comparison only")
    error(lambda:e.write_report(root/"hist"/"probe.json",compare),ValueError,"refuses writing diagnostic to hist")

class MockEntsoe:
    def __init__(self): self.calls=[]
    def query_generation(self,zone,**kw):
        self.calls.append((zone,kw))
        if zone == "DK_2":
            cls = type("NoMatchingDataError",(Exception,),{})
            raise cls("securityToken=NEVER_LOG")
        return pd.DataFrame({"Fossil Gas":[100.]*4,"Wind Onshore":[30.]*4},index=pd.DatetimeIndex(grid))
c=MockEntsoe()
p=dk.probe(c,s,end)
ok([z for z,_ in c.calls]==["DK_1","DK_2"] and all(x["nett"] is False for _,x in c.calls),"exactly two fine-generation requests")
ok(p["zones"]["DK_1"]["valid_hours_in_window"] == 4 and p["reference"]["DK_1"][e.stamp(s)] == {"gen":130.,"inv":30.},"real inertia module validates mock generation")
ok(p["zones"]["DK_2"]["reason"] == "NoMatchingDataError" and not p["reference"]["DK_2"] and "NEVER_LOG" not in json.dumps(p),"nodata reason; no raw exception credential")
print("ALL OK:",N)
