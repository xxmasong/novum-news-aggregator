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
- [ ] See plan.md
