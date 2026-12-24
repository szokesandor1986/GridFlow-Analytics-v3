// GF.redraw: ami látszik vagy a képernyő fölött van, azonnal rajzolódik; ami alatta vagy rejtett, a sorból, egyenként;
// GF.flush() mindent elkészít.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const timers = [], frames = [];
const window = {
  innerHeight: 800,
  requestAnimationFrame: (fn) => frames.push(fn),
  matchMedia: null,
};
const document = {
  readyState: "loading", documentElement: { getAttribute: () => "dark", setAttribute() {}, removeAttribute() {} },
  addEventListener() {}, dispatchEvent() {},
};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, "../assets/gf.js"), "utf8"), {
  window, document, localStorage: { getItem: () => null, setItem() {}, removeItem() {} }, console,
  setTimeout: (fn) => timers.push(fn), location: { search: "" }, URLSearchParams,
});
const GF = window.GF;
const at = (top, height = 100) => ({ getBoundingClientRect: () => ({ top, bottom: top + height, width: 300, height }) });
const turn = () => { while (frames.length || timers.length) { const f = frames.shift(); if (f) f(); else timers.shift()(); } };

const log = [];
const job = (name) => () => log.push(name);
const far = job("messze"), farther = job("még messzebb"), hidden = job("rejtett");

GF.redraw(at(100), job("látható"));
GF.redraw(at(-5000), job("fölötte"));                      // a fölötte lévő változás elmozdítaná az olvasási helyet: azonnal
GF.redraw(at(5000), far);
GF.redraw(at(9000), farther);
GF.redraw({ getBoundingClientRect: () => ({ top: 0, bottom: 0, width: 0, height: 0 }) }, hidden);
GF.redraw(at(5000), far);                                  // gyors oda-vissza váltás: egyszer szerepel a sorban
assert.deepEqual(log, ["látható", "fölötte"], "a látható és a fölötte lévő rész készül el azonnal");
assert.equal(GF.pending(), 3);
turn();
assert.deepEqual(log, ["látható", "fölötte", "messze", "még messzebb", "rejtett"], "a sor kiürül, sorrendben, egyszer-egyszer");
assert.equal(GF.pending(), 0);

log.length = 0;
GF.redraw(at(5000), far);
GF.redraw(at(100), far);                                   // közben a közelbe került: azonnal, és kikerül a sorból
assert.deepEqual(log, ["messze"]);
assert.equal(GF.pending(), 0);

log.length = 0;
GF.redraw(at(5000), () => { throw new Error("szándékos"); });
GF.redraw(at(6000), farther);
const quiet = console.error; console.error = () => {};
GF.flush();
console.error = quiet;
assert.deepEqual(log, ["még messzebb"], "egy hibás rajzolás nem akasztja meg a többit");
assert.equal(GF.pending(), 0);
turn();                                                    // a korábban ütemezett időzítők üres sort találnak
assert.deepEqual(log, ["még messzebb"]);

assert.equal(GF.moduleOf({ closest: (s) => (s === ".mod" ? "modul" : null) }), "modul");
console.log("OK · GF.redraw: látható azonnal, a többi sorban, flush, hibatűrés");
