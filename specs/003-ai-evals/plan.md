# Plan

- **Worker** (`workers/brief/worker.js`): prompt 2 defines shared as "2 or more articles" and asks for numeric cross-checks for disputes; prompt 1 kept for re-runs. Cleaning moves 1-cite items to partial and 2+-cite items to shared, and copies multi-cite brief sentences into shared when it is empty. `eval: true` uses a separate KV counter. `meta` reports usage, estimated neurons and raw cite validity. New `POST /judge` runs llama-3.1-8b-instruct-fast per claim against only its cited sources.
- **Server**: `BriefValidator` enforces the shared/partial split. `App\Services\News\Evals\BriefMetrics` (pure metrics), `LexicalJudge` (deterministic cross-check), `novum:eval` command with brief and judge caches in `server/evals/results/`. `QualityController` serves `/api/news/quality`.
- **Client**: one page `QualityPage.tsx`, a route, a footer link; styled-components and theme palette.
- **Docs**: `docs/EVALS.md`, contract updates in `docs/AI-ENDPOINT.md` and `docs/STORIES-API.md`.
