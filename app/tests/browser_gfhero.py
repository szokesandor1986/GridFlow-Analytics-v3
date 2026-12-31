"""A szakaszfejléc-ábrák (GFHero) valós böngészőben, demo adattal: mind a hét ábra jelen van, 1440/390/320 px, nincs túlcsordulás,
legalább 11 px betű, kontraszt, HU→EN→HU, mozgás ki/be és a GFMotion kapcsoló, hiányzó ≠ nulla, adattábla, konzol, GitHub Pages útvonal."""
import argparse
import os
import re
import socket
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

# melyik főoldalon melyik fejlécábra van (E02)
TABS = {"idojaras": "#tWxNow", "gaz": "#tGzWay"}
PAGES = {"magyar-eromuvek.html": ["eromuvek"], "magyar-elemzesek.html": ["elemzesek"], "magyarorszag.html": ["idojaras"], "magyar-foldgaz.html": ["gaz"], "adatok.html": ["modszertan"]}
TITLE_HU = {"eromuvek": "Az erőművek most", "elemzesek": "A maradék terhelés: az elmúlt 24 óra", 
            "idojaras": "Időjárás és termelés egy órán", "gaz": "A földgáz útja: honnan jön, és ki használja el", "modszertan": "Honnan tudjuk, mennyire biztos egy szám"}
ACC = "áéíóöőúüű"
NOISE = ("404", "accounts.google.com", "ERR_BLOCKED", "Failed to load resource")


def open_page(browser, base, width, theme, motion, path):
    ctx = browser.new_context(viewport={"width": width, "height": 900 if width > 600 else 844}, reduced_motion="no-preference" if motion else "reduce")
    page = ctx.new_page()
    errors, failed = [], []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" and not any(x in m.text for x in NOISE) else None)
    page.on("response", lambda r: failed.append(r.url) if r.status >= 400 else None)
    page.goto(base + path, wait_until="networkidle")
    if page.locator("html").get_attribute("data-theme") != theme:
        page.locator("#themeBtn").dispatch_event("click")      # keskeny telefonon a kapcsoló a menü alján van: a helyét a test_menu_browser.py nézi
    assert page.locator("html").get_attribute("data-theme") == theme
    return ctx, page, errors, failed


MIN_FONT_JS = """
(sel) => { const s = document.querySelector(sel + ' .gh-svg'), k = s.getScreenCTM().a; let m = 1e9, who = '';
  s.querySelectorAll('text').forEach(t => { if (!t.textContent.trim()) return; const px = parseFloat(getComputedStyle(t).fontSize) * k; if (px < m) { m = px; who = t.textContent.slice(0, 30); } });
  return [m, who]; }
"""

CONTRAST_JS = """
(sel) => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1; const c = cv.getContext('2d', {willReadFrequently: true});
  const rgba = (css) => { c.clearRect(0,0,1,1); c.fillStyle = '#000'; c.fillStyle = css; c.fillRect(0,0,1,1); const d = c.getImageData(0,0,1,1).data; return [d[0], d[1], d[2], d[3]/255]; };
  const lum = ([r,g,b]) => { const f = v => { v/=255; return v <= .03928 ? v/12.92 : Math.pow((v+.055)/1.055, 2.4); }; return .2126*f(r)+.7152*f(g)+.0722*f(b); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x,y)+.05)/(Math.min(x,y)+.05); };
  const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const v = rgba(getComputedStyle(e).backgroundColor); if (v[3] > .9) return v; } return rgba('#fff'); };
  const root = document.querySelector(sel), panel = bgOf(root), out = [];
  for (const cls of ['.gh-ttl', '.gh-sub', '.gh-key', '.gh-tab summary']) { const e = root.querySelector(cls); if (e) out.push([cls, +ratio(rgba(getComputedStyle(e).color), panel).toFixed(2)]); }
  root.querySelectorAll('.gh-chip').forEach((e, i) => out.push(['chip' + i, +ratio(rgba(getComputedStyle(e).color), bgOf(e)).toFixed(2)]));
  const boxFill = (() => { const b = root.querySelector('.gh-box'); return b ? rgba(getComputedStyle(b).fill) : panel; })();
  const seen = {};
  root.querySelectorAll('.gh-svg text').forEach(t => {
    if (!t.textContent.trim()) return; const cs = getComputedStyle(t), key = t.getAttribute('class');
    const fg = rgba(cs.fill); const worst = Math.min(ratio(fg, panel), ratio(fg, boxFill));
    if (!(key in seen) || worst < seen[key]) seen[key] = worst;
  });
  Object.entries(seen).forEach(([k, v]) => out.push(['svg ' + k, +v.toFixed(2)]));
  return out;
}
"""


