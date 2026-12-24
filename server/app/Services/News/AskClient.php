<?php

namespace App\Services\News;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/*
|--------------------------------------------------------------------------
| Ask Client
|--------------------------------------------------------------------------
|
| Sends a question and its retrieved articles to the novum-ask Worker
| (NOVUM_ASK_URL) with the bearer secret (NOVUM_ASK_SECRET). Returns the
| decoded JSON, or null on any failure. Contract: docs/ASK-API.md.
|
*/

class AskClient
{
    public const VERSION = 1;

    public function enabled()
    {
        return !empty(config('novum_ask.url')) && !empty(config('novum_ask.secret'));
    }

    /**
     * @param  string  $question
     * @param  array  $articles  each ['id', 'outlet', 'title', 'description', 'publishedAt']
     * @return array|null
     */
    public function ask(string $question, array $articles)
    {
        if (!$this->enabled()) {
            return null;
        }

        try {
            $response = Http::withToken(config('novum_ask.secret'))
                ->withUserAgent(config('novum.user_agent'))
                ->acceptJson()
                ->asJson()
                ->timeout(config('novum_ask.timeout', 30))
                ->connectTimeout(10)
                ->post(config('novum_ask.url'), [
                    'version' => self::VERSION,
                    'question' => $question,
                    'now' => now()->utc()->toIso8601ZuluString(),
                    'articles' => array_values(array_map(fn ($a) => [
                        'id' => (string) $a['id'],
                        'outlet' => $a['outlet'],
                        'title' => $a['title'],
                        'description' => $a['description'],
                        'publishedAt' => $a['publishedAt'],
                    ], $articles)),
                ]);
        } catch (Throwable $e) {
            Log::warning('novum:ask request failed', ['error' => $e->getMessage()]);
            return null;
        }

        if (!$response->successful()) {
            Log::warning('novum:ask request failed', ['status' => $response->status()]);
            return null;
        }

        $decoded = json_decode($response->body(), true);

        return is_array($decoded) ? $decoded : null;
    }
}
