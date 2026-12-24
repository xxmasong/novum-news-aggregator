<?php

namespace App\Console\Commands;

use App\Models\Series;
use App\Services\Series\SeriesCatalog;
use App\Services\Series\SeriesReport;
use App\Services\Series\SeriesUpdater;
use Illuminate\Console\Command;
use Throwable;

class NovumSeries extends Command
{
    protected $signature = 'novum:series {--only=* : Series keys to update (default: all)}';

    protected $description = 'Fetch the Philippine data series (peso rates, weather, inflation) and upsert them.';

    public function handle(SeriesUpdater $updater, SeriesReport $report)
    {
        $only = array_values(array_filter((array) $this->option('only')));
        $summary = $updater->update(function (string $key, int $points, ?string $error) {
            if ($error !== null) {
                $this->warn("  {$key}: {$error}");
            } elseif ($this->output->isVerbose()) {
                $this->line("  {$key}: {$points} points");
            }
        }, $only ?: null);

        // Warm the forecast cache so the first reader doesn't wait for the backtest.
        foreach (SeriesCatalog::all() as $key => $definition) {
            if ($only && !in_array($key, $only, true)) {
                continue;
            }
            try {
                $report->detail($key, $definition, Series::where('key', $key)->first());
            } catch (Throwable $e) {
                $this->warn("  {$key}: forecast failed: {$e->getMessage()}");
            }
        }

        $this->info("Series: {$summary['series']} checked, {$summary['failed']} failed, {$summary['points']} points written.");

        return self::SUCCESS;
    }
}
