<?php

namespace App\Services\Series;

/*
|--------------------------------------------------------------------------
| Series Forecaster
|--------------------------------------------------------------------------
|
| Plain statistics, no model and no paid API:
|  - damped trend (Holt's linear method with a damped trend, Gardner and
|    McKenzie), parameters picked from a small grid by in-sample error;
|  - seasonal-naive (the value one season ago; with a season of 1 this is
|    the plain "same as last time" forecast).
| A rolling-origin backtest refits the method at each of the last points,
| forecasts ahead and keeps the errors. The method with the smaller one-step
| error wins, and the 10th and 90th percentiles of its errors at each
| horizon give the 80% band. Nothing here is stored as data.
|
*/

class SeriesForecaster
{
    public const DAMPED = 'damped_trend';
    public const SEASONAL_NAIVE = 'seasonal_naive';

    private const ALPHAS = [0.2, 0.5, 0.8];
    private const BETAS = [0.05, 0.2];
    private const PHIS = [0.8, 0.9, 0.98];

    // Fit on at most this many recent points: older history adds cost, not skill.
    private const FIT_WINDOW = 400;

    private const MIN_TRAIN = 8;

    /**
     * Damped trend forecasts for the next $h steps.
     *
     * @param  float[]  $y
     * @return float[]
     */
    public function dampedTrend(array $y, int $h, float $alpha, float $beta, float $phi): array
    {
        [$level, $trend] = $this->smooth(array_values($y), $alpha, $beta, $phi);
        $out = [];
        $damp = 0.0;
        for ($i = 1; $i <= $h; $i++) {
            $damp += $phi ** $i;
            $out[] = $level + $damp * $trend;
        }

        return $out;
    }

    /**
     * Grid-search the smoothing parameters by one-step in-sample squared error.
     *
     * @param  float[]  $y
     * @return array{alpha: float, beta: float, phi: float}
     */
    public function fitDampedTrend(array $y): array
    {
        $y = array_values(array_slice($y, -self::FIT_WINDOW));
        $best = ['alpha' => 0.5, 'beta' => 0.05, 'phi' => 0.9];
        $bestSse = INF;
        foreach (self::ALPHAS as $alpha) {
            foreach (self::BETAS as $beta) {
                foreach (self::PHIS as $phi) {
                    $sse = $this->smooth($y, $alpha, $beta, $phi)[2];
                    if ($sse < $bestSse) {
                        $bestSse = $sse;
                        $best = ['alpha' => $alpha, 'beta' => $beta, 'phi' => $phi];
                    }
                }
            }
        }

        return $best;
    }

    /**
     * Seasonal-naive forecasts: each step repeats the value one season earlier.
     *
     * @param  float[]  $y
     * @return float[]
     */
    public function seasonalNaive(array $y, int $h, int $season): array
    {
        $y = array_values($y);
        $n = count($y);
        $season = max(1, min($season, $n));
        $out = [];
        for ($i = 1; $i <= $h; $i++) {
            $back = $season - (($i - 1) % $season);
            $out[] = $y[$n - $back];
        }

        return $out;
    }

    /**
     * Forecast $h steps with one method (refitting the damped trend on $y).
     *
     * @param  float[]  $y
     * @return float[]
     */
    public function predict(string $method, array $y, int $h, int $season): array
    {
        if ($method === self::SEASONAL_NAIVE) {
            return $this->seasonalNaive($y, $h, $season);
        }
        $p = $this->fitDampedTrend($y);

        return $this->dampedTrend(array_slice($y, -self::FIT_WINDOW), $h, $p['alpha'], $p['beta'], $p['phi']);
    }

    /**
     * Rolling-origin backtest. For every origin among the last points, fit on
     * the data before it and forecast up to $h steps.
     *
     * @param  float[]  $y
     * @return array{residuals: array<int, float[]>, pairs: array<int, array{0: float, 1: float}>}
     *         residuals: horizon => actual minus forecast;
     *         pairs: [actual, forecast] one step ahead, for the last $points points
     */
    public function backtest(string $method, array $y, int $points, int $h, int $season): array
    {
        $y = array_values($y);
        $n = count($y);
        $residuals = array_fill(1, $h, []);
        $pairs = [];
        $first = max(self::MIN_TRAIN, $n - $points - $h + 1);
        for ($origin = $first; $origin < $n; $origin++) {
            $steps = min($h, $n - $origin);
            $forecast = $this->predict($method, array_slice($y, 0, $origin), $steps, $season);
            for ($step = 1; $step <= $steps; $step++) {
                $actual = $y[$origin + $step - 1];
                $residuals[$step][] = $actual - $forecast[$step - 1];
            }
            if ($origin >= $n - $points) {
                $pairs[] = [$y[$origin], $forecast[0]];
            }
        }

        return ['residuals' => $residuals, 'pairs' => $pairs];
    }

