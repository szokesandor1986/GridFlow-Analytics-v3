"""Offline HU/EN inventory of the SPA, including opened lazy sections.

Accent matches are candidates, not an automatic proof of translation quality.
All visible text/attributes are also retained for reviewing unaccented phrases.
"""
import argparse
import json
import os
import time
import traceback
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

# A többoldalas váz (E02) főoldalai; a szakaszokat maga az oldal adja, így új szakasz sem maradhat ki a mérésből.
PAGES = ["index", "orszagok", "magyarorszag", "magyar-eromuvek", "magyar-piac", "magyar-foldgaz", "magyar-elemzesek", "eromuvek", "piac", "gaz", "stabilitas", "elemzesek", "tudasbazis", "egyensuly", "adatok", "technologia", "egynap", "magyar-halozat", "magyar-idojaras", "magyar-aszaly", "magyar-evek", "frekvencia", "kiegyenlites", "rampak", "tarolas", "magyar-rendszerallapot", "magyar-kiesesek", "adattar"]
# a tizenegy korábbi fejezet: egyik sem tűnhet el a felosztás során
MUST_HAVE = {"most", "eromuvek", "piac", "europa", "halozat", "elemzesek", "adattar", "idojaras", "gaz", "modszertan", "forgotomeg"}
JS = r"""
() => {
  const hu = /[áéíóöőúüűÁÉÍÓÖŐÚÜŰ]/;
  const skip = 'script,style,textarea,code,pre,noscript';
  const records = [];
  const visible = el => {
    if (!el || el.closest(skip + ',[hidden]')) return false;
    if (el.tagName.toLowerCase() === 'option') el = el.closest('select');
    if (!el || !el.getClientRects().length) return false;
    const cs = getComputedStyle(el);
    return cs.visibility !== 'hidden' && cs.display !== 'none';
  };
  const emit = (kind, text, p) => {
    text = text.trim().replace(/\s+/g,' ');
    if (!text || !visible(p)) return;
    const sec = p.closest('main > section.spa-sec');
    records.push({kind,text,accent:hu.test(text),tag:p.tagName.toLowerCase(),
      cls:typeof p.className==='string'?p.className:'',sec:sec?.id || 'navigation',
      module:p.closest('.mod[data-src]')?.getAttribute('data-src') || '',
      ignored:!!p.closest('[data-i18n-ignore]')});
  };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = walker.nextNode())) emit('text',n.nodeValue,n.parentElement);
  const fields=['aria-label','aria-description','aria-valuetext','title','placeholder','alt','data-l','data-tooltip'];
  for (const el of document.querySelectorAll(fields.map(a=>'['+a+']').join(','))) {
    for (const a of fields) if (el.hasAttribute(a)) emit(a,el.getAttribute(a),el);
  }
  // SVG title/desc may not have a layout box but are announced for the visible parent.
  for (const el of document.querySelectorAll('svg title,svg desc')) emit(el.tagName,el.textContent,el.parentElement);
  return records;
}
"""

