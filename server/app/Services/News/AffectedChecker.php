<?php

namespace App\Services\News;

use App\Models\Forecast;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;

/*
|--------------------------------------------------------------------------
| Affected Checker
|--------------------------------------------------------------------------
|
| "Is it affected?": reads recent articles about a subject, asks the model
| for a cited chain and falls back to the matching articles when the model
| is off or fails. Used by POST /api/news/affected and the research board.
|
*/

class AffectedChecker
{
    public const DISCLAIMER = 'Based only on recent news. Not financial advice.';
    public const NOT_MENTIONED = "Recent news doesn't mention this.";
    public const UNCLEAR = 'These recent stories mention it. Read them to judge the effect.';

    public function __construct(
        private AskRetriever $retriever,
        private AiClient $client,
        private AffectedValidator $validator,
    ) {
    }

    public static function cacheKey(string $subject): string
    {
        return 'novum:affected:' . sha1(mb_strtolower($subject));
    }

    /** The last cached result for a subject, without reading articles or calling the model. */
    public function cached(string $subject): ?array
    {
        $cached = Cache::get(self::cacheKey($subject));

        return is_array($cached) ? $cached : null;
    }

    /** The full result for a subject: level, summary, cited steps, sources and related forecasts. */
    public function check(string $subject): array
    {
        $cached = $this->cached($subject);
        if ($cached !== null) {
            return $cached;
        }

        $articles = $this->retriever->retrieve($subject, 12, 72);
        if (!$articles) {
            return $this->result($subject, [
                'level' => 'none',
                'summary' => self::NOT_MENTIONED,
                'steps' => [],
                'watch' => '',
            ], [], true);
        }

        $result = $this->client->enabled()
            ? $this->validator->validate($this->client->affected($subject, $articles), array_column($articles, 'id'))
            : null;

        if ($result === null) {
            $result = ['level' => 'unclear', 'summary' => self::UNCLEAR, 'steps' => [], 'watch' => ''];
        }

        return $this->result($subject, $result, $articles, $result['level'] !== 'unclear' || $result['summary'] !== self::UNCLEAR);
    }

    /**
     * Open forecasts whose question contains the subject (case-insensitive), newest first.
     * Pass `$open` to reuse one query of open forecasts for many subjects.
     */
    public function forecasts(string $subject, int $limit = 3, ?Collection $open = null): array
    {
        $open ??= self::openForecasts();

        return $open
            ->filter(fn (Forecast $forecast) => mb_stripos($forecast->question, $subject) !== false)
            ->take($limit)
            ->map(fn (Forecast $forecast) => [
                'id' => $forecast->id,
                'question' => $forecast->question,
                'probability' => $forecast->probability,
                'deadline_at' => $forecast->deadline_at->utc()->toIso8601ZuluString(),
            ])
            ->values()
            ->all();
    }

    public static function openForecasts(): Collection
    {
        return Forecast::query()
            ->where('status', 'open')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->get(['id', 'question', 'probability', 'deadline_at']);
    }

    private function result(string $subject, array $result, array $articles, bool $cache): array
    {
        $data = [
            'subject' => $subject,
            ...$result,
            'sources' => array_map(fn ($article) => [
                'id' => (string) $article['id'],
                'outlet' => $article['outlet'],
                'title' => $article['title'],
                'link' => $article['link'],
                'publishedAt' => $article['publishedAt'],
            ], $articles),
            'forecasts' => $this->forecasts($subject),
            'disclaimer' => self::DISCLAIMER,
        ];
        if ($cache) {
            Cache::put(self::cacheKey($subject), $data, now()->addHours(6));
        }

        return $data;
    }
}
