<?php

namespace App\Services\News;

use App\Models\NewsArticle;
use App\Models\NewsStory;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Throwable;

/*
|--------------------------------------------------------------------------
| Ask Retriever
|--------------------------------------------------------------------------
|
| Finds the recent articles that can answer a reader's question. Ranks the
| last 72 hours of articles with SQLite FTS5 (bm25, title weighted) when the
| index exists, otherwise with TF-IDF in PHP. Both paths then require the
| article to cover most of the question's rare words, boost articles whose
| story title matches, whose story has more outlets and that are newer, and
| pick a short list with at most two articles per story and a spread of
| outlets.
|
*/

class AskRetriever
{
    public const FTS_TABLE = 'news_articles_fts';

    private const EXTRA_STOPWORDS = [
        'happened', 'happen', 'happening', 'happens', 'whats', 'what\'s', 'know', 'going', 'tell', 'explain',
        'anything', 'something', 'thing', 'things', 'any', 'novum', 'articles', 'article', 'story', 'stories',
        'recent', 'recently', 'yesterday', 'tonight', 'morning', 'please', 'give', 'summary', 'summarize',
        'current', 'currently', 'situation', 'status', 'did', 'does', 'is', 'are', 'there', 'been',
    ];

    private const BASE_STOPWORDS = [
        'a', 'about', 'after', 'again', 'all', 'also', 'am', 'an', 'and', 'any', 'are', 'as', 'at', 'be', 'been',
        'before', 'being', 'but', 'by', 'can', 'could', 'do', 'does', 'for', 'from', 'get', 'had', 'has', 'have',
        'he', 'her', 'his', 'how', 'i', 'if', 'in', 'into', 'is', 'it', 'its', 'just', 'me', 'more', 'most', 'my',
        'new', 'news', 'no', 'not', 'now', 'of', 'on', 'or', 'our', 'over', 'said', 'say', 'says', 'she', 'so',
        'some', 'than', 'that', 'the', 'their', 'them', 'then', 'there', 'these', 'they', 'this', 'those', 'to',
        'today', 'up', 'us', 'was', 'we', 'were', 'what', 'when', 'where', 'which', 'while', 'who', 'whom', 'why',
        'will', 'with', 'would', 'you', 'your', 'latest', 'update', 'updates', 'week', 'day',
    ];

    /** Share of the question's word weight an article must contain. */
    private const MIN_COVERAGE = 0.6;

    /** Share an article needs when its story as a whole covers the question. */
    private const MIN_STORY_SHARE = 0.3;

    private array $stopwords;
    private ?bool $fts;

    /**
     * @param  bool|null  $useFts  null: use FTS5 when the index exists
     */
    public function __construct(?bool $useFts = null)
    {
        $this->stopwords = array_flip(array_merge(self::BASE_STOPWORDS, self::EXTRA_STOPWORDS));
        $this->fts = $useFts;
    }

    /**
     * Search words of a question, lower case, deduplicated, at most 8.
     *
     * @return string[]
     */
    public function tokens(string $text)
    {
        $words = preg_split('/[^\p{L}\p{N}]+/u', mb_strtolower($text), -1, PREG_SPLIT_NO_EMPTY);
        $out = [];
        foreach ($words as $word) {
            if (mb_strlen($word) < 2 || isset($this->stopwords[$word]) || isset($out[$word])) {
                continue;
            }
            $out[$word] = true;
        }

        return array_slice(array_keys($out), 0, 8);
    }

    public function usesFts()
    {
        if ($this->fts === null) {
            try {
                $this->fts = DB::getDriverName() === 'sqlite' && Schema::hasTable(self::FTS_TABLE);
            } catch (Throwable $e) {
                $this->fts = false;
            }
        }

        return $this->fts;
    }

    /**
     * The articles to answer from, best first.
     *
     * @return array<int, array{id: string, storyId: ?string, outlet: string, outletUrl: ?string, title: string, description: ?string, link: string, image: ?string, publishedAt: string, score: float}>
     */
    public function retrieve(string $question, int $limit = 10, int $hours = 72)
    {
        $tokens = $this->tokens($question);
        if (!$tokens) {
            return [];
        }
        $since = Carbon::now()->subHours($hours);

        $candidates = null;
        if ($this->usesFts()) {
            try {
                $candidates = $this->ftsCandidates($tokens, $since);
            } catch (Throwable $e) {
                $candidates = null;
            }
        }
        if ($candidates === null) {
            $candidates = $this->tfidfCandidates($tokens, $since);
        }

        return $this->select($this->rank($candidates, $tokens, $since, $hours), $limit);
    }