def check_plant_label_spacing(page, width):
    if width > 390:
        return
    overlaps = page.locator("#gh-eromuvek .gh-row").evaluate_all("""rows => rows.filter(row => {
        const name = row.querySelector('.gh-n').getBoundingClientRect();
        const value = row.querySelector('.gh-v').getBoundingClientRect();
        const bar = row.querySelector('.gh-track').getBoundingClientRect();
        const utilisation = row.querySelector('.gh-sm').getBoundingClientRect();
        return name.bottom > value.top || bar.right > utilisation.left;
    }).map(row => row.querySelector('title').textContent)""")
    assert not overlaps, (width, "a technológia neve, teljesítménye és kihasználtsága külön helyen", overlaps)


def ensure_fold_open(page):
    # a mozgás-kapcsoló újratölti az oldalt, ilyenkor a Módszertan ábrája (alapértelmezés szerint) ismét összecsukott
    fold = page.locator("#gh-fold-modszertan")
    if fold.get_attribute("open") is None:
        fold.locator(":scope > summary").scroll_into_view_if_needed()
        fold.locator(":scope > summary").click()
        page.locator("#gh-modszertan .gh-svg").wait_for(timeout=15000)


def verify(browser, base, width, theme, motion, output):
    for file, ids in PAGES.items():
        verify_page(browser, base, width, theme, motion, output, file, ids)


