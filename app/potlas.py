#!/usr/bin/env python3
"""Pótló termelési adat azokra az országokra, amelyeknek a termelése az ENTSO-E Transparency Platformról hiányzik. Kimenet: potlas.json.

Miért: Németország szél- és naptermelése 2026-12-27 18:00 UTC óta (TenneT-körzet), Dánia teljes termelése 2026-11-04 óta hiányzik az
ENTSO-E-ről. A SMARD.de ugyanonnan veszi a német adatot, ezért ugyanakkor állt meg.

Források (kulcs nélkül, futásonként legfeljebb néhány kérés):
- Németország (Luxemburg nélkül): Energy-Charts, Fraunhofer ISE. Először az API (/v2/public_power, CC BY 4.0), hiba esetén a
  termelési diagram heti JSON-fájlja (www.energy-charts.info/charts/power/data/de/week_ÉÉÉÉ_HH.json; 15 perc, UTC; a szolgáltató
  szerint nem kereskedelmi és újságírói célra, forrásmegjelöléssel szabadon használható, energy-charts.info/llms.txt).
  A heti fájlban tőzsdei ár is van: azt nem olvassuk be és nem tároljuk, mert nem adható tovább.
- Dánia (DK1, DK2): Energinet, Energi Data Service, GenerationProdTypeExchange (óránként; CC BY 4.0).

Szabályok:
- Az ENTSO-E fájljaihoz (countries.json és társai) nem nyúl; a pótlás külön fájl, a megjelenítés dönti el, melyik órában kell.
- Hiányzó érték null, sosem nulla. Egy német óra csak akkor kerül be, ha a szél, a nap, a szén, a gáz és a folyóvizes termelés
  mind a négy negyedórára megvan.
- Az Energy-Charts a még nem közölt negyedórákat az utolsó ismert értékkel tölti ki. Az így ismételt fő sorozat hiánynak számít;
  a mellékes sorozat (biomassza, hulladék) marad, de a "held" mező megmondja, mikortól ismételt, vagyis becsült.
- A vízerőművi érték a szivattyúzással csökkentett (nettó), ahogy a countries.json-ban is.
- Ha egy forrás nem válaszol, az előző állapot órái megmaradnak; ha egyik sem, a fájl nem íródik felül.

Futtatás:  python potlas.py --out potlas.json
"""
import argparse
import json
import os
import sys
import time
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

HOURS = 216                     # a countries.json 168 + legfeljebb 48 órás ablaka
API = "https://api.energy-charts.info/v2/public_power"
CHART = "https://www.energy-charts.info/charts/power/data/de/week_%04d_%02d.json"
ENERGINET = "https://api.energidataservice.dk/dataset/GenerationProdTypeExchange"
BERLIN = ZoneInfo("Europe/Berlin")
GROUPS = ("nuclear", "gas", "coal", "solar", "wind", "bio", "hydro", "other")
LIMIT_MW = {"DE_LU": 120000, "DK_1": 15000, "DK_2": 15000}    # e fölötti országos összeg nem hihető

# Energy-Charts sorozat (azonosító, angol név) -> csoport; ami nincs itt (fogyasztás, kereskedelem, arány, ár, előrejelzés), az kimarad
EC = {"hydro_run_of_river": ("Hydro Run-of-River", "hydro"), "hydro_water_reservoir": ("Hydro water reservoir", "hydro"),
      "hydro_pumped_storage": ("Hydro pumped storage", "hydro"),
      "hydro_pumped_storage_consumption": ("Hydro pumped storage consumption", "hydro"),     # negatív szám
      "biomass": ("Biomass", "bio"), "waste": ("Waste", "bio"),
      "fossil_brown_coal_lignite": ("Fossil brown coal / lignite", "coal"), "fossil_hard_coal": ("Fossil hard coal", "coal"),
      "fossil_coal_derived_gas": ("Fossil coal-derived gas", "gas"), "fossil_gas": ("Fossil gas", "gas"),
      "fossil_oil": ("Fossil oil", "other"), "geothermal": ("Geothermal", "other"), "others": ("Others", "other"),
      "wind_offshore": ("Wind offshore", "wind"), "wind_onshore": ("Wind onshore", "wind"), "solar": ("Solar", "solar")}
