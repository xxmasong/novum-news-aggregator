# 003 Reader: follow, save, why, offline, status

## User stories
1. As a reader without an account, I follow a category or a search topic and see a Following feed on Home.
2. As a reader, I save a story with a bookmark and find it on a Saved page, even offline.
3. As a reader on a personalized feed, I see one line saying why a story is there.
4. As a signed-in reader, my follows and saved stories sync across devices; what I had on this device is merged in when I sign in.
5. As anyone, I open /status and see when the news was last read, which feeds work, and 24h counts.

## Acceptance criteria
- Follow buttons on category pages (not "Top stories"), story pages (the story's category) and search results (the keyword).
- Home has a Feed dropdown: Top stories / Following (n). The Following feed merges stories that match follows, newest first.
- Bookmark on every story card and on the story page. Saved page lists saved stories, filters by category, lists follows with unfollow.
- Saved stories open offline from IndexedDB; offline, unsaved cards are greyed with "Not saved for offline".
- With follows, cards show "Because you follow X" or "Covered by N outlets".
- Server keeps user_follows and user_saved_stories (with a snapshot, so a saved story survives the 3-day cleanup); POST /api/account/reader/sync returns the union.
- The ingest records each feed's last success and error; GET /api/news/status reports state ok/degraded/down/stale/unknown honestly.
- 390, 820, 1440 wide: content first, dropdowns over button rows, 44px targets, no underlines, dark and light.
