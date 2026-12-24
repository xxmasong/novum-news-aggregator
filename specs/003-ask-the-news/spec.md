# Spec: Ask the news

## User stories
1. As a reader, I ask "What happened with the Iran talks today?" and get a short answer from Novum's own recent articles, so I don't have to open ten tabs.
2. As a reader, I can check every line: each sentence shows numbered sources, and tapping one highlights that source card.
3. As a reader, when Novum has nothing on my question, it says so plainly instead of making something up.
4. As a reader with no question in mind, I can tap a suggestion built from today's top stories, and after an answer, tap a follow-up.

## Acceptance criteria
- Answers use only articles from the last 72 hours; no outside knowledge.
- Every sentence cites at least one returned source; any cite not in the sources is dropped on the server.
- Unanswerable questions return zero sentences and "Novum's recent articles don't cover that."
- Without the AI endpoint, the page shows the most relevant articles with "Answers are unavailable right now; here are the most relevant articles."
- Questions are 3–300 characters; 5 asks a minute per IP; same question answered from cache for 15 minutes.
- Header has an Ask icon button (44px) on every page. The page works at 390, 820 and 1440 px, dark and light, with no underlined links, and respects reduced motion.
