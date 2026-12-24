# Spec: Measurable brief quality (AI evals)

## User stories
1. As a reader, I want to know how Novum checks its AI briefs, so I can decide how far to trust them.
2. As the maintainer, I want one command that scores briefs on a fixed set of real stories, so a prompt or model change is judged by numbers, not by feel.
3. As a reader, I want facts that several outlets agree on to be shown as shared, so the agreement panel is useful.

## Acceptance criteria
- `php artisan novum:eval` scores a golden set of about 25 real multi-source stories (public RSS title + description only) and writes `server/evals/results/latest.json`.
- Per run it reports: citation validity, support rate (judge + lexical check), shared-fact rate, dispute capture and false alarms, latency p50/p95, model share (70b / fallback / extractive) and neurons per brief.
- The judge is checked on planted claims with known answers; its accuracy is reported.
- A before (production prompt 1) and after (prompt 2 + cleaning) comparison is in `docs/EVALS.md` with real numbers.
- Shared facts cite 2 or more outlets; single-outlet facts are partial.
- The eval run uses under about 3,000 Workers AI neurons and never touches the live 60-call daily cap.
- `GET /api/news/quality` returns the latest eval summary and live stats (briefs by method in 24 h, average sources per story, stories with disputes, example story ids).
- A page at `/quality` ("How Novum checks its briefs") shows the numbers, the method, the limits and example stories, and is linked from the footer.
- phpunit covers the metrics and the endpoint; the client builds.
