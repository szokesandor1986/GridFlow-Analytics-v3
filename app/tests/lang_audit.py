"""Offline HU/EN inventory of the SPA, including opened lazy sections.

Accent matches are candidates, not an automatic proof of translation quality.
All visible text/attributes are also retained for reviewing unaccented phrases.
"""
import argparse
import json
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

SECTIONS = ["most", "eromuvek", "piac", "halozat", "elemzesek", "adattar", "idojaras", "gaz", "modszertan"]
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

def audit(browser, args):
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
    page.goto(base + "/index.html?demo&lang=" + args.lang, wait_until="networkidle")
    if args.theme and page.locator("html").get_attribute("data-theme") != args.theme:
        page.locator("#themeBtn").click()
    # A.8: egy modul stílusa (pl. :root{--imp,--exp}) nem írhatja át az oldal globális tokenjeit. A tokeneket a modulok
    # betöltése előtt és után is leolvassuk; a Határok modul korábban a Piac betöltése után az egész oldalon átszínezte az
    # import/export színt (a normál frekvenciaállapot is piros lett).
    GLOBAL_TOKENS = ["--imp", "--exp", "--brass", "--link", "--ink", "--ink2", "--surface", "--grid", "--muted", "--c1", "--c2", "--c3", "--c4"]
    read_tokens = "names => Object.fromEntries(names.map(n => [n, getComputedStyle(document.documentElement).getPropertyValue(n).trim()]))"
    tokens_before = page.evaluate(read_tokens, GLOBAL_TOKENS)
    # Open only visible disclosure content; then explicitly ensure every section.
    page.evaluate("() => document.querySelectorAll('details').forEach(d => d.open = true)")
    # 10/K.3: az Európa a Piac fejezet külön füle; a rejtett fül az első megnyitáskor tölt, ezért egyszer megnyitjuk, majd visszaváltunk
    page.evaluate("() => { document.getElementById('tabPiacEu').click(); }")
    page.wait_for_function("() => document.querySelector('#piacEu #mapChart') !== null", timeout=30000)
    page.evaluate("() => { document.getElementById('tabPiacHu').click(); }")
    for sec in SECTIONS:
        page.evaluate("id => GFSpa.ensure(id)", sec)
    page.evaluate("() => Promise.all(document.querySelectorAll('.mod[data-src]') ? [...document.querySelectorAll('.mod[data-src]')].map(m=>m.__mounted) : [])")
    # Newly mounted modules can themselves contain disclosures.
    page.evaluate("() => document.querySelectorAll('details').forEach(d => d.open = true)")
    for sec in SECTIONS:
        page.evaluate("id => GFSpa.ensure(id)", sec)
        page.locator("main > section.spa-sec#"+sec).evaluate("e => e.scrollIntoView({block:'start',behavior:'instant'})")
    page.wait_for_timeout(6500)  # includes the existing deferred card-navigation refresh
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
    # 10/K.3: az Európa fül tartalma csak a fül megnyitása után látható; ezt is auditáljuk (csak a fül saját rekordjait fűzzük hozzá)
    page.evaluate("() => document.getElementById('tabPiacEu').click()")
    page.wait_for_timeout(1500)
    records += [r for r in page.evaluate(JS) if r["module"] == "europa.html"]
    page.evaluate("() => document.getElementById('tabPiacHu').click()")
    installed_type_labels = page.locator('#eromuvek .mod[data-src="eromuvek.html"] #instTbl tbody td:first-child').all_text_contents()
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
      const a=[...ul.querySelectorAll('a')].filter(x=>x.getClientRects().length);
      return {links:a.length, rows:new Set(a.map(x=>Math.round(x.getBoundingClientRect().top))).size}; }""")
    # E.3: a kisebb laptopok sávja (1101–1279 px) is egy sor; asztali futásban átméretezve mérjük, majd visszaállítjuk.
    nav_narrow = {}
    if args.width >= 1280:
        for w in (1101, 1180):
            page.set_viewport_size({"width":w,"height":900}); page.wait_for_timeout(500)
            nav_narrow[w] = page.evaluate("""() => { const h=document.querySelector('header.site');
              const a=[...h.querySelectorAll('nav.mainnav ul a')].filter(x=>x.getClientRects().length);
              return {links:a.length, rows:new Set(a.map(x=>Math.round(x.getBoundingClientRect().top))).size,
                      fit:h.getAttribute('data-nav-fit'), overflow:document.documentElement.scrollWidth > innerWidth+1}; }""")
        page.set_viewport_size({"width":args.width,"height":900}); page.wait_for_timeout(500)
    if args.screenshots:
        page.evaluate("""() => { document.querySelectorAll('.nav-more details').forEach(d=>d.open=false);
          const m=document.querySelector('.menu-toggle'); if(m && m.getClientRects().length && m.getAttribute('aria-expanded')==='true') m.click(); }""")
        args.screenshots.mkdir(parents=True,exist_ok=True)
        for sec in SECTIONS:
            page.locator("main > section.spa-sec#"+sec).evaluate("e => e.scrollIntoView({block:'start',behavior:'instant'})")
            page.screenshot(path=args.screenshots/f"{args.lang}-{args.width}-{args.theme or 'default'}-{sec}.png",animations="disabled")
        # Capture the actual newly translated modules, not just section tops.
        for module, target in [("europa.html", "#mapChart"), ("hatarok.html", "#netChart"),
                               ("aszaly.html", "#soilChart")]:
            chart = page.locator(f'.mod[data-src="{module}"] {target}')
            if chart.count() == 1 and chart.is_visible():
                chart.evaluate("e => e.scrollIntoView({block:'center',behavior:'instant'})")
                page.screenshot(path=args.screenshots/f"{args.lang}-{args.width}-{args.theme or 'default'}-{module[:-5]}-chart.png",animations="disabled")
    page.close()
    hits = [h for h in records if h["accent"]]
    result = {"lang":lang, "width":args.width, "theme":args.theme, "errors":errs,
              "console_errors":console_errors, "http_errors":http_errors,
              "failed_requests":failed_requests, "live_data_requests":live_data_requests,
              "installed_type_labels":installed_type_labels,
              "missing_module_labels":missing_module_labels,
              "hungarian_leftovers":hungarian_leftovers,
              "token_leaks":token_leaks,
              "overflow":overflow, "nav_rows":nav_rows, "nav_narrow":nav_narrow, "coverage":coverage,
              "hits":hits, "records":records}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result,ensure_ascii=False,indent=1),encoding="utf-8")
    print("lang",lang,"hits",len(hits),"unique",len({(h["sec"],h["kind"],h["text"]) for h in hits}),"pageerrors",len(errs),"overflow",overflow,flush=True)
    for sec in ["navigation",*SECTIONS]:
        print(sec,"records",sum(r["sec"]==sec for r in records),"accent candidates",sum(r["sec"]==sec for r in hits),flush=True)
    if http_errors or failed_requests:
        print("local HTTP errors", json.dumps(http_errors, ensure_ascii=False),
              "local failed requests", json.dumps(failed_requests, ensure_ascii=False), flush=True)
    assert lang==args.lang and not errs and not overflow, (lang,errs,overflow)
    assert not live_data_requests, ("DEMO requested live snapshot paths", live_data_requests)
    assert not missing_module_labels, ("A.6 module label missing", missing_module_labels)
    assert not hungarian_leftovers, ("A.7 Hungarian sentence left in the English view", hungarian_leftovers)
    assert not token_leaks, ("A.8 a module changed a global colour token", token_leaks)
    assert not (args.width >= 1280 and nav_rows and nav_rows["rows"] != 1), ("E.1 the main menu wraps to several rows", args.width, nav_rows)
    assert all(v["links"] == 9 and v["rows"] == 1 and not v["overflow"] for v in nav_narrow.values()), ("E.3 the main menu wraps between 1101 and 1279 px", nav_narrow)
    assert installed_type_labels == expected_types[args.lang], (args.lang, installed_type_labels)
    assert all(v["exists"] and all(m["mounted"] and not m["busy"] for m in v["modules"]) for v in coverage.values()),coverage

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
        audit(browser,p.parse_args())
        browser.close()

