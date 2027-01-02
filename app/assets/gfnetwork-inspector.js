(function () {
  "use strict";
  const tr = (hu, en) => (window.GFI18n?.language === "en" ? en : hu);
  const fold = (s) => String(s).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  // Minden szónak illeszkednie kell (ékezet és kis-/nagybetű nélkül). A „#57” csak az 57. szakaszra illik,
  // a sima szám pedig nem a sorszámra, hogy a „400” a feszültséget keresse.
  function matches(text, num, query) {
    const hay = fold(text);
    return fold(query).split(/\s+/).filter(Boolean).every((t) =>
      t[0] === "#" ? t === "#" ? num != null : String(num) === t.slice(1) : hay.includes(t));
  }
  function mount(box, api, signal) {
    if (box.querySelector(".network-inspector")) return;
    const data = window.GFGridDataHU;
    if (!data) return;
    const map = box.querySelector("#nowMap"),
      legend = box.querySelector("#nowLegend"),
      key = box.querySelector("#nowKey");
    const details = document.createElement("details");
    details.className = "map-explain";
    const summary = document.createElement("summary");
    legend.before(details);
    details.append(summary, legend, key);
    const panel = document.createElement("section");
    panel.className = "network-inspector";
    const h = document.createElement("h3"),
      search = document.createElement("input"),
      count = document.createElement("p"),
      sel = document.createElement("select"),
      dl = document.createElement("dl"),
      nav = document.createElement("nav");
    dl.setAttribute("aria-live", "polite");
    search.type = "search";
    search.autocomplete = "off";
    count.className = "ni-count";
    count.setAttribute("role", "status");
    sel.size = 8;
    panel.append(h, search, count, sel, dl, nav);
    (box.querySelector(".map-side") || box).append(panel);
    const entries = [
      ...data.lines.map((l, i) => ({ line: l, i })),
      ...data.subs.map((a, i) => ({ sub: a, i })),
    ];
    let selected = -1;
    function render() {
      dl.replaceChildren();
      if (selected < 0) return;
      const e = entries[selected],
        l = e.line,
        a = e.sub,
        na = tr("Nem elérhető", "Unavailable"),
        nc = tr("Nem közölt", "Not reported");
      const rows = l
        ? [
            [tr("Típus", "Type"), tr("Távvezeték-szakasz", "Transmission line segment")],
            [tr("Névleges feszültség", "Nominal voltage"), l.v + " kV"],
            [tr("Áramkörök", "Circuits"), l.c ?? nc],
            [tr("Országjelölés", "Country code"), l.o || nc],
            [
              tr("Kivágaton belüli hossz", "Length within map extent"),
              l.l == null ? nc : window.GFI18n.number(l.l) + " km",
            ],
            [
              tr("Forrás", "Source"),
              l.s === "osm"
                ? "OpenStreetMap"
                : l.s === "entsoe"
                  ? tr("ENTSO-E 2024 – rajzkivonat", "ENTSO-E 2024 – map extract")
                  : nc,
            ],
          ]
        : [
            [tr("Típus", "Type"), tr("Alállomás", "Substation")],
            [tr("Név", "Name"), GFMap.subName(a)],
            [tr("Feszültségosztály", "Voltage class"), a[2] + " kV"],
            [tr("Forrás", "Source"), "© OpenStreetMap (ODbL)"],
          ];
      rows.push(
        [tr("Üzemi feszültség", "Operating voltage"), na],
        [tr("Hatásos / meddő teljesítmény", "Active / reactive power"), na],
        [tr("Kapcsolási állapot", "Switching status"), na],
      );
      for (const [k, v] of rows) {
        const dt = document.createElement("dt"),
          dd = document.createElement("dd");
        dt.textContent = k;
        dd.textContent = v;
        dl.append(dt, dd);
      }
    }
    let texts = [];
    const country = (code) => {
      if (!code) return "—";
      try {
        return new Intl.DisplayNames([tr("hu", "en")], { type: "region" }).of(code) || code;
      } catch {
        return code;
      }
    };
    function describe(e) {
      if (e.sub) {
        const name = GFMap.subName(e.sub);
        return { label: name + " · " + e.sub[2] + " kV", text: name + " " + tr("alállomás", "substation") + " " + e.sub[2] + " kV", num: null };
      }
      const l = e.line,
        where = country(l.o),
        cross = l.o && l.o !== "HU" ? tr(" határkeresztező", " cross-border") : "";
      return {
        label: l.v + " kV · " + where + " · #" + (e.i + 1),
        text: l.v + " kV " + where + " " + (l.o || "") + " " + tr("távvezeték", "transmission line") + cross,
        num: e.i + 1,
      };
    }
    const hit = (i) => matches(texts[i].text, texts[i].num, search.value);
    // A kiválasztott elem akkor is a listában marad, ha a keresés kizárná; a találatszám csak az egyezéseket számolja.
    function list() {
      let found = 0;
      const groups = [
        [tr("Alállomások", "Substations"), (e) => e.sub],
        [tr("Távvezeték-szakaszok", "Line segments"), (e) => e.line],
      ].map(([label, is]) => {
        const group = document.createElement("optgroup");
        group.label = label;
        entries.forEach((e, i) => {
          if (!is(e)) return;
          const ok = hit(i);
          if (ok) found++;
          if (ok || i === selected) group.append(new Option(texts[i].label, String(i)));
        });
        return group;
      });
      sel.replaceChildren(new Option(tr("Nincs kiválasztás", "No selection"), "-1"), ...groups.filter((g) => g.children.length));
      sel.value = String(selected);
      count.textContent = !search.value.trim()
        ? tr(data.subs.length + " alállomás, " + data.lines.length + " vezetékszakasz", data.subs.length + " substations, " + data.lines.length + " line segments")
        : found
          ? tr(found + " találat", found + (found === 1 ? " match" : " matches"))
          : tr("Nincs találat", "No matches");
    }
    function pick(i) {
      selected = i;
      // A térképen kiválasztott elemhez a kizáró keresés törlődik, hogy a lista környezetében látsszon.
      if (i >= 0 && !hit(i)) search.value = "";
      if ([...sel.options].some((o) => o.value === String(i))) sel.value = String(i);
      else list();
      render();
    }
    function labels() {
      summary.textContent = tr(
        "Erőművi jelmagyarázat és értelmezés",
        "Power plant legend and interpretation",
      );
      h.textContent = tr("Hálózati elem műszaki adatlapja", "Network element technical data");
      sel.setAttribute("aria-label", tr("Hálózati elem kiválasztása", "Select network element"));
      search.setAttribute("aria-label", tr("Hálózati elem keresése", "Search network elements"));
      search.placeholder = tr("Keresés: név, kV, ország vagy #sorszám", "Search: name, kV, country or #number");
      texts = entries.map(describe);
      list();
      nav.replaceChildren();
      for (const [id, hu, en] of [
        ["eromuvek", "Erőművi termelés", "Power plant generation"],
        ["halozat", "Hálózat és JAO", "Grid and JAO"],
        ["piac", "Energiapiac", "Energy market"],
      ]) {
        const a = document.createElement("a");
        a.href = window.GF?.href ? GF.href(id) : "#" + id;
        a.textContent = tr(hu, en);
        nav.append(a);
      }
      render();
    }
    const nodes = map.querySelectorAll(".gm-sub[data-sub-index]");
    function nodeLabels() {
      nodes.forEach((g) => {
        const sub = data.subs[+g.dataset.subIndex];
        g.setAttribute("aria-label", GFMap.subName(sub) + " · " + sub[2] + " kV");
      });
    }
    search.addEventListener("input", list);
    search.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      const first = entries.findIndex((entry, i) => entry.sub && hit(i));
      const i = first >= 0 ? first : entries.findIndex((entry, j) => hit(j));
      if (!search.value.trim() || i < 0) return;
      sel.value = String(i);
      sel.dispatchEvent(new Event("change"));
    });
    sel.addEventListener("change", () => {
      const entry = entries[Number(sel.value)];
      if (!entry) return api.clearSelection();
      const grid = box.querySelector("#nlGrid");
      if (!grid.checked) grid.click();
      const key = entry.line ? entry.line.k : entry.sub[2];
      const level = box.querySelector('#nowGridLg button[data-k="' + key + '"].off');
      if (level) level.click();
      api.selectGrid(entry.line ? "line" : "sub", entry.i);
    });
    map.addEventListener("gm:select", ({ detail }) =>
      pick(!detail ? -1 : detail.index + (detail.type === "sub" ? data.lines.length : 0)),
    );
    nodes.forEach((g) => {
      const index = +g.dataset.subIndex;
      g.setAttribute("tabindex", "0");
      g.setAttribute("role", "button");
      g.setAttribute("aria-pressed", "false");
      const choose = () => api.selectGrid("sub", selected === data.lines.length + index ? -1 : index);
      g.addEventListener("click", choose);
      g.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          choose();
        }
      });
    });
    document.addEventListener(
      "gf-language",
      () => {
        labels();
        nodeLabels();
      },
      { signal },
    );
    labels();
    nodeLabels();
  }
  window.GFNetworkInspector = { mount, matches };
})();
