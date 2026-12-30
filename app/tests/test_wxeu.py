#!/usr/bin/env python3
"""Az európai rácsos időjárás (wxeu.py) tesztje kitalált klienssel, hálózat és várakozás nélkül."""
import json
import os
import sys
import tempfile
from datetime import datetime, timedelta, timezone

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import wxeu  # noqa: E402

ok = 0
NOW = datetime(2026, 12, 30, 22, 17, tzinfo=timezone.utc)
START = datetime(2026, 12, 29, tzinfo=timezone.utc)          # past_days=1: a tegnapi nap 0 órájától 96 óra


def check(c, msg):
    global ok
    if not c:
        print("HIBA:", msg)
        sys.exit(1)
    ok += 1
    print("  ok  ", msg)


class Fake:
    """A hőmérséklet a pont szélessége, a szél az óra sorszáma: így a hely és az idő is ellenőrizhető."""

    def __init__(self, broken=0, fail=(), short=False, void=False):
        self.broken, self.fail, self.short, self.void, self.calls = broken, set(fail), short, void, []

    def get(self, url, params=None, timeout=0):
        self.calls.append(params)
        if len(self.calls) in self.fail:
            raise RuntimeError("HTTP 429: perces korlát")
        lat, t0, out = params["latitude"].split(","), int(START.timestamp()), []
        for i, la in enumerate(lat):
            n = 40 if len(self.calls) == 1 and i < self.broken else 96
            h = {"time": [t0 + 3600 * j for j in range(n)]}
            for k in wxeu.VARS:
                h[k] = [None if self.void else float(la) if k == "temperature_2m" else j / 10 if k == "wind_speed_10m" else 7 for j in range(n)]
            if i == 3:
                h["precipitation"] = [None] * n
            out.append({"hourly": h})
        return out[:-1] if self.short else out


pts = wxeu.grid_points()
check(len(pts) == wxeu.NY * wxeu.NX == 725 and (wxeu.NY, wxeu.NX) == (25, 29), "a rács 25 sor × 29 oszlop")
check(pts[0] == (70.0, -24.0) and pts[-1] == (34.0, 46.0) and pts[29] == (68.5, -24.0), "északnyugatról délkeletre halad")
waits = []
f = Fake()
doc = wxeu.collect(f, NOW, waits.append)
sizes = [len(c["latitude"].split(",")) for c in f.calls]
check(sum(sizes) == 725 and max(sizes) <= wxeu.BATCH and len(f.calls) == 5, "öt részletben kér, pontot nem hagy ki: %s" % sizes)
check(waits == [wxeu.PAUSE] * 4 and wxeu.BATCH * 60 / wxeu.PAUSE <= 600, "a részletek közt szünet van, percenként legfeljebb 600 pont")
check(all(c["timeformat"] == "unixtime" and c["wind_speed_unit"] == "ms" and len(c["hourly"].split(",")) == 6 for c in f.calls), "unixtime, m/s, hat változó")
ts = [datetime.fromisoformat(t.replace("Z", "+00:00")) for t in doc["ts"]]
check(len(ts) == 25 and all(b - a == timedelta(hours=3) for a, b in zip(ts, ts[1:])), "25 időpont, háromóránként")
check(ts[8] == datetime(2026, 12, 30, 21, tzinfo=timezone.utc) and ts[0] == ts[8] - timedelta(hours=24), "a 9. időpont a futó háromórás lépés; előtte 24, utána 48 óra")
D = doc["data"]
check(set(D) == set(wxeu.VARS) and all(len(D[k]) == 25 and all(len(r) == 725 for r in D[k]) for k in D), "minden változó: időlépés × rácspont")
check(D["temperature_2m"][0][0] == 700 and D["temperature_2m"][0][-1] == 340 and D["temperature_2m"][5][29] == 685, "az érték a saját rácspontjához kerül")
check(D["wind_speed_10m"][8][100] == 45 and D["wind_speed_10m"][0][100] == 21, "az érték a saját órájához kerül")
check(all(D["precipitation"][n][3] is None for n in range(25)) and D["precipitation"][0][4] == 70, "a hiányzó érték null marad, nem nulla")
check(doc["demo"] is False and doc["generated_utc"] == "2026-12-30T22:17:00Z" and doc["source"] == "Open-Meteo.com" and "nem kereskedelmi" in doc["license"], "forrás, licenc, készítési idő")
# éjfél körül is belefér a lekért 96 órába
for hour in (0, 2, 23):
    d = wxeu.build(Fake().get("", {"latitude": "50.00"}), [(50, 0)], datetime(2026, 12, 30, hour, 59, tzinfo=timezone.utc))
    check(len(d["ts"]) == 25 and None not in [r[0] for r in d["data"]["cloud_cover"]], "%d órakor is teljes a 72 óra" % hour)
# átmeneti hiba: egyszer újrapróbálja; tartós hibánál nincs csonka térkép
waits = []
check(len(wxeu.collect(Fake(fail=(2,)), NOW, waits.append)["data"]["cloud_cover"][0]) == 725 and 61 in waits, "átmeneti hiba után egy perccel újra kéri")
for bad, why in ((Fake(fail=(2, 3)), "kétszer elutasított részlet"), (Fake(short=True), "hiányzó pontok"), (Fake(broken=100), "sok hiányos pont"), (Fake(void=True), "üres válasz")):
    try:
        wxeu.collect(bad, NOW, lambda s: None)
        check(False, "hibát kell jelezni: " + why)
    except RuntimeError:
        check(True, "hibát jelez: " + why)
few = wxeu.collect(Fake(broken=5), NOW, lambda s: None)
check(few["data"]["cloud_cover"][0][:6] == [None] * 5 + [7] and few["errors"], "néhány hiányos pont null, és a fájl jelzi")
out = os.path.join(tempfile.mkdtemp(), "wxeu.json")
check(wxeu.main(["--out", out], http=Fake(), now=NOW, sleep=lambda s: None) == 0 and json.load(open(out, encoding="utf-8"))["grid"]["nx"] == 29, "a fájl megíródik (%d bájt)" % os.path.getsize(out))
before = open(out, "rb").read()
check(wxeu.main(["--out", out], http=Fake(short=True), now=NOW, sleep=lambda s: None) == 0 and open(out, "rb").read() == before, "hibánál a meglévő fájl változatlan")
print("MINDEN OK: %d ellenőrzés" % ok)
