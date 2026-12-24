<?php

namespace App\Console\Commands;

use App\Models\Forecast;
use App\Models\ForecastSource;
use App\Models\NewsStory;
use App\Services\Forecasts\ForecastValidator;
use App\Services\News\AiClient;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class NovumForecast extends Command
{
    protected $signature = 'novum:forecast {--limit=6}';

    protected $description = 'Create checkable forecasts for recent stories.';

    public function handle(AiClient $client, ForecastValidator $validator)
    {
        if (!$client->enabled()) {
            $this->info('Forecasts are off');

            return self::SUCCESS;
        }

        $stories = NewsStory::with('articles')
            ->where(NewsStory::LATEST_AT, '>=', now()->subDay())
            ->where(NewsStory::SOURCE_COUNT, '>=', 2)
            ->whereNotExists(function ($query) {
                $query->selectRaw('1')
                    ->from('forecasts')
                    ->whereColumn('forecasts.story_id', 'news_stories.id');
            })
            ->orderByDesc(NewsStory::SOURCE_COUNT)
            ->orderByDesc(NewsStory::LATEST_AT)
            ->limit(max(0, (int) $this->option('limit')))
            ->get();

        foreach ($stories as $story) {
            $sourceArticles = NewsStory::sourceArticles($story->articles);
            if ($sourceArticles->count() < 2) {
                continue;
            }
            $articleIds = $sourceArticles->pluck('id')->map(fn ($id) => (string) $id)->all();
            $articles = $sourceArticles->map(fn ($article) => [
                'id' => (string) $article->id,
                'outlet' => $article->outlet,
                'title' => $article->title,
                'description' => $article->description,
            ])->all();
            $items = $client->forecast(
                ['id' => $story->id, 'title' => $story->title],
                $articles,
                now()->utc()->format('Y-m-d'),
            ) ?? [];

            $saved = 0;
            $dropped = 0;
            foreach ($items as $item) {
                $valid = $validator->validate($item, $articleIds, now());
                if ($valid === null) {
                    $dropped++;
                    continue;
                }

                DB::transaction(function () use ($story, $valid) {
                    $forecast = Forecast::create([
                        'area' => $valid['area'],
                        'question' => $valid['question'],
                        'rule' => $valid['rule'],
                        'deadline_at' => $valid['deadline'],
                        'probability' => $valid['probability'],
                        'range_low' => $valid['range_low'],
                        'range_high' => $valid['range_high'],
                        'unit' => $valid['unit'],
                        'action' => $valid['action'],
                        'story_id' => $story->id,
                        'status' => 'open',
                    ]);
                    foreach ($valid['cites'] as $articleId) {
                        ForecastSource::create([
                            'forecast_id' => $forecast->id,
                            'article_id' => $articleId,
                        ]);
                    }
                });
                $saved++;
            }

            $this->line("story {$story->id}: {$saved} saved, {$dropped} dropped");
        }

        return self::SUCCESS;
    }
}
