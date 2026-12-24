# EuroPhase – European Energy Intelligence

![EuroPhase – European Energy Intelligence](app/assets/europhase-banner.jpg)

**Live site:** <https://europhase.eu/>

EuroPhase is an independent, non-commercial engineering dashboard for the Hungarian electricity system (the power system of Hungary and its seven physical borders). It shows what the system is doing now, how it got there, and how it compares with its neighbours, in Hungarian and English, for engineers, researchers and interested non-specialists.

The site is a static single page. Data is collected on a schedule by GitHub Actions, stored on the `data` branch and published to GitHub Pages. The browser only reads finished files: it holds no secrets and calls no third-party API.

> Unofficial. Not affiliated with, endorsed by or operated by ENTSO-E, MAVIR, HUPX, JAO, GIE or any other data provider.

## What it shows

One page, with the following sections in the menu:

| Section | Contents |
|---|---|
| Overview | The current state of the system: generation by technology, consumption, physical cross-border flows, day-ahead price, frequency, and an hourly replay of the last 48 hours |
| Power plants | A map of Hungarian power plants (about 114 plants, 9 technologies) with status, a 24-hour curve and unit-level data where ENTSO-E publishes it |
| Market and borders | Day-ahead prices, bidding-zone map and ranking, border flows, balancing indicators |
| Grid | An interactive map of the transmission network (substations and lines by voltage level, an inspector, a European price view) |
| Weather | Hourly weather and its relation to generation, plus drought and soil-moisture data from the Hungarian water authority (OVF) |
| Gas | Storage fill levels, LNG and Hungarian border points |
| Analyses | Data-driven analyses built from the historical store |
| Data library | The historical store (hourly, from 2019, 10 bidding zones), downloads, data lineage |
| Methodology | Sources, formulas, data-quality labels, limits |
| Rotating mass | An estimate of the kinetic energy of the synchronous areas, with a sensitivity band |

Technical illustrations of seven plant and grid technologies (combined-cycle gas, nuclear, hydro, wind, solar, substation, battery) are available in animated views.

## Data principles

- **Real data only.** Missing is not zero. A missing value is shown as "no data", never as 0 or as an estimate presented as a measurement.
- **Quality labels.** Measured, calculated, estimated, forecast and missing values are marked differently (see the Methodology section and `app/stilus.html`).
- **Units.** Power in MW, energy in MWh, voltage in kV, frequency in Hz. Positive net flow means import.
- **Physical flows are not commercial schedules.** Cross-border physical flows (ENTSO-E 12.1.G) are not market capacity. National balances require complete coverage of all seven borders.
- **Time.** Stored in UTC, shown in Europe/Budapest; 23- and 25-hour days are handled; hourly and quarter-hour data are not mixed without checking the coverage.
- **Freshness is visible.** The site shows when data was collected and how late the source itself is. `status.json` is published next to the data.

## Data sources

ENTSO-E Transparency Platform (generation, load, flows, prices, outages, balancing), Energy-Charts, Open-Meteo, GIE AGSI (gas storage), ENTSOG, HUPX, JAO, Fingrid, OVF (drought monitoring), OpenStreetMap, Wikidata and Natural Earth (maps). Each source keeps its own licence and terms; this repository's licence does not cover their data. Attribution is given in the Methodology section.

## How it works

```
collectors (Python, GitHub Actions)  ->  `data` branch  ->  processing  ->  static site (GitHub Pages)
collector.py, weather.py, gas.py,        data.json,          aggregate.py,    index.html, assets/
hupx.py, jao.py, freq.py, backfill.py    hist/, ...          publish.py
```

- The application lives in [`app/`](app/). The workflows are in [`.github/workflows/`](.github/workflows/).
- **Collectors** are the `gyujto-*` workflows: the main update-and-publish run (planned every 20 minutes), gas (twice a day), weather and gridded weather, drought data, outlook and reserves (every 3 hours), the historical store (daily) and long-term monthly data (weekly). Each writes its result to the `data` branch. `gyujto-update` then builds the site and deploys it to GitHub Pages.
- **Scheduling.** GitHub's own cron is best-effort and, on this repository, has been delayed or skipped. The heartbeat workflow therefore starts every collector that is overdue (intervals in `app/scripts/due_workflows.py`); an external scheduler can trigger it every 20 minutes with a token limited to this repository's Actions. A code change merged into `main` publishes immediately. Treat the planned intervals as targets, not guarantees; the live site shows the real age of each dataset.
- **Kill switch.** Collection only runs while the repository variable `GF_COLLECT_ENABLED` is `true`.
- **Secrets** (Settings > Secrets and variables > Actions): `ENTSOE_TOKEN` (required), `GIE_API_KEY` (gas), `FINGRID_API_KEY` (Fingrid), `HUPX_KEY` (optional). Keys never enter the code or the browser.
- The **historical store** (`hist/` on the `data` branch) is hourly, from 2019, for HU, AT, SK, RO, RS, HR, SI, UA, DE_LU and CZ, and quarter-hourly for Hungary for the last two years. The one-off backfill is the manual workflow `gyujto-hist-backfill`.
- **Demo mode.** Every page works with synthetic data when opened with `?demo=1`. It is clearly labelled and is used by the tests.

## Run and test locally

```bash
cd app
python3 tests/serve_demo.py 8766        # serves the site with demo data
# then open http://127.0.0.1:8766/?demo=1

bash scripts/run_tests.sh --node        # unit tests (Node)
python3 -I tests/test_spa.py            # page structure and menu
python3 -I tests/test_suite_manifest.py # every test file is registered
```

Browser tests (Playwright) are run in CI by the `v3-review-tests` workflow on every change; locally they are started against the demo server, for example `python3 tests/browser_map_interaction.py http://127.0.0.1:8766`. Some of them take several minutes.

## Status and limits

- **Languages.** The interface is Hungarian and English. The translation is still partial; the site says so, and the notice stays until a full audit passes.
- **Not an operational tool.** The numbers are from public sources, often with a delay of two hours or more. Do not use the site for operational or trading decisions.
- **Estimates are labelled.** The rotating-mass figure, for example, is an estimate with a sensitivity band, not a measurement.
- **Coverage.** Wind and many small solar plants have no reliable open coordinates; the plant map says what it does not cover instead of inventing markers.
- **v2.** The site was developed from GridFlow Analytics v2, which is switched off. v3 collects and publishes its own data and no longer reads anything from v2.

## Documentation

- [`app/AGENTS.md`](app/AGENTS.md): project rules, data semantics and the checklist for changes (English).
- [`app/docs/`](app/docs/): audit, data architecture, design notes and the development log. The newest entries are at the top of [`app/docs/18-v3-konszolidacio.md`](app/docs/18-v3-konszolidacio.md). Most of this material is in Hungarian.
- [`PROGRESS.md`](PROGRESS.md): history of the migration.
- [`app/README.md`](app/README.md): the older Hungarian module-by-module description. It predates v3 in parts, so this file takes precedence where they differ.

## Licence

Source code: MIT. Own texts, analyses and figures: CC BY 4.0. See [`app/LICENSE`](app/LICENSE). Third-party data and map material remain under the licences and terms of their providers (including ENTSO-E, OpenStreetMap under ODbL, Natural Earth, Open-Meteo); this repository grants no additional rights to them.

## Contact

Szőke Sándor, electrical engineer. Bug reports and questions: open an issue in this repository.