    /**
     * Candidates from the FTS5 index: [articles keyed by id, relevance by id, idf by token].
     */
    private function ftsCandidates(array $tokens, Carbon $since)
    {
        $sinceValue = $since->toDateTimeString();
        $terms = array_map(fn ($t) => '"' . str_replace('"', '', $this->stem($t)) . '"' . (mb_strlen($t) >= 4 ? '*' : ''), $tokens);

        $total = max(1, NewsArticle::where(NewsArticle::PUBLISHED_AT, '>=', $sinceValue)->count());
        $idf = [];
        foreach ($tokens as $i => $token) {
            $df = (int) DB::selectOne(
                'SELECT count(*) AS n FROM ' . self::FTS_TABLE . ' f JOIN news_articles a ON a.id = f.rowid WHERE ' . self::FTS_TABLE . ' MATCH ? AND a.published_at >= ?',
                [$terms[$i], $sinceValue],
            )->n;
            $idf[$token] = log(($total + 1) / ($df + 0.5));
        }

        $rows = DB::select(
            'SELECT a.*, -bm25(' . self::FTS_TABLE . ', 3.0, 1.0) AS relevance FROM ' . self::FTS_TABLE . ' f JOIN news_articles a ON a.id = f.rowid'
            . ' WHERE ' . self::FTS_TABLE . ' MATCH ? AND a.published_at >= ? ORDER BY bm25(' . self::FTS_TABLE . ', 3.0, 1.0) LIMIT 120',
            [implode(' OR ', $terms), $sinceValue],
        );

        $articles = [];
        $relevance = [];
        foreach ($rows as $row) {
            $articles[(string) $row->id] = (array) $row;
            $relevance[(string) $row->id] = max(0.0, (float) $row->relevance);
        }

        return [$articles, $relevance, $idf];
    }

    /**
     * Candidates scored with TF-IDF over the recent articles.
     */
    private function tfidfCandidates(array $tokens, Carbon $since)
    {
        $rows = NewsArticle::query()
            ->where(NewsArticle::PUBLISHED_AT, '>=', $since->toDateTimeString())
            ->get()
            ->map(fn ($a) => $a->getAttributes())
            ->all();

        $total = max(1, count($rows));
        $df = array_fill_keys($tokens, 0);
        $words = [];
        foreach ($rows as $row) {
            $id = (string) $row['id'];
            $words[$id] = [$this->words($row['title']), $this->words($row['description'] ?? '')];
            foreach ($tokens as $token) {
                if ($this->count($token, $words[$id][0]) + $this->count($token, $words[$id][1]) > 0) {
                    $df[$token]++;
                }
            }
        }
        $idf = [];
        foreach ($tokens as $token) {
            $idf[$token] = log(($total + 1) / ($df[$token] + 0.5));
        }

        $articles = [];
        $relevance = [];
        foreach ($rows as $row) {
            $id = (string) $row['id'];
            [$title, $description] = $words[$id];
            $score = 0.0;
            foreach ($tokens as $token) {
                $tf = 3 * $this->count($token, $title) + $this->count($token, $description);
                if ($tf > 0) {
                    $score += (1 + log($tf)) * $idf[$token];
                }
            }
            if ($score > 0) {
                $articles[$id] = $row;
                $relevance[$id] = $score;
            }
        }

        return [$articles, $relevance, $idf];
    }

