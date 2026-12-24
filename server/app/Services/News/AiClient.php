<?php

namespace App\Services\News;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/*
|--------------------------------------------------------------------------
| AI Client
|--------------------------------------------------------------------------
|
| Sends a story's articles to the brief endpoint (NOVUM_AI_URL) with the
| bearer secret (NOVUM_AI_SECRET) and returns the decoded JSON. The
| request and response contract is in docs/AI-ENDPOINT.md.
|
*/

class AiClient
{
    public const VERSION = 1;

    /**
     * Whether an endpoint is configured.
     *
     * @return bool
     */
    public function enabled()
    {
        return !empty(config('novum.ai_url')) && !empty(config('novum.ai_secret'));
    }

    /**
     * Request a brief. Returns the decoded response, or null on any failure.
     *
     * @param  array  $story  ['id' => string, 'title' => string, 'category' => string]
     * @param  array  $articles  each ['id', 'outlet', 'title', 'description', 'publishedAt', 'link']
     * @param  array  $extra  more body fields, e.g. ['eval' => true, 'prompt' => 1] for eval runs
     * @return array|null
     */
    public function brief(array $story, array $articles, array $extra = [])
    {
        if (!$this->enabled()) {
            return null;
        }

        try {
            $response = Http::withToken(config('novum.ai_secret'))
                ->withUserAgent(config('novum.user_agent'))
                ->acceptJson()
                ->asJson()
                ->timeout(config('novum.ai_timeout', 45))
                ->connectTimeout(10)
                ->post(config('novum.ai_url'), [
                    ...$extra,
                    'version' => self::VERSION,
                    'story' => $story,
                    'articles' => array_values($articles),
                ]);
        } catch (Throwable $e) {
            Log::warning('novum:brief request failed', ['story' => $story['id'] ?? null, 'error' => $e->getMessage()]);
            return null;
        }

        if (!$response->successful()) {
            Log::warning('novum:brief request failed', ['story' => $story['id'] ?? null, 'status' => $response->status()]);
            return null;
        }

        $decoded = json_decode($response->body(), true);

        return is_array($decoded) ? $decoded : null;
    }

    /**
     * Request forecasts for a story. Returns the forecast list, or null on failure.
     */
    public function forecast(array $story, array $articles, string $today): ?array
    {
        if (!$this->enabled()) {
            return null;
        }

        try {
            $response = Http::withToken(config('novum.ai_secret'))
                ->withUserAgent(config('novum.user_agent'))
                ->acceptJson()
                ->asJson()
                ->timeout(config('novum.ai_timeout', 45))
                ->connectTimeout(10)
                ->post(rtrim(config('novum.ai_url'), '/') . '/forecast', [
                    'story' => [
                        ...$story,
                        'articles' => array_values($articles),
                    ],
                    'today' => $today,
                ]);
        } catch (Throwable $e) {
            Log::warning('novum:forecast request failed', ['story' => $story['id'] ?? null, 'error' => $e->getMessage()]);
            return null;
        }

        if (!$response->successful()) {
            Log::warning('novum:forecast request failed', ['story' => $story['id'] ?? null, 'status' => $response->status()]);
            return null;
        }

        $decoded = json_decode($response->body(), true);

        return is_array($decoded) && is_array($decoded['forecasts'] ?? null) ? $decoded['forecasts'] : null;
    }

    /**
     * Settle a forecast against later articles. Returns the decoded response, or null on failure.
     */
    public function resolve(array $forecast, array $articles): ?array
    {
        if (!$this->enabled()) {
            return null;
        }

        try {
            $response = Http::withToken(config('novum.ai_secret'))
                ->withUserAgent(config('novum.user_agent'))
                ->acceptJson()
                ->asJson()
                ->timeout(config('novum.ai_timeout', 45))
                ->connectTimeout(10)
                ->post(rtrim(config('novum.ai_url'), '/') . '/resolve', [
                    'forecast' => $forecast,
                    'articles' => array_values($articles),
                ]);
        } catch (Throwable $e) {
            Log::warning('novum:resolve request failed', ['error' => $e->getMessage()]);
            return null;
        }

        if (!$response->successful()) {
            Log::warning('novum:resolve request failed', ['status' => $response->status()]);
            return null;
        }

        $decoded = json_decode($response->body(), true);

        return is_array($decoded)
            && is_string($decoded['outcome'] ?? null)
            && is_array($decoded['cites'] ?? null)
            && is_string($decoded['note'] ?? null)
                ? $decoded
                : null;
    }

    public function affected(string $subject, array $articles): ?array
    {
        if (!$this->enabled()) {
            return null;
        }

        try {
            $response = Http::withToken(config('novum.ai_secret'))
                ->withUserAgent(config('novum.user_agent'))
                ->acceptJson()
                ->asJson()
                ->timeout(config('novum.ai_timeout', 45))
                ->connectTimeout(10)
                ->post(rtrim(config('novum.ai_url'), '/') . '/affected', [
                    'subject' => $subject,
                    'articles' => array_values(array_map(fn ($article) => [
                        'id' => (string) $article['id'],
                        'outlet' => $article['outlet'],
                        'title' => $article['title'],
                        'description' => $article['description'],
                        'publishedAt' => $article['publishedAt'],
                    ], $articles)),
                ]);
        } catch (Throwable $e) {
            Log::warning('novum:affected request failed', ['error' => $e->getMessage()]);
            return null;
        }

        if (!$response->successful()) {
            Log::warning('novum:affected request failed', ['status' => $response->status()]);
            return null;
        }

        $decoded = json_decode($response->body(), true);

        return is_array($decoded) ? $decoded : null;
    }

    /**
     * Ask the endpoint's judge to label claims against only the sources they cite.
     * Returns the decoded response (['results' => [...], 'meta' => [...]]), or null on any failure.
     *
     * @param  array  $items  each ['id' => string, 'text' => string, 'sources' => [['outlet', 'title', 'description']]]
     * @return array|null
     */
    public function judge(array $items)
    {
        if (!$this->enabled() || empty($items)) {
            return null;
        }

        try {
            $response = Http::withToken(config('novum.ai_secret'))
                ->withUserAgent(config('novum.user_agent'))
                ->acceptJson()
                ->asJson()
                ->timeout(config('novum.ai_timeout', 45))
                ->connectTimeout(10)
                ->post(rtrim(config('novum.ai_url'), '/') . '/judge', ['items' => array_values($items)]);
        } catch (Throwable $e) {
            Log::warning('novum:judge request failed', ['error' => $e->getMessage()]);
            return null;
        }
        if (!$response->successful()) {
            return null;
        }
        $decoded = json_decode($response->body(), true);

        return is_array($decoded) && is_array($decoded['results'] ?? null) ? $decoded : null;
    }
}
