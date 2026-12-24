<?php

namespace App\Services\Forecasts;

use App\Models\Forecast;
use App\Models\LedgerDay;
use Carbon\CarbonImmutable;

class Ledger
{
    public function fingerprintDay(string $day): LedgerDay
    {
        $start = CarbonImmutable::createFromFormat('Y-m-d H:i:s', $day . ' 00:00:00', 'UTC');
        $rows = Forecast::with('sources')
            ->where('created_at', '>=', $start)
            ->where('created_at', '<', $start->addDay())
            ->orderBy('id')
            ->get();

        $lines = $rows->map(function (Forecast $forecast) {
            $cites = $forecast->sources->pluck('article_id')->map(fn ($id) => (string) $id)->sort()->implode(',');

            return implode('|', [
                $forecast->id,
                $forecast->area,
                $forecast->question,
                $forecast->rule,
                $forecast->deadline_at->utc()->format('Y-m-d\TH:i:s\Z'),
                number_format($forecast->probability, 3, '.', ''),
                $forecast->story_id,
                $cites,
            ]);
        })->implode("\n");

        return LedgerDay::updateOrCreate(
            ['day' => $day],
            ['row_count' => $rows->count(), 'sha256' => hash('sha256', $lines)],
        );
    }

    public function scoreSummary(int $days = 90): array
    {
        $resolved = Forecast::whereIn('status', ['yes', 'no'])->get();
        $rolling = $resolved->filter(fn (Forecast $forecast) => $forecast->resolved_at !== null
            && $forecast->resolved_at->gte(now()->utc()->subDays($days)));
        $mean = $this->meanBrier($resolved);

        return [
            'resolved' => $resolved->count(),
            'unresolvable' => Forecast::where('status', 'unresolvable')->count(),
            'mean_brier' => $mean,
            'rolling_brier' => $this->meanBrier($rolling),
            'baseline_brier' => 0.25,
            'skill' => $mean === null ? null : round(1 - $mean / 0.25, 3),
            'likely_total' => $resolved->where('probability', '>=', 0.6)->count(),
            'likely_hit' => $resolved->where('probability', '>=', 0.6)->where('status', 'yes')->count(),
        ];
    }

    private function meanBrier($forecasts): ?float
    {
        if ($forecasts->isEmpty()) {
            return null;
        }

        return round((float) $forecasts->average(fn (Forecast $forecast) => $forecast->brier()), 3);
    }
}
