/* Real language-button handler in an isolated DOM/storage/history harness. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../assets/gfi18n.js"), "utf8");

function boot({ query = "", saved = null, denyRead = false, denyWrite = false }) {
  const handlers = {}, events = [];
  const button = {
    addEventListener(type, fn) { handlers[type] = fn; },
    setAttribute(k, v) { this[k] = v; }
  };
  const location = {href: "https://example.test/?demo&zone=HU&ser=bio" + query + "#adattar"};
  const state = { retained: true };
  const window = {};
  const document = {
    readyState: "complete", documentElement: {}, body: null,
    getElementById(id) { return id === "gfLangBtn" ? button : null; },
    dispatchEvent(e) { events.push([e.type, e.detail.lang, window.GFI18n.language, e.detail.previousLang]); }
  };
  const localStorage = {
    getItem() { if (denyRead) throw Error("storage read blocked"); return saved; },
    setItem(k, v) { if (denyWrite) throw Error("storage write blocked"); saved = v; }
  };
  const history = {
    state, replaceState(s, _, url) {
      assert.equal(s, state, "history state must survive");
      location.href = String(url);
    }
  };
  vm.runInNewContext(source, {
    window, document, location, URL, history, localStorage,
    MutationObserver: class { observe() {} },
    CustomEvent: class { constructor(type, options) { this.type = type; this.detail = options.detail; } }
  });
  const lang = () => window.GFI18n.language;
  function verify(expected) {
    assert.equal(lang(), expected);
    assert.equal(document.documentElement.lang, expected);
    assert.equal(button.textContent, expected === "en" ? "HU" : "EN");
    assert.equal(button["aria-label"], expected === "en" ? "HU – Váltás magyar nyelvre" : "EN – Switch to English");   // a látható felirat a hangos név része
  }
  function click(expected) {
    const previous = lang();
    handlers.click();
    verify(expected);
    assert.deepEqual(events.at(-2), ["gf-language-before", expected, previous, previous]);
    const u = new URL(location.href);
    assert.equal(u.searchParams.get("lang"), expected);
    assert.equal(u.searchParams.get("zone"), "HU");
    assert.equal(u.searchParams.get("ser"), "bio");
    assert.ok(u.searchParams.has("demo"));
    assert.equal(u.hash, "#adattar");
    assert.equal(events.at(-1)[0], "gf-language");
    assert.equal(events.at(-1)[1], expected);
  }
  return { verify, click, saved: () => saved };
}
for (const opts of [{}, {denyRead: true}, {denyWrite: true}, {denyRead: true, denyWrite: true}]) {
  const en = boot({query: "&lang=en", saved: "hu", ...opts});
  en.verify("en"); en.click("hu"); en.click("en");
  const hu = boot({query: "&lang=hu", saved: "en", ...opts});
  hu.verify("hu"); hu.click("en"); hu.click("hu");
  if (!opts.denyWrite) assert.equal(hu.saved(), "hu");
}
boot({saved:"en"}).verify("en");
boot({saved:"en", query:"&lang=xx"}).verify("en");
boot({saved:"en", denyRead:true}).verify("hu");
boot({}).verify("hu");
console.log("OK · language button, URL priority, independent storage failures, query/hash/history retained");

