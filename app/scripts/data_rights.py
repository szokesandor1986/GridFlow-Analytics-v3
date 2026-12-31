"""Conservative, offline data-reuse decision rules. Never fetches or publishes data."""
import argparse
import hashlib
import json
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REGISTRY = ROOT / "docs/data-rights.json"
EXPORT = ROOT / "assets/gfdata-rights.json"
PUBLIC = {"display", "derive_public", "csv", "public_file", "share"}
ACTIONS = PUBLIC | {"collect", "store_private"}


def load_registry():
    return json.loads(REGISTRY.read_text(encoding="utf-8"))


def status(reg, zone, category, provider=None, other_zone=None, item=None):
    """Planning status only; a candidate is not an individual publication clearance."""
    if zone not in reg["zones"] or category not in reg["categories"]:
        return "review"
    c = reg["categories"][category]
    if other_zone is not None and other_zone not in reg["zones"]:
        return "review"
    countries = {reg["zones"][z]["country"] for z in (zone, other_zone) if z}
    ex = reg["exceptions"]
    items = {item} if item is not None else set(c["list_items"])
    if countries.intersection(ex["country_all"]) or provider in ex["provider_all"]:
        return "excluded"
    if any(items.intersection(ex["country_items"].get(country, [])) for country in countries):
        return "excluded"
    if items.intersection(ex["provider_items"].get(provider, [])):
        return "excluded"
    return c["classification"]


def decision(reg, record, action, today=None):
    """Return (allowed, reason); metadata must be independently verified before use."""
    if not isinstance(record, dict) or action not in ACTIONS:
        return False, "unknown_record_or_action"
    source, zone, category = (record.get(k) for k in ("source", "zone", "category"))
    provider = record.get("provider")
    if not all(isinstance(v, str) and v for v in (source, zone, category, provider)):
        return False, "missing_scope"
    if zone not in reg["zones"] or category not in reg["categories"]:
        return False, "unknown_scope"
    if record.get("provider_verified") is not True or not record.get("evidence_ref"):
        return False, "unverified_provenance"
    if action == "collect" and record.get("api_conditions_verified") is not True:
        return False, "api_conditions_unverified"
    if action in PUBLIC:
        a = record.get("attribution")
        if not isinstance(a, dict) or not all(isinstance(a.get(k), str) and a[k].strip()
                for k in ("source", "material_url", "license_url", "changes")) or a.get("notices_preserved") is not True:
            return False, "missing_attribution"
    if source == "fingrid_open_data":
        d = reg["fingrid_datasets"].get(str(record.get("dataset_id")))
        if (provider == "FINGRID" and d and d["zone"] == zone and d["category"] == category
                and d.get("series") == record.get("series")):
            if action in PUBLIC and (a["license_url"] != reg["sources"][source]["license"] or a["material_url"] != reg["sources"][source]["dataset_base"] + str(record["dataset_id"]) or "fingrid" not in a["source"].lower()):
                return False, "wrong_direct_attribution"
            return True, "verified_direct_open_dataset"
        return False, "unverified_direct_dataset"
    if source == "entsoe_tp":
        if provider != provider.upper() or provider != provider.strip():
            return False, "canonical_provider_required"
        c = reg["categories"][category]
        other, item = record.get("other_zone"), record.get("list_item")
        if item is not None and type(item) is not int:
            return False, "invalid_list_item"
        if c["scope"] == "border" and (not isinstance(other, str) or other not in reg["zones"] or other == zone):
            return False, "missing_border_scope"
        if c["scope"] != "border" and other is not None:
            return False, "unexpected_border_scope"
        # Excluded provider/country rules apply even when a grant is later recorded:
        # a separate owner licence may be evaluated only after an explicit policy update.
        s = status(reg, zone, category, provider, other, item)
        if s == "excluded":
            return False, "free_list_exclusion"
        if s == "listed":
            if type(item) is not int or item not in c["list_items"]:
                return False, "exact_list_item_required"
            # British links must have positively identified provider, not a generic TSO label.
            if c["scope"] == "border" and "GB" in {zone, other} and provider not in {"BRITNED", "IFA", "NEMO_LINK"}:
                return False, "interconnector_identity_unresolved"
            if action in PUBLIC and a["license_url"] != reg["sources"][source]["license"]:
                return False, "wrong_license"
            return True, "verified_free_list_item"
    # Exact, individually recorded grant. Acknowledgements are not grants.
    today = today or date.today().isoformat()
    for g in reg["grants"]:
        keys = ("source", "zone", "category", "provider", "other_zone", "series", "dataset_id")
        if (all(g.get(k) == record.get(k) for k in keys) and action in g.get("actions", [])
                and g.get("evidence_ref") and g.get("valid_from", "9999") <= today
                and g.get("valid_until", "0000") >= today):
            if action in PUBLIC and a["license_url"] != g.get("license_url"):
                return False, "wrong_license"
            return True, "explicit_scoped_grant"
    return False, "no_verified_permission"


