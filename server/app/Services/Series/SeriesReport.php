<?php

namespace App\Services\Series;

use App\Models\Series;
use App\Models\SeriesForecast;
use App\Models\SeriesPoint;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;

/*
|--------------------------------------------------------------------------
| Series Report
|--------------------------------------------------------------------------
|
| Builds what the API returns for a series: the observed points, the
| forecast (Novum's own or the provider's), the 80% band and the typical
| error, all labelled. Forecasts are computed from the stored points and
| cached until a new point arrives; they are never written back as data.
|
*/

class SeriesReport
{
    public const SPARK_POINTS = 30;
    public const DAILY_HISTORY = 180;

    public const LABELS = [
        SeriesForecaster::DAMPED => 'Novum estimate (damped trend)',
        SeriesForecaster::SEASONAL_NAIVE => 'Novum estimate (seasonal-naive)',
        'provider' => 'Open-Meteo forecast',
    ];

    public function __construct(private SeriesForecaster $forecaster)
    {
    }

    public function summary(string $key, array $definition, ?Series $series): array
    {
        $recent = $series
            ? SeriesPoint::where('series_id', $series->id)->orderByDesc('date')->limit(self::SPARK_POINTS)->get(['date', 'value'])->reverse()->values()
            : collect();

        return $this->header($key, $definition, $series, $recent->all()) + [
            'spark' => $recent->map(fn ($p) => round($p->value, 4))->all(),
        ];
    }

    public function detail(string $key, array $definition, ?Series $series): array
    {
        $points = $series ? $this->points($series, $definition) : [];
        $header = $this->header($key, $definition, $series, array_slice($points, -2));
        $forecast = null;
        if ($series && count($points) > 0) {
            $latest = end($points);
            $cacheKey = "novum:series:{$key}:" . $latest->date . ':' . count($points) . ':' . optional($series->fetched_at)->timestamp;
            $forecast = Cache::remember($cacheKey, now()->addDay(), fn () => $definition['method'] === 'provider'
                ? $this->providerForecast($series, $definition, $latest->date)
                : $this->novumForecast($series, $definition, $latest->date));
        }

        return [
            'series' => $header,
            'points' => array_map(fn ($p) => ['date' => $p->date, 'value' => round($p->value, 4)], $points),
            'forecast' => $forecast['forecast'] ?? null,
            'band' => $forecast['band'] ?? [],
            'backtest' => $forecast['backtest'] ?? null,
        ];
    }

    private function header(string $key, array $definition, ?Series $series, array $recent): array
    {
        $recent = array_values($recent);
        $latest = $recent ? $recent[count($recent) - 1] : null;
        $previous = count($recent) > 1 ? $recent[count($recent) - 2] : null;
        $change = null;
        if ($latest && $previous) {
            $delta = $latest->value - $previous->value;
            $change = [
                'value' => round($delta, 4),
                'percent' => $previous->value != 0.0 ? round($delta / abs($previous->value) * 100, 2) : null,
                'from_date' => $previous->date,
            ];
        }

        return [
            'key' => $key,
            'name' => $definition['name'],
            'unit' => $definition['unit'],
            'frequency' => $definition['frequency'],
            'source_name' => $definition['source_name'],
            'source_url' => $definition['source_url'],
            'status' => $latest ? 'ok' : 'no_data',
            'latest' => $latest ? ['date' => $latest->date, 'value' => round($latest->value, 4)] : null,
            'change' => $change,
            'fetched_at' => $series?->fetched_at?->utc()->toIso8601ZuluString(),
        ];
    }

    private function points(Series $series, array $definition): array
    {
        $query = SeriesPoint::where('series_id', $series->id)->orderByDesc('date');
        if ($definition['frequency'] === 'daily') {
            $query->limit(self::DAILY_HISTORY);
        }

        return $query->get(['date', 'value'])->reverse()->values()->all();
    }

    private function novumForecast(Series $series, array $definition, string $latestDate): ?array
    {
        // The full stored history feeds the fit; the chart only shows the recent part.
        $values = SeriesPoint::where('series_id', $series->id)->orderBy('date')->pluck('value')->map(fn ($v) => (float) $v)->all();
        $result = $this->forecaster->forecast($values, $definition['horizon'], $definition['season'], $definition['backtest'], $definition['metric'], $definition['min']);
        if ($result === null) {
            return null;
        }
        $dates = $this->futureDates($latestDate, $definition['frequency'], $definition['horizon']);

        return $this->package(
            $result['method'],
            $dates,
            $result['values'],
            $result['band'],
            $definition,
            $result['error'],
            $result['error_points'],
        );
    }

