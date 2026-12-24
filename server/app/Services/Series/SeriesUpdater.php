<?php

namespace App\Services\Series;

use App\Models\Series;
use App\Models\SeriesForecast;
use App\Models\SeriesPoint;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Log;
use Throwable;

/*
|--------------------------------------------------------------------------
| Series Updater
|--------------------------------------------------------------------------
|
| Fetches every catalog series and upserts it. Safe to run any number of
| times: points are unique per (series, date) and re-fetching a day only
| updates its value. The first run backfills about two years; later runs
| re-read the last couple of weeks so revised values are picked up. One
| failing source is logged and recorded on its series; the rest go on.
|
*/

class SeriesUpdater
{
    public const BACKFILL_DAYS = 730;
    public const REFRESH_DAYS = 14;
    public const PROVIDER = 'open-meteo';

    public function __construct(private SeriesFetcher $fetcher)
    {
    }

    /**
     * @param  callable(string $key, int $points, ?string $error): void|null  $report
     * @return array{series: int, failed: int, points: int}
     */
    public function update(?callable $report = null, ?array $only = null): array
    {
        $catalog = SeriesCatalog::all();
        if ($only) {
            $catalog = array_intersect_key($catalog, array_flip($only));
        }
        $series = [];
        foreach ($catalog as $key => $definition) {
            $series[$key] = $this->sync($key, $definition);
        }

        $summary = ['series' => count($series), 'failed' => 0, 'points' => 0];
        foreach ($this->groups($catalog) as $keys) {
            $definition = $catalog[$keys[0]];
            try {
                $stored = $this->fetchGroup($definition['fetch'], array_intersect_key($series, array_flip($keys)));
                foreach ($keys as $key) {
                    $series[$key]->forceFill(['fetched_at' => now(), 'last_error' => null])->save();
                    $summary['points'] += $stored[$key] ?? 0;
                    $report && $report($key, $stored[$key] ?? 0, null);
                }
            } catch (Throwable $e) {
                $error = mb_substr($e->getMessage(), 0, 500);
                Log::warning('novum:series fetch failed', ['series' => $keys, 'error' => $error]);
                foreach ($keys as $key) {
                    $series[$key]->forceFill(['last_error' => $error])->save();
                    $summary['failed']++;
                    $report && $report($key, 0, $error);
                }
            }
        }

        return $summary;
    }

    /**
     * Upsert observed points. Returns how many rows were written.
     *
     * @param  array<string, float>  $values date => value
     */
    public function upsertPoints(Series $series, array $values): int
    {
        $now = now();
        $rows = [];
        foreach ($values as $date => $value) {
            $rows[] = ['series_id' => $series->id, 'date' => $date, 'value' => $value, 'created_at' => $now, 'updated_at' => $now];
        }
        foreach (array_chunk($rows, 300) as $chunk) {
            SeriesPoint::upsert($chunk, ['series_id', 'date'], ['value', 'updated_at']);
        }

        return count($rows);
    }

    /**
     * Upsert provider forecasts for one horizon.
     *
     * @param  array<string, float>  $values date => value
     */
    public function upsertForecasts(Series $series, array $values, ?int $horizon, ?CarbonImmutable $issuedOn = null): void
    {
        $now = now();
        $rows = [];
        foreach ($values as $date => $value) {
            $target = CarbonImmutable::parse($date);
            $h = $horizon ?? max(0, (int) $issuedOn->diffInDays($target, false));
            $rows[] = [
                'series_id' => $series->id,
                'source' => self::PROVIDER,
                'date' => $date,
                'horizon' => $h,
                'issued_on' => ($issuedOn ?? $target->subDays($h))->toDateString(),
                'value' => $value,
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }
        foreach (array_chunk($rows, 300) as $chunk) {
            SeriesForecast::upsert($chunk, ['series_id', 'source', 'date', 'horizon'], ['value', 'issued_on', 'updated_at']);
        }
    }

    private function sync(string $key, array $definition): Series
    {
        return Series::updateOrCreate(['key' => $key], [
            'name' => $definition['name'],
            'unit' => $definition['unit'],
            'source_name' => $definition['source_name'],
            'source_url' => $definition['source_url'],
            'frequency' => $definition['frequency'],
        ]);
    }

    /**
     * Series that share one request (the three weather cities each serve two series).
     *
     * @return array<int, string[]>
     */
    private function groups(array $catalog): array
    {
        $groups = [];
        foreach ($catalog as $key => $definition) {
            $fetch = $definition['fetch'];
            $id = $fetch['type'] === 'open_meteo' ? 'open_meteo:' . $fetch['city'] : $key;
            $groups[$id][] = $key;
        }

        return array_values($groups);
    }

    /**
     * @param  array<string, Series>  $series
     * @return array<string, int> key => points written
     */
    private function fetchGroup(array $fetch, array $series): array
    {
        $today = CarbonImmutable::now(SeriesCatalog::TIMEZONE)->startOfDay();

        switch ($fetch['type']) {
            case 'frankfurter':
                $one = reset($series);
                $values = $this->fetcher->frankfurter($fetch['base'], $this->start($one, $today));
                return [$one->key => $this->upsertPoints($one, $values)];

            case 'world_bank':
                $one = reset($series);
                return [$one->key => $this->upsertPoints($one, $this->fetcher->worldBank())];

            case 'open_meteo':
                $city = $fetch['city'];
                $start = min(array_map(fn (Series $s) => $this->start($s, $today), $series));
                $observed = $this->fetcher->openMeteoArchive($city, $start, $today->subDay()->toDateString());
                $forecast = $this->fetcher->openMeteoForecast($city);
                $previous = $this->fetcher->openMeteoPreviousRuns($city);

                $stored = [];
                foreach ($series as $key => $one) {
                    $variable = SeriesCatalog::get($key)['fetch']['variable'];
                    $stored[$key] = $this->upsertPoints($one, $observed[$variable] ?? []);
                    foreach ($previous[$variable] ?? [] as $horizon => $values) {
                        $this->upsertForecasts($one, $values, (int) $horizon);
                    }
                    $this->upsertForecasts($one, $forecast[$variable] ?? [], null, $today);
                }
                return $stored;
        }

        throw new \RuntimeException('Unknown fetch type ' . $fetch['type']);
    }

    private function start(Series $series, CarbonImmutable $today): string
    {
        $latest = SeriesPoint::where('series_id', $series->id)->max('date');

        return $latest
            ? CarbonImmutable::parse($latest)->subDays(self::REFRESH_DAYS)->toDateString()
            : $today->subDays(self::BACKFILL_DAYS)->toDateString();
    }
}