EC_BY_NAME = {name.lower(): key for key, (name, _) in EC.items()}
CORE = ("wind_onshore", "wind_offshore", "solar", "fossil_gas", "fossil_brown_coal_lignite", "fossil_hard_coal", "hydro_run_of_river")
HELD_MIN = 3                    # ennyi azonos utolsó negyedóra már ismétlés (fő sorozatnál)
HELD_SIDE, HELD_MW = 12, 500    # mellékes sorozatnál: legalább 3 óra és legalább 500 MW, hogy szóljunk róla

DK = {"OffshoreWindPower": "wind", "OnshoreWindPower": "wind", "HydroPower": "hydro", "SolarPower": "solar", "Biomass": "bio",
      "Biogas": "bio", "Waste": "bio", "FossilGas": "gas", "FossilOil": "other", "FossilHardCoal": "coal"}
DK_ZONES = {"DK1": "DK_1", "DK2": "DK_2"}

META = {
    "DE_LU": {"source": "Energy-Charts (Fraunhofer ISE)", "url": "https://www.energy-charts.info", "license": "API: CC BY 4.0; diagramfájl: "
              "nem kereskedelmi és újságírói célra, forrásmegjelöléssel", "covers": "Németország (Luxemburg nélkül)", "covers_en": "Germany (without Luxembourg)"},
    "DK": {"source": "Energinet (Energi Data Service)", "url": "https://www.energidataservice.dk", "license": "CC BY 4.0",
           "covers": "Dánia", "covers_en": "Denmark"},
}


class Http:
    """get(url, params, timeout) -> kiértékelt JSON; hibára kivétel."""

    def get(self, url, params=None, timeout=60):
        import requests
        r = requests.get(url, params=params, timeout=timeout)
        if r.status_code >= 400:
            raise RuntimeError(f"HTTP {r.status_code}")
        return json.loads(r.content)


def num(v):
    if isinstance(v, bool) or not isinstance(v, (int, float)):
        return None
    return float(v) if v == v and abs(v) != float("inf") else None


