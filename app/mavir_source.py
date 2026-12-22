"""MAVIR offline import prototype. No downloading, archive writes or publishing.

Input is CSV text supplied by an operator. The mapping is provisional until a
real export and its documentation have been reviewed. This is not a verified
MAVIR export parser. The normalized records are internal diagnostics only.
"""
import csv
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from io import StringIO
import math
from zoneinfo import ZoneInfo

UTC = timezone.utc
VER_URL = "https://www.mavir.hu/web/mavir/aktualis-ver-adatok"
CATALOG = {
    "pv_estimated_total": {
        "source_url": "https://www.mavir.hu/web/mavir/pv-szumma-becsult-teny-termeles",
        "basis": "estimated_total_generation",
        "quality": "estimated",
    },
    "pv_measured_feed_in": {
        "source_url": "https://www.mavir.hu/web/mavir/pv-szumma-mert-halozati-kitaplalas",
        "basis": "measured_grid_feed_in",
        "quality": "measured_according_to_catalog_title",
    },
    "hmke_pv": {
        "source_url": "https://www.mavir.hu/web/mavir/hmke-pv-termeles",
        "basis": "hmke_generation",
        "quality": "source_contract_unverified",
    },
    "scte_pv": {
        "source_url": VER_URL,
        "basis": "scte_generation",
        "quality": "source_contract_unverified",
    },
    "industrial_pv": {
        "source_url": VER_URL,
        "basis": "industrial_generation",
        "quality": "source_contract_unverified",
    },
}


@dataclass(frozen=True)
class Profile:
    timestamp_column: str
    value_column: str
    naive_timezone: str
    timestamp_label: str   # interval_start or interval_end (not instant)
    interval_minutes: int
    unit: str             # MW interval mean or MWh interval energy
    delimiter: str
    decimal: str


def _utc(text, naive_timezone=None):
    value = datetime.fromisoformat(text.strip().replace("Z", "+00:00"))
    if value.tzinfo is not None:
        return value.astimezone(UTC)
    if naive_timezone is None:
        raise ValueError("An explicit offset is required for window bounds")
    zone = ZoneInfo(naive_timezone)
    candidates = set()
    for fold in (0, 1):
        instant = value.replace(tzinfo=zone, fold=fold).astimezone(UTC)
        if instant.astimezone(zone).replace(tzinfo=None) == value:
            candidates.add(instant)
    if len(candidates) != 1:
        raise ValueError("Ambiguous or nonexistent local timestamp; use explicit UTC offset")
    return candidates.pop()


def _iso(value):
    return value.isoformat().replace("+00:00", "Z")


def _aligned(value, step):
    return (value - datetime(1970, 1, 1, tzinfo=UTC)) % step == timedelta(0)


def balancing_regime(instant):
    """Metadata marker, not a harmonization of different reserve products."""
    local = _utc(instant).astimezone(ZoneInfo("Europe/Budapest"))
    return ("from_2026_10_01_mari_picasso" if local.date().isoformat() >= "2026-10-01"
            else "pre_2026_10_01")


