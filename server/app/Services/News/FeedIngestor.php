<?php

namespace App\Services\News;

use App\Models\Category;
use App\Models\NewsArticle;
use Carbon\Carbon;
use Throwable;

/*
|--------------------------------------------------------------------------
| Feed Ingestor
|--------------------------------------------------------------------------
|
| Reads the configured feeds, stores new articles de-duplicated by link,
| and drops articles older than the retention window.
|
*/

class FeedIngestor
{
    public function __construct(
        private FeedFetcher $fetcher,
        private FeedParser $parser,
    ) {
    }

    /**
     * Fetch every configured feed and store new articles.
     *
     * @param  callable|null  $report  fn(string $url, int $stored, ?string $error)
     * @return array{feeds: int, failed: int, stored: int, pruned: int}
     */
    public function ingest(?callable $report = null)
    {
        $summary = ['feeds' => 0, 'failed' => 0, 'stored' => 0, 'pruned' => 0];
        foreach (config('novum.feeds', []) as $feed) {
            $summary['feeds']++;
            $error = null;
            $stored = 0;
            try {
                $body = $this->fetcher->fetch($feed['url'], $error);
                if ($body !== null) {
                    $items = $this->parser->parse($body);
                    if (empty($items)) {
                        $this->fetcher->forget($feed['url']);
                        $error = 'no items';
                    }
                    $stored = $this->store($feed, $items);
                }
            } catch (Throwable $e) {
                $error = $e->getMessage();
            }
            if ($error !== null) {
                $summary['failed']++;
            }
            $summary['stored'] += $stored;
            if ($report !== null) {
                $report($feed['url'], $stored, $error);
            }
        }
        $summary['pruned'] = $this->prune();

        return $summary;
    }

    /**
     * Store parsed items of one feed. Returns how many were new.
     *
     * @param  array  $feed
     * @param  array  $items
     * @param  \Carbon\Carbon|null  $now
     * @return int
     */
    public function store(array $feed, array $items, ?Carbon $now = null)
    {
        $now = ($now ?? now())->copy()->utc();
        $cutoff = $now->copy()->subDays(config('novum.retention_days', 3));
        $items = array_slice($items, 0, max(1, (int) config('novum.max_items_per_feed', 60)));

        $rows = [];
        foreach ($items as $item) {
            $link = $this->normalizeLink($item['link']);
            $hash = NewsArticle::hashLink($link);
            if (isset($rows[$hash])) {
                continue;
            }
            $publishedAt = $item['publishedAt'] ?? null;
            if ($publishedAt === null || $publishedAt->greaterThan($now)) {
                $publishedAt = $now->copy();
            }
            if ($publishedAt->lessThan($cutoff)) {
                continue;
            }
            $rows[$hash] = [
                NewsArticle::LINK_HASH => $hash,
                NewsArticle::LINK => $link,
                NewsArticle::OUTLET => $feed['outlet'],
                NewsArticle::OUTLET_URL => $feed['outlet_url'] ?? null,
                NewsArticle::FEED_URL => $feed['url'],
                NewsArticle::TITLE => mb_substr($item['title'], 0, 500),
                NewsArticle::DESCRIPTION => $item['description'],
                NewsArticle::IMAGE => $item['image'],
                NewsArticle::CATEGORY => $this->mapCategory($item['categories'] ?? [], $link, $feed['category'] ?? 'top'),
                NewsArticle::PUBLISHED_AT => $publishedAt,
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }
        if (empty($rows)) {
            return 0;
        }

        $known = NewsArticle::whereIn(NewsArticle::LINK_HASH, array_keys($rows))
            ->pluck(NewsArticle::LINK_HASH)
            ->all();
        $rows = array_diff_key($rows, array_flip($known));
        foreach (array_chunk(array_values($rows), 100) as $chunk) {
            NewsArticle::insertOrIgnore($chunk);
        }

        return count($rows);
    }

    /**
     * Delete articles older than the retention window.
     *
     * @param  \Carbon\Carbon|null  $now
     * @return int
     */
    public function prune(?Carbon $now = null)
    {
        $cutoff = ($now ?? now())->copy()->utc()->subDays(config('novum.retention_days', 3));

        return NewsArticle::where(NewsArticle::PUBLISHED_AT, '<', $cutoff)->delete();
    }

    /**
     * Map an item's own tags, or its link path, to a Novum category slug.
     *
     * @param  string[]  $categories
     * @param  string  $link
     * @param  string  $fallback
     * @return string
     */
    public function mapCategory(array $categories, string $link, string $fallback)
    {
        $known = array_merge(Category::CATEGORIES, Category::CATEGORIES_EXT);
        $keywords = config('novum.category_keywords', []);

        $terms = [];
        foreach ($categories as $category) {
            $terms[] = strtolower(trim($category));
            foreach (preg_split('/[\s\/,&|>]+/', strtolower($category)) as $word) {
                $terms[] = $word;
            }
        }
        $path = strtolower((string) parse_url($link, PHP_URL_PATH));
        $pathTerms = array_filter(explode('/', $path));

        foreach ([$terms, $pathTerms] as $candidates) {
            $candidates = array_values(array_filter(array_unique($candidates)));
            foreach ($keywords as $slug => $words) {
                if (in_array($slug, $known, true) && !empty(array_intersect($candidates, $words))) {
                    return $slug;
                }
            }
        }

        return in_array($fallback, $known, true) ? $fallback : 'top';
    }

    /**
     * Trim tracking parameters so the same article is stored once.
     *
     * @param  string  $link
     * @return string
     */
    public function normalizeLink(string $link)
    {
        $link = trim($link);
        $parts = parse_url($link);
        if ($parts === false || empty($parts['host'])) {
            return $link;
        }
        $query = [];
        if (!empty($parts['query'])) {
            parse_str($parts['query'], $query);
            $query = array_filter($query, function ($key) {
                $key = strtolower((string) $key);
                return !str_starts_with($key, 'utm_') && !in_array($key, ['cmp', 'at_medium', 'at_campaign', 'ito', 'traffic_source', 'ref', 'smid'], true);
            }, ARRAY_FILTER_USE_KEY);
        }

        return strtolower($parts['scheme'] ?? 'https') . '://' . strtolower($parts['host'])
            . (isset($parts['port']) ? ':' . $parts['port'] : '')
            . ($parts['path'] ?? '/')
            . (!empty($query) ? '?' . http_build_query($query) : '');
    }
}
