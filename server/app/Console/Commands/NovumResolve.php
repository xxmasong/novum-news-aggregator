<?php

namespace App\Console\Commands;

use App\Models\Forecast;
use App\Services\News\AiClient;
use App\Services\News\AskRetriever;
use Carbon\Carbon;
use Illuminate\Console\Command;

class NovumResolve extends Command
{
    protected $signature = 'novum:resolve {--limit=20}';

    protected $description = 'Settle forecasts whose deadlines have passed.';

    public function handle(AiClient $client, AskRetriever $retriever)
    {
        if (!$client->enabled()) {
            $this->info('Resolving is off');

            return self::SUCCESS;
        }

        $forecasts = Forecast::where('status', 'open')
            ->where('deadline_at', '<', now())
            ->orderBy('deadline_at')
            ->limit(max(0, (int) $this->option('limit')))
            ->get();

        foreach ($forecasts as $forecast) {
            $hours = max(24, min(24 * 45, (int) $forecast->created_at->diffInHours(now())));
            $articles = collect($retriever->retrieve($forecast->question, 12, $hours))
                ->filter(function (array $article) use ($forecast) {
                    try {
                        return Carbon::parse($article['publishedAt'])->gte($forecast->created_at);
                    } catch (\Throwable $e) {
                        return false;
                    }
                })
                ->map(fn (array $article) => [
                    'id' => (string) $article['id'],
                    'outlet' => $article['outlet'],
                    'title' => $article['title'],
                    'description' => $article['description'],
                    'publishedAt' => $article['publishedAt'],
                ])
                ->values()
                ->all();

            $result = empty($articles) ? null : $client->resolve([
                'question' => $forecast->question,
                'rule' => $forecast->rule,
                'deadline' => $forecast->deadline_at->utc()->format('Y-m-d'),
            ], $articles);

            $outcome = $result['outcome'] ?? 'unknown';
            $cites = is_array($result['cites'] ?? null) ? array_map('strval', $result['cites']) : [];
            $articleIds = array_column($articles, 'id');
            $validCites = !empty($cites) && empty(array_diff($cites, $articleIds));

            if (in_array($outcome, ['yes', 'no'], true) && $validCites) {
                $forecast->update([
                    'status' => $outcome,
                    'resolved_at' => now(),
                    'resolution_note' => $result['note'],
                    'resolution_article_id' => (int) $cites[0],
                ]);
            } elseif (now()->gt($forecast->deadline_at->copy()->addDays(3))) {
                $forecast->update([
                    'status' => 'unresolvable',
                    'resolved_at' => now(),
                    'resolution_note' => 'No clear report was found by the deadline.',
                ]);
            }

            $this->line("forecast {$forecast->id}: {$forecast->status}");
        }

        return self::SUCCESS;
    }
}