def verify_page(browser, base, width, theme, motion, output, file, IDS):
    ctx, page, errors, failed = open_page(browser, base, width, theme, motion, "/" + file + "?demo")
    tag = f"{width}-{theme}-{'mozgas' if motion else 'allo'}"
    for id_ in IDS:
        sel = f"#gh-{id_}"
        fig = page.locator(sel)
        if id_ == "modszertan":
            # a Módszertan ábrája alapból összecsukott; a lenyitó gomb szövege az ábra címe
            fold = page.locator("#gh-fold-modszertan")
            fold.locator(":scope > summary").scroll_into_view_if_needed()
            assert fold.get_attribute("open") is None and not fig.is_visible(), (tag, "a módszertani ábra alapból zárt")
            assert fold.locator(":scope > summary").inner_text() == TITLE_HU[id_], (tag, fold.locator(":scope > summary").inner_text())
            fold.locator(":scope > summary").click()
            assert fold.get_attribute("open") is not None, tag
        if id_ in TABS:
            # füles fejezetben (E11) az ábra a saját fülén van: rejtve nem látszik, a fül megnyitása után igen
            assert not fig.is_visible(), (tag, id_, "az ábra a saját fülén van")
            page.locator(TABS[id_]).click()
        fig.scroll_into_view_if_needed()
        fig.locator(".gh-svg").wait_for(timeout=15000)
        assert fig.locator(".gh-ttl").text_content() == TITLE_HU[id_], (id_, fig.locator(".gh-ttl").text_content())
        svg = fig.locator(".gh-svg")
        vb = [float(x) for x in svg.get_attribute("viewBox").split()]
        if width >= 1000:
            assert vb[2] == 1200, (id_, vb)
        else:
            assert 300 <= vb[2] <= 640, (id_, vb)
        assert len(svg.get_attribute("aria-label") or "") > 40, id_
        assert fig.evaluate("e => e.scrollWidth <= e.clientWidth + 1"), (tag, id_, "az ábra túlcsordul")
        mn, who = page.evaluate(MIN_FONT_JS, sel)
        assert mn >= 11, (tag, id_, "túl kicsi felirat", mn, who)
        for name, ratio in page.evaluate(CONTRAST_JS, sel):
            assert ratio >= 4.5, (tag, id_, "kontraszt", name, ratio)
        # szöveges megfelelő: az adattábla zárva indul, nyitható, legalább 3 sor
        det = fig.locator("details.gh-tab")
        assert det.get_attribute("open") is None and fig.locator(".gh-tbl tr").count() >= 3, id_
        det.locator("summary").click()
        assert det.get_attribute("open") is not None
        det.locator("summary").click()
    assert page.locator("#gh-adattar").count() == 0 and page.locator("#adattar .gh").count() == 0, (tag, "az Adattárban nincs forrásábra („Az adatok útja”)")
    assert not page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth"), (tag, "oldal-túlcsordulás")

    # negatív ár: a kacsagörbén jelölve (a demóban van negatív árú óra)
    if "elemzesek" in IDS: assert page.locator("#gh-elemzesek .gh-negp").count() >= 1, "negatív árú órák jelölve"
    # a közölt 0 érték nem hiány: a gázbesajtolás 0 GWh/nap "zero" állapotú cső, nem "gap"
    if "gaz" in IDS: assert page.locator('#gh-gaz .gh-pipe[data-s="zero"]').count() >= 1, "közölt 0: zero állapot"
    # transzformátor-jelkép az alállomásnál
    if "eromuvek" in IDS: assert page.locator("#gh-eromuvek .gh-trafo").count() == 1, "transzformátor-jelkép"
    if file == "magyarorszag.html": assert page.locator("#rzHost .rz-tr").count() >= 2, "transzformátor-jelkép a Rendszerképen"
    check_plant_label_spacing(page, width)

    if "eromuvek" in IDS:
        # mozgás: be/ki és a GFMotion kapcsoló
        run = page.locator('#gh-eromuvek .gh-pipe[data-s="on"] .gh-pr').first
        anim = run.evaluate("e => getComputedStyle(e).animationName")
        if motion:
            assert anim != "none", anim
            page.locator("#motionBtn").dispatch_event("click")
            page.wait_for_timeout(200)
            assert run.evaluate("e => getComputedStyle(e).animationName") == "none", "a GFMotion kapcsoló leállítja az ábrák mozgását"
            page.locator("#motionBtn").dispatch_event("click")
            page.wait_for_timeout(200)
            assert run.evaluate("e => getComputedStyle(e).animationName") != "none"
        else:
            assert anim == "none", anim
            assert page.locator("#gh-eromuvek .gh-pipe[data-s=\"on\"] .gh-ph").count() >= 3, "mozgás nélkül is van nyílhegy"
        if motion and width >= 1000 and theme == "dark":
            page.locator("#gh-eromuvek").scroll_into_view_if_needed()
            page.wait_for_timeout(47000)     # korábban 45 s után megállt
            assert page.locator('#gh-eromuvek .gh-pipe[data-s="on"] .gh-pr').first.evaluate("e => getComputedStyle(e).animationPlayState") == "running", (tag, "45 s után is mozog")

    if "gaz" in IDS:
        # mentés: a gázábra képként és animálva; az animált fájlban benne vannak a kulcskockák és a forrás
        with page.expect_download() as dl:
            page.locator('#gh-gaz .gh-save button[data-k="svg"]').click()
        svg_text = Path(dl.value.path()).read_text(encoding="utf-8")
        assert dl.value.suggested_filename.endswith(".svg") and "Forrás: " in svg_text and "europhase.eu" in svg_text, (tag, "SVG mentés")
        assert ("@keyframes" in svg_text) == motion, (tag, "az animált SVG a mozgás-beállítást követi")
        with page.expect_download() as dl:
            page.locator('#gh-gaz .gh-save button[data-k="png"]').click()
        assert dl.value.suggested_filename.endswith(".png") and Path(dl.value.path()).read_bytes()[:4] == b"\x89PNG", (tag, "PNG mentés")

    if output and width in (390, 1440):
        output.mkdir(parents=True, exist_ok=True)
        if "modszertan" in IDS: ensure_fold_open(page)
        for id_ in IDS:
            page.locator(f"#gh-{id_}").screenshot(path=output / f"fejlec-{id_}-hu-{tag}.png", animations="disabled")

    # HU → EN → HU
    page.evaluate("GFI18n.set('en')")
    page.wait_for_timeout(300)
    check_plant_label_spacing(page, width)
    for id_ in IDS:
        fig = page.locator(f"#gh-{id_}")
        txt = fig.inner_text() + " " + fig.locator(".gh-svg").evaluate("e => e.textContent + ' ' + (e.getAttribute('aria-label')||'')") + " " + fig.locator("details.gh-tab").text_content()
        hun = [w for w in txt.split() if any(c in ACC for c in w.lower())]
        assert not hun, (tag, id_, hun[:8])
        assert fig.locator(".gh-ttl").text_content() != TITLE_HU[id_]
        if id_ == "modszertan":
            sm = page.locator("#gh-fold-modszertan > summary").inner_text()
            assert sm != TITLE_HU[id_] and not [w for w in sm.split() if any(c in ACC for c in w.lower())], (tag, "a lenyitó gomb szövege EN", sm)
        for name, ratio in page.evaluate(CONTRAST_JS, f"#gh-{id_}"):
            assert ratio >= 4.5, (tag, id_, "EN kontraszt", name, ratio)
        assert fig.evaluate("e => e.scrollWidth <= e.clientWidth + 1"), (tag, id_, "EN: túlcsordul")
    if output and width in (390, 1440) and theme == "dark" and motion:
        if "modszertan" in IDS: ensure_fold_open(page)
        for id_ in IDS:
            page.locator(f"#gh-{id_}").screenshot(path=output / f"fejlec-{id_}-en-{tag}.png", animations="disabled")
    assert not page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth"), (tag, "oldal-túlcsordulás EN")
    page.evaluate("GFI18n.set('hu')")
    page.wait_for_timeout(300)
    for id_ in IDS:
        assert page.locator(f"#gh-{id_} .gh-ttl").text_content() == TITLE_HU[id_], id_
    assert not [u for u in failed if "gfhero" in u], failed
    assert not errors, errors
    ctx.close()
    print(f"OK {tag} {file} · fejléc-ábrák: jelenlét, kompozíció, kontraszt, HU/EN/HU, mozgás/GFMotion, hiányzó ≠ nulla, adattábla, konzol", flush=True)


