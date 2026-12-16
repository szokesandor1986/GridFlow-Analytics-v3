# Hungarian gas-day analysis / Magyar gáznap-elemzés

Implemented in `assets/gfgaslink.js` and mounted under the existing gas map (`#gzRelation`). The module loads archives only on explicit request. It does not collect source data, mutate the common historical reader or use monthly estimates. Hungarian and English labels are implemented. The detailed visual review is deliberately deferred.

## Data contract

- `gas.json`: GIE AGSI+ `agsi.dates` (gasDayStart date), HU `gis` in TWh, `wdr` and `inj` in GWh/gas day; net withdrawal = withdrawal − injection. Positive means net withdrawal, negative means net injection. Inventory is a separate reported stock value.
- `hist/manifest.json`, `hist/h/HU/YYYY/generation.json`: ENTSO-E net gas-fired generation in MW on UTC hourly grid. Signed observations retained; daily energy = sum of all hourly MW values × 1 h / 1000 GWh.
- `wx/manifest.json`, `wx/h/YYYY.json`: Open-Meteo / ERA5 estimated hourly temperature in °C, mean of the available Hungarian locations (source manifest documents place count and minimum coverage). Attribution and source licence retained.
- Gas day starts at 06:00 local Budapest time (04:00 UTC in summer, 05:00 UTC in winter), under the definition in [EU 2017/459 Art. 3(16)](https://eur-lex.europa.eu/eli/reg/2017/459/oj). The day before the local clock transition is therefore 23 or 25 hours. The last common day is bounded by the most recent reported AGSI+ gas day and the last complete gas days according to the two hourly archive manifests. Read only the indicated published year partitions, including the following year when needed.
- Inventory and flow are independently nullable; unknown injections/withdrawals cannot be treated as zero. Hourly values require a complete, unique hourly grid for the requested gas day. No interpolation or partial-day scaling. Each chart has its own coverage. Statistics use only days with all three core values present, at least 14 common days and ≥70% of the requested period; temperature band medians require at least 5 days. The correlation is descriptive, not a causal model. Stock is not included in the daily-flow correlation. Gas energy and electricity are distinct commodities; this is not a gas-fired efficiency or consumption calculation.

## Offline verification, 2026-12-16

Read only the already stored V2 `data` branch, no collection. Retrieved blob identifiers:

| Input | Blob |
|---|---|
| gas.json | 41966d5fc710ee7046e2db19fd628a37e37af37d |
| hist/manifest.json | c8fb36fb6c5258ccd40f71138758c33ec28af1be |
| wx/manifest.json | b9c3ffcf9ef0d41dbd1207a61085e30c68894ba0 |
| hist/h/HU/2025/generation.json | 9105add066634519980ed0dab7ca659d0f2efe5a |
| hist/h/HU/2026/generation.json | 7cec204edea4790df5abb1a2a0c914620d5493c4 |
| wx/h/2025.json | 70ac520663f11542d656cf749fc0d61d24ad0b0a |
| wx/h/2026.json | 6a15c05354f66e4ac65bf731d9ad7315a838b284 |

AGSI+/generation archive ends on gas day 2026-12-14; weather archive limits the join to 2026-12-12. For 30/90/365 days ending on that date, the complete common cohort is 30/30, 90/90 and 365/365. Temperature/net withdrawal Pearson r = −0.8562, −0.7440 and −0.8411, respectively. For the 365-day window: 33 subzero-average days have median 406.90 GWh net gas withdrawal and 44.687 GWh gas-fired electricity; 96 days with mean temperature ≥20 °C have median −199.65 GWh withdrawal (net injection) and 10.832 GWh gas-fired electricity. No causal inference; date ranges and counts are part of the output.

## Review checklist

- Run `node tests/test_gfgaslink.js` from app/ (16 offline test groups incl. genuine repository DEMO fixture and cross-year, DST and invalid data cases). New test registered in scripts/run_tests.sh and picked up by V3 PR CI.
- Browser tests extended to exercise loading, 4 charts, 6 bands, 30/90 day controls and HU/EN round trip in both themes and desktop/mobile. Local browser tests were not run in this work session; use PR CI and inspect screenshots before approval.
- In the user's home browser, inspect the new module for mobile table clipping, tooltip labels, date-range clarity, low-coverage and load-error states; maintain compact layout; confirm real data mode.
- No changes to V2 or its data, collection, main, preview publication or deploy workflow.
