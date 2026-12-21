"""Offline browser regression with synthetic archive (never downloads live data)."""
import functools
import http.server
import json
import pathlib
import tempfile
import threading
from datetime import datetime, timezone
from playwright.sync_api import sync_playwright

APP = pathlib.Path(__file__).resolve().parents[1]
FIELDS = {
    "generation": ["nuclear", "gas", "coal", "bio", "hydro", "other", "solar", "wind"],
    "load": ["load"],
    "flow_physical": ["AT", "SK", "UA", "RO", "RS", "HR", "SI"],
}
START = int(datetime(2026, 12, 19, 23, tzinfo=timezone.utc).timestamp())
N = 35
FIXTURE = """<!doctype html><html data-theme="dark" lang="hu">
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="/assets/gf.css"><link rel="stylesheet" href="/assets/gfflex.css">
<body><main><div id="flexHost"></div></main>
<script>window.GFI18n={language:'hu'}</script><script src="/assets/gfhist.js"></script>
<script src="/assets/gfflex.js"></script><script>GFFlex.lazy(document.getElementById('flexHost'));</script></body></html>"""


def populate(folder):
    (folder / "test.html").write_text(FIXTURE, encoding="utf-8")
    (folder / "assets").symlink_to(APP / "assets", target_is_directory=True)
    hist = folder / "hist"
    part = hist / "h" / "HU" / "2026"
    part.mkdir(parents=True)
    manifest = {"zones": {"HU": {"cats": {}}}, "files": {}}
    catalog = {"cats": {}}
    for cat, fields in FIELDS.items():
        series = {k: [0] * N for k in fields}
        if cat == "generation":
            series["nuclear"] = [2000] * N
            series["gas"] = [800 + i * 20 for i in range(N)]
            series["solar"] = [max(0, 1000 - i * 80) for i in range(N)]
        elif cat == "load":
            series["load"] = [5000 + (i if i < 13 else 25 - i) * 100 for i in range(N)]
        else:
            series["AT"] = [900] * N
        data = {"t0": START, "step": 3600, "n": N, "series": series}
        (part / (cat + ".json")).write_text(json.dumps(data))
        manifest["zones"]["HU"]["cats"][cat] = {"years": [2026], "series": fields, "first": START, "last": START + (N - 1) * 3600}
        catalog["cats"][cat] = {"unit": "MW", "agg": "mean"}
    (hist / "catalog.json").write_text(json.dumps(catalog))
    (hist / "manifest.json").write_text(json.dumps(manifest))


def main():
    with tempfile.TemporaryDirectory() as tmp:
        folder = pathlib.Path(tmp)
        populate(folder)
        server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(http.server.SimpleHTTPRequestHandler, directory=tmp))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch()
                for width, lang, theme in [(1440, "hu", "dark"), (390, "en", "light"), (320, "hu", "dark")]:
                    page = browser.new_page(viewport={"width": width, "height": 900})
                    errors = []
                    page.on("pageerror", lambda e: errors.append(str(e)))
                    page.goto(f"http://127.0.0.1:{server.server_port}/test.html")
                    page.locator(".gf-flex-total").wait_for()
                    assert page.locator("input").input_value() == "2026-12-20"
                    assert "24/24" in page.locator('[data-flex="coverage"]').inner_text()
                    assert "23/23" in page.locator('[data-flex="coverage"]').inner_text()
                    page.locator("select").select_option("rise")
                    assert page.locator(".gf-flex-total strong").inner_text().startswith("+")
                    page.locator("select").select_option("fall")
                    assert page.locator(".gf-flex-total strong").inner_text().startswith("-")
                    page.evaluate("(o)=>{document.documentElement.dataset.theme=o.theme;GFI18n.language=o.lang;document.dispatchEvent(new Event('gf-language'));}", {"theme": theme, "lang": lang})
                    assert page.locator("select").input_value() == "fall"
                    assert ("What changes" if lang == "en" else "Mi történik") in page.locator('[data-flex="title"]').inner_text()
                    assert page.locator(".gf-flex-row").count() == 11
                    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                    page.locator("input").fill("2026-12-21")
                    page.locator("input").dispatch_event("change")
                    page.wait_for_function("document.querySelector('[data-flex=coverage]').textContent.includes('11/24')")
                    assert "10/23" in page.locator('[data-flex="coverage"]').inner_text()
                    assert not errors, errors
                    page.close()
                browser.close()
        finally:
            server.shutdown()
    print("GFFlex browser: 1440/390/320 px, HU/EN, dark/light, hour selection, partial day OK")


if __name__ == "__main__":
    main()