def verify_pages_path(browser, app_dir):
    with tempfile.TemporaryDirectory() as tmp:
        os.symlink(str(app_dir), os.path.join(tmp, "GridFlow-Analytics-v3"))
        s = socket.socket(); s.bind(("127.0.0.1", 0)); port = s.getsockname()[1]; s.close()
        srv = subprocess.Popen([sys.executable, "-m", "http.server", str(port), "--bind", "127.0.0.1"], cwd=tmp, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            time.sleep(1.2)
            for file, id_ in [(f, i) for f, ids in PAGES.items() for i in ids]:
                ctx, page, errors, failed = open_page(browser, f"http://127.0.0.1:{port}", 1440, "dark", True, path="/GridFlow-Analytics-v3/" + file + "?demo")
                if id_ in TABS: page.locator(TABS[id_]).click()   # füles fejezetben (E11) az ábra a saját fülén van
                page.locator(f"#gh-{id_} .gh-svg").wait_for(state="attached" if id_ == "modszertan" else "visible", timeout=15000)  # a Módszertan ábrája alapból összecsukott
                assert not [u for u in failed if re.search(r"gf(hero|rendszer|system)\.|demo-(gas|weather)", u)], failed
                assert not errors, errors
                ctx.close()
        finally:
            srv.terminate()
    print("OK pages-útvonal · /GridFlow-Analytics-v3/ alatt mind az öt fejléc-ábra betöltődik", flush=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("base")
    ap.add_argument("--screenshots", type=Path)
    a = ap.parse_args()
    app_dir = Path(__file__).resolve().parent.parent
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for width in (1440, 390, 320):
            for theme in ("dark", "light"):
                verify(browser, a.base.rstrip("/"), width, theme, True, a.screenshots)
        verify(browser, a.base.rstrip("/"), 1440, "dark", False, a.screenshots)
        verify_pages_path(browser, app_dir)
        browser.close()
