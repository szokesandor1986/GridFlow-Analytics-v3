"""Offline standalone Playwright regression: synthetic archive, no external requests."""
import functools
import http.server
import json
import pathlib
import tempfile
import threading
from datetime import datetime, timezone
from playwright.sync_api import sync_playwright

APP = pathlib.Path(__file__).resolve().parents[1]
FIELDS = {"generation": ["solar", "wind"], "load": ["load"], "bal_afrr": ["up_offered", "down_offered", "up", "down"], "bal_mfrr": ["up_offered", "down_offered", "up", "down"]}
START = int(datetime(2026, 10, 31, 23, tzinfo=timezone.utc).timestamp())
N = 720 + 96

HTML = """<!doctype html><html data-theme="dark" lang="hu">
<meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="/assets/gf.css"><link rel="stylesheet" href="/assets/gfreg.css">
<body><main><div id="regHost"></div></main>
<script>window.GFI18n={language:'hu'}</script><script src="/assets/gfhist.js"></script>
<script src="/assets/gfreg.js"></script><script>GFReg.lazy(document.getElementById('regHost'));</script></body></html>"""


def populate(folder):
    (folder / "test.html").write_text(HTML, encoding="utf-8")
    (folder / "assets").symlink_to(APP / "assets", target_is_directory=True)
    hist = folder / "hist"
    part = hist / "h" / "HU" / "2026"
    part.mkdir(parents=True)
    manifest = {"zones": {"HU": {"cats": {}}}, "files": {}}
    catalog = {"cats": {}}
    for cat, fields in FIELDS.items():
        series = {k: [0] * N for k in fields}
        if cat == "generation":
            series["solar"] = [900] * N
            series["wind"] = [100] * N
        elif cat == "load":
            series["load"] = [4000 + [0, -200, 200][i % 3] for i in range(N)]
        else:
            series["up_offered"] = [500] * N
            series["down_offered"] = [400] * N
            series["up"] = [25] * 720 + [None] * 96
            series["down"] = [0] * 720 + [None] * 96
        (part / (cat + ".json")).write_text(json.dumps({"t0": START, "step": 3600, "n": N, "series": series}))
        manifest["zones"]["HU"]["cats"][cat] = {"years": [2026], "series": fields, "first": START, "last": START + (N - 1) * 3600}
        catalog["cats"][cat] = {"unit": "MW", "agg": "mean"}
    (hist / "catalog.json").write_text(json.dumps(catalog))
    (hist / "manifest.json").write_text(json.dumps(manifest))


def main():
    with tempfile.TemporaryDirectory() as tmp:
        populate(pathlib.Path(tmp))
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
                    page.locator(".gf-reg-quality-row").first.wait_for()
                    assert page.locator('[data-r="month"]').input_value() == "2026-12"
                    assert page.locator(".gf-reg-quality-row.missing").count() == 4
                    assert page.locator(".gf-reg-empty").count() == 3
                    assert "0/96" in page.locator('[data-r="coverage"]').inner_text()
                    page.locator('[data-r="month"]').select_option("2026-11")
                    page.wait_for_function("document.querySelector('[data-r=coverage]').textContent.includes('720/720')")
                    assert page.locator(".gf-reg-empty").count() == 1  # flat group has no ramp hours
                    assert page.locator(".gf-reg-stat").count() == 4
                    page.locator('[data-r="direction"]').select_option("down")
                    assert "0 MW" in page.locator('[data-r="compare"]').inner_text()
                    page.locator('[data-r="product"]').select_option("mfrr")
                    page.evaluate("(o)=>{document.documentElement.dataset.theme=o.theme;GFI18n.language=o.lang;document.dispatchEvent(new Event('gf-language'));}", {"theme": theme, "lang": lang})
                    assert page.locator('[data-r="product"]').input_value() == "mfrr"
                    assert page.locator('[data-r="direction"]').input_value() == "down"
                    assert page.locator('[data-r="month"]').input_value() == "2026-11"
                    assert ("What do balancing" if lang == "en" else "Mit mutat") in page.locator('[data-r="title"]').inner_text()
                    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                    assert not errors, errors
                    page.close()
                browser.close()
        finally:
            server.shutdown()
    print("GFReg browser: missing vs zero, paired sample, HU/EN, 1440/390/320 px")


if __name__ == "__main__":
    main()
