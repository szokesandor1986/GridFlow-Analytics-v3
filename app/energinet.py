#!/usr/bin/env python3
"""Independent Danish generation diagnostic; never writes GridFlow hist or fills inertia.

Source: Energinet (www.energidataservice.dk), CC BY 4.0.
Hourly MWh, not ENTSO-E PSR data. The numerical source labels are preserved.
The report is intentionally not an input of the operational collection pipeline.
"""
import argparse
from collections import Counter
from datetime import datetime, timedelta, timezone
import json
import math
from pathlib import Path
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen
from zoneinfo import ZoneInfo

UTC = timezone.utc
DANISH = ZoneInfo("Europe/Copenhagen")
BUD = ZoneInfo("Europe/Budapest")
DATASET = "GenerationProdTypeExchange"
BASE = "https://api.energidataservice.dk"
ATTRIBUTION = "Source: Energinet (www.energidataservice.dk)"
ZONES = {"DK1": "DK_1", "DK2": "DK_2"}
VERSIONS = {"Initial", "Preliminary", "Final"}
GEN_FIELDS = ("OffshoreWindPower", "OnshoreWindPower", "HydroPower", "SolarPower",
              "Biomass", "Biogas", "Waste", "FossilGas", "FossilOil", "FossilHardCoal")
INVERTER_FIELDS = ("OffshoreWindPower", "OnshoreWindPower", "SolarPower")
SELF_FIELD = "SolarPowerSelfCon"
FIELDS = GEN_FIELDS + (SELF_FIELD, "GrossCon")
WINDOW_MAX = 72
# API guide describes local Danish bounds; dataset filterColumn is TimeUTC.
# Pad by two hours on each side, then crop strictly using the authoritative UTC
# timestamps. This also covers both occurrences of a repeated local DST hour.
PADDING = timedelta(hours=2)
MIN_GAP_S = 15


class SourceError(Exception):
    """Stable diagnostic reason; do not emit response bodies or arbitrary URLs."""


def utc_hour(value):
    t = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if t.tzinfo is None:
        raise ValueError("UTC offset required")
    t = t.astimezone(UTC)
    if t.minute or t.second or t.microsecond:
        raise ValueError("whole UTC hours required")
    return t


def stamp(t):
    return t.astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def default_window(now=None):
    e = (now or datetime.now(UTC)).astimezone(UTC).replace(minute=0, second=0, microsecond=0)
    return e - timedelta(hours=WINDOW_MAX), e


def hours(start, end):
    if start.tzinfo is None or end.tzinfo is None:
        raise ValueError("UTC-aware bounds required")
    start, end = start.astimezone(UTC), end.astimezone(UTC)
    if any((t.minute or t.second or t.microsecond) for t in (start, end)):
        raise ValueError("whole UTC hours required")
    n = (end - start).total_seconds() / 3600
    if n < 1 or n > WINDOW_MAX or n != int(n):
        raise ValueError("bounded 1–72 hour diagnostic only")
    return [start + timedelta(hours=i) for i in range(int(n))]


class Http:
    """Two bounded public GETs; no credentials; 429 stops this probe."""
    def __init__(self, min_gap=MIN_GAP_S):
        self.last = None
        self.min_gap = min_gap

    def get(self, path, params=None):
        if self.last is not None:
            wait = self.min_gap - (time.monotonic() - self.last)
            if wait > 0:
                time.sleep(wait)
        self.last = time.monotonic()
        url = BASE + path + ("?" + urlencode(params) if params else "")
        try:
            with urlopen(Request(url, headers={"Accept": "application/json",
                                                "User-Agent": "GridFlow-Analytics-DK-diagnostic/1.0"}),
                         timeout=30) as f:
                # The bounded API request must be small; never ingest a full dataset.
                raw = f.read(2_000_001)
                if len(raw) > 2_000_000:
                    raise SourceError("response_too_large")
                return json.loads(raw)
        except HTTPError as exc:
            raise SourceError(f"http_{exc.code}") from None
        except (URLError, TimeoutError, OSError):
            raise SourceError("network_error") from None
        except (ValueError, UnicodeError):
            raise SourceError("invalid_json") from None


