"""Beépített szél- és naperőmű-kapacitás országonként (E72): data-src/eurostat-kapacitas.json -> assets/gfeucap.js

Használat (app/ könyvtárból):  python scripts/build_capacity_eu.py
Forrás: Eurostat nrg_inf_epc (év végi, nettó legnagyobb villamos teljesítmény). Országonként a legfrissebb közölt év kerül be, az évszámmal együtt; ami nincs, az kimarad.
Az Eurostat az EU, az EFTA és a tagjelölt országok adatának szabad felhasználását engedi; Koszovó és az Egyesült Királyság ezért nincs benne."""
import json
import os

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
SKIP = ("XK", "GB", "UK")


def main():
    with open(os.path.join(ROOT, "data-src", "eurostat-kapacitas.json"), encoding="utf-8") as f:
        src = json.load(f)
    out = {}
    for z, row in sorted(src["data"].items()):
        if z in SKIP:
            continue
        got = {}
        for fuel in ("wind", "solar"):
            hit = [(int(y), v) for y, v in zip(src["periods"], row.get(fuel) or []) if v is not None]
            if hit:
                got[fuel] = [round(hit[-1][1], 1), hit[-1][0]]
        if got:
            out[z] = got
    # az ENTSO-E közös német–luxemburgi zónája: a két ország összege, a régebbi évszámmal
    de, lu = out["DE"], out["LU"]
    out["DE_LU"] = {f: [round(de[f][0] + lu[f][0], 1), min(de[f][1], lu[f][1])] for f in ("wind", "solar")}
    data = {"source": "Eurostat " + src["dataset"], "link": src["link"], "retrieved": src["retrieved"], "unit": "MW", "data": out}
    text = ("/* EuroPhase – beépített szél- és naperőmű-kapacitás: [MW, év]. A scripts/build_capacity_eu.py írja, kézzel ne szerkeszd. Forrás: Eurostat nrg_inf_epc. */\n"
            "(function(root){var D=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";if(typeof module===\"object\"&&module.exports)module.exports=D;root.GFEuCap=D;})(typeof window!==\"undefined\"?window:globalThis);\n")
    with open(os.path.join(ROOT, "assets", "gfeucap.js"), "w", encoding="utf-8", newline="\n") as f:
        f.write(text)
    print("assets/gfeucap.js: %d ország" % len(out))


if __name__ == "__main__":
    main()
