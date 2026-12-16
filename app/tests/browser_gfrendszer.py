"""Rendszerkép valós böngészőben (demo adattal): kompozíció 1440/390/320 px, óraválasztó, visszajátszás, HU→EN→HU, mozgás ki/be és szünet,
hiányzó adat és nulla, 23/25 órás nap, negatív és nulla ár, kontraszt, billentyűzetes fókusz, konzol, belső linkek, GitHub Pages-útvonal."""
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

ACC = "áéíóöőúüű"
CLOCK = re.compile(r"^\d{2}:\d{2}–\d{2}:\d{2}( \(GMT\+\d\))?$")
NOISE = ("404", "accounts.google.com", "ERR_BLOCKED", "Failed to load resource")


def open_page(browser, base, width, theme, motion, path="/?demo"):
    ctx = browser.new_context(viewport={"width": width, "height": 900 if width > 600 else 844},
                              reduced_motion="no-preference" if motion else "reduce")
    page = ctx.new_page()
    errors, failed = [], []
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.on("console", lambda m: errors.append("console: " + m.text) if m.type == "error" and not any(x in m.text for x in NOISE) else None)
    page.on("response", lambda r: failed.append(r.url) if r.status >= 400 else None)
    page.goto(base + path, wait_until="networkidle")
    if page.locator("html").get_attribute("data-theme") != theme:
        page.locator("#themeBtn").click()
    assert page.locator("html").get_attribute("data-theme") == theme
    return ctx, page, errors, failed


def setv(page, root, value):
    root.locator("#rzRange").evaluate("(e, v) => { e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); }", value)


def text_of(root):
    return root.inner_text() + " " + root.locator(".rz-svg").evaluate(
        "e => e.textContent + ' ' + (e.getAttribute('aria-label')||'') + ' ' + [...e.querySelectorAll('title')].map(t => t.textContent).join(' ')")


CONTRAST_JS = """
() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1; const c = cv.getContext('2d', {willReadFrequently: true});
  const rgba = (css) => { c.clearRect(0,0,1,1); c.fillStyle = '#000'; c.fillStyle = css; c.fillRect(0,0,1,1); const d = c.getImageData(0,0,1,1).data; return [d[0], d[1], d[2], d[3]/255]; };
  const lum = ([r,g,b]) => { const f = v => { v/=255; return v <= .03928 ? v/12.92 : Math.pow((v+.055)/1.055, 2.4); }; return .2126*f(r)+.7152*f(g)+.0722*f(b); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x,y)+.05)/(Math.min(x,y)+.05); };
  const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const v = rgba(getComputedStyle(e).backgroundColor); if (v[3] > .9) return v; } return rgba('#fff'); };
  const out = [];
  const chk = (name, el, fg, bg) => { if (!el) { out.push([name, 0]); return; } out.push([name, +ratio(rgba(fg), bg).toFixed(2)]); };
  const root = document.querySelector('.rz'), panel = bgOf(root);
  for (const [name, sel] of [['clock', '.rz-clock'], ['sub', '.rz-sub'], ['date', '.rz-date'], ['key', '.rz-key'], ['tab-link', '.rz-tab summary']]) {
    const e = root.querySelector(sel); chk(name, e, e ? getComputedStyle(e).color : '#000', panel);
  }
  root.querySelectorAll('.rz-chip').forEach((e, i) => chk('chip' + i, e, getComputedStyle(e).color, bgOf(e)));
  root.querySelectorAll('.rz-b:not(:disabled)').forEach((e, i) => chk('button' + i, e, getComputedStyle(e).color, bgOf(e)));
  const box = root.querySelector('.rz-svg .rz-box'), boxFill = box ? rgba(getComputedStyle(box).fill) : panel;
  for (const [name, sel] of [['svg-label', '.rz-lab'], ['svg-muted', '.rz-sm.rz-mu'], ['svg-value', '.rz-v'], ['svg-name', '.rz-n'], ['svg-big', '.rz-big']]) {
    const e = root.querySelector('.rz-svg ' + sel); chk(name, e, e ? getComputedStyle(e).fill : '#000', name === 'svg-label' || name === 'svg-big' ? panel : boxFill);
  }
  return out;
}
"""

