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
     * @return array|null
     */
    public function brief(array $story, array $articles)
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
}
