#!/usr/bin/env node
/* GridFlow v3 – böngészős előnézeti ellenőrzés (helyben futtatható).

   Használat:
     node tests/preview_audit.js --base http://127.0.0.1:8765/ [--out audit-out] [--demo] [--prices MODE]
                                 [--sizes 1440,390,320] [--themes dark,light]

   MODE (csak a magyar másnapi ár tesztelésére; az adatfájl válaszát módosítja a böngészőben, a lemezen nem):
     full | partial | tomorrow | none | nohu | nosource
   MODE nélkül az éles/valós adatot ellenőrzi: az „olcsó órák” panel állapotát a kiszolgált adatcsomag alapján kell megjeleníteni.

   Amit minden méret/téma párra ment (az --out könyvtárba), sikertől függetlenül:
     console-<szélesség>-<téma>.log   a böngésző konzolja (típus, szöveg, hely), oldalhibák, sikertelen és 4xx/5xx kérések
     gridflow-<szélesség>-<téma>.png  teljes oldali képernyőkép
   Hibánál továbbá: FAIL-<szélesség>-<téma>.png (a hiba pillanatában), FAIL-<szélesség>-<téma>.html (az árpanel és az oldalállapot).
   audit-summary.json: minden pár eredménye. A folyamat a végén nem nulla kóddal lép ki, ha bármelyik pár hibás
   (a többi párt is lefuttatja, hogy egyetlen futásból minden hiba látszódjon). */
"use strict";
const fs = require("fs");
const path = require("path");
let chromium;
try { ({ chromium } = require("playwright")); } catch (e) { ({ chromium } = require("/opt/npm-tools/node_modules/playwright")); }

function arg(name, def) { const i = process.argv.indexOf("--" + name); return i < 0 ? def : (process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[i + 1] : true); }
const base = String(arg("base", "http://127.0.0.1:8765/"));
const out = path.resolve(String(arg("out", "audit-out")));
const demo = arg("demo", false) === true;
const mode = arg("prices", null);
const sizes = String(arg("sizes", "1440,390,320")).split(",").map(Number);
const themes = String(arg("themes", "dark,light")).split(",");
const url = base + (demo ? (base.includes("?") ? "&demo" : "?demo") : "");
const EXPECT = { full: "full", partial: "partial", tomorrow: "tomorrow", none: "none", nohu: "none", nosource: "nosource" };
if (mode && !EXPECT[mode]) { console.error("Ismeretlen --prices mód: " + mode); process.exit(2); }
fs.mkdirSync(out, { recursive: true });

const fmtDay = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Budapest" });
const localDay = ms => fmtDay.format(new Date(ms));

/* A magyar másnapi ár módosítása (csak a böngészőnek adott válaszban). A „ma” és a „holnap” az oldal saját óráját követi:
   demóban az adatcsomag generálási ideje, valós adatnál a pillanatnyi idő. */
