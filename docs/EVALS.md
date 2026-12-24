# Brief evals

How Novum measures its AI story briefs, and the numbers from the last run (2026-12-24). The page `/quality` and `GET /api/news/quality` show the same numbers.

## Summary

| Metric | Before (prompt 1, production) | After (prompt 2 + checks) |
|---|---|---|
| Model briefs with at least one shared fact | **0 of 17 (0%)** | **25 of 25 (100%)**, 2.76 per brief |
| Shared facts citing 2 or more outlets | n/a (none) | 69 of 69 (100%) |
| Disputes caught (4 stories with different numbers) | 1 of 4 (1 of 2 that had a model brief) | **4 of 4** |
| False disputes (21 stories with none) | 2 of 15 model briefs (13%) | 5 of 21 (24%), 10 of 21 (48%) before the new server check |
| Brief sentences supported (judge) | 69 of 78 (88.5%) | 92 of 104 (88.5%) |
| Brief sentences unsupported (judge) | 4 of 78 (5.1%) | 3 of 104 (2.9%) |
| Shared facts supported (judge) | n/a | 61 of 69 (88.4%), 2 unsupported |
| Citation validity, raw model output | not recorded | 568 of 568 (100%) |
| Citation validity, stored brief | 200 of 200 (100%) | 588 of 588 (100%) |
| Latency p50 / p95 (server wall time) | not recorded | 10.9 s / 22.8 s (range 7.1–23.7 s) |
| Model share (70B / 8B fallback / extractive) | 17 / 0 / 8 of 25 | 25 / 0 / 0 of 25 |
| Estimated neurons per brief | not recorded | 105.7 (Llama 3.3 70B fp8-fast) |
| Judge accuracy on planted claims | 23 of 24 (95.8%) | same judge |

"Before" is what production stored for these stories, made by prompt 1 from exactly these articles. Only 17 of the 25 had a model brief; the other 8 had extractive briefs (the live daily cap had run out), so before-rates are over those 17 unless stated.

The prompt change did the agreement work on its own: in the after run the model put 2+-outlet facts in `shared` itself in all 25 briefs. The Worker's new cleaning moved 1 item between lists and never had to copy brief sentences into `shared`.

## What changed

1. **Prompt 2** (`workers/brief/worker.js`, `SYSTEM_V2`). Prompt 1 said shared = "facts reported by all or most outlets", and the model read that as "only if every outlet says it", so `shared` was always empty. Prompt 2 defines shared as "two or more of the articles", says the main event of two matching headlines is shared, and asks for 1 to 4 shared facts. For disputes it asks the model to compare every number, date and name, with an example ("at least 14 killed" vs "at least 19 killed") and counter-examples ("6 months" = "six months").
2. **Worker cleaning.** Items with 2+ cites go to `shared`, 1 cite to `partial`. If `shared` is still empty, brief sentences citing 2+ articles are copied into it.
3. **Server check** (`BriefValidator`). The same shared/partial split, plus a dispute filter: a side that only says "not mentioned" is dropped, and a dispute is dropped when its sides give the same value after normalising ("20-year" = "two-decade", "48-hour" = "two-day", "three" = "at least 3") or when one side is only vague ("thousands" vs "more than 4,400"). Prompt 2 made the model over-report disputes (10 of 21 false); this check brought that down to 5 of 21 without losing any of the 4 real ones. The 5 left are account differences the filter cannot judge: charges filed vs dropped (arguably real), "extensive" vs "unauthorised" drone use, protest reasons, truce wording, and a return date given as a range vs a weekday.

## Method

- **Golden set** (`server/evals/golden.json`): 25 real stories from the live database on 2026-12-24, every one covered by 2 to 8 outlets (94 articles). Each article keeps only its id, outlet, public RSS title and description, and publish time. Included: all 17 stories that had a current model brief, plus 8 more multi-source stories. Four stories were marked by hand as having different numbers across outlets: the Ukraine death toll (12 / 14 / 17 / 19), the Peru landslide toll (34 / 54), the US–China truce end date (July 2027 / January 2027) and the trapped Bolivian miners (34 / 36).
- **Run:** `php artisan novum:eval --run=baseline --judge=model --controls` scores the stored production briefs. `php artisan novum:eval --run=generate --prompt=2 --judge=model --controls` asks the Worker again in eval mode (separate daily counter, never the live cap of 60) and passes the reply through the same `BriefValidator` production uses. Briefs and judge labels are cached in `server/evals/results/`, so re-scoring is free. Results: `server/evals/results/latest.json`.
- **Citation validity:** share of cite values that name an article of the story. "Raw" counts what the model wrote before the Worker's cleaning (reported in `meta.agreement.citesSeen/citesValid`; one cached brief from before that counter existed is left out).
- **Support:** every brief sentence and shared fact is judged against only the articles it cites. Judge: `@cf/meta/llama-3.1-8b-instruct-fast` on the Worker's `/judge` route, temperature 0, JSON output `{missing, label}` with labels supported / partial / unsupported. Beside it, a lexical check (`LexicalJudge`: content-word and number overlap; supported at 75% coverage with every number present, partial at 45%). The two agree on 79% of claims in the after run.
- **Judge check:** 24 planted claims with known answers: 12 article headlines citing their own article (should be supported) and 12 headlines from an unrelated story (should be unsupported). The model judge got 23 right; it called one headline unsupported against its own article. The lexical check got 24.
- **Manual review of every "unsupported" label:** before, 0 of 4 were real problems (the judge missed paraphrase or a headline). After, 2 of 5 were real: a shared fact "Donald Trump was involved in the situation" (the articles only say it is unclear whether he made the call) and a sentence fragment "and injuring others". "He died on Tuesday" was marked unsupported because the judge sees the sentence without the brief around it. So the judge is a noisy signal that over-flags; partial labels were not reviewed.
- **Latency:** wall time of the server's HTTP call to the Worker, from Singapore. **Cost:** neurons estimated from the token counts Workers AI returns and its price list (70B fp8-fast: 26,668 neurons per million input tokens and 204,805 per million output tokens; 8B fast: 4,119 and 34,868).
- **Spend for this whole eval:** about 3,115 neurons: 2,643 for the 25 new briefs and 472 for the judge (251 claims and 24 planted controls, about 1.7 neurons per claim). That is a little over the 3,000 target.

## Limits

- 25 stories from one day, and only 4 with real number differences. One story moves a rate by 4 to 6 points; treat the dispute numbers as a smoke test, not a rate.
- The judge is a small model. It over-flags (see the manual review) and its labels for one sentence can change if the wording changes. The lexical check cannot see negation or paraphrase. Neither replaces a person reading.
- Everything is judged against RSS headlines and summaries, not full articles. "Supported" means the cited outlets say it, not that it is true.
- The before numbers are production outputs with no latency or token counts recorded, so speed and cost have no before.
- The dispute labels and the false-dispute call on account differences (charges filed vs dropped) are one person's judgement.

## Reproduce

```
cd server
php artisan novum:eval --run=baseline --judge=model --controls
php artisan novum:eval --run=generate --prompt=2 --judge=model --controls   # cached; add --fresh to call the model again
php artisan novum:eval --run=generate --prompt=1 --judge=model              # prompt 1 again, same conditions (about 2,600 neurons)
```

`NOVUM_AI_URL` and `NOVUM_AI_SECRET` must point at the Worker. `--judge=lexical` runs with no model calls at all.
