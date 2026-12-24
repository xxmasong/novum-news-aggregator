# Tasks

## Phase 1
- [x] Migration + models: forecasts, forecast_sources, ledger_days
- [x] ForecastValidator (rules above) + unit tests
- [x] Worker route /forecast with inlined json_schema + cleaning (same approach as /brief)
- [x] novum:forecast command + feature test with Http::fake
- [ ] novum:resolve command + Brier scoring + feature test
- [x] Daily ledger fingerprint (SHA-256 over the day's rows in id order) + test
- [x] API endpoints + feature tests
- [ ] Client: What's coming strip, forecast page, track record page (/awwwards, impeccable)
- [ ] Disclaimer component on every forecast view
## Phase 2–4
- [ ] See plan.md
