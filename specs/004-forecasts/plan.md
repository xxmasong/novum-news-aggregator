# Plan

Stack stays as it is: Laravel 10 + SQLite (server), React 18 + Vite + styled-components (client), Cloudflare Workers AI (models). Dealflow's useful parts are rebuilt inside Novum's Laravel, not run as a second service.

## Phase 1: the ledger and the cards (no new data sources)
- Tables: `forecasts` (id, area, question, rule, deadline_at, probability, range_low, range_high, unit, action, story_id, status, outcome, resolved_at, resolution_source, supersedes_id, created_at), `forecast_sources` (forecast_id, article_id), `ledger_days` (day, row_count, sha256).
- Generation: an artisan command `novum:forecast` picks the top stories of the day and asks a new Worker route `/forecast` for 0–2 checkable forecasts per story, in a strict JSON schema. The server validates: deadline 1–30 days ahead, probability 0.05–0.95, every cite in the story's article ids, rule present. Invalid forecasts are dropped.
- Resolution: `novum:resolve` asks the Worker to judge open forecasts past their deadline against newer articles; a judged outcome needs a citation, otherwise status = could not resolve.
- API: GET /api/forecasts?area=&status=, GET /api/forecasts/{id}, GET /api/forecasts/record.
- Client: Home gets a "What's coming" strip above the feed; /forecast/:id; /record.

## Phase 2: Is X affected?
- `entities` (id, name, type: company, product, place, industry, aliases) and `exposure_links` (from_entity, to_entity, kind: supplier, customer, competitor, located_in, part_of, source_article_id).
- Built from story text by the Worker, with every link cited. POST /api/affected {q} returns the exposure level and the chain.

## Phase 3: Dealflow merge (research board)
- Workspaces, roles (owner, member, viewer), audit log, a research board per company with stages, notes, company facts with sources, CSV watchlist import, server-side saved screens and alert rules.

## Phase 4: data series
- Philippine fuel advisories, BSP inflation and FX, PSE end-of-day prices, ECMWF open data for weather; number forecasts with Chronos-3 small or Granite TTM in a nightly batch on the server (speed test first).
