# Tasks

## Phase 1
- [x] Migration + models: forecasts, forecast_sources, ledger_days
- [x] ForecastValidator (rules above) + unit tests
- [x] Worker route /forecast with inlined json_schema + cleaning (same approach as /brief)
- [x] novum:forecast command + feature test with Http::fake
- [x] novum:resolve command + Brier scoring + feature test
- [x] Daily ledger fingerprint (SHA-256 over the day's rows in id order) + test
- [x] API endpoints + feature tests
- [x] Client: What's coming strip, forecast page, track record page (/awwwards, impeccable)
- [x] Disclaimer component on every forecast view
## Phase 2–4
- [x] Is X affected? server + worker (POST /api/news/affected)
- [x] Is X affected? screen (/affected)
- [x] Phase 3: research board (Dealflow merge): boards, roles (owner, member, viewer), stages, notes, facts with sources, history, demo seed (GET/POST/PATCH/DELETE /api/news/board/*)
- [x] Research board screen (/board) with a header link

## Phase 4: Philippine data
- [x] Tables `series`, `series_points` (observations only, unique per series and date) and `series_forecasts` (Open-Meteo's own forecasts, kept apart from the observations)
- [x] `novum:series`: fetches and upserts every series, idempotent, logs a failed source and carries on; daily at 16:30 UTC (00:30 Manila), after the ECB publishes
- [x] Sources (free, keyless): Frankfurter (ECB reference rates) for USD/PHP and EUR/PHP, about 2 years of working days; Open-Meteo archive, forecast and previous-runs APIs for daily high temperature and rainfall in Manila, Cebu and Davao; World Bank FP.CPI.TOTL.ZG for yearly Philippine inflation
- [x] Forecasts in plain PHP: damped trend or seasonal-naive, whichever had the smaller one-step error in a rolling backtest; 80% band from the 10th and 90th percentiles of backtest errors at each horizon; typical error = MAPE over the last 30 points (daily) or MAE where values sit near zero (rain, inflation); weather shows Open-Meteo's own forecast, scored against observed values
- [x] API: GET /api/news/series, GET /api/news/series/{key}
- [x] Client: /data cards with sparklines, /data/:key inline-SVG fan chart, header link
- [x] Tests: fetchers (Http::fake), idempotency, failure handling, forecast maths, backtest error, API; Vitest for the chart helpers

### Honest limits
- Fuel prices (DOE advisories are PDFs) and the stock exchange (PSE data is paid) are not included.
- Inflation is yearly (World Bank); no free, keyless, reliable monthly PSA/BSP feed was found, so the latest value can be a year old.
- FX forecasts skip weekends but not ECB holidays, so a forecast date can fall on a day with no published rate.
- The statistical forecasts know nothing about the news; they are baselines, labelled as estimates, never advice.
- Weather "actuals" are Open-Meteo's historical weather (reanalysis plus recent model data), not station readings; recent days can be revised and are re-read each run.
- Open-Meteo's past forecasts are rebuilt from its previous-runs archive (hourly values aggregated per day), so the first band and error cover about 30 days.
- The plan's Chronos or Granite models were not used: plain statistics were enough for a first, checkable baseline.

