# Tasks: Ask the news

- [x] FTS5 migration with triggers, TF-IDF fallback
- [x] AskRetriever ranking, coverage filter and diverse selection
- [x] AskValidator strict citation checks
- [x] AskClient, AskController, route, rate limit, cache, no-endpoint fallback
- [x] .env.example and docs/ASK-API.md
- [x] phpunit: retrieval (both engines), validation, endpoint with Http::fake
- [x] Worker workers/ask/worker.js, KV namespace novum-ask-usage, deployed with subdomain
- [ ] Worker secret NOVUM_ASK_SECRET set on Cloudflare (blocked: needs owner approval)
- [ ] 5 live questions against the deployed Worker (blocked on the secret)
- [x] Client page, header entry, route
- [x] /awwwards pass: fluid type, answer reveal motion, reduced motion
- [x] impeccable detect on changed client folders
- [x] Client build