def metadata_info(meta):
    if not isinstance(meta, dict) or meta.get("datasetName") != DATASET:
        raise SourceError("unexpected_metadata")
    if meta.get("filterColumn") != "TimeUTC" or meta.get("resolution") != "1 hour (PT1H)":
        raise SourceError("unsupported_time_resolution")
    columns = meta.get("columns")
    if not isinstance(columns, list) or not all(isinstance(c, dict) for c in columns):
        raise SourceError("missing_column_metadata")
    by_name = {c.get("dbColumn"): c for c in columns}
    if not all(name in by_name for name in ("TimeUTC", "PriceArea", "Version", *FIELDS)):
        raise SourceError("missing_column_metadata")
    if any(by_name[name].get("unit") != "MWh" for name in FIELDS):
        raise SourceError("unexpected_unit")
    return {"dataset": DATASET, "attribution": ATTRIBUTION,
            "license": "CC BY 4.0", "license_url": "https://www.energidataservice.dk/terms-and-conditions",
            "source_url": "https://www.energidataservice.dk/tso-electricity/" + DATASET,
            "resolution_seconds": 3600, "source_unit": "MWh",
            "source_caution": str(meta.get("caution") or "").strip(),
            "version_method": str(meta.get("comment") or "").split("---")[0].strip(),
            "last_data_update_reported": meta.get("lastDataUpdate"),
            "data_to_reported": meta.get("dataTo"),
            "transformation": "UTC alignment; reported grid categories summed only when all are present; hourly MWh / 1h = mean MW; self-consumed PV separate.",
            "eligible_for_inertia": False, "eligible_for_entsoe_fallback": False,
            "quality": "provider_caution" if str(meta.get("caution") or "").strip() else "unvalidated_source_comparison"}


def query_parameters(start, end):
    grid = hours(start, end)
    a = (grid[0] - PADDING).astimezone(DANISH).strftime("%Y-%m-%dT%H:%M")
    b = (grid[-1] + timedelta(hours=1) + PADDING).astimezone(DANISH).strftime("%Y-%m-%dT%H:%M")
    # Two zones, padded range, plus margin for offset changes; no paging or unlimited request.
    return {"start": a, "end": b, "filter": json.dumps({"PriceArea": list(ZONES)}, separators=(",", ":")),
            "sort": "TimeUTC asc,PriceArea asc", "limit": 2 * (len(grid) + 8)}


def numeric(v):
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        return None
    if not math.isfinite(v) or v < 0:
        return None
    return float(v)


def total(fields, names):
    vals = [fields[n] for n in names]
    return None if any(v is None for v in vals) else round(sum(vals), 6)


def record_time(row):
    # JSON's TimeUTC, despite the lack of a trailing Z, is UTC per metadata.
    t = datetime.fromisoformat(row["TimeUTC"].replace("Z", "+00:00"))
    if t.tzinfo is None:
        t = t.replace(tzinfo=UTC)
    if t.utcoffset() != timedelta(0) or t.minute or t.second or t.microsecond:
        raise ValueError("not a UTC whole hour")
    return t.astimezone(UTC)