def iso(h):
    return datetime.fromtimestamp(h * 3600, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def hour_of(text):
    """ISO időbélyeg -> órák száma 1970 óta; időzóna nélkül UTC."""
    d = datetime.fromisoformat(str(text).replace("Z", "+00:00"))
    return int((d if d.tzinfo else d.replace(tzinfo=timezone.utc)).timestamp() // 3600)


# ---------------------------------------------------------------- Németország: Energy-Charts
def read_api(js):
    """Az API v2 válasza -> (negyedórák epoch másodpercben, {azonosító: értékek})."""
    data = js.get("data") if isinstance(js, dict) else None
    if not isinstance(data, list) or not data:
        raise ValueError("ismeretlen vagy üres API-válasz")
    if js.get("unit") not in (None, "MW"):
        raise ValueError(f"váratlan mértékegység: {js.get('unit')}")
    ts = [int(datetime.fromisoformat(str(r["timestamp"]).replace("Z", "+00:00")).timestamp()) for r in data]
    return ts, {k: [num((r.get("values") or {}).get(k)) for r in data] for k in EC if any(k in (r.get("values") or {}) for r in data)}


def read_chart(js):
    """A heti diagramfájl -> ugyanaz az alak. Név szerint, csak a termelési sorozatok; az ár és az előrejelzés kimarad."""
    if not isinstance(js, list) or not js or not isinstance(js[0], dict):
        raise ValueError("ismeretlen diagramfájl")
    x = next((s["xAxisValues"] for s in js if isinstance(s.get("xAxisValues"), list) and s.get("xAxisFormat") == "unixTime"), None)
    if not x:
        raise ValueError("a diagramfájlban nincs időtengely")
    out = {}
    for s in js:
        name = s.get("name")
        key = EC_BY_NAME.get(str(name.get("en")).lower()) if isinstance(name, dict) else None
        if key and isinstance(s.get("data"), list):
            out[key] = [num(v) for v in s["data"][:len(x)]] + [None] * max(0, len(x) - len(s["data"]))
    return [int(t) // 1000 for t in x], out


def held_from(values):
    """Az első olyan negyedóra sorszáma, amelytől a sorozat a végéig az utolsó ismert értéket ismétli; ha nincs ismétlés: None.
    A nulla (napenergia éjjel, álló tározó) nem számít ismétlésnek."""
    n = len(values)
    while n and values[n - 1] is None:
        n -= 1
    if not n or not values[n - 1]:
        return None
    k = n - 1
    while k > 0 and values[k - 1] == values[n - 1]:
        k -= 1
    return k + 1 if k + 1 < n else None


def german_hours(ts, series):
    """Negyedórák -> ({óra: {csoport: MW}}, {csoport: az ismétlés első órája}). Hiányos óra kimarad."""
    missing = [k for k in CORE if k not in series]
    if missing:
        raise ValueError("hiányzó fő sorozat: " + ", ".join(missing))
    series, held = {k: list(v) for k, v in series.items()}, {}
    for k, v in series.items():
        h = held_from(v)
        if h is None:
            continue
        last = next(i for i in range(len(v) - 1, -1, -1) if v[i] is not None)
        if k in CORE and last - h + 2 >= HELD_MIN:
            v[h:] = [None] * (len(v) - h)
        elif k not in CORE and last - h + 2 >= HELD_SIDE and abs(v[last]) >= HELD_MW:
            held[EC[k][1]] = min(held.get(EC[k][1], ts[h]), ts[h])
    slots = {}
    for i, t in enumerate(ts):
        slots.setdefault(t // 3600, []).append(i)
    out = {}
    for h, ix in slots.items():
        if len(ix) != 4 or any(series[k][i] is None for k in CORE for i in ix):
            continue
        rec = {}
        for k, v in series.items():
            got = [v[i] for i in ix if v[i] is not None]
            if len(got) == 4:
                rec[EC[k][1]] = rec.get(EC[k][1], 0.0) + sum(got) / 4
        out[h] = rec
    for h in false_sun(out):
        del out[h]
    return out, {g: iso(t // 3600) for g, t in held.items()}


def false_sun(hours):
    """Azok a napok kiesnek, amelyeken a nap delelése körül (10–12 óra UTC) pontosan 0 MW a naptermelés: az nem sötétség, hanem hiány."""
    bad = {h // 24 for h, r in hours.items() if h % 24 in (10, 11) and r.get("solar") == 0}
    return [h for h in hours if h // 24 in bad and 6 <= h % 24 <= 17]


def iso_weeks(h0, h1):
    """A [h0, h1] órákat lefedő heti fájlok (ISO-év, hét), a legfrissebbtől; a hét berlini idő szerint hétfőn kezdődik."""
    out = []
    d = datetime.fromtimestamp(h1 * 3600, BERLIN).date()
    first = datetime.fromtimestamp(h0 * 3600, BERLIN).date()
    while True:
        y, w, wd = d.isocalendar()
        out.append((y, w))
        d = d - timedelta(days=wd)
        if d < first:
            return out


def week_hours(year, week):
    start = datetime.fromisocalendar(year, week, 1).replace(tzinfo=BERLIN)
    end = datetime.combine(start.date() + timedelta(days=7), start.timetz().replace(tzinfo=None), BERLIN)
    return int(start.timestamp() // 3600), int(end.timestamp() // 3600)


def germany(http, h0, now_h, old, was_held, errors):
    """-> ({óra: csoportok}, held, út). Előbb az API a tegnapi naptól; ha nem válaszol vagy régebbi óra is hiányzik, a heti diagramfájl.
    old: a már meglévő órák; was_held: az előző futásban ismétlésnek látott csoportok. Ha egy ismétlés véget ért, a forrás utólag pótolta
    az értékeket: az onnantól meglévő órákat újra lekérjük, hogy ne maradjon bennük becslés jelölés nélkül."""
    got, held, via = {}, {}, []
    day = datetime.fromtimestamp(now_h * 3600, BERLIN).date()
    try:
        part, held = german_hours(*read_api(http.get(API, {"country": "de", "start": str(day - timedelta(days=1)), "end": str(day)}, timeout=45)))
        if part:
            got.update(part)
            via.append("api")
    except Exception as e:                                                      # noqa: BLE001
        errors.append(f"Energy-Charts API: {e.__class__.__name__} {e}")
    if got:
        ended = [hour_of(t) for g, t in was_held.items() if g not in held]
        old = [h for h in old if not ended or h < min(ended)]
        held = {g: min(t, was_held.get(g, t)) for g, t in held.items()}        # az API csak két napot ad: az ismétlés korábban is kezdődhetett
    current = True
    for y, w in iso_weeks(h0, now_h):
        a, b = week_hours(y, w)
        want = [h for h in range(max(a, h0), min(b, now_h - 6)) if h not in got and h not in old]
        if want or (current and not got):
            try:
                part, hold = german_hours(*read_chart(http.get(CHART % (y, w), timeout=60)))
                got.update({h: r for h, r in part.items() if h not in got})
                if current:
                    held = {g: min(held.get(g, t), t) for g, t in hold.items() if "api" not in via or g in held}
                via.append("chart")
            except Exception as e:                                              # noqa: BLE001
                errors.append(f"Energy-Charts heti fájl {y}/{w}: {e.__class__.__name__} {e}")
        current = False
    return got, held, sorted(set(via))


# ---------------------------------------------------------------- Dánia: Energinet
def danish_hours(js):
    """-> {"DK_1": {óra: csoportok}, "DK_2": …}. Ha egy órában bármelyik közölt típus hiányzik, az óra kimarad."""
    recs = js.get("records") if isinstance(js, dict) else None
    if not isinstance(recs, list) or not recs:
        raise ValueError("ismeretlen vagy üres válasz")
    out = {z: {} for z in DK_ZONES.values()}
    for r in recs:
        zone = DK_ZONES.get(r.get("PriceArea"))
        vals = {k: num(r.get(k)) for k in DK}
        if not zone or any(v is None for v in vals.values()):
            continue
        rec = {}
        for k, g in DK.items():
            rec[g] = rec.get(g, 0.0) + vals[k]
        out[zone][hour_of(r["TimeUTC"])] = rec
    return out


def denmark(http, h0, errors):
    try:
        return danish_hours(http.get(ENERGINET, {"start": iso(h0)[:16], "timezone": "UTC", "limit": 0,
                                                 "columns": ",".join(["TimeUTC", "PriceArea", *DK])}, timeout=60))
    except Exception as e:                                                      # noqa: BLE001
        errors.append(f"Energinet: {e.__class__.__name__} {e}")
        return {}


# ---------------------------------------------------------------- összeállítás
def previous(state, zone):
    """Az előző kimenet órái: {óra: csoportok}."""
    z = ((state or {}).get("zones") or {}).get(zone) or {}
    gen, out = z.get("generation") or {}, {}
    for i, t in enumerate((state or {}).get("hourly_ts") or []):
        rec = {g: v[i] for g, v in gen.items() if i < len(v) and v[i] is not None}
        if rec:
            out[hour_of(t)] = rec
    return out


def plausible(zone, hours, errors):
    """Hihetetlen óra (negatív szél, az ország lehetőségeinél nagyobb összeg) nem kerül be."""
    bad = [h for h, r in hours.items() if sum(r.values()) > LIMIT_MW[zone] or sum(r.values()) <= 0 or r.get("wind", 0) < 0]
    if bad:
        errors.append(f"{zone}: {len(bad)} hihetetlen óra kimaradt")
    return {h: r for h, r in hours.items() if h not in bad}


def block(meta, hours, idx, **extra):
    groups = [g for g in GROUPS if any(g in hours[h] for h in idx if h in hours)]
    return dict(meta, **extra, last_ts=iso(max(h for h in idx if h in hours)),
                generation={g: [round(hours[h][g], 1) if h in hours and g in hours[h] else None for h in idx] for g in groups})


def collect(http, now=None, state=None):
    """-> (a potlas.json tartalma, a most frissült zónák listája)."""
    now = now or datetime.now(timezone.utc)
    now_h = int(now.timestamp() // 3600)
    idx, errors, zones, fresh = range(now_h - HOURS, now_h + 1), [], {}, []
    stamp = now.strftime("%Y-%m-%dT%H:%M:%SZ")

    old = {h: r for h, r in previous(state, "DE_LU").items() if h in idx}
    was = ((state or {}).get("zones") or {}).get("DE_LU") or {}
    got, held, via = germany(http, idx[0], now_h, old, was.get("held") or {}, errors)
    got = plausible("DE_LU", got, errors)
    got = {h: r for h, r in got.items() if h in idx}
    hours = {**old, **got}
    if got:
        fresh.append("DE_LU")
    if hours:
        zones["DE_LU"] = block(META["DE_LU"], hours, idx, held=held if got else was.get("held") or {},
                               via=via or was.get("via") or [], fetched_utc=stamp if got else was.get("fetched_utc"))

    dk, both = denmark(http, idx[0], errors), {}
    for z in DK_ZONES.values():
        part = plausible(z, {h: r for h, r in dk.get(z, {}).items() if h in idx}, errors)
        was = ((state or {}).get("zones") or {}).get(z) or {}
        both[z] = {**{h: r for h, r in previous(state, z).items() if h in idx}, **part}
        if part:
            fresh.append(z)
        if both[z]:
            zones[z] = block(META["DK"], both[z], idx, fetched_utc=stamp if part else was.get("fetched_utc"))
    common = {h: {g: both["DK_1"][h].get(g, 0) + both["DK_2"][h].get(g, 0) for g in {*both["DK_1"][h], *both["DK_2"][h]}}
              for h in both["DK_1"] if h in both["DK_2"]}
    if common:
        zones["DK"] = block(META["DK"], common, idx, fetched_utc=min(str(zones[z]["fetched_utc"]) for z in ("DK_1", "DK_2")))

    return {"schema": 1, "generated_utc": stamp, "source": "Energy-Charts (Fraunhofer ISE); Energinet (Energi Data Service)", "demo": False,
            "unit": "MW", "hourly_ts": [iso(h) for h in idx], "zones": zones, "errors": errors}, fresh


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", default="potlas.json", help="a kimenet; ha már létezik, az előző állapot innen jön")
    args = ap.parse_args()
    try:
        with open(args.out, encoding="utf-8") as f:
            state = json.load(f)
        state = state if isinstance(state, dict) and state.get("schema") == 1 else None
    except (OSError, ValueError):
        state = None
    t0 = time.monotonic()
    out, fresh = collect(Http(), state=state)
    for e in out["errors"]:
        print("  -", e)
    if not fresh:
        sys.exit("Egyik pótló forrás sem adott adatot; a potlas.json nem változik.")
    tmp = args.out + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, args.out)
    print(f"Kész: {args.out} | friss: {', '.join(fresh)} | " + ", ".join(f"{z} utolsó óra {v['last_ts']}" for z, v in out["zones"].items())
          + f" | {time.monotonic() - t0:.0f} s")


if __name__ == "__main__":
    main()
