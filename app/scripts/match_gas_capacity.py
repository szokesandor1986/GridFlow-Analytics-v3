#!/usr/bin/env python3
"""Az ENTSOG–GIE kapacitástábla pontjainak illesztése a térkép határpontjaihoz. Csak helyi használatra.

Használat (app/ könyvtárból, az import_entsog_capacity.py után):
    python scripts/match_gas_capacity.py
Bemenet:  local/gas-interconnections.json, assets/gfgasnet.js, assets/gfgassites.js
Kimenet:  local/gas-network.json (a gaz-halozat.html?helyi nézet olvassa), local/gas-network-report.md (illesztett és illesztetlen pontok)
A kimenet a nem nyilvános forrásból készül, ezért a local/ könyvtárban marad: sem a tárba, sem az oldalra nem kerülhet (docs/42).

Szabályok:
  - Illesztés csak azonos országpáron belül, a pontnév közös szava alapján; ha a párnak mindkét oldalon egyetlen fizikai pontja van, a pár maga elég. LNG-terminálnál ez nem elég: ott a név kell.
  - Virtuális pont csak akkor kerül vezetékhez, ha a neve megnevezi a határpontot; a „virtual” jelölés akkor is megmarad. A többi sematikus kapcsolat: hely nélkül.
  - Ami nem illeszthető, nem kap helyet; a jelentés felsorolja.
  - A forrásban nem szereplő irány hiányzik a rekordból; a szereplő, de üres érték null. A nulla nulla marad."""
import json
import os
import re
import sys
import unicodedata

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
COMMON = {"terminal", "energy", "haven", "hafen", "pipe", "north", "entry", "point", "interconnection", "border", "virtual", "baltic"}      # önmagában egyik sem azonosít pontot

ALIAS = {"lng croatia": "Krk"}      # a forrás az üzemeltető nevét írja, a térkép a helyét


def plain(s):
    s = "".join(c for c in unicodedata.normalize("NFD", s) if not unicodedata.combining(c)).lower()
    return s.replace("ł", "l").replace("đ", "d").replace("ø", "o")


def slug(s):
    """Ugyanaz, mint a gfgazhalo.js slug függvénye."""
    return re.sub(r"[^a-z0-9]+", "-", plain(s)).strip("-")


def words(s):
    return {w for w in re.split(r"[^a-z]+", plain(s).replace("ue", "u").replace("sch", "s")) if len(w) >= 4 and w not in COMMON}


def same(a, b):
    """Közös szó, vagy egybeírva egyezik (Eems Energy Terminal – EemsEnergyTerminal)."""
    ja, jb = (re.sub(r"[^a-z]", "", plain(x)) for x in (a, b))
    return slug(a) == slug(b) or bool(words(a) & words(b)) or (min(len(ja), len(jb)) > 8 and (ja in jb or jb in ja))


def bundle(path):
    text = open(path, encoding="utf-8").read()
    return json.JSONDecoder().raw_decode(text[re.search(r"= (\{)", text).start(1):])[0]


def load_map(root=ROOT):
    net, sites = bundle(os.path.join(root, "assets", "gfgasnet.js")), bundle(os.path.join(root, "assets", "gfgassites.js"))
    out = [dict(id=p[0], name=p[1], a=p[2], b=p[3], kind="x") for p in net["points"]] + [dict(id=p[0], name=p[1], a=p[2], b=p[3], kind="sea") for p in net["sea"]]
    out += [dict(id=p[0], name=p[1], a=p[2], b=p[3], kind="lost") for p in net["lost"]]
    return out + [dict(id="lng-" + slug(s[0]), name=s[0], a=s[1], b=None, kind="lng") for s in sites["lng"]]


def names(d):
    """Az irány üzemeltetői, ismétlés nélkül; a forrás kiinduló–fogadó párokban adja őket."""
    return list(dict.fromkeys(o for pair in d["operators"] for o in pair if o))


def record(p, key, a, b, why):
    rec = dict(id=slug(str(p["id"])), key=key, name=p["name"], number=p["number"], virtual=bool(p["virtual"]), a=a, b=b, how=why, operators=[], zones=[])
    for d in p["directions"]:
        side = "ab" if d["from"] == a and d["to"] == b else "ba" if d["from"] == b and d["to"] == a else None
        if side is None and why == "név, import":      # a forrás a gáz eredetét írja kiinduló országnak (pl. Algéria), a vezeték más országból ér partot
            side = "ab" if d["to"] == b else "ba" if d["from"] == b else None
        if side is None:
            continue
        rec[side] = d["capacity"]
        rec["operators"] += [o for o in names(d) if o not in rec["operators"]]
        rec["zones"] += [z for z in (d.get("from_bz"), d.get("to_bz")) if z and z not in rec["zones"]]
    return rec


