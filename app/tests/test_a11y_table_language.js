/* GF.a11y common table controls are bilingual without the generic DOM observer. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const source = fs.readFileSync(process.argv[2] || path.join(__dirname, "../assets/gf.js"), "utf8");

const handlers = {}, tables = [];
function element(tag) {
  return {
    tag, children: [], attrs: {}, open: false, textContent: "", innerHTML: "",
    get firstChild() { return this.children[0]; },
    appendChild(n) { this.children.push(n); n.parentNode = this; },
    setAttribute(k,v) { this.attrs[k] = v; },
    getAttribute(k) { return this.attrs[k] ?? null; },
    removeAttribute(k) { delete this.attrs[k]; },
    hasAttribute(k) { return Object.hasOwn(this.attrs,k); },
    addEventListener(name,fn) { this["on"+name]=fn; },
    querySelector(sel) { return sel === ".tscroll" ? this.children.find(x => x.className === "tscroll") : null; },
    closest() { return null; }
  };
}
const document = {
  readyState:"loading", documentElement:element("html"), createElement:element,
  addEventListener(type,fn) { (handlers[type] ||= []).push(fn); },
  querySelectorAll(sel) { assert.equal(sel,"details.tview"); return tables; }
};
let language = "en";
const GFI18n = {
  get language() { return language; },
  locale: () => language === "en" ? "en-GB" : "hu-HU",
  t: s => language === "en" ? ({"Termelés":"Generation","Idő":"Time"}[s] || s) : s
};
const window = {GFI18n};
vm.runInNewContext(source,{window,document,GFI18n,localStorage:{getItem:()=>null}});
const host = element("div");
host.parentNode = {insertBefore(tv) { tables.push(tv); }};
const xs = Array.from({length:1001}, (_,i)=>String(i)), values = xs.map((_,i)=>i === 2 ? null : i + 0.25);
window.GF.a11y(host,{xs,series:[{label:"Termelés",values}],unit:"MW",title:"Idő"});
const tv = host._tv;
assert.equal(tables.length,1);
assert.equal(tv.firstChild.textContent,"Data table (1 series, 1001 points)");
tv.open = true; tv.ontoggle();
function verify(lang) {
  const html = tv.querySelector(".tscroll").innerHTML;
  assert.equal(tv.open,true,"table stays open");
  if (lang === "en") {
    assert.equal(tv.firstChild.textContent,"Data table (1 series, 1001 points)");
    assert.match(html,/Time \/ row/); assert.match(html,/Generation/); assert.match(html,/No data/);
    assert.match(html,/one of every 2 source rows/); assert.match(html,/0\.25/);
    assert.doesNotMatch(html,/Időpont \/ sor|nincs adat|minden 2/);
  } else {
    assert.equal(tv.firstChild.textContent,"Adatok táblázatban (1 sorozat, 1001 pont)");
    assert.match(html,/Időpont \/ sor/); assert.match(html,/Termelés/); assert.match(html,/nincs adat/);
    assert.match(html,/minden 2\. sort/); assert.match(html,/0,25/);
  }
}
verify("en");
for (const lang of ["hu","en"]) {
  language = lang;
  for (const fn of handlers["gf-language"]) fn();
  verify(lang);
  assert.equal(host._tv,tv,"same table instance");
}
// a kártyacímből összerakott „fejezet – ábra” név részenként fordul le (a szótár a teljes összefűzött mondatot nem ismeri)
language = "en";
const host2 = element("div");
host2.parentNode = {insertBefore(tv) { tables.push(tv); }};
window.GF.a11y(host2,{xs:["a","b"],series:[{label:"Termelés",values:[1,2]}],title:"Idő – Termelés"});
assert.match(host2.getAttribute("aria-label"), /^Time – Generation\. /);
language = "hu";
const host3 = element("div");
host3.parentNode = host2.parentNode;
window.GF.a11y(host3,{xs:["a","b"],series:[{label:"Termelés",values:[1,2]}],title:"Idő – Termelés"});
assert.match(host3.getAttribute("aria-label"), /^Idő – Termelés\. /);
console.log("OK · common chart table labels, missing data, sampling note, composed titles and open state in both languages");