def public_view(reg):
    # No private correspondence, ticket IDs, access keys or future grant evidence.
    return {k: reg[k] for k in ("schema_version", "reviewed_on", "free_list_version",
            "sources", "zones", "categories", "provider_candidates", "exceptions", "fingrid_datasets")} | {
        "matrix": {z: {c: status(reg, z, c) for c in reg["categories"]} for z in reg["zones"]}
    }


def export(reg):
    return json.dumps(public_view(reg), ensure_ascii=False, sort_keys=True, separators=(",", ":")) + "\n"


def audit(reg, bundle, manifest):
    """Verify declared artifact checksums and input permissions; not complete lineage discovery."""
    bundle = Path(bundle)
    if not bundle.is_dir() or not isinstance(manifest, dict):
        return ["invalid_bundle_or_manifest"]
    entries = manifest.get("artifacts")
    if not isinstance(entries, dict):
        return ["missing_artifacts"]
    patterns = ("data.json", "engineer*.json", "europe.json", "countries.json", "history.json",
                "hist/**/*.json", "outlook.json", "jao_core.json", "hupx.json", "storage.json", "coverage.json",
                "adatelemzesek/**/*.html", "**/*.csv")
    found = {str(p.relative_to(bundle)) for pattern in patterns for p in bundle.glob(pattern) if p.is_file()}
    errors = []
    for path in sorted(found | set(entries)):
        p = bundle / path
        if not p.resolve().is_relative_to(bundle.resolve()) or not p.is_file():
            errors.append(f"{path}: invalid artifact")
            continue
        row = entries.get(path)
        if not isinstance(row, dict):
            errors.append(f"{path}: missing lineage")
            continue
        if hashlib.sha256(p.read_bytes()).hexdigest() != row.get("sha256"):
            errors.append(f"{path}: checksum mismatch")
        inputs = row.get("inputs")
        if not isinstance(inputs, list) or not inputs:
            errors.append(f"{path}: missing inputs")
            continue
        actions = ["public_file"] + (["derive_public"] if row.get("derived") or p.suffix == ".html" else [])
        for i, record in enumerate(inputs):
            for action in actions:
                allowed, why = decision(reg, record, action)
                if not allowed:
                    errors.append(f"{path} input {i} {action}: {why}")
    if not found and not entries:
        errors.append("empty_bundle_not_a_clearance")
    return errors


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--export", action="store_true")
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--bundle", type=Path)
    parser.add_argument("--manifest", type=Path)
    args = parser.parse_args()
    reg = load_registry()
    if args.export:
        EXPORT.write_text(export(reg), encoding="utf-8")
    if args.check:
        if not EXPORT.exists() or EXPORT.read_text(encoding="utf-8") != export(reg):
            parser.exit(1, "Data rights UI snapshot is out of date.\n")
    if args.bundle or args.manifest:
        if not (args.bundle and args.manifest):
            parser.error("--bundle and --manifest are required together")
        issues = audit(reg, args.bundle, json.loads(args.manifest.read_text(encoding="utf-8")))
        if issues:
            parser.exit(1, "\n".join(issues) + "\n")
        print("Declared artifacts passed the scoped checks; independent lineage review remains required.")


if __name__ == "__main__":
    main()