def audit_page(browser, args, name):
    """Egy főoldal teljes leltára, minden lenyílót kinyitva."""
    page = browser.new_page(viewport={"width": args.width, "height": 900}, reduced_motion="reduce")
    errs, console_errors = [], []
    page.on("pageerror", lambda e: errs.append(str(e)))
    page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
    base = args.base.rstrip("/")
    http_errors, failed_requests, live_data_requests = [], [], []
    # ?demo is a presence flag, even with no value. None of these live
    # snapshot endpoints may be requested by the offline DEMO modules.
    live_names = {"aszaly.json", "aszaly-oras.json", "aszaly-hist.json",
                  "history.json", "europe.json", "data.json", "engineer.json",
                  "countries.json", "frequency.json"}
    def record_request(request):
        if request.url.startswith(base+"/"):
            path = urlsplit(request.url).path
            if path.rsplit("/", 1)[-1] in live_names:
                live_data_requests.append(path)
    page.on("request", record_request)
    # Only local fixture requests: intentional blocking of external resources
    # is not an application 404. Keep paths, not full URLs/query parameters.
    def http_response(response):
        if response.url.startswith(base+"/") and response.status >= 400:
            http_errors.append({"path": urlsplit(response.url).path, "status": response.status,
                                "resource_type": response.request.resource_type})
    def request_failure(request):
        if request.url.startswith(base+"/"):
            failed_requests.append({"path": urlsplit(request.url).path, "failure": request.failure,
                                    "resource_type": request.resource_type})
    page.on("response", http_response)
    page.on("requestfailed", request_failure)
    page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base+"/") else r.abort())
    page.goto(base + "/" + name + ".html?demo&lang=" + args.lang, wait_until="networkidle")
    SECTIONS = page.locator("main > section.spa-sec[id]").evaluate_all("els => els.map(e => e.id)")
    assert SECTIONS, name
    if args.theme and page.locator("html").get_attribute("data-theme") != args.theme:
        page.locator("#themeBtn").dispatch_event("click")      # keskeny telefonon a kapcsoló a menü alján van: a helyét a test_menu_browser.py nézi
    # A.8: egy modul stílusa (pl. :root{--imp,--exp}) nem írhatja át az oldal globális tokenjeit. A tokeneket a modulok
    # betöltése előtt és után is leolvassuk; a Határok modul korábban a Piac betöltése után az egész oldalon átszínezte az
    # import/export színt (a normál frekvenciaállapot is piros lett).
    GLOBAL_TOKENS = ["--imp", "--exp", "--brass", "--link", "--ink", "--ink2", "--surface", "--grid", "--muted", "--c1", "--c2", "--c3", "--c4"]
    read_tokens = "names => Object.fromEntries(names.map(n => [n, getComputedStyle(document.documentElement).getPropertyValue(n).trim()]))"
    tokens_before = page.evaluate(read_tokens, GLOBAL_TOKENS)
    # Open only visible disclosure content; then explicitly ensure every section.
    page.evaluate("() => document.querySelectorAll('details').forEach(d => d.open = true)")
    for sec in SECTIONS:
        page.evaluate("id => GFSpa.ensure(id)", sec)
    # A modulok saját jelzését (aria-busy) figyeljük, nem a betöltési ígéretet várjuk ki: a Chromium 151 mérőcsatornája szemétgyűjtéskor
    # eldobhatja a függő ígéretet („Resulting promise was garbage collected”), miközben a modul rendben betöltődik.
    def loaded():
        page.wait_for_function("() => [...document.querySelectorAll('.mod[data-src]')].every(m => !m.__mounted || !m.hasAttribute('aria-busy'))", timeout=30000)
        return page.locator(".mod[data-src]").count()
    # A betöltött modul is betölthet beágyazott modult és lenyitható részt: addig ismételjük, amíg új már nem jön (lassú gépen egy kör kevés).
    seen, now = -1, loaded()
    while now != seen:
        page.evaluate("() => document.querySelectorAll('details').forEach(d => d.open = true)")
        for sec in SECTIONS:
            page.evaluate("id => GFSpa.ensure(id)", sec)
        seen, now = now, loaded()
    for sec in SECTIONS:
        page.locator("main > section.spa-sec#"+sec).evaluate("e => e.scrollIntoView({block:'start',behavior:'instant'})")
    page.wait_for_timeout(6500)  # includes the existing deferred card-navigation refresh
    for sec, ready in (("europa", "#europa #mapChart"), ("forgotomeg", "#forgotomeg #chE svg")):
        if sec in SECTIONS: page.wait_for_selector(ready, state="attached")
    page.evaluate("lang => GFI18n.set(lang)", args.lang)
    page.wait_for_timeout(800)
    # A nyelvi esemény után a modulok újrarajzolnak, a fordító pedig a következő képkockában dolgozza fel az új csomópontokat.
    # Egy fix várakozás lassú gépen kevés lehet (a mérés ilyenkor még magyar feliratot látott), ezért addig várunk,
    # amíg a lap 700 ms-ig már nem változik (legfeljebb 12 s).
    page.evaluate("""() => new Promise(done => {
      let timer = 0; const t0 = performance.now();
      const finish = () => { observer.disconnect(); done(); };
      const arm = () => { clearTimeout(timer); timer = setTimeout(finish, performance.now() - t0 > 12000 ? 0 : 700); };
      const observer = new MutationObserver(arm);
      observer.observe(document.body, {subtree:true, childList:true, characterData:true, attributes:true});
      arm();
    })""")
    # Reveal secondary navigation, including at the narrow viewport.
    page.evaluate("() => { const m=document.querySelector('.menu-toggle'); if(m && m.getClientRects().length && m.getAttribute('aria-expanded')==='false') m.click(); document.querySelectorAll('.nav-more details, .now-extra').forEach(d=>d.open=true); }")
    lang = page.evaluate("GFI18n.language")
    records = page.evaluate(JS)
    installed_type_labels = page.locator('#eromuvek .mod[data-src="modul-eromuvek.html"] #instTbl tbody td:first-child').all_text_contents()
    # A.7: mondatok és feliratok, amelyek az angol nézetben korábban (az audit szerint) magyarul maradtak: az Aszály
    # összetett dinamikus mondatai, a keskeny nézet térképjelzése és tengelyfeliratai, valamint a PNG-mentés gomb.
    hungarian_leftovers = [(r["module"], r["kind"], r["text"][:90]) for r in records
                           if args.lang == "en" and r["text"].startswith((
                               "Lefedettség (napok", "Időszak: ", "A 25 és 0 °C", "Forrás: DEMO", "Source: DEMO – szintetikus",
                               "↔ A térkép szélesebb", "Nedvesség (V/V", "Hőmérséklet (°C)", "Mentés képként"))]
    tokens_after = page.evaluate(read_tokens, GLOBAL_TOKENS)
    token_leaks = {n: [tokens_before[n], tokens_after[n]] for n in GLOBAL_TOKENS if tokens_before[n] != tokens_after[n]}
    coverage = page.evaluate("""ids=>Object.fromEntries(ids.map(id=>{const el=document.querySelector("main > section.spa-sec#"+id);return [id,{exists:!!el,modules:[...(el?.querySelectorAll('.mod[data-src]')||[])].map(m=>({src:m.dataset.src,mounted:!!m.__mounted,busy:m.hasAttribute('aria-busy')}))}]}))""", SECTIONS)
    overflow = page.evaluate("document.documentElement.scrollWidth > innerWidth+1")
    # E.1: asztali szélességen (a mobil menü 1100 px-ig tart; a sáv 1280 px-től éri el a teljes 1280 px-t) a fejezetek menüje
    # egy sorban van. A sor kiderül a menüpontok felső koordinátájából; keskeny nézetben a mobil menü nem ez a sor.
    nav_rows = page.evaluate("""() => { const ul=document.querySelector('header.site nav.mainnav ul');
      if(!ul || !ul.getClientRects().length) return null;
      const a=[...ul.querySelectorAll(':scope > li > a')].filter(x=>x.getClientRects().length);
      return {links:a.length, rows:new Set(a.map(x=>Math.round(x.getBoundingClientRect().top))).size}; }""")
    # E.3: a kisebb laptopok sávja (1101–1279 px) is egy sor: a teljes menü, vagy ha a betűtípussal nem fér ki, a tömör fejléc a Menü gombbal (E55); asztali futásban átméretezve mérjük, majd visszaállítjuk.
    nav_narrow = {}
    if args.width >= 1280:
        for w in (1101, 1180):
            page.set_viewport_size({"width":w,"height":900}); page.wait_for_timeout(500)
            nav_narrow[w] = page.evaluate("""() => { const h=document.querySelector('header.site');
              const a=[...h.querySelectorAll('nav.mainnav > ul > li > a')].filter(x=>x.getClientRects().length);
              return {links:a.length, rows:new Set(a.map(x=>Math.round(x.getBoundingClientRect().top))).size,
                      fit:h.getAttribute('data-nav-fit'), compact:document.documentElement.classList.contains('gf-compact') && h.querySelector('.menu-toggle').getClientRects().length > 0 && h.offsetHeight < 80, overflow:document.documentElement.scrollWidth > innerWidth+1}; }""")
        page.set_viewport_size({"width":args.width,"height":900}); page.wait_for_timeout(500)
    if args.screenshots:
        page.evaluate("""() => { document.querySelectorAll('.nav-more details').forEach(d=>d.open=false);
          const m=document.querySelector('.menu-toggle'); if(m && m.getClientRects().length && m.getAttribute('aria-expanded')==='true') m.click(); }""")
        args.screenshots.mkdir(parents=True,exist_ok=True)
        for sec in SECTIONS:
            page.locator("main > section.spa-sec#"+sec).evaluate("e => e.scrollIntoView({block:'start',behavior:'instant'})")
            page.screenshot(path=args.screenshots/f"{args.lang}-{args.width}-{args.theme or 'default'}-{name}-{sec}.png",animations="disabled")
        # Capture the actual newly translated modules, not just section tops.
        for module, target in [("europa.html", "#mapChart"), ("hatarok.html", "#netChart"),
                               ("aszaly.html", "#soilChart")]:
            chart = page.locator(f'.mod[data-src="{module}"] {target}')
            if chart.count() == 1 and chart.is_visible():
                chart.evaluate("e => e.scrollIntoView({block:'center',behavior:'instant'})")
                page.screenshot(path=args.screenshots/f"{args.lang}-{args.width}-{args.theme or 'default'}-{module[:-5]}-chart.png",animations="disabled")
    page.close()
    hits = [h for h in records if h["accent"]]
    return {"page":name, "sections":SECTIONS, "lang":lang, "width":args.width, "theme":args.theme, "errors":errs,
              "console_errors":console_errors, "http_errors":http_errors,
              "failed_requests":failed_requests, "live_data_requests":live_data_requests,
              "installed_type_labels":installed_type_labels,
              "hungarian_leftovers":hungarian_leftovers,
              "token_leaks":token_leaks,
              "overflow":overflow, "nav_rows":nav_rows, "nav_narrow":nav_narrow, "coverage":coverage,
              "hits":hits, "records":records}


