# 004 Forecasts: news that tells you what happens next

## Why
Readers don't want more news; they want to know what is likely to happen next, how likely it is, and what to do now. No product joins all four steps: group the news, show who is affected and why (with sources), give a dated probability that can be checked, and score it in public. Research: docs/research (the forecast research page).

## Users and jobs
- Households (Philippines first): budget ahead for fuel, food, electricity, inflation, the peso rate and typhoons.
- Small businesses: supplier costs, demand, FX, regulation, their own industry.
- Investors and professionals: "is company X affected by this news?"

## User stories
1. As a reader, I open Novum and see "What's coming": 3–5 forecast cards for today, each with a plain headline, a likelihood as a word and "N in 10", a range where it applies, the chance it won't happen, one action, and 2–3 sources.
2. As a reader, I type a company, product or place ("Netflix", "rice", "Cebu") into "Is X affected?" and get the exposure (none, low, moderate, high), the reasons as a chain, and a source on every step.
3. As a reader, I open "Track record" and see in plain words how often we were right ("Of our last 20 'likely' calls, 14 happened"), every miss, and how we compare with a coin flip and the base rate.
4. As a reader, I follow a forecast area (prices, money, markets, weather, jobs and tech) and see only those cards first.
5. As a team (from the Dealflow merge), we keep a research board per company: Watching → Researching → Affected → Prediction, with notes, company facts with sources, and a history.

## Acceptance criteria
- Every forecast has: a question, a deadline, a pass/fail rule written before publishing, a probability (0.01–0.99), the sources, and a status (open, resolved yes, resolved no, could not resolve).
- A forecast can't be edited after it's published. Corrections create a new forecast that links to the old one.
- Each day, the ledger publishes a SHA-256 fingerprint of all new forecast rows (stored and shown on the track record page).
- Resolution records the outcome, the source and the time. Brier score = (p − outcome)²; the page shows the mean Brier score, a 90-day rolling score, a "likely calls that happened" count, and skill against a 50% baseline.
- Wording rules: no buy/sell calls, no price targets, the same content for every reader, a disclaimer on every forecast page, only the headline + link + 1–2 sentence snippet from sources.
- Works on 390, 820 and 1440 widths; dark and light; installable; numbers in text are ≥ 13px; 44px tap targets.
- AI stays inside the free daily budget: embed and group everything, triage with a small model, deep-analyse only the top 50–100 events a day; when the budget runs out, cards fall back to "Not enough data today" rather than inventing.

## Out of scope for v1
Facebook sentiment (no legal access), real-time stock prices, personal financial advice, running weather models ourselves, payments (Xeno: payment is not a blocker).