    private function providerForecast(Series $series, array $definition, string $latestDate): ?array
    {
        $issuedOn = SeriesForecast::where('series_id', $series->id)->where('source', SeriesUpdater::PROVIDER)->max('issued_on');
        if ($issuedOn === null) {
            return null;
        }
        $rows = SeriesForecast::where('series_id', $series->id)
            ->where('source', SeriesUpdater::PROVIDER)
            ->where('issued_on', $issuedOn)
            ->where('date', '>', $latestDate)
            ->orderBy('date')
            ->limit($definition['horizon'] + 1)
            ->get(['date', 'horizon', 'value']);
        if ($rows->isEmpty()) {
            return null;
        }

        // Score the provider: its past forecasts against what was then observed.
        $residuals = [];
        $pairs = [];
        for ($h = 1; $h <= $definition['horizon']; $h++) {
            $matched = SeriesForecast::query()
                ->join('series_points', function ($join) {
                    $join->on('series_points.series_id', '=', 'series_forecasts.series_id')
                        ->on('series_points.date', '=', 'series_forecasts.date');
                })
                ->where('series_forecasts.series_id', $series->id)
                ->where('series_forecasts.source', SeriesUpdater::PROVIDER)
                ->where('series_forecasts.horizon', $h)
                ->orderByDesc('series_forecasts.date')
                ->limit($definition['backtest'])
                ->get(['series_points.value as actual', 'series_forecasts.value as forecast']);
            $residuals[$h] = $matched->map(fn ($row) => (float) $row->actual - (float) $row->forecast)->all();
            if ($h === 1) {
                $pairs = $matched->map(fn ($row) => [(float) $row->actual, (float) $row->forecast])->all();
            }
        }

        $values = $rows->pluck('value')->map(fn ($v) => (float) $v)->all();
        // A same-day forecast (horizon 0) is scored like a day-ahead one.
        $bandResiduals = [];
        foreach ($rows->values() as $i => $row) {
            $bandResiduals[$i + 1] = $residuals[max(1, $row->horizon)] ?? [];
        }

        return $this->package(
            'provider',
            $rows->pluck('date')->all(),
            $values,
            $this->forecaster->band($values, $bandResiduals, $definition['min']),
            $definition,
            $this->forecaster->error($definition['metric'], $pairs),
            count($pairs),
        );
    }

    private function package(string $method, array $dates, array $values, array $band, array $definition, ?float $error, int $errorPoints): array
    {
        $forecastPoints = [];
        $bandPoints = [];
        foreach ($values as $i => $value) {
            if (!isset($dates[$i])) {
                break;
            }
            $forecastPoints[] = ['date' => $dates[$i], 'value' => round($value, 4)];
            if ($band[$i] ?? null) {
                $bandPoints[] = ['date' => $dates[$i], 'low' => round($band[$i]['low'], 4), 'high' => round($band[$i]['high'], 4)];
            }
        }

        return [
            'forecast' => [
                'method' => $method,
                'label' => self::LABELS[$method],
                'band_level' => 0.8,
                'points' => $forecastPoints,
            ],
            'band' => $bandPoints,
            'backtest' => $error === null ? null : [
                'metric' => $definition['metric'],
                'value' => round($error, $definition['metric'] === 'mape' ? 2 : 3),
                'unit' => $definition['metric'] === 'mape' ? '%' : ($definition['unit'] === '%' ? 'percentage points' : $definition['unit']),
                'points' => $errorPoints,
            ],
        ];
    }

    /**
     * The next dates after $latest: working days for daily FX, calendar days
     * for weather, January 1st of the next years for annual series.
     */
    public function futureDates(string $latest, string $frequency, int $count, bool $workingDays = true): array
    {
        $date = CarbonImmutable::parse($latest);
        $out = [];
        while (count($out) < $count) {
            $date = $frequency === 'annual' ? $date->addYear() : $date->addDay();
            if ($frequency === 'daily' && $workingDays && $date->isWeekend()) {
                continue;
            }
            $out[] = $date->toDateString();
        }

        return $out;
    }
}
