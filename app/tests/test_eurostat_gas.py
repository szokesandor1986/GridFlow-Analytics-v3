"""eurostat_gas.py: hálózat nélkül, kitalált (nem valós) JSON-stat mintával.
Futtatás: python -I tests/test_eurostat_gas.py"""
import contextlib
import datetime as dt
import io
import json
import os
import sys
import tempfile

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import eurostat_gas as E  # noqa: E402

FAILS = []


def check(cond, msg):
    print(("  ok   " if cond else "  HIBA ") + msg)
    if not cond:
        FAILS.append(msg)


CODES = ["IPRD", "IMP", "EXP", "STK_CHG_MG", "IC_CAL_MG"]
MONTHS = ["2000-01", "2000-02", "2000-03"]
# TJ, hónaponként: termelés, behozatal, kivitel, készletváltozás, felhasználás
TABLE = {"2000-01": [360, 7200, 720, 3600, 3240],     # 360+7200-720-3600 = 3240 (egyezik)
         "2000-02": [360, None, 720, -3600, 9999],    # hiányzó behozatal
         "2000-03": [None, None, None, None, None]}


def sample(table=TABLE, status=None):
    values = {}
    for bi, _code in enumerate(CODES):
        for ti, month in enumerate(MONTHS):
            v = table[month][bi]
            if v is not None:
                values[str(bi * len(MONTHS) + ti)] = v
    return {"id": ["freq", "nrg_bal", "siec", "unit", "geo", "time"], "size": [1, len(CODES), 1, 1, 1, len(MONTHS)],
            "updated": "2000-04-01T00:00:00+0100", "value": values, "status": status or {},
            "dimension": {"nrg_bal": {"category": {"index": {c: i for i, c in enumerate(CODES)}}},
                          "time": {"category": {"index": {m: i for i, m in enumerate(MONTHS)}}}}}


months, notes = E.parse(sample(status={str(1 * 3 + 0): "p"}))
check([m["t"] for m in months] == ["2000-01", "2000-02"], "a teljesen üres hónap kimarad")
check(months[0]["imp"] == 2000.0 and months[0]["cons"] == 900.0, "TJ -> GWh átváltás")
check(months[1]["imp"] is None, "a hiányzó érték null, nem 0")
check(months[0]["other"] is None and months[0]["power"] is None, "a válaszban nem szereplő tétel null")
check(months[0]["provisional"] is True and months[1]["provisional"] is False, "előzetes jelölés")
check(notes == [], "egyező mérlegre nincs figyelmeztetés; hiányos hónapra nem ellenőriz")

bad = dict(TABLE, **{"2000-01": [360, 7200, 720, 3600, 7200]})
_, notes = E.parse(sample(bad))
check(len(notes) == 1 and notes[0].startswith("2000-01"), "eltérő mérlegre figyelmeztet, az adatot nem módosítja")

out = E.build(sample(), now=dt.datetime(2000, 4, 2, 3, 4, 5, tzinfo=dt.timezone.utc))
check(out["source"] == "Eurostat" and out["retrieved_utc"] == "2000-04-02T03:04:05Z" and out["unit"] == "GWh (GCV)", "forrás, lekérés, egység")

with tempfile.TemporaryDirectory() as tmp:
    path = os.path.join(tmp, "g.json")
    with contextlib.redirect_stdout(io.StringIO()):
        E.main(["--out", path], fetcher=sample)
    with open(path, encoding="utf-8") as fh:
        check(len(json.load(fh)["months"]) == 2, "a fájl elkészül")
    empty = {m: [None] * 5 for m in MONTHS}
    try:
        E.main(["--out", path], fetcher=lambda: sample(empty))
        check(False, "üres válaszra leáll")
    except SystemExit:
        with open(path, encoding="utf-8") as fh:
            check(len(json.load(fh)["months"]) == 2, "üres válaszra nem írja felül a jó fájlt")

# ---- éves mérleg fogyasztónként (kitalált számok)
A_CODES = ["IC_OBS", "FC_OTH_HH_E", "TI_EHG_MAPE_E", "TI_EHG_MAPCHP_E", "TI_EHG_APE_E", "TI_EHG_APCHP_E", "STK_CHG", "IMP", "EXP"]
A_YEARS = ["2000", "2001"]
A_TJ = {"IC_OBS": [36000, None], "FC_OTH_HH_E": [3600, 3600], "TI_EHG_MAPE_E": [360, None], "TI_EHG_MAPCHP_E": [720, None],
        "TI_EHG_APE_E": [0, None], "TI_EHG_APCHP_E": [36, None], "STK_CHG": [-3600, None], "IMP": [7200, None], "EXP": [0, None]}


def annual_sample(table=A_TJ):
    values = {}
    for bi, code in enumerate(A_CODES):
        for ti in range(len(A_YEARS)):
            if table[code][ti] is not None:
                values[str(bi * len(A_YEARS) + ti)] = table[code][ti]
    return {"id": ["freq", "nrg_bal", "siec", "unit", "geo", "time"], "size": [1, len(A_CODES), 1, 1, 1, len(A_YEARS)],
            "updated": "2001-04-01T00:00:00+0100", "value": values,
            "dimension": {"nrg_bal": {"category": {"index": {c: i for i, c in enumerate(A_CODES)}}},
                          "time": {"category": {"index": {y: i for i, y in enumerate(A_YEARS)}}}}}


years = E.parse_annual(annual_sample())
check([y["y"] for y in years] == ["2000"], "összes felhasználás nélkül az év kimarad")
check(years[0]["total"] == 10000.0 and years[0]["sectors"]["households"] == 1000.0, "éves TJ -> GWh")
check(years[0]["sectors"]["power"] == 310.0, "az erőművi gáz a négy tétel összege (a közölt 0 is beleszámít)")
check(years[0]["sectors"]["heat"] is None and years[0]["sectors"]["industry"] is None, "a hiányzó fogyasztó null, nem 0")
check(years[0]["sources"]["stock_draw"] == -1000.0 and years[0]["sources"]["imports"] == 2000.0, "források; negatív kitárolás = betárolás")

with tempfile.TemporaryDirectory() as tmp:
    path = os.path.join(tmp, "g.json")
    with contextlib.redirect_stdout(io.StringIO()):
        E.main(["--out", path], fetcher=sample, annual_fetcher=annual_sample)
        with open(path, encoding="utf-8") as fh:
            first = json.load(fh)

        def broken():
            raise OSError("nincs hálózat")
        E.main(["--out", path], fetcher=sample, annual_fetcher=broken)
        with open(path, encoding="utf-8") as fh:
            second = json.load(fh)
    check(first["annual"]["years"][0]["y"] == "2000", "az éves blokk bekerül a fájlba")
    check(second.get("annual") == first["annual"] and len(second["months"]) == 2, "éves hiba esetén a tárolt éves adat marad, a havi frissül")

print("\nMINDEN OK" if not FAILS else "\n%d HIBA" % len(FAILS))
sys.exit(1 if FAILS else 0)
