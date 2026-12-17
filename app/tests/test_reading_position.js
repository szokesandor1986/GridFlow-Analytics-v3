/* Deterministic DOM/viewport harness for bounded reading-position correction. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const source = fs.readFileSync(path.join(__dirname, "../assets/gfreading.js"), "utf8");

function harness() {
  let seq = 0, headerHeight = 90, observer, calls = 0, hit;
  const frames = new Map(), timers = new Map(), listeners = new Map();
  const win = {
    scrollY: 1000, innerWidth: 1000, innerHeight: 900,
    document: { body: {}, elementsFromPoint: () => [hit] },
    getComputedStyle: () => ({position:"static"}),
    requestAnimationFrame(fn) { const i = ++seq; frames.set(i, fn); return i; },
    cancelAnimationFrame(i) { frames.delete(i); },
    setTimeout(fn) { const i = ++seq; timers.set(i, fn); return i; },
    clearTimeout(i) { timers.delete(i); },
    addEventListener(type, fn) { listeners.set(type, fn); },
    removeEventListener(type, fn) { if (listeners.get(type) === fn) listeners.delete(type); },
    scrollBy({top, behavior}) { assert.equal(behavior, "instant"); win.scrollY += top; calls++; },
    ResizeObserver: class {
      constructor(fn) { this.fn = fn; observer = this; }
      observe() {}
      disconnect() { this.disconnected = true; }
    },
    CSS: {escape: x => x}
  };
  function node(id, top, height, parent) {
    return {
      id, top, height, parentElement: parent, isConnected: true,
      contains(el) { for (let n = el; n; n = n.parentElement) if (n === this) return true; return false; },
      closest(sel) {
        if (sel === "svg") return null;
        for (let n = this; n; n = n.parentElement) if (n.id === "adattar") return n;
        return null;
      },
      getBoundingClientRect() { return {top: this.top - win.scrollY, left: 0, right: 1000, height: this.height}; }
    };
  }
  const main = node("main", 30, 4000, null), sec = node("adattar", 1000, 1000, main);
  const title = node("h-adattar", 1100, 50, sec);
  const header = {getBoundingClientRect: () => ({bottom:headerHeight})};
  hit = title;
  vm.runInNewContext(source, {window:win});
  function frame() { const queued = [...frames.values()]; frames.clear(); queued.forEach(fn => fn()); }
  function offset(el) { return el.getBoundingClientRect().top - headerHeight; }
  function shift(amount) { sec.top += amount; title.top += amount; }
  return { win, main, sec, title, header, frame, offset, shift, node,
    headerBy: value => headerHeight += value,
    resize: () => observer?.fn(),
    event: type => listeners.get(type)?.({type}),
    finish: () => [...timers.values()].forEach(fn=>fn()),
    calls: () => calls, listeners, frames };
}
const h = harness();
const before = h.offset(h.title);
h.win.GFReading.preserve(h.main,h.header,()=>{});
h.shift(300); h.headerBy(20);
h.frame();
assert.equal(h.offset(h.title), before, "initial reflow and header-height change");
assert.equal(h.win.scrollY, 1280);
h.frame();
h.shift(125); h.frame();
assert.equal(h.offset(h.title), before, "late layout change without a resize notification");
const stableCalls = h.calls();
h.event("wheel");
h.shift(300); h.resize(); h.frame();
assert.equal(h.calls(), stableCalls, "user scroll releases the lock");
assert.equal(h.listeners.size, 0, "all listeners removed");

const r = harness();
const original = r.offset(r.title);
r.win.GFReading.preserve(r.main,r.header);
r.title.isConnected = false;
const replacement = r.node("h-adattar",r.title.top+200,50,r.sec);
r.sec.querySelectorAll = () => [replacement];
r.frame();
assert.equal(r.offset(replacement), original, "unique replacement id in same section");
r.frame(); r.finish(); r.shift(100); r.resize(); r.frame();
assert.equal(r.listeners.size,0,"bounded timeout releases listeners");

const dup = harness();
const secBefore = dup.offset(dup.sec);
dup.win.GFReading.preserve(dup.main,dup.header);
dup.title.isConnected = false;
dup.sec.querySelectorAll = () => [
  dup.node("h-adattar",900,40,dup.sec), dup.node("h-adattar",1800,40,dup.sec)
];
dup.shift(120);
dup.frame();
assert.equal(dup.offset(dup.sec), secBefore, "ambiguous embedded ID falls back to original section");
dup.event("resize"); // synthetic component resize with unchanged viewport
dup.shift(75); dup.resize(); dup.frame();
assert.equal(dup.offset(dup.sec), secBefore, "synthetic resize does not cancel");
const resizeCalls = dup.calls();
dup.win.innerHeight = 700;
dup.event("resize"); dup.shift(100); dup.resize(); dup.frame();
assert.equal(dup.calls(), resizeCalls, "real viewport resize releases the hold");

const top = harness();
top.win.scrollY=0;
top.win.GFReading.preserve(top.main,top.header);
assert.equal(top.frames.size,0,"page top remains untouched");
console.log("OK · reading anchor, header reflow, late shift, replacement, cancellation and top");
