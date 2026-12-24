<?php

namespace App\Services\News;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

/*
|--------------------------------------------------------------------------
| Feed Fetcher
|--------------------------------------------------------------------------
|
| Downloads feeds politely: one request at a time with a pause between
| them, a Novum User-Agent, short timeouts, and conditional requests so an
| unchanged feed costs the outlet a 304 instead of a full download.
|
*/

class FeedFetcher
{
    private const CACHE_PREFIX = 'novum:feed:';

    private ?float $lastRequestAt = null;

    /**
     * Fetch one feed. Returns the body, or null when it is unchanged or failed.
     *
     * @param  string  $url
     * @param  string|null  $error
     * @return string|null
     */
    public function fetch(string $url, ?string &$error = null)
    {
        $this->pause();
        $cacheKey = self::CACHE_PREFIX . sha1($url);
        $validators = Cache::get($cacheKey, []);
        $headers = ['Accept' => 'application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.8, */*;q=0.5'];
        if (!empty($validators['etag'])) {
            $headers['If-None-Match'] = $validators['etag'];
        }
        if (!empty($validators['modified'])) {
            $headers['If-Modified-Since'] = $validators['modified'];
        }

        try {
            $response = Http::withUserAgent(config('novum.user_agent'))
                ->withHeaders($headers)
                ->timeout(config('novum.timeout', 10))
                ->connectTimeout(config('novum.connect_timeout', 5))
                ->get($url);
        } catch (Throwable $e) {
            $error = $e->getMessage();
            Log::warning('novum:ingest feed failed', ['url' => $url, 'error' => $error]);
            return null;
        } finally {
            $this->lastRequestAt = microtime(true);
        }

        if ($response->status() === 304) {
            return null;
        }
        if (!$response->successful()) {
            $error = 'HTTP ' . $response->status();
            Log::warning('novum:ingest feed failed', ['url' => $url, 'error' => $error]);
            return null;
        }

        $etag = $response->header('ETag');
        $modified = $response->header('Last-Modified');
        if ($etag !== '' || $modified !== '') {
            Cache::put($cacheKey, ['etag' => $etag, 'modified' => $modified], now()->addDays(2));
        }

        return $response->body();
    }

    /**
     * Forget the conditional-request validators of a feed.
     *
     * @param  string  $url
     */
    public function forget(string $url)
    {
        Cache::forget(self::CACHE_PREFIX . sha1($url));
    }

    private function pause()
    {
        $pause = max(0, (int) config('novum.pause_ms', 500)) / 1000;
        if ($this->lastRequestAt !== null && $pause > 0) {
            $wait = $pause - (microtime(true) - $this->lastRequestAt);
            if ($wait > 0) {
                usleep((int) ($wait * 1000000));
            }
        }
    }
}