function mutatePrices(json, how) {
  const D = JSON.parse(json);
  if (how === "full") return JSON.stringify(D);
  if (how === "nosource") { delete D.prices; return JSON.stringify(D); }
  const P = D.prices; if (!P || !P.zones) return JSON.stringify(D);
  const nowMs = D.demo ? Date.parse(D.generated_utc) : Date.now();
  const today = localDay(nowMs), tomorrow = localDay(Date.parse(today + "T12:00:00Z") + 864e5);
  if (how === "nohu") { delete P.zones.HU; return JSON.stringify(D); }
  const hu = P.zones.HU;
  P.ts.forEach((t, i) => {
    const d = localDay(Date.parse(t)), h = new Date(t).getUTCHours();
    if (how === "partial" && d === today && h === 11) hu[i] = null;        // egy teljes óra (négy negyedóra) hiányzik
    if ((how === "tomorrow" || how === "none") && d === today) hu[i] = null;
    if (how === "none" && d === tomorrow) hu[i] = null;
  });
  return JSON.stringify(D);
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  const summary = [];
  let failed = 0;
  try {
    for (const width of sizes) for (const theme of themes) {
      const tag = width + "-" + theme;
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      const log = [], errors = [];
      page.on("console", m => { const l = m.location(); log.push({ kind: "console." + m.type(), text: m.text(), at: l && l.url ? l.url + ":" + l.lineNumber : "" }); });
      page.on("pageerror", e => { errors.push(e.message); log.push({ kind: "pageerror", text: e.stack || e.message }); });
      page.on("requestfailed", r => log.push({ kind: "requestfailed", text: r.method() + " " + r.url() + " – " + ((r.failure() || {}).errorText || "") }));
      page.on("response", r => { if (r.status() >= 400) log.push({ kind: "http." + r.status(), text: r.request().method() + " " + r.url() }); });
      await page.addInitScript(t => localStorage.setItem("gf-theme", t), theme);
      if (mode) await page.route(/\/(demo-)?data\.json(\?.*)?$/, async route => {
        const res = await route.fetch(); const body = await res.text();
        await route.fulfill({ response: res, body: mutatePrices(body, mode) });
      });
      const step = { size: width, theme, ok: true, state: null, error: null };
      try {
        await page.goto(url, { waitUntil: "domcontentloaded" });
        await page.locator(".now-extra > summary").click({ timeout: 60000 });
        await page.locator("#nowDayPower svg").first().waitFor({ timeout: 60000 });

        /* „Mikor olcsó a villamos energia?”: a panelnek mindig meg kell jelennie (adatcsomag mellett), az állapotát az oldal
           data-pc-state attribútuma mondja meg; a rács csak akkor várható, ha van magyar ár. Hiányzó ár: kimondott üzenet, nem nulla. */
        if (await page.locator("#nowTPrice").count()) await page.locator("#nowTPrice").click();   // E11: saját fülön van
        const panel = page.locator("#nowPriceClock");
        await panel.waitFor({ state: "visible", timeout: 60000 });
        const state = await panel.getAttribute("data-pc-state");
        step.state = state;
        const expected = mode ? EXPECT[mode] : await page.evaluate(async demoFlag => {
          const D = await fetch((demoFlag ? "demo-data.json" : "data.json") + "?audit=" + Date.now()).then(r => r.json());
          const now = D.demo ? Date.parse(D.generated_utc) : Date.now();
          return window.GFPulse && window.GFDay ? window.GFPulse.priceState(D, now, window.GFDay.localDate, window.GFDay.hourlyPrice).state : "nosource";
        }, demo);
        if (state !== expected) throw Error("Price clock state mismatch: page says '" + state + "', data says '" + expected + "'");
        const grids = await page.locator("#nowPriceClock .pc-grid").count();
        const notes = (await page.locator("#nowPriceClock .pc-nd").allTextContents()).join(" | ");
        if (state === "full" || state === "partial") {
          if (grids < 1) throw Error("State '" + state + "' but no .pc-grid is rendered");
          await page.locator("#nowPriceClock .pc-grid").first().waitFor({ state: "visible", timeout: 60000 });
        } else if (state === "tomorrow") {
          if (grids !== 1) throw Error("State 'tomorrow' expects exactly one .pc-grid, got " + grids);
        } else if (grids !== 0) throw Error("State '" + state + "' must not render a .pc-grid");
        if (state === "partial" && !(await page.locator("#nowPriceClock .pc-grid li.pc-nd").count())) throw Error("Partial day shows no empty hour");
        if (state === "none" && !/nincs közzétett magyar másnapi ár|No Hungarian day-ahead price/.test(notes)) throw Error("State 'none' shows no explanation: " + notes);
        if (state === "nosource" && !/nincs másnapi ársor|no day-ahead price series/.test(notes)) throw Error("State 'nosource' shows no explanation: " + notes);
        if (state !== "full") console.log("::warning::Árállapot (" + tag + "): " + state + (notes ? " – " + notes.slice(0, 160) : ""));
        // A hiány sehol nem lehet nulla ár.
        if (state === "none" || state === "nosource") {
          const zeros = await page.locator("#nowPriceClock .pc-v").evaluateAll(els => els.filter(e => /^0$/.test(e.textContent.trim())).length);
          if (zeros) throw Error("Missing price shown as 0");
        }

        if (await page.locator("#nowTMap").count()) await page.locator("#nowTMap").click();
        await page.locator("#nowMapBox .network-modes").waitFor({ timeout: 60000 });
        if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 2)) throw Error("Horizontal page overflow");
        for (const id of ["nowMap", "nowDetail", "nowMix", "nowDayPrice", "nowRelations", "nowWatch", "nowPulse", "nowPriceClock"]) {
          if (await page.locator(".now #" + id).count() !== 1) throw Error("Missing or duplicated dashboard element: " + id);
        }
        await page.locator(".now-detail summary").click();
        if (!await page.locator("#nowDetail").isVisible()) throw Error("Details did not open");
        await page.locator(".now-more summary").click();
        if (!await page.locator("#nowMix").isVisible()) throw Error("Technology details did not open");
        if (await page.locator("html").getAttribute("data-theme") !== theme) throw Error("Theme mismatch: " + theme);
        const select = page.locator("#nowDaySelect");
        const original = await select.inputValue();
        if (await select.locator("option").count() > 1) {
          await select.selectOption({ index: (await select.locator("option").first().getAttribute("value")) === original ? 1 : 0 });
          await page.locator("#nowDayPower svg").first().waitFor();
          await select.selectOption(original);
          if (await select.inputValue() !== original) throw Error("Day restoration failed");
        }
        await page.locator(".now-detail summary").click();
        await page.locator(".now-more summary").click();
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.screenshot({ path: path.join(out, "gridflow-" + tag + ".png"), fullPage: true, animations: "disabled" });
        if (errors.length) throw Error(errors.join("\n"));
      } catch (e) {
        step.ok = false; step.error = String(e && e.message || e).split("\n")[0].slice(0, 400); failed++;
        console.error("HIBA (" + tag + "): " + step.error);
        log.push({ kind: "audit.failure", text: String(e && e.stack || e) });
        try { await page.screenshot({ path: path.join(out, "FAIL-" + tag + ".png"), fullPage: true, animations: "disabled", timeout: 20000 }); } catch (_) { /* a képernyőkép nem akadályozhatja a naplózást */ }
        try {
          const dump = await page.evaluate(() => ({ url: location.href, theme: document.documentElement.getAttribute("data-theme"),
            priceClock: (document.getElementById("nowPriceClock") || {}).outerHTML || "(nincs #nowPriceClock)",
            nowExists: !!document.querySelector(".now"), scrollWidth: document.documentElement.scrollWidth, innerWidth: innerWidth }));
          fs.writeFileSync(path.join(out, "FAIL-" + tag + ".html"), "<!-- " + JSON.stringify({ url: dump.url, theme: dump.theme, nowExists: dump.nowExists, scrollWidth: dump.scrollWidth, innerWidth: dump.innerWidth }) + " -->\n" + dump.priceClock + "\n");
        } catch (_) { /* az oldal nem érhető el */ }
      }
      fs.writeFileSync(path.join(out, "console-" + tag + ".log"), log.map(l => JSON.stringify(l)).join("\n") + (log.length ? "\n" : ""));
      step.consoleErrors = log.filter(l => /^(pageerror|console\.error|requestfailed|http\.)/.test(l.kind)).length;
      summary.push(step);
      await page.close();
    }
  } finally {
    fs.writeFileSync(path.join(out, "audit-summary.json"), JSON.stringify({ url, mode: mode || "live", failed, steps: summary }, null, 1));
    await browser.close();
  }
  summary.forEach(s => console.log((s.ok ? "OK   " : "HIBA ") + s.size + " " + s.theme + " | ár-állapot: " + s.state + " | konzolhibák/sikertelen kérések: " + s.consoleErrors + (s.ok ? "" : " | " + s.error)));
  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, "### Böngészős ellenőrzés (" + (mode || "valós adat") + ")\n\n| méret | téma | ár-állapot | eredmény |\n|---|---|---|---|\n" +
      summary.map(s => "| " + s.size + " | " + s.theme + " | " + s.state + " | " + (s.ok ? "OK" : "HIBA: " + s.error) + " |").join("\n") + "\n");
  }
  process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