    /**
     * Mean absolute percentage error, skipping zero actuals.
     *
     * @param  array<int, array{0: float, 1: float}>  $pairs
     */
    public function mape(array $pairs): ?float
    {
        $errors = [];
        foreach ($pairs as [$actual, $forecast]) {
            if ($actual != 0.0) {
                $errors[] = abs(($actual - $forecast) / $actual) * 100;
            }
        }

        return $errors ? array_sum($errors) / count($errors) : null;
    }

    /**
     * Mean absolute error.
     *
     * @param  array<int, array{0: float, 1: float}>  $pairs
     */
    public function mae(array $pairs): ?float
    {
        if (!$pairs) {
            return null;
        }

        return array_sum(array_map(fn ($pair) => abs($pair[0] - $pair[1]), $pairs)) / count($pairs);
    }

    public function error(string $metric, array $pairs): ?float
    {
        return $metric === 'mape' ? $this->mape($pairs) : $this->mae($pairs);
    }

    /**
     * Percentile with linear interpolation between order statistics (type 7).
     *
     * @param  float[]  $values
     */
    public function quantile(array $values, float $q): ?float
    {
        if (!$values) {
            return null;
        }
        sort($values);
        $pos = ($count = count($values)) === 1 ? 0.0 : $q * ($count - 1);
        $low = (int) floor($pos);
        $high = (int) ceil($pos);

        return $values[$low] + ($values[$high] - $values[$low]) * ($pos - $low);
    }

    /**
     * The 80% band around forecasts from backtest residuals at each horizon.
     * Horizons with fewer than 5 residuals get no band.
     *
     * @param  float[]  $forecast
     * @param  array<int, float[]>  $residuals horizon => residuals
     * @return array<int, array{low: float, high: float}|null>
     */
    public function band(array $forecast, array $residuals, ?float $min = null): array
    {
        $out = [];
        foreach (array_values($forecast) as $i => $value) {
            $list = $residuals[$i + 1] ?? [];
            if (count($list) < 5) {
                $out[] = null;
                continue;
            }
            $low = $value + $this->quantile($list, 0.1);
            $high = $value + $this->quantile($list, 0.9);
            if ($min !== null) {
                $low = max($min, $low);
                $high = max($min, $high);
            }
            $out[] = ['low' => min($low, $value), 'high' => max($high, $value)];
        }

        return $out;
    }

    /**
     * Pick the method with the smaller one-step backtest error and forecast.
     *
     * @param  float[]  $y
     * @return array{method: string, values: float[], band: array, error: ?float, error_points: int}|null
     */
    public function forecast(array $y, int $h, int $season, int $points, string $metric, ?float $min = null): ?array
    {
        $y = array_values($y);
        if (count($y) < self::MIN_TRAIN + 2) {
            return null;
        }

        $best = null;
        foreach ([self::DAMPED, self::SEASONAL_NAIVE] as $method) {
            $test = $this->backtest($method, $y, $points, $h, $season);
            $score = $this->mae($test['pairs']);
            if ($score !== null && ($best === null || $score < $best['score'])) {
                $best = ['method' => $method, 'score' => $score, 'test' => $test];
            }
        }
        if ($best === null) {
            return null;
        }

        $values = $this->predict($best['method'], $y, $h, $season);
        if ($min !== null) {
            $values = array_map(fn ($v) => max($min, $v), $values);
        }

        return [
            'method' => $best['method'],
            'values' => $values,
            'band' => $this->band($values, $best['test']['residuals'], $min),
            'error' => $this->error($metric, $best['test']['pairs']),
            'error_points' => count($best['test']['pairs']),
        ];
    }

    /**
     * Run the smoother. Returns [level, trend, in-sample squared error].
     *
     * @param  float[]  $y  zero-indexed
     */
    private function smooth(array $y, float $alpha, float $beta, float $phi): array
    {
        $n = count($y);
        if ($n === 0) {
            return [0.0, 0.0, INF];
        }
        $level = $y[0];
        $trend = $n > 1 ? $y[1] - $y[0] : 0.0;
        $sse = 0.0;
        for ($t = 1; $t < $n; $t++) {
            $expected = $level + $phi * $trend;
            $sse += ($y[$t] - $expected) ** 2;
            $previous = $level;
            $level = $alpha * $y[$t] + (1 - $alpha) * $expected;
            $trend = $beta * ($level - $previous) + (1 - $beta) * $phi * $trend;
        }

        return [$level, $trend, $sse];
    }
}