def normalize_csv(dataset, csv_text, profile, start, end):
    """Return one row per expected UTC interval in [start, end), max 72 h.

    Missing = None. Values can only be interval mean power (MW) or interval
    energy (MWh); caller must explicitly verify that interpretation and mapping.
    The prototype cannot approve a source or make output publishable.
    """
    if dataset not in CATALOG:
        raise ValueError("Unknown MAVIR dataset")
    if (profile.timestamp_label not in ("interval_start", "interval_end")
            or type(profile.interval_minutes) is not int
            or profile.interval_minutes not in (1, 5, 15, 30, 60)
            or profile.unit not in ("MW", "MWh")
            or profile.delimiter not in (",", ";", "\t")
            or profile.decimal not in (".", ",")
            or not profile.timestamp_column or not profile.value_column
            or profile.timestamp_column == profile.value_column):
        raise ValueError("Explicit supported interval profile required")
    ZoneInfo(profile.naive_timezone)  # validate even when timestamps carry offsets
    begin, finish = _utc(start), _utc(end)
    step = timedelta(minutes=profile.interval_minutes)
    if (not _aligned(begin, step) or not _aligned(finish, step)
            or not timedelta(0) < finish - begin <= timedelta(hours=72)):
        raise ValueError("Aligned, nonempty UTC window of at most 72 hours required")
    reader = csv.DictReader(StringIO(csv_text.lstrip("\ufeff")), delimiter=profile.delimiter)
    headers = reader.fieldnames or []
    if (len(set(headers)) != len(headers)
            or not {profile.timestamp_column, profile.value_column} <= set(headers)):
        raise ValueError("Missing or duplicate CSV header; check explicit mapping")
    observed = {}
    for row in reader:
        if None in row or None in row.values():
            raise ValueError("Malformed CSV row")
        instant = _utc(row[profile.timestamp_column], profile.naive_timezone)
        if profile.timestamp_label == "interval_end":
            instant -= step
        if not begin <= instant < finish or not _aligned(instant, step):
            raise ValueError("Timestamp outside declared window or unaligned")
        if instant in observed:
            raise ValueError("Duplicate interval")
        raw = row[profile.value_column].strip()
        if raw == "":
            observed[instant] = None
            continue
        if profile.decimal == ",":
            if "." in raw:
                raise ValueError("Unexpected decimal format")
            raw = raw.replace(",", ".")
        value = float(raw)
        if not math.isfinite(value) or value < 0:
            raise ValueError("Invalid nonnegative PV interval value")
        power = value if profile.unit == "MW" else value * 60 / profile.interval_minutes
        if not math.isfinite(power):
            raise ValueError("Power conversion overflow")
        observed[instant] = power
    rows = []
    instant = begin
    while instant < finish:
        rows.append({"utc": _iso(instant), "mw": observed.get(instant)})
        instant += step
    valid = sum(row["mw"] is not None for row in rows)
    return {
        "dataset": dataset, "zone": "HU", "source": "MAVIR", **CATALOG[dataset],
        "source_terms_status": "permission_pending", "source_contract_verified": False,
        "publish_allowed": False, "eligible_for_inertia": False,
        "interval_minutes": profile.interval_minutes, "input_unit": profile.unit,
        "window_start_utc": _iso(begin), "window_end_utc": _iso(finish),
        "valid_intervals": valid, "expected_intervals": len(rows),
        "missing_intervals": len(rows) - valid, "rows": rows,
    }


def compare_pv_basis(estimated, feed_in):
    """Paired arithmetic diagnostic, explicitly NOT estimated self-consumption."""
    if (estimated["dataset"], feed_in["dataset"]) != (
            "pv_estimated_total", "pv_measured_feed_in"):
        raise ValueError("Specific estimated-total and measured-feed-in datasets required")
    for key in ("zone", "interval_minutes", "window_start_utc", "window_end_utc"):
        if estimated[key] != feed_in[key]:
            raise ValueError("Same zone, window and interval duration required")
    if [r["utc"] for r in estimated["rows"]] != [r["utc"] for r in feed_in["rows"]]:
        raise ValueError("Identical interval grid required")
    rows = []
    for a, b in zip(estimated["rows"], feed_in["rows"]):
        delta = None if a["mw"] is None or b["mw"] is None else a["mw"] - b["mw"]
        rows.append({"utc": a["utc"], "estimated_minus_feed_in_mw": delta})
    return {
        "kind": "different_measurement_basis_diagnostic",
        "interpretation": "not_self_consumption_or_measured_loss",
        "source_terms_status": "permission_pending", "source_contract_verified": False,
        "publish_allowed": False, "eligible_for_inertia": False,
        "paired_intervals": sum(r["estimated_minus_feed_in_mw"] is not None for r in rows),
        "expected_intervals": len(rows), "rows": rows,
    }