MIN_FONT_JS = """
() => { const s = document.querySelector('.rz-svg'), k = s.getScreenCTM().a; let m = 1e9, who = '';
  s.querySelectorAll('text').forEach(t => { if (!t.textContent.trim() || t.closest('[style*="display: none"]')) return; const px = parseFloat(getComputedStyle(t).fontSize) * k; if (px < m) { m = px; who = t.textContent.slice(0, 30); } });
  return [m, who]; }
"""

SYNTH_JS = """
() => {
  const t0 = Date.parse('2026-10-23T22:00:00Z'), N = 96, ts = Array.from({length: N}, (_, i) => new Date(t0 + i * 3600e3).toISOString());
  const ser = v => ts.map(() => v);
  const E = { hourly_ts: ts, load: { actual: ser(5000), forecast: ser(5100) },
    generation: { nuclear: ser(1500), gas: ser(1800), coal: ser(200), solar: ser(0), wind: ts.map(() => null), bio: ser(220), hydro: ser(17), other: ser(90) },
    installed_mw: {}, flows: { SK: { phys_net: ser(-400) }, AT: { phys_net: ser(-200) }, RO: { phys_net: ser(-50) }, HR: { phys_net: ser(-30) }, RS: { phys_net: ser(-20) }, SI: { phys_net: ser(-10) }, UA: { phys_net: ser(0) } } };
  const pv = i => (i % 3 === 0 ? -6.91 : i % 3 === 1 ? 0 : null);
  const D = { hourly_ts: ts, prices: { ts: ts, zones: { HU: ts.map((_, i) => pv(i)) } } };
  const nowMs = Date.parse('2026-10-26T06:20:00Z');
  const host = document.createElement('div'); host.id = 'rzSynth'; host.style.cssText = 'width:1100px'; document.body.appendChild(host);
  const api = GFRendszer.mount(host, { E, D, F: null, P: null, nowMs, demo: true });
  const idxs = GFSystem.replayIdxs(E, nowMs, 48);
  const rows = [], seen = new Set(); let pos = {neg: 0, zero: 0, none: 0}, wrongPrice = 0;
  const rng = host.querySelector('#rzRange');
  idxs.forEach((idx, p) => {
    rng.value = p; rng.dispatchEvent(new Event('input', { bubbles: true }));
    const clock = host.querySelector('#rzClock').textContent, date = host.querySelector('#rzDate').textContent;
    seen.add(date + '|' + clock); rows.push(clock);
    const tag = [...host.querySelectorAll('.rz-svg text')].map(t => t.textContent).join('|');
    const want = pv(idx);
    const big = [...host.querySelectorAll('.rz-svg tspan.rz-big2')][0].textContent;
    if (want === -6.91) { pos.neg++; if (!/negatív ár/.test(tag) || !/−6,91/.test(big)) wrongPrice++; }
    else if (want === 0) { pos.zero++; if (!/nulla ár/.test(tag) || big !== '0,00') wrongPrice++; }
    else { pos.none++; if (big !== 'nincs adat') wrongPrice++; }
  });
  rng.value = idxs.length - 1; rng.dispatchEvent(new Event('input', { bubbles: true }));
  const svg = host.querySelector('.rz-svg'), q = (s) => [...svg.querySelectorAll(s)];
  const rowByName = (n) => q('.rz-row').find(r => r.textContent.includes(n));
  const wind = rowByName('Szélenergia'), solar = rowByName('Napenergia');
  const ua = q('.rz-bn').find(r => r.textContent.includes('Ukrajna'));
  const pipeState = (r) => r.nextElementSibling ? null : null;
  const info = {
    frames: idxs.length, unique: seen.size, clocks: rows.filter(c => c.includes('(GMT+2)')).length, clocksWinter: rows.filter(c => c.includes('(GMT+1)')).length,
    pos, wrongPrice,
    windGap: wind.getAttribute('data-gap'), windText: wind.textContent,
    solarGap: solar.getAttribute('data-gap'), solarText: solar.textContent,
    uaGap: ua.getAttribute('data-gap'), uaDir: ua.getAttribute('data-dir'), uaText: ua.textContent,
    pipes: { on: q('.rz-pipe[data-s="on"]').length, zero: q('.rz-pipe[data-s="zero"]').length, gap: q('.rz-pipe[data-s="gap"]').length },
    net: q('text').map(t => t.textContent).find(t => /^Nettó (export|import) \\S*\\d/.test(t)) || '', netLines: q('text').map(t => t.textContent).filter(t => /^Nettó/.test(t)),
    chips: [...host.querySelectorAll('.rz-chip')].map(c => c.textContent),
  };
  host.remove(); return info;
}
"""


