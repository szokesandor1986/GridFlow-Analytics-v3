/* GridFlow: hold the reading position during a bounded layout change.
   Keep the actual visible element, not the URL hash (the reader may have scrolled on).
   The helper does not change navigation/history, and releases on user input. */
(function (root) {
  "use strict";
  var A = {};
  function bottom(header) { return Math.max(0, header.getBoundingClientRect().bottom); }
  function capture(main, header) {
    if (!main || !header || root.scrollY <= 1) return [];
    var h = bottom(header), box = main.getBoundingClientRect();
    if (h >= root.innerHeight - 4) return [];
    var x = Math.max(0, Math.min(root.innerWidth - 1, (box.left + box.right) / 2));
    var y = Math.min(root.innerHeight - 1, h + 24);
    var hit = root.document.elementsFromPoint(x, y).find(function (el) {
      return el !== main && main.contains(el) && el.closest("main > section[id]");
    });
    if (!hit) return [];
    // A heading partly visible at the top is a more stable semantic anchor
    // than a nested decoration or the section's changing padded boundary.
    var section = hit.closest("main > section[id]");
    var heading = section.querySelector?.(":scope > .sec-head h2");
    if (heading) {
      var hr = heading.getBoundingClientRect();
      if (hr.top >= h - 4 && hr.top <= y && hr.bottom > y) hit = heading;
    }
    // The top-level page scroll, not a local chart coordinate or sticky toolbar.
    var svg = hit.closest("svg");
    if (svg) hit = svg.parentElement;
    for (var n = hit; n && n !== main; n = n.parentElement) {
      var pos = root.getComputedStyle(n).position;
      if (pos === "sticky" || pos === "fixed") hit = n.parentElement;
    }
    var anchors = [];
    for (var el = hit; el && el !== main && main.contains(el); el = el.parentElement) {
      var r = el.getBoundingClientRect();
      if (r.height > 0) anchors.push({ el: el, id: el.id, section: el.closest("main > section[id]"), offset: r.top - h });
    }
    return anchors;
  }
  function resolve(anchor, main) {
    var el = anchor.el;
    if (el.isConnected && main.contains(el) && el.getBoundingClientRect().height > 0) return el;
    // The language handler may replace a component. An ID is safe only when
    // unique inside the original still-connected section (embedded modules
    // can otherwise contain duplicate IDs).
    if (anchor.id && anchor.section?.isConnected && root.CSS?.escape) {
      var matches = anchor.section.querySelectorAll("#" + root.CSS.escape(anchor.id));
      if (matches.length === 1 && matches[0].getBoundingClientRect().height > 0) return matches[0];
    }
    return null;
  }

  A.preserve = function (main, header, onRestore) {
    var anchors = capture(main, header);
    if (!anchors.length) return function () {};
    var ended = false, frame = 0, timer = 0, started = false;
    var width = root.innerWidth, height = root.innerHeight;
    var events = ["wheel", "touchstart", "pointerdown", "mousedown", "keydown", "hashchange", "popstate", "resize"];
    function stop(e) {
      // Some GridFlow components dispatch a synthetic resize when a panel
      // changes height; only a genuine viewport-size change releases the hold.
      if (e?.type === "resize" && root.innerWidth === width && root.innerHeight === height) return;
      if (ended) return;
      ended = true; root.cancelAnimationFrame(frame); root.clearTimeout(timer);
      events.forEach(function (type) { root.removeEventListener(type, stop, true); });
    }
    function schedule() {
      if (!ended && !frame) frame = root.requestAnimationFrame(correct);
    }
    function correct() {
      frame = 0;
      if (ended) return;
      var h = bottom(header);
      for (var a of anchors) {
        var el = resolve(a, main);
        if (!el) continue;
        var delta = el.getBoundingClientRect().top - h - a.offset;
        if (Math.abs(delta) > 1) {
          root.scrollBy({ top: delta, behavior: "instant" });
          if (onRestore) onRestore();
        }
        break;
      }
      if (!started) {
        started = true;
        // Start the bound after the first frame. Layout can move an anchor
        // without changing the overall size of main/body/header, so a resize
        // observer alone cannot guarantee detection of late reflow.
        timer = root.setTimeout(stop, 800);
      }
      schedule();
    }
    events.forEach(function (type) { root.addEventListener(type, stop, { capture: true, passive: true }); });
    schedule();
    return stop;
  };

  root.GFReading = A;
  if (typeof module !== "undefined" && module.exports) module.exports = A;
})(typeof window !== "undefined" ? window : globalThis);
