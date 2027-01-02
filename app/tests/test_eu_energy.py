"""eu-energy.json (E65): az Eurostat havi termelése a kezdőlaphoz. Futtatás: python tests/test_eu_energy.py
  - a fájl szerkezete: egybefüggő hónapok 2017-től, minden terület minden sora ugyanolyan hosszú, érték vagy null;
  - jogosultság: a nem kereskedelmi célra adott országok (Egyesült Királyság, Koszovó) nincsenek benne; a forrás és a letöltés napja igen;
  - a számok összefüggései: a nevesített források összege nem több az összesnél, az EU-27 a tagállamok összege (ahol mind közölt);
  - a készítő (scripts/build_eu_energy.py) a hiányt nullként viszi tovább, sosem 0-ként, és a két országot kihagyja."""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import build_eu_energy as B                                                  # noqa: E402

FAIL = []


def ok(cond, what):
    if not cond:
        FAIL.append(what)
        print("  HIBA " + what)


with open(os.path.join(ROOT, "eu-energy.json"), encoding="utf-8") as f:
    text = f.read()
doc = json.loads(text)
P, D = doc["periods"], doc["data"]
ok(P[0] == "2017-01" and len(P) >= 117 and all((int(b[:4]) * 12 + int(b[5:])) - (int(a[:4]) * 12 + int(a[5:])) == 1 for a, b in zip(P, P[1:])), "egybefüggő hónapok 2017 januárjától")
ok(doc["source"] == "Eurostat" and doc["unit"] == "GWh" and doc["dataset"] == "nrg_cb_pem" and len(doc["retrieved"]) == 10 and doc["link"].startswith("https://ec.europa.eu/eurostat/"), "forrás, egység, letöltés napja")
ok(len(doc["eu27"]) == 27 and set(doc["eu27"]) < set(D) and not {"UK", "GB", "XK"} & set(D), "27 tagállam; a nem kereskedelmi célra adott országok nélkül")
KEYS = [k for k, _ in B.ROWS]
ok(all(list(row) == KEYS and all(len(v) == len(P) and all(x is None or isinstance(x, int) for x in v) for v in row.values()) for row in D.values()), "minden sor teljes hosszú, érték vagy null")
ok(all(v is not None and v > 150000 for v in D["EU27"]["total"]), "az EU összes termelése minden hónapra megvan")
over = [(a, P[i]) for a, row in D.items() for i in range(len(P)) if row["total"][i] is not None and sum(row[k][i] or 0 for k in KEYS[1:]) > row["total"][i] * 1.02 + 20]
ok(not over, "a nevesített források összege nem több az összesnél: %s" % over[:5])
for k in KEYS:
    bad = []
    for i in range(len(P)):
        parts = [D[c][k][i] for c in doc["eu27"]]
        if D["EU27"][k][i] is not None and None not in parts and abs(sum(parts) - D["EU27"][k][i]) > 0.002 * D["EU27"][k][i] + 15:
            bad.append((P[i], sum(parts), D["EU27"][k][i]))
    ok(not bad, "EU-27 = a tagállamok összege (%s): %s" % (k, bad[:3]))
ok(text == B.dump(doc), "a fájl a készítő formátumában van")

# a készítő egy kis mintán
M = ["2016-12", "2017-01", "2017-02", "2017-03"]
src = {code: [1.0, 2.4, 3.6, None] for _, code in B.ROWS}
gap = dict(src, gas=[1.0, None, 0.0, None])
short = {k: v for k, v in src.items() if k != "gas"}
raw = {"retrieved_utc": "2027-01-01T08:00:00Z", "eu27": ["AT", "BE"], "noncommercial": ["UK"],
       "sets": {"gen": {"dataset": "nrg_cb_pem", "link": "https://ec.europa.eu/eurostat/x", "unit": "GWh", "updated": "2026-12-22T23:00:00", "periods": M, "data": {"UK": src, "BE": short, "AT": gap, "EU27": src}}}}
out = B.build(raw)
ok(out["periods"] == ["2017-01", "2017-02"] and list(out["data"]) == ["EU27", "AT", "BE"], "a készítő: 2017-től az EU-összeg utolsó hónapjáig, az EU elöl, a kihagyandó ország nélkül")
ok(out["data"]["AT"]["gas"] == [None, 0] and out["data"]["BE"]["gas"] == [None, None] and out["data"]["EU27"]["total"] == [2, 4], "a hiány null marad, a valódi nulla nulla")
print("eu-energy: %s" % ("%d hiba" % len(FAIL) if FAIL else "rendben, %s–%s, %d terület" % (P[0], P[-1], len(D))))
sys.exit(1 if FAIL else 0)
