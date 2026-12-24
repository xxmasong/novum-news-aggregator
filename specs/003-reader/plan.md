# Plan

- **Server (Laravel):** migration `2026_12_24_100001_create_reader_tables` (user_follows, user_saved_stories, news_feed_status). Plain Eloquent models. `Account\ReaderController` (follows, save, unsave, sync) behind `auth:sanctum` under `/api/account`; `News\StatusController` public under `/api/news/status`. Routes added to RoutesTable via `ReaderRouteProps`. Ingest callback calls `NewsFeedStatus::record`.
- **Client:** IndexedDB store (`services/ReaderStore.ts`) is the device source of truth; `ReaderContextProvider` loads it, syncs on sign-in, mirrors changes to the API when signed in. Data owned by a signed-out account is cleared on next load. Pure helpers in `lib/reader.ts` (match, reason, merge) with vitest tests.
- **Offline:** production serves the front door's `/sw.js`, so it now keeps the app page as an offline shell, caches hashed `/assets/`, keeps the last story lists, and serves saved-story images from `novum-saved-images` (filled by the app on save).
- **Public status:** the front door lets visitors without a session reach `/api/news/status` and a plain `/status` page; signed-in visitors get the app's /status page.
- Keyword follows come from search; story pages follow the category because the stories API does not expose TF-IDF terms.