def audit(browser, args):
    parts = []
    for name in PAGES:
        start = time.monotonic()
        try:
            parts.append(audit_page(browser, args, name))
        except Exception as e:
            line = [f.lineno for f in traceback.extract_tb(e.__traceback__) if f.name == "audit_page"][-1:]
            raise RuntimeError("%s (%s, %d px, %s. sor, %.1f s): %s" % (name, args.lang, args.width, line, time.monotonic() - start, e)) from e
    SECTIONS = [s for part in parts for s in part["sections"]]
    records = [r for part in parts for r in part["records"]]
    expected_types = {
        "en": ["Solar", "Fossil gas", "Nuclear", "Fossil brown coal/lignite", "Wind onshore", "Hydro Run-of-River"],
        "hu": ["Napenergia", "Fosszilis földgáz", "Atomenergia", "Fosszilis barnaszén/lignit", "Szárazföldi szélenergia", "Átfolyásos vízenergia"],
    }
    # A.6: translated content must actually be rendered, not just exist in
    # the dictionary. Use stable label text and variable map/summary values.
    module_expectations = {
        "hu": [
            ("europa.html", "text", "Day-ahead árak Európában"),
            ("europa.html", "aria-label", "Egyesült Királyság:"),
            ("hatarok.html", "text", "Nettó, MW"),
            ("aszaly.html", "text", "Talajnedvesség 10 cm (V/V %) – mért"),
        ],
        "en": [
            ("europa.html", "text", "Day-ahead prices in Europe"),
            ("europa.html", "aria-label", "United Kingdom:"),
            ("europa.html", "aria-label", "Solar share: last value"),
            ("hatarok.html", "text", "Net, MW"),
            ("aszaly.html", "text", "Soil moisture 10 cm (V/V %) – measured"),
        ],
    }
    missing_module_labels = [
        (module, kind, expected) for module, kind, expected in module_expectations[args.lang]
        if not any(r["module"] == module and r["kind"] == kind
                   and (r["text"] == expected if kind == "text" else expected in r["text"])
                   for r in records)
    ]
    result = {"lang":args.lang, "width":args.width, "theme":args.theme, "missing_module_labels":missing_module_labels, "pages":parts}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result,ensure_ascii=False,indent=1),encoding="utf-8")
    assert MUST_HAVE <= set(SECTIONS), ("a former chapter is not on any page", MUST_HAVE - set(SECTIONS))
    for part in parts:
        name, hits = part["page"], part["hits"]
        print(name,"lang",part["lang"],"hits",len(hits),"unique",len({(h["sec"],h["kind"],h["text"]) for h in hits}),"pageerrors",len(part["errors"]),"overflow",part["overflow"],flush=True)
        for sec in ["navigation",*part["sections"]]:
            print(" ",sec,"records",sum(r["sec"]==sec for r in part["records"]),"accent candidates",sum(r["sec"]==sec for r in hits),flush=True)
        if part["http_errors"] or part["failed_requests"]:
            print("local HTTP errors", json.dumps(part["http_errors"], ensure_ascii=False),
                  "local failed requests", json.dumps(part["failed_requests"], ensure_ascii=False), flush=True)
    for part in parts:
        name = part["page"]
        assert part["lang"]==args.lang and not part["errors"] and not part["overflow"], (name,part["lang"],part["errors"],part["overflow"])
        assert not part["live_data_requests"], (name, "DEMO requested live snapshot paths", part["live_data_requests"])
        assert not part["hungarian_leftovers"], (name, "A.7 Hungarian sentence left in the English view", part["hungarian_leftovers"])
        assert not part["token_leaks"], (name, "A.8 a module changed a global colour token", part["token_leaks"])
        nav_rows = part["nav_rows"]
        assert not (args.width >= 1280 and (not nav_rows or nav_rows["links"] != 7 or nav_rows["rows"] != 1)), (name, "E.1 the main menu wraps to several rows", args.width, nav_rows)
        assert all((v["links"] == 7 and v["rows"] == 1 or v["links"] == 0 and v["compact"]) and not v["overflow"] for v in part["nav_narrow"].values()), (name, "E.3 the main menu wraps between 1101 and 1279 px", part["nav_narrow"])
        assert all(v["exists"] and all(m["mounted"] and not m["busy"] for m in v["modules"]) for v in part["coverage"].values()), (name, part["coverage"])
    assert not missing_module_labels, ("A.6 module label missing", missing_module_labels)
    installed = next(part["installed_type_labels"] for part in parts if part["page"] == "magyar-eromuvek")
    assert installed == expected_types[args.lang], (args.lang, installed)

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("base")
    p.add_argument("output",type=Path)
    p.add_argument("width",type=int,nargs="?",default=1440)
    p.add_argument("--lang",choices=("hu","en"),default="en")
    p.add_argument("--theme",choices=("dark","light"))
    p.add_argument("--screenshots",type=Path)
    with sync_playwright() as pw:
        browser=pw.chromium.launch()
        try:
            audit(browser,p.parse_args())
        except Exception as e:                                              # a bukás oka a futás összegzésében is olvasható, a napló nélkül
            if os.environ.get("GITHUB_ACTIONS"): print("::error::lang_audit: " + str(e)[:1500].replace("%", "%25").replace("\n", "%0A"), flush=True)
            raise
        browser.close()