def build_report(meta, response, start, end, *, limit=None, retrieved_at=None):
    source = metadata_info(meta)
    grid = hours(start, end)
    if not isinstance(response, dict) or response.get("dataset") != DATASET or not isinstance(response.get("records"), list):
        raise SourceError("invalid_records")
    rows = response["records"]
    if limit is not None and (len(rows) >= limit or (isinstance(response.get("total"), int) and response["total"] > len(rows))):
        raise SourceError("truncated_response")
    wanted = set(grid)
    indexed, duplicate = {}, set()
    invalid_rows = 0
    outside = 0
    for row in rows:
        try:
            if not isinstance(row, dict) or row.get("PriceArea") not in ZONES:
                raise ValueError("wrong bidding zone")
            t = record_time(row)
            z = ZONES[row["PriceArea"]]
        except (KeyError, ValueError, TypeError, AttributeError):
            invalid_rows += 1
            continue
        if t not in wanted:
            outside += 1
            continue
        key = (z, t)
        if key in indexed:
            duplicate.add(key)
        else:
            indexed[key] = row
    by_zone = {}
    for z in ZONES.values():
        versions = Counter()
        out = []
        for t in grid:
            key = (z, t)
            row = indexed.get(key)
            status = "missing" if row is None else "duplicate_hour" if key in duplicate else "reported"
            version = None if row is None or key in duplicate else row.get("Version")
            if status == "reported" and (not isinstance(version, str) or version not in VERSIONS):
                status, version = "unknown_version", None
            if version is not None:
                versions[version] += 1
            vals = {k: numeric(row.get(k)) if status == "reported" else None for k in FIELDS}
            gen = total(vals, GEN_FIELDS)
            inv = total(vals, INVERTER_FIELDS)
            if status == "reported" and any(v is None for v in vals.values()):
                status = "partial"
            out.append({"time_utc": stamp(t), "record_status": status, "version": version,
                        "source_mwh": vals, "eds_reported_grid_categories_mean_mw": gen,
                        "eds_wind_grid_solar_mean_mw": inv})
        by_zone[z] = {"expected_hours": len(grid),
                      "received_unique_hours": sum((z, t) in indexed and (z, t) not in duplicate for t in grid),
                      "complete_category_hours": sum(r["eds_reported_grid_categories_mean_mw"] is not None for r in out),
                      "statuses": dict(Counter(r["record_status"] for r in out)), "versions": dict(versions), "hours": out}
    return {"schema": "gridflow-energinet-diagnostic-v1", "status": "comparison_only",
            "retrieved_at_utc": stamp(retrieved_at or datetime.now(UTC)),
            "start_utc": stamp(grid[0]), "end_utc_exclusive": stamp(grid[-1] + timedelta(hours=1)),
            "source": source, "rows_received_including_padding": len(rows),
            "rows_rejected_invalid": invalid_rows, "rows_outside_window": outside,
            "zones": by_zone}


def fetch(start, end, http=None):
    http = http or Http()
    params = query_parameters(start, end)
    meta = http.get("/meta/dataset/" + DATASET)
    source = metadata_info(meta)  # fail closed before any data request if contract changed
    try:
        payload = http.get("/dataset/" + DATASET, params)
        return build_report(meta, payload, start, end, limit=params["limit"])
    except SourceError as exc:
        # Keep the actual source warning even when the data request is rate-limited.
        return unavailable(start, end, str(exc), source=source)


def unavailable(start, end, reason, source=None):
    grid = hours(start, end)
    return {"schema": "gridflow-energinet-diagnostic-v1", "status": "unavailable",
            "reason": reason, "start_utc": stamp(grid[0]), "end_utc_exclusive": stamp(grid[-1] + timedelta(hours=1)),
            "source": source or {"dataset": DATASET, "attribution": ATTRIBUTION,
                                 "eligible_for_inertia": False, "eligible_for_entsoe_fallback": False},
            "zones": {}}


def compare_reference(report, reference):
    """Compare only overlapping numeric values. Never fill gaps or modify either series.

    reference: {DK_1/DK_2: {UTC ISO string: {'gen': MW, 'inv': MW}}}.
    The non-equivalent definitions are deliberately visible in field names.
    """
    for z, data in report.get("zones", {}).items():
        pairs = {"generation": [], "wind_solar": []}
        for row in data["hours"]:
            ref = reference.get(z, {}).get(row["time_utc"], {})
            row["entsoe_reported_gen_mean_mw"] = numeric(ref.get("gen"))
            row["entsoe_reported_wind_solar_mean_mw"] = numeric(ref.get("inv"))
            for key, a, b in (
                ("generation", row["eds_reported_grid_categories_mean_mw"], row["entsoe_reported_gen_mean_mw"]),
                ("wind_solar", row["eds_wind_grid_solar_mean_mw"], row["entsoe_reported_wind_solar_mean_mw"]),
            ):
                delta = None if a is None or b is None else round(a - b, 6)
                row[key + "_eds_minus_entsoe_mw"] = delta
                if delta is not None:
                    pairs[key].append(delta)
        data["comparison"] = {k: {"overlap_hours": len(ds),
                                  "mean_signed_difference_mw": round(sum(ds) / len(ds), 3) if ds else None,
                                  "mean_absolute_difference_mw": round(sum(abs(d) for d in ds) / len(ds), 3) if ds else None}
                              for k, ds in pairs.items()}
    report["comparison_note"] = "Source definitions, allocation, revisions and coverage may differ; differences are diagnostic, not validation or correction."
    return report


