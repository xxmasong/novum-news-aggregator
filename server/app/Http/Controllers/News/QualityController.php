<?php

namespace App\Http\Controllers\News;

use App\Http\Controllers\Controller;
use App\Models\NewsStory;
use App\Traits\Responser;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response;

/*
|--------------------------------------------------------------------------
| Quality
|--------------------------------------------------------------------------
|
| GET /api/news/quality: the latest offline eval (evals/results/latest.json,
| written by `php artisan novum:eval`) plus live stats from the database.
| The shape is in docs/STORIES-API.md.
|
*/

class QualityController extends Controller
{
    use Responser;

    public const QUALITY = 'quality';
    public const CACHE_KEY = 'novum:quality';

    public function quality()
    {
        $data = Cache::remember(self::CACHE_KEY, 300, fn () => [
            'eval' => $this->evalSummary(),
            'live' => $this->liveStats(),
        ]);

        return $this->respond('', ['data' => $data], [], Response::HTTP_OK);
    }

    private function evalSummary()
    {
        $file = config('novum.eval_dir', base_path('evals')) . '/results/latest.json';
        $results = is_file($file) ? json_decode((string) file_get_contents($file), true) : null;
        if (!is_array($results) || !is_array($results['runs'] ?? null)) {
            return null;
        }

        $runs = [];
        foreach ($results['runs'] as $label => $run) {
            $runs[] = [
                'label' => (string) $label,
                'ranAt' => $run['ranAt'] ?? null,
                'config' => $run['config'] ?? null,
                'summary' => $run['summary'] ?? null,
            ];
        }

        return ['golden' => $results['golden'] ?? null, 'updatedAt' => $results['updatedAt'] ?? null, 'runs' => $runs];
    }

    private function liveStats()
    {
        $since = now()->subDay();
        $byMethod = ['model' => 0, 'extractive' => 0];
        foreach (NewsStory::where(NewsStory::BRIEF_AT, '>=', $since)->whereNotNull(NewsStory::BRIEF_METHOD)
            ->selectRaw(NewsStory::BRIEF_METHOD . ' as method, count(*) as n')->groupBy(NewsStory::BRIEF_METHOD)->get() as $row) {
            $byMethod[$row->method] = (int) $row->n;
        }

        $stories = NewsStory::count();
        $multi = NewsStory::where(NewsStory::SOURCE_COUNT, '>=', 2);
        $withDisputes = [];
        $withShared = 0;
        $modelBriefs = 0;
        NewsStory::where(NewsStory::BRIEF_METHOD, NewsStory::METHOD_MODEL)
            ->orderByDesc(NewsStory::LATEST_AT)
            ->get(['id', NewsStory::TITLE, NewsStory::AGREEMENT, NewsStory::SOURCE_COUNT, NewsStory::LATEST_AT])
            ->each(function ($story) use (&$withDisputes, &$withShared, &$modelBriefs) {
                $modelBriefs++;
                $withShared += empty($story->agreement['shared']) ? 0 : 1;
                if (!empty($story->agreement['disputed'])) {
                    $withDisputes[] = ['id' => $story->id, 'title' => $story->title, 'sources' => (int) $story->source_count,
                        'disputed' => array_slice(array_column($story->agreement['disputed'], 'text'), 0, 3)];
                }
            });

        return [
            'stories' => $stories,
            'multiSourceStories' => (clone $multi)->count(),
            'avgSourcesPerStory' => $stories ? round((float) NewsStory::avg(NewsStory::SOURCE_COUNT), 2) : null,
            'avgSourcesPerMultiSourceStory' => (clone $multi)->count() ? round((float) (clone $multi)->avg(NewsStory::SOURCE_COUNT), 2) : null,
            'briefsLast24h' => $byMethod,
            'modelBriefs' => $modelBriefs,
            'modelBriefsWithShared' => $withShared,
            'storiesWithDisputes' => count($withDisputes),
            'examples' => array_slice($withDisputes, 0, 4),
        ];
    }
}
