<?php

namespace App\Http\Controllers\News;

use App\Console\Commands\NovumIngest;
use App\Http\Controllers\Controller;
use App\Models\NewsArticle;
use App\Models\NewsFeedStatus;
use App\Models\NewsStory;
use Carbon\Carbon;
use Illuminate\Support\Facades\Cache;

/*
|--------------------------------------------------------------------------
| Status Controller
|--------------------------------------------------------------------------
|
| Public health of the ingest: when it last ran, which configured feeds
| work, and how much was collected in the last 24 hours.
|
*/

class StatusController extends Controller
{
    public const STATUS = 'status';
    public function status()
    {
        $now = now()->utc();
        $since = $now->copy()->subDay();
        $staleAfter = max(1, (int) config('novum.status_stale_minutes', 120));

        $rows = NewsFeedStatus::all()->keyBy('url');
        $feeds = collect(config('novum.feeds', []))->map(function ($feed) use ($rows) {
            $row = $rows->get($feed['url']);
            $state = $row === null ? 'unchecked' : ($row->isOk() ? 'ok' : 'failing');

            return [
                'outlet' => $feed['outlet'],
                'category' => $feed['category'] ?? 'top',
                'url' => $feed['url'],
                'state' => $state,
                'lastSuccessAt' => $this->iso($row?->last_success_at),
                'lastErrorAt' => $this->iso($row?->last_error_at),
                'error' => $state === 'failing' ? $row->last_error : null,
            ];
        })->values();

        $lastRun = Cache::get(NovumIngest::LAST_RUN);
        $lastIngestAt = $lastRun ?: $this->iso($rows->max('last_checked_at'));
        $stale = $lastIngestAt === null || Carbon::parse($lastIngestAt)->lessThan($now->copy()->subMinutes($staleAfter));
        $failing = $feeds->where('state', 'failing')->count();
        $ok = $feeds->where('state', 'ok')->count();

        $state = match (true) {
            $lastIngestAt === null => 'unknown',
            $stale => 'stale',
            $ok === 0 && $failing > 0 => 'down',
            $failing > 0 => 'degraded',
            default => 'ok',
        };

        return response()->json([
            'state' => $state,
            'checkedAt' => $now->toIso8601ZuluString(),
            'lastIngestAt' => $lastIngestAt,
            'staleAfterMinutes' => $staleAfter,
            'feeds' => [
                'total' => $feeds->count(),
                'ok' => $ok,
                'failing' => $failing,
                'unchecked' => $feeds->where('state', 'unchecked')->count(),
                'list' => $feeds->all(),
            ],
            'last24h' => [
                'articles' => NewsArticle::where(NewsArticle::PUBLISHED_AT, '>=', $since)->count(),
                'stories' => NewsStory::where(NewsStory::LATEST_AT, '>=', $since)->count(),
            ],
            'totals' => [
                'articles' => NewsArticle::count(),
                'stories' => NewsStory::count(),
            ],
        ], 200, ['Cache-Control' => 'public, max-age=60'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    private function iso($value): ?string
    {
        return $value ? Carbon::parse($value)->utc()->toIso8601ZuluString() : null;
    }
}
