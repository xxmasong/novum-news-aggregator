# Novum case study

## Context

I built Novum because following one event often means comparing near-duplicate reports by hand. Headlines emphasize different details. Some outlets repeat the same fact, while others give different figures. I wanted a reader that preserved those differences instead of flattening them into an uncited summary.

Novum reads public feeds, groups related articles, and presents each event as one story. Briefs, disputes, timelines, answers, and forecasts point back to their sources.

## Goal

My goal was checkable output. Every sentence needed a real article ID. Shared claims needed several citations. Conflicting accounts needed separate sides. When the reporting could not answer a question, the product had to say so.

I applied the same standard to forecasts: a deadline, a yes/no question, a rule written before publication, and later evidence. The public record had to retain misses as well as hits.

## Approach

I kept the core on Laravel and SQLite. A scheduled command reads feeds, and TF-IDF groups articles by lexical similarity. Stories go to a Cloudflare Worker using Workers AI and Llama 3.3 70B. The route requests structured JSON, cleans it, and returns it for a second validation pass.

Ask uses SQLite FTS5 to retrieve recent articles. The server drops unknown citations and unsourced sentences. For forecasts, the Worker proposes rows, `ForecastValidator` checks them, and Laravel stores only valid rows. A daily ledger hashes published fields and sources. Settlement searches later reporting, records a cited outcome, and calculates Brier score.

## Hard parts

The first prompt called shared facts those reported by “all or most” outlets. The model left `shared` empty. Prompt 1 produced no model brief with a shared fact. In prompt 2, I defined shared as a fact reported by two or more articles and rebucketed items by citation count on the server.

Structured output needed defensive parsing. The reusable `$ref` schema was not accepted reliably at the Worker boundary, so I inlined it. Citation IDs arrived in loose forms, including a greater-than sign before an ID or several IDs in one value. The Worker keeps only request IDs. Laravel rejects any sentence containing an unknown ID.

The model could mistake equivalent wording for disagreement or treat “not mentioned” as another side. `BriefValidator` drops absence claims and normalizes number words, time units, and vague quantities before deciding whether sides differ. This reduced false disputes without hiding planted differences.

Forecasts returned empty lists too often until the prompt included a worked example and narrowed when emptiness was valid. Date-only deadlines also conflicted with database timestamps. `ForecastValidator` converts a valid date to the end of that day, then checks the window. If a route is capped or fails validation, Novum falls back or publishes nothing.

## Results

On the fixed eval set, prompt 2 plus checks produced shared facts in 25 of 25 model briefs, up from 0 of 17. All 69 shared facts cited at least two outlets. The system caught 4 of 4 planted disputes. Supported brief sentences remained 88.5%, while unsupported sentences fell from 5.1% to 2.9%. Stored citation validity was 588 of 588. Median server latency was 10.9 seconds and p95 was 22.8 seconds. The current false-dispute rate after server checks is 5 of 21, or 24%, which remains the clearest quality limit.

## What I would do differently

I would design the eval set before the first production prompt. The empty shared section would have been obvious sooner. I would also make schemas flat from the start and treat every field as untrusted at both boundaries.

I would expand the golden set across more days and disagreements, with human labels for paraphrase, negation, and account differences. For forecasts, I would wait for settled outcomes before changing probability wording or scoring. A stable public record matters more than an early claim of accuracy.