def contrast_ok(page, tag):
    for name, ratio in page.evaluate(CONTRAST_JS):
        assert ratio >= 4.5, (tag, "kontraszt", name, ratio)


def verify(browser, base, width, theme, motion, output):
    ctx, page, errors, failed = open_page(browser, base, width, theme, motion)
    tag = f"{width}-{theme}-{'mozgas' if motion else 'allo'}"
    rz = page.locator("#rzHost .rz")
    rz.locator(".rz-svg").wait_for(timeout=15000)
    rz.scroll_into_view_if_needed()
    assert page.locator("#rzHost h2#rzTitle").inner_text() == "Rendszerkép"
    clock0 = rz.locator("#rzClock").inner_text()
    assert CLOCK.match(clock0), clock0
    assert any("DEMO" in c for c in rz.locator(".rz-chip").all_inner_texts()), "demo jelölés"
    svg = rz.locator(".rz-svg")
    assert len(svg.get_attribute("aria-label") or "") > 60 and svg.locator("title").first.text_content() and svg.locator("desc").count() == 1
    assert rz.locator(".rz-tbl tr").count() >= 20, "szöveges megfelelő"

    # kompozíció: széles 1200-as vászon, keskenyen 1:1 px, nincs vízszintes túlcsordulás
    vb = [float(x) for x in svg.get_attribute("viewBox").split()]
    fig_w = rz.locator("#rzFig").evaluate("e => e.clientWidth")
    if width >= 1000:
        assert vb[2] == 1200, vb
    else:
        assert abs(vb[2] - min(640, max(300, fig_w))) <= 1, (vb, fig_w)
    assert not page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth"), "oldal-túlcsordulás"
    mn, who = page.evaluate(MIN_FONT_JS)
    assert mn >= 11, ("túl kicsi felirat", mn, who)
    contrast_ok(page, tag)

    # óraválasztó: csúszka, előző/következő, legutóbbi teljes óra
    n = int(rz.locator("#rzRange").get_attribute("max")) + 1
    assert 24 <= n <= 48, n
    latest = int(rz.locator("#rzRange").input_value())
    setv(page, rz, 0)
    first_clock = rz.locator("#rzClock").inner_text()
    assert first_clock != clock0 and rz.locator("#rzPrev").is_disabled()
    assert any("Archív" in c for c in rz.locator(".rz-chip").all_inner_texts())
    rz.locator("#rzNext").click()
    assert int(rz.locator("#rzRange").input_value()) == 1
    rz.locator("#rzPrev").click()
    assert rz.locator("#rzClock").inner_text() == first_clock
    rz.locator("#rzNow").click()
    assert int(rz.locator("#rzRange").input_value()) == latest and rz.locator("#rzClock").inner_text() == clock0
    assert any("Legutóbbi teljes óra" in c for c in rz.locator(".rz-chip").all_inner_texts())

    # hiányzó adat nem nulla (demo: Ukrajna nem közöl)
    ua = svg.locator(".rz-bn").filter(has_text="Ukrajna")
    assert ua.get_attribute("data-gap") == "1" and "nincs adat" in ua.text_content() and "0 MW" not in ua.text_content()

    # mozgás: be/ki, szünet gomb
    run = svg.locator('.rz-pipe[data-s="on"] .rz-pr').first
    anim = run.evaluate("e => getComputedStyle(e).animationName")
    mv = rz.locator("#rzMove")
    if motion:
        assert anim != "none", anim
        mv.click()
        assert rz.evaluate("e => e.classList.contains('rz-rest')") and mv.get_attribute("aria-pressed") == "true"
        assert run.evaluate("e => getComputedStyle(e).animationPlayState") == "paused"
        mv.click()
        assert run.evaluate("e => getComputedStyle(e).animationPlayState") == "running"
    else:
        assert anim == "none", anim
        assert svg.locator(".rz-pipe[data-s=\"on\"] .rz-ph").first.get_attribute("points"), "mozgás nélkül is van nyílhegy"

    # visszajátszás: lépteti az órát, szünet megállítja (felhasználó indítja, ezért mozgás nélkül is működik)
    setv(page, rz, 0)
    play = rz.locator("#rzPlay")
    play.click()
    page.wait_for_timeout(2300)
    v1 = int(rz.locator("#rzRange").input_value())
    assert v1 >= 2, v1
    assert "Szünet" in play.inner_text()
    play.click()
    v2 = int(rz.locator("#rzRange").input_value())
    page.wait_for_timeout(1300)
    assert int(rz.locator("#rzRange").input_value()) == v2, "a szünet megállítja"
    assert "Visszajátszás" in play.inner_text()

    # billentyűzet: fókuszgyűrű és nyílbillentyű a csúszkán
    rz.locator("#rzPrev").focus()
    page.keyboard.press("Tab")
    ring = rz.locator("#rzPlay").evaluate("e => [e.matches(':focus-visible'), getComputedStyle(e).outlineStyle, parseFloat(getComputedStyle(e).outlineWidth)]")
    assert ring[0] and ring[1] != "none" and ring[2] >= 2, ring
    rz.locator("#rzRange").focus()
    before = int(rz.locator("#rzRange").input_value())
    page.keyboard.press("ArrowLeft")
    assert int(rz.locator("#rzRange").input_value()) == before - 1
    assert rz.locator("#rzRange").get_attribute("aria-valuetext")

    # HU → EN → HU: az óra és a kiválasztás nem változik
    setv(page, rz, 5)
    c5, d5 = rz.locator("#rzClock").inner_text(), rz.locator("#rzDate").inner_text()
    if output and width in (390, 1440):
        output.mkdir(parents=True, exist_ok=True)
        rz.screenshot(path=output / f"rendszerkep-hu-{tag}.png", animations="disabled")
    page.evaluate("GFI18n.set('en')")
    rz = page.locator("#rzHost .rz")
    rz.locator(".rz-svg").wait_for()
    assert rz.locator("#rzClock").inner_text() == c5, "a nyelvváltás nem változtatja az órát"
    assert int(rz.locator("#rzRange").input_value()) == 5
    txt = text_of(rz)
    hun = [w for w in txt.split() if any(c in ACC for c in w.lower())]
    assert not hun, hun[:10]
    assert "System picture" in rz.locator("#rzTitle").inner_text() and "Previous hour" in rz.locator("#rzPrev").inner_text() and "Replay" in rz.locator("#rzPlay").inner_text()
    assert rz.locator("#rzDate").inner_text() != d5 and "2026" in rz.locator("#rzDate").inner_text()
    contrast_ok(page, tag + "-en")
    if output and width in (390, 1440) and theme == "dark" and motion:
        rz.screenshot(path=output / f"rendszerkep-en-{tag}.png", animations="disabled")
    page.evaluate("GFI18n.set('hu')")
    rz = page.locator("#rzHost .rz")
    assert rz.locator("#rzClock").inner_text() == c5 and rz.locator("#rzDate").inner_text() == d5 and rz.locator("#rzTitle").inner_text() == "Rendszerkép"

    # belső linkek a kezdőszakaszon belül
    bad = page.evaluate("""() => [...document.querySelectorAll('#most a[href^="#"]')].map(a => a.getAttribute('href')).filter(h => h.length > 1 && !document.getElementById(decodeURIComponent(h.slice(1))))""")
    assert not bad, bad
    assert not page.evaluate("document.documentElement.scrollWidth > document.documentElement.clientWidth"), "oldal-túlcsordulás nyelvváltás után"
    assert not [u for u in failed if "gfrendszer" in u], failed
    assert not errors, errors

    # szintetikus adat: hiányzó ≠ nulla, nulla MW, negatív és nulla ár, 23/25 órás nap
    if width == 1440 and theme == "dark" and motion:
        info = page.evaluate(SYNTH_JS)
        assert info["frames"] == 48 and info["unique"] == 48, ("minden visszajátszott óra külön feliratú", info["frames"], info["unique"])
        assert info["clocks"] >= 1 and info["clocksWinter"] >= 1, ("az őszi, kétszer előforduló órák eltolással megkülönböztetve", info)
        assert info["pos"]["neg"] > 0 and info["pos"]["zero"] > 0 and info["pos"]["none"] > 0, info["pos"]
        assert info["wrongPrice"] == 0, "negatív ár / nulla ár / hiányzó ár megjelenítése"
        assert info["windGap"] == "1" and "nincs adat" in info["windText"], "hiányzó termelés: nincs adat"
        assert info["solarGap"] == "0" and re.search(r"(^|\s)0(\s|MW)", info["solarText"]) and "nincs adat" not in info["solarText"], ("a közölt 0 MW nulla, nem hiány", info["solarText"])
        assert info["uaGap"] == "0" and info["uaDir"] == "zero" and "nincs adat" not in info["uaText"], ("a közölt 0 MW határ nulla", info["uaText"])
        assert info["pipes"]["gap"] >= 1 and info["pipes"]["zero"] >= 2 and info["pipes"]["on"] >= 6, info["pipes"]
        assert info["net"].startswith("Nettó export") and "−710" in info["net"], info["net"]
    ctx.close()
    print(f"OK {tag} · Rendszerkép: kompozíció, óraválasztó, visszajátszás, HU/EN/HU, mozgás/szünet, hiányzó ≠ nulla, kontraszt, fókusz, linkek, konzol", flush=True)


def verify_pages_path(browser, app_dir):
    """GitHub Pages projektútvonal (/GridFlow-Analytics-v3/): a modul relatív útvonalakon töltődik be."""
    with tempfile.TemporaryDirectory() as tmp:
        os.symlink(str(app_dir), os.path.join(tmp, "GridFlow-Analytics-v3"))
        s = socket.socket(); s.bind(("127.0.0.1", 0)); port = s.getsockname()[1]; s.close()
        srv = subprocess.Popen([sys.executable, "-m", "http.server", str(port), "--bind", "127.0.0.1"], cwd=tmp, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            time.sleep(1.2)
            ctx, page, errors, failed = open_page(browser, f"http://127.0.0.1:{port}", 1440, "dark", True, path="/GridFlow-Analytics-v3/index.html?demo")
            page.locator("#rzHost .rz-svg").wait_for(timeout=15000)
            assert not [u for u in failed if re.search(r"gf(rendszer|system|now|day)\.", u)], failed
            assert not errors, errors
            ctx.close()
        finally:
            srv.terminate()
    print("OK pages-útvonal · /GridFlow-Analytics-v3/ alatt a Rendszerkép betöltődik, nincs hiányzó modul", flush=True)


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