def match(points, sites):
    """-> (rekordok, illesztetlen: [(pont, ok)])"""
    out, lost, points = [], [], [p for p in points if not p.get("merged_into")]      # a beolvasztott pont egy másik értékében benne van: nem számít kétszer
    for p in points:
        pairs = {tuple(sorted((d["from"], d["to"]))) for d in p["directions"] if d["from"] and d["to"] and d["from"] != d["to"]}
        if p["section"] == "lng":
            c = p["directions"][0]["to"]
            near = [s for s in sites if s["kind"] == "lng" and s["a"] == c]
            hit = [s for s in near if same(s["name"], ALIAS.get(plain(p["name"]), p["name"]))]
            rec = dict(id=slug(str(p["id"])), key=hit[0]["id"] if hit else None, name=p["name"], number=p["number"], virtual=False, a=c, b=None, ba=p["directions"][0]["capacity"], operators=names(p["directions"][0]), zones=[z for z in [p["directions"][0].get("to_bz")] if z], how="név" if hit else None)
            rec["in"] = True
            out.append(rec)
            if not hit:
                lost.append((p, "LNG-terminál, térképi elem nélkül"))
            continue
        if not pairs:
            lost.append((p, "országon belüli pont vagy egyetlen ország"))
            continue
        for pair in sorted(pairs):
            near = [s for s in sites if s["b"] and tuple(sorted((s["a"], s["b"]))) == pair]
            hit, why = [s for s in near if same(s["name"], p["name"])], "név"
            if not hit and not p["virtual"] and len([s for s in near if s["kind"] != "lost"]) == 1 and sum(not q["virtual"] and pair in {tuple(sorted((d["from"] or "", d["to"] or ""))) for d in q["directions"]} for q in points) == 1:
                hit, why = near[:1], "egyetlen pont a pár között"
            if not hit and p["section"] in ("import", "cross"):
                hit, why = [s for s in sites if s["kind"] in ("sea", "x") and s["b"] in pair and s["a"] not in pair and same(s["name"], p["name"]) and p["section"] == "import"], "név, import"
            if hit:
                s = hit[0]
                out.append(record(p, s["id"], s["a"], s["b"], why))
            else:
                out.append(record(p, None, pair[0], pair[1], None))
                lost.append((p, "virtuális pont: sematikus kapcsolat" if p["virtual"] else "nincs azonos nevű pont a térképen: sematikus kapcsolat"))
    return out, lost


def main():
    src = os.path.join(ROOT, "local", "gas-interconnections.json")
    if not os.path.exists(src):
        sys.exit("Nincs local/gas-interconnections.json; előbb: python scripts/import_entsog_capacity.py --fetch")
    data = json.load(open(src, encoding="utf-8"))
    sites = load_map()
    recs, lost = match(data["points"], sites)
    used = {r["key"] for r in recs if r["key"]}
    free = [s for s in sites if s["id"] not in used]
    with open(os.path.join(ROOT, "local", "gas-network.json"), "w", encoding="utf-8") as f:
        json.dump(dict(schema=1, reference_date=data["source"]["reference_date"], source=data["source"], points=recs), f, ensure_ascii=False, separators=(",", ":"))
    with open(os.path.join(ROOT, "local", "gas-network-report.md"), "w", encoding="utf-8") as f:
        f.write("# Illesztési jelentés (helyi)\n\nIllesztett rekord: %d, térképi pont kapacitással: %d.\n\n## ENTSOG-pont térképi hely nélkül (%d)\n\n" % (sum(bool(r["key"]) for r in recs), len(used), len(lost)))
        f.write("".join("- %s %s – %s\n" % (p["number"], p["name"], why) for p, why in lost))
        f.write("\n## Térképi pont kapacitásadat nélkül (%d)\n\n" % len(free) + "".join("- %s (%s%s)\n" % (s["name"], s["a"], "–" + s["b"] if s["b"] else "") for s in free))
    print("rekord: %d, illesztve: %d, térképi pont kapacitással: %d, hely nélkül: %d, kapacitás nélkül: %d" % (len(recs), sum(bool(r["key"]) for r in recs), len(used), len(lost), len(free)))


if __name__ == "__main__":
    main()