    /**
     * Final score: relevance scaled by question coverage, story title match, outlets and age.
     */
    private function rank(array $candidates, array $tokens, Carbon $since, int $hours)
    {
        [$articles, $relevance, $idf] = $candidates;
        if (!$articles) {
            return [];
        }
        $idfTotal = array_sum($idf) ?: 1.0;
        $top = max($relevance) ?: 1.0;

        $storyIds = array_values(array_unique(array_filter(array_column($articles, 'story_id'))));
        $stories = $storyIds
            ? NewsStory::whereIn('id', $storyIds)->get(['id', NewsStory::TITLE, NewsStory::SOURCE_COUNT])->keyBy('id')
            : collect();

        $now = Carbon::now()->getTimestamp();
        $span = max(1, $hours * 3600);
        $ranked = [];
        // Which question words each article holds, and which its story holds across its matching articles.
        $matched = [];
        $pooled = [];
        foreach ($articles as $id => $row) {
            $words = array_merge($this->words($row['title']), $this->words($row['description'] ?? ''));
            $matched[$id] = array_values(array_filter($tokens, fn ($token) => $this->count($token, $words) > 0));
            if (!empty($row['story_id'])) {
                $pooled[$row['story_id']] = array_unique(array_merge($pooled[$row['story_id']] ?? [], $matched[$id]));
            }
        }
        $weight = fn (array $list) => array_sum(array_map(fn ($token) => $idf[$token], $list)) / $idfTotal;

        foreach ($articles as $id => $row) {
            $coverage = $weight($matched[$id]);
            // An article must hold most of the question, or hold part of it inside a story that holds most of it.
            $storyCoverage = !empty($row['story_id']) ? $weight($pooled[$row['story_id']]) : 0.0;
            if (count($tokens) > 1 && $coverage < self::MIN_COVERAGE
                && !($coverage >= self::MIN_STORY_SHARE && $storyCoverage >= self::MIN_COVERAGE)) {
                continue;
            }

            $story = !empty($row['story_id']) ? $stories->get($row['story_id']) : null;
            $storyMatch = 0.0;
            if ($story) {
                $storyWords = $this->words($story->title);
                foreach ($tokens as $token) {
                    if ($this->count($token, $storyWords) > 0) {
                        $storyMatch += $idf[$token];
                    }
                }
                $storyMatch /= $idfTotal;
            }
            $sources = $story ? min(6, (int) $story->source_count) : 1;
            $published = Carbon::parse($row['published_at']);
            $age = max(0, min($span, $now - $published->getTimestamp()));

            $score = ($relevance[$id] / $top)
                * (0.5 + 0.5 * $coverage)
                * (1 + 0.4 * $storyMatch)
                * (1 + 0.05 * ($sources - 1))
                * (1 + 0.25 * (1 - $age / $span));

            $ranked[] = [
                'id' => (string) $id,
                'storyId' => $row['story_id'] ?: null,
                'outlet' => (string) $row['outlet'],
                'outletUrl' => $row['outlet_url'] ?? null,
                'title' => (string) $row['title'],
                'description' => isset($row['description']) ? mb_substr((string) $row['description'], 0, 600) : null,
                'link' => (string) $row['link'],
                'image' => $row['image'] ?? null,
                'publishedAt' => $published->utc()->toIso8601ZuluString(),
                'score' => round($score, 6),
            ];
        }

        usort($ranked, fn ($a, $b) => [$b['score'], $b['publishedAt'], $a['id']] <=> [$a['score'], $a['publishedAt'], $b['id']]);

        // Drop the long tail: anything far below the best match.
        $best = $ranked[0]['score'] ?? 0;

        return array_values(array_filter($ranked, fn ($a) => $a['score'] >= $best * 0.2));
    }

    /**
     * Pick at most $limit articles: first one per story with a spread of
     * outlets, then a second from another outlet for the strongest stories.
     *
     * @param  array  $ranked  best first, each with id, storyId, outlet, score
     */
    public function select(array $ranked, int $limit = 10)
    {
        $limit = max(1, min(12, $limit));
        $perStory = [];
        $perOutlet = [];
        $picked = [];
        $take = function ($article) use (&$perStory, &$perOutlet, &$picked) {
            $story = $article['storyId'] ?? ('a' . $article['id']);
            $perStory[$story][] = $article['outlet'];
            $perOutlet[$article['outlet']] = ($perOutlet[$article['outlet']] ?? 0) + 1;
            $picked[$article['id']] = $article;
        };

        foreach ($ranked as $article) {
            if (count($picked) >= $limit) break;
            $story = $article['storyId'] ?? ('a' . $article['id']);
            if (isset($perStory[$story]) || ($perOutlet[$article['outlet']] ?? 0) >= 2) continue;
            $take($article);
        }
        foreach ($ranked as $article) {
            if (count($picked) >= $limit) break;
            if (isset($picked[$article['id']])) continue;
            $story = $article['storyId'] ?? ('a' . $article['id']);
            $outlets = $perStory[$story] ?? [];
            if (count($outlets) >= 2 || in_array($article['outlet'], $outlets, true) || ($perOutlet[$article['outlet']] ?? 0) >= 3) continue;
            $take($article);
        }

        $out = array_values($picked);
        usort($out, fn ($a, $b) => [$b['score'], $a['id']] <=> [$a['score'], $b['id']]);

        return $out;
    }

    /** @return string[] */
    private function words(?string $text)
    {
        return preg_split('/[^\p{L}\p{N}]+/u', mb_strtolower((string) $text), -1, PREG_SPLIT_NO_EMPTY);
    }

    /** A search word without a plural or verb ending, so "talks" finds "talk" and "talking". */
    private function stem(string $token)
    {
        if (mb_strlen($token) >= 5) {
            foreach (['ing', 'ed', 'es', 's'] as $suffix) {
                if (str_ends_with($token, $suffix) && mb_strlen($token) - strlen($suffix) >= 4) {
                    return mb_substr($token, 0, mb_strlen($token) - strlen($suffix));
                }
            }
        }

        return $token;
    }

    /** Occurrences of a search word: exact, or by its stem as a prefix for words of four letters or more. */
    private function count(string $token, array $words)
    {
        $n = 0;
        $prefix = mb_strlen($token) >= 4 ? $this->stem($token) : null;
        foreach ($words as $word) {
            if ($word === $token || ($prefix !== null && str_starts_with($word, $prefix))) {
                $n++;
            }
        }

        return $n;
    }
}
