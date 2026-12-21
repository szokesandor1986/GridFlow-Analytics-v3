#!/usr/bin/env python3
"""One-shot ENTSO-E DK1/DK2 diagnostic. Two zone requests, at most 72 hours.

No hist writes, no publish, no raw exception/URL logging, no credential output.
The token is read only from the ENTSOE_TOKEN environment variable.
"""
import argparse
import json
import logging
import os

import energinet as eds

NO_DATA = {"NoMatchingDataError", "InvalidBusinessParameterError", "InvalidPSRTypeError"}


def probe(client, start, end):
    import pandas as pd
    import inertia

    grid = pd.DatetimeIndex(eds.hours(start, end))
    result = {"schema": "gridflow-dk-entsoe-probe-v1",
              "source": "ENTSO-E 16.1.B&C, gen_fine nett=False",
              "start_utc": eds.stamp(start), "end_utc_exclusive": eds.stamp(end),
              "expected_hours_per_zone": len(grid), "zones": {}, "reference": {}}
    for zone in eds.ZONES.values():
        report = {"request_status": None, "valid_hours_in_window": 0}
        result["zones"][zone] = report
        result["reference"][zone] = {}
        # No retries at this layer. No other zone or product is requested.
        try:
            raw = client.query_generation(zone, start=pd.Timestamp(start), end=pd.Timestamp(end), nett=False)
        except Exception as exc:
            code = type(exc).__name__
            report.update(request_status="nodata" if code in NO_DATA else "error", reason=code)
            continue
        if raw is None or raw.empty:
            report.update(request_status="nodata", reason="none_response" if raw is None else "empty_response")
            continue
        report.update(request_status="ok", raw_rows=len(raw))
        try:
            fh = inertia.fine_hourly(raw)
            ie, ig, info = inertia.compute(fh)
            report["unknown_types"] = info["unknown"]
            report["hydro_alias_conflict_hours"] = info.get("hydro_alias_conflict_hours", 0)
            if ie is None or ig is None:
                report["validity"] = "no_computable_hours"
                continue
            ie, ig = ie.reindex(grid), ig.reindex(grid)
            report["valid_hours_in_window"] = int(ie["total"].notna().sum())
            report["validity"] = "some_valid_hours" if report["valid_hours_in_window"] else "no_computable_hours"
            for t, r in ig.iterrows():
                result["reference"][zone][eds.stamp(t.to_pydatetime())] = {k: eds.numeric(r[k]) for k in ("gen", "inv")}
        except Exception as exc:
            report.update(validity="processing_error", processing_reason=type(exc).__name__)
    return result


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--start", required=True, help="Inclusive UTC ISO hour with offset")
    p.add_argument("--end", required=True, help="Exclusive UTC ISO hour with offset")
    p.add_argument("--output", required=True, help="New diagnostic JSON path, outside hist/")
    a = p.parse_args()
    start, end = eds.utc_hour(a.start), eds.utc_hour(a.end)
    grid = eds.hours(start, end)
    token = os.environ.get("ENTSOE_TOKEN", "").strip()
    if not token:
        result = {"schema": "gridflow-dk-entsoe-probe-v1", "status": "not_run",
                  "reason": "missing_ENTSOE_TOKEN", "start_utc": eds.stamp(start),
                  "end_utc_exclusive": eds.stamp(end), "expected_hours_per_zone": len(grid), "zones": {}, "reference": {}}
    else:
        # The client library can include request URLs in debug logs. Disable
        # logging and print only the safe summary we construct ourselves.
        logging.disable(logging.CRITICAL)
        try:
            from entsoe import EntsoePandasClient
            client = EntsoePandasClient(api_key=token, retry_count=1, retry_delay=0, timeout=45)
            result = probe(client, start, end)
        except Exception as exc:
            result = {"schema": "gridflow-dk-entsoe-probe-v1", "status": "not_run",
                      "reason": type(exc).__name__, "start_utc": eds.stamp(start),
                      "end_utc_exclusive": eds.stamp(end), "expected_hours_per_zone": len(grid), "zones": {}, "reference": {}}
    eds.write_report(a.output, result)
    print(json.dumps({k: v for k, v in result.items() if k != "reference"}, ensure_ascii=False))


if __name__ == "__main__":
    main()
