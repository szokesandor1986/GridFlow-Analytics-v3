"""A kapacitáspontok illesztése a térképhez (scripts/match_gas_capacity.py), mesterséges mintán: név, országpár, virtuális pont, hamis pár elkerülése, üres érték és nulla.
Futtatás:  python -I tests/test_gas_match.py"""
import importlib.util
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("match_gas_capacity", ROOT / "scripts" / "match_gas_capacity.py")
M = importlib.util.module_from_spec(spec); spec.loader.exec_module(M)
bad = 0


def ok(cond, text, extra=""):
    global bad
    print(("  ok   " if cond else "  HIBA ") + text, "" if cond else extra); bad += not cond


def point(pid, name, *dirs, section="cross", virtual=False, merged=None):
    return dict(id=pid, number=0, name=name, section=section, virtual=virtual, merged_into=merged, directions=[dict({"from": a, "to": b}, capacity=c, operators=[["Egyik", "Másik"], [None, "Másik"]], from_bz=a, to_bz=b) for a, b, c in dirs])


SITES = [dict(id="alfa-beta", name="Alfadorf / Betaville", a="AT", b="DE", kind="x"), dict(id="gamma", name="Gammahof", a="AT", b="DE", kind="x"), dict(id="cso", name="Tengercső – Partfalva", a="NO", b="DK", kind="sea"), dict(id="afrika", name="Afrikacső – Szigetváros", a="TN", b="IT", kind="sea"),
         dict(id="lng-egyik", name="Egyikkikötő", a="FI", b=None, kind="lng"), dict(id="lng-krk", name="Krk", a="HR", b=None, kind="lng")]
recs, lost = M.match([
    point("1", "ALFADORF (AT) / Bétaville (DE)", ("DE", "AT", 12.5), ("AT", "DE", None)), point("2", "VIP Németország–Ausztria", ("DE", "AT", 9.0), virtual=True), point("3", "VIP Gammahof", ("AT", "DE", 0), virtual=True), point("4", "Valami más", ("AT", "DE", 3)),
    point("5", "North Sea Entry", ("NO", "DK", 7), section="import"), point("6", "Szigetváros", ("DZ", "IT", 8), section="import"), point("7", "Másikkikötő LNG", (None, "FI", 4), section="lng"), point("8", "LNG Croatia", (None, "HR", 5), section="lng"), point("9", "Belső", ("AT", "AT", 6)), point("10", "Beolvasztott", ("NO", "DK", 99), merged="5")], SITES)
by = {r["name"]: r for r in recs}
r = by["ALFADORF (AT) / Bétaville (DE)"]; ok(r["key"] == "alfa-beta" and r["ba"] == 12.5 and r["ab"] is None, "név szerinti pár, ékezet nélkül; az irány a térképi pont országsorrendjéhez igazodik, az üres érték null", r)
ok(r["operators"] == ["Egyik", "Másik"] and r["zones"] == ["DE", "AT"], "üzemeltetők és zónák ismétlés nélkül", r)
r = by["VIP Németország–Ausztria"]; ok(r["key"] is None and r["virtual"] and "ab" not in r, "a virtuális pont hely nélkül marad; a nem szereplő irány hiányzik", r)
r = by["VIP Gammahof"]; ok(r["key"] == "gamma" and r["virtual"] and r["ab"] == 0, "a határpontot megnevező virtuális pont a vezetékhez kerül, jelölve; a nulla nulla", r)
ok(by["Valami más"]["key"] is None, "több lehetséges pont közül név nélkül nem választ")
ok(by["North Sea Entry"]["key"] == "cso", "egyetlen fizikai pont a pár között: a pár elég")
r = by["Szigetváros"]; ok(r["key"] == "afrika" and r["ab"] == 8, "a gáz eredetét megnevező sor a partot érő vezetékhez kerül", r)
ok(by["Másikkikötő LNG"]["key"] is None, "LNG-terminál: az „egyetlen az országban” nem bizonyíték"); ok(by["LNG Croatia"]["key"] == "lng-krk", "LNG-terminál ismert más néven")
ok("Beolvasztott" not in by and "Belső" not in by, "beolvasztott és országon belüli pont nem ad kapcsolatot"); ok({p["name"] for p, _ in lost} == {"VIP Németország–Ausztria", "Valami más", "Másikkikötő LNG", "Belső"}, "az illesztetlen pontok listája teljes", [p["name"] for p, _ in lost])

# a valódi térképi pontok azonosítói ugyanazok, mint a böngészőben; a helyi kimenet nem kerülhet a tárba
ids = [s["id"] for s in M.load_map()]; ok(len(ids) == len(set(ids)) and "bereg" in ids and "lng-gijon-el-musel" in ids, "a térkép pontjai beolvashatók")
ok(re.search(r"^/?(app/)?local/?$", "\n".join(p.read_text(encoding="utf-8") for p in (ROOT / ".gitignore", ROOT.parent / ".gitignore") if p.exists()), re.M), "a local/ könyvtár ki van zárva a tárból")
local = ROOT / "local" / "gas-network.json"
if local.exists():
    d = json.loads(local.read_text(encoding="utf-8")); hu = {p["key"]: 0 for p in d["points"] if "HU" in (p["a"], p["b"])}; ok(set(hu) == {"mosonmagyarovar", "dravaszerdahely", "csanadpalota", "kiskundorozsma-horgos", "balassagyarmat-velke-zlievce", "bereg"}, "helyi adat: minden magyar pont a helyére kerül", hu)
    u = next(p for p in d["points"] if p["key"] == "bereg"); ok(u["virtual"] and u["ab"] is None and u["ba"] > 0, "helyi adat: a HU→UA irány üres marad")
else:
    print("  (helyi kapacitásfájl nincs; a valódi adat ellenőrzése kimarad)")
print("%d hiba" % bad); sys.exit(1 if bad else 0)