def archive_reference(root, start, end):
    """Read only existing inv_gen partitions. The source schema must match."""
    root = Path(root)
    grid = hours(start, end)
    result = {z: {} for z in ZONES.values()}
    for z in result:
        for y in sorted({t.astimezone(BUD).year for t in grid}):
            p = root / "h" / z / str(y) / "inv_gen.json"
            if not p.is_file():
                continue
            j = json.loads(p.read_text(encoding="utf-8"))
            if j.get("zone") != z or j.get("cat") != "inv_gen" or j.get("unit") != "MW" or j.get("step") != 3600 or j.get("year") != y:
                raise ValueError("unexpected ENTSO-E archive contract")
            series = j["series"]
            n, t0 = j["n"], j["t0"]
            if not isinstance(n, int) or not isinstance(t0, int) or any(len(series.get(k, [])) != n for k in ("gen", "inv")):
                raise ValueError("unexpected ENTSO-E archive length")
            for t in grid:
                delta = int(t.timestamp()) - t0
                i = delta // 3600
                if delta % 3600 == 0 and 0 <= i < n:
                    result[z][stamp(t)] = {k: series[k][i] for k in ("gen", "inv")}
    return result


def write_report(path, report):
    # Exclusive creation: never overwrite an existing data file (even by typo).
    dest = Path(path)
    if "hist" in dest.resolve().parts:
        raise ValueError("diagnostic report must not be written to hist/")
    with dest.open("x", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2, allow_nan=False)
        f.write("\n")


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--start", help="UTC ISO timestamp with offset, inclusive")
    p.add_argument("--end", help="UTC ISO timestamp with offset, exclusive")
    p.add_argument("--output", required=True, help="New diagnostic JSON path, outside hist/")
    p.add_argument("--metadata-json", type=Path, help="Offline playback, must accompany --records-json")
    p.add_argument("--records-json", type=Path, help="Offline playback, must accompany --metadata-json")
    p.add_argument("--reference-root", type=Path, help="Optional read-only hist root for ENTSO-E comparison")
    p.add_argument("--entsoe-probe-json", type=Path, help="Optional same-window dk_probe JSON; compare only")
    a = p.parse_args()
    if a.reference_root and a.entsoe_probe_json:
        p.error("choose either archive or live probe reference, not both")
    if bool(a.start) != bool(a.end) or bool(a.metadata_json) != bool(a.records_json):
        p.error("supply both interval bounds or neither; both playback files or neither")
    start, end = (utc_hour(a.start), utc_hour(a.end)) if a.start else default_window()
    hours(start, end)
    if a.metadata_json:
        meta, rows = (json.loads(x.read_text(encoding="utf-8")) for x in (a.metadata_json, a.records_json))
        report = build_report(meta, rows, start, end)
        report["input_mode"] = "offline_playback"
        report["processed_at_utc"] = report.pop("retrieved_at_utc")
        report["retrieved_at_utc"] = None
    else:
        try:
            report = fetch(start, end)
        except SourceError as exc:
            report = unavailable(start, end, str(exc))
        report["input_mode"] = "live"
    if a.reference_root:
        compare_reference(report, archive_reference(a.reference_root, start, end))
    if a.entsoe_probe_json:
        p = json.loads(a.entsoe_probe_json.read_text(encoding="utf-8"))
        if p.get("schema") != "gridflow-dk-entsoe-probe-v1" or p.get("start_utc") != stamp(start) or p.get("end_utc_exclusive") != stamp(end):
            raise ValueError("ENTSO-E diagnostic interval/schema mismatch")
        compare_reference(report, p["reference"])
    write_report(a.output, report)
    print(json.dumps({"status": report["status"], "reason": report.get("reason"),
                      "zones": {z: {k: v for k, v in d.items() if k != "hours"} for z, d in report["zones"].items()}},
                     ensure_ascii=False))


if __name__ == "__main__":
    main()
