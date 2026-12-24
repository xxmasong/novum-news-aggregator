<?php

namespace Tests\Unit;

use App\Services\Series\SeriesForecaster;
use PHPUnit\Framework\TestCase;

class SeriesForecasterTest extends TestCase
{
    private SeriesForecaster $f;

    protected function setUp(): void
    {
        parent::setUp();
        $this->f = new SeriesForecaster();
    }

    public function test_damped_trend_matches_a_hand_worked_example(): void
    {
        // l0 = 1, b0 = 1; t1: l = 1.95, b = 0.925; t2: l = 3.39125, b = 1.136875
        $out = $this->f->dampedTrend([1, 2, 4], 2, 0.5, 0.5, 0.9);

        $this->assertEqualsWithDelta(4.4144375, $out[0], 1e-9);
        $this->assertEqualsWithDelta(5.33530625, $out[1], 1e-9);
    }

    public function test_undamped_trend_continues_a_straight_line(): void
    {
        $out = $this->f->dampedTrend(range(0, 9), 3, 0.5, 0.2, 1.0);

        $this->assertEqualsWithDelta([10.0, 11.0, 12.0], $out, 1e-9);
    }

    public function test_damping_flattens_the_trend_towards_a_limit(): void
    {
        // alpha = beta = 1 tracks the line exactly: level 9, trend 1.
        $out = $this->f->dampedTrend(range(0, 9), 50, 1.0, 1.0, 0.8);

        // With phi 0.8 the forecast levels off at 9 + 0.8 / (1 - 0.8) = 13.
        $this->assertEqualsWithDelta(9.8, $out[0], 1e-9);
        $this->assertEqualsWithDelta(13.0, end($out), 1e-3);
        $this->assertLessThan(13.0, end($out));
    }

    public function test_a_constant_series_forecasts_the_constant(): void
    {
        $params = $this->f->fitDampedTrend(array_fill(0, 20, 64.2));
        $out = $this->f->dampedTrend(array_fill(0, 20, 64.2), 5, $params['alpha'], $params['beta'], $params['phi']);

        $this->assertEqualsWithDelta(array_fill(0, 5, 64.2), $out, 1e-9);
    }

    public function test_seasonal_naive_repeats_the_last_season(): void
    {
        $this->assertSame([3, 4, 5, 3, 4], $this->f->seasonalNaive([1, 2, 3, 4, 5], 5, 3));
        $this->assertSame([5, 5], $this->f->seasonalNaive([1, 2, 3, 4, 5], 2, 1));
    }

    public function test_quantile_interpolates_between_order_statistics(): void
    {
        $values = [5, 1, 4, 2, 3, 6, 7, 8, 9, 10];

        $this->assertEqualsWithDelta(1.9, $this->f->quantile($values, 0.1), 1e-9);
        $this->assertEqualsWithDelta(9.1, $this->f->quantile($values, 0.9), 1e-9);
        $this->assertEqualsWithDelta(5.5, $this->f->quantile($values, 0.5), 1e-9);
        $this->assertNull($this->f->quantile([], 0.5));
    }

    public function test_mape_and_mae(): void
    {
        $pairs = [[100.0, 90.0], [200.0, 210.0], [0.0, 5.0]];

        // MAPE skips the zero actual: (10% + 5%) / 2.
        $this->assertEqualsWithDelta(7.5, $this->f->mape($pairs), 1e-9);
        $this->assertEqualsWithDelta(25 / 3, $this->f->mae($pairs), 1e-9);
        $this->assertNull($this->f->mape([[0.0, 1.0]]));
        $this->assertNull($this->f->mae([]));
    }

    public function test_rolling_backtest_scores_the_last_points(): void
    {
        $y = range(1, 20);
        $test = $this->f->backtest(SeriesForecaster::SEASONAL_NAIVE, $y, 5, 3, 1);

        // Naive one step ahead on a +1 line is always 1 short.
        $this->assertCount(5, $test['pairs']);
        $this->assertSame([16, 15], $test['pairs'][0]);
        $this->assertSame([20, 19], $test['pairs'][4]);
        $this->assertEqualsWithDelta(1.0, $this->f->mae($test['pairs']), 1e-9);
        $expectedMape = (1 / 16 + 1 / 17 + 1 / 18 + 1 / 19 + 1 / 20) / 5 * 100;
        $this->assertEqualsWithDelta($expectedMape, $this->f->mape($test['pairs']), 1e-9);
        // Two and three steps ahead miss by 2 and 3.
        $this->assertSame([2, 2, 2, 2, 2, 2], array_slice($test['residuals'][2], 0, 6));
        $this->assertSame(3, $test['residuals'][3][0]);
    }

    public function test_band_uses_residual_percentiles_per_horizon(): void
    {
        $residuals = [1 => [-2, -1, 0, 1, 2, 3, 4, 5, 6, 7], 2 => [1, 2]];
        $band = $this->f->band([100.0, 101.0], $residuals);

        $this->assertEqualsWithDelta(100 - 1.1, $band[0]['low'], 1e-9);
        $this->assertEqualsWithDelta(100 + 6.1, $band[0]['high'], 1e-9);
        // Too few residuals: no band rather than a made-up one.
        $this->assertNull($band[1]);
    }

    public function test_band_is_clipped_at_a_floor(): void
    {
        $band = $this->f->band([1.0], [1 => [-5, -4, -3, -2, -1, 0, 1, 2]], 0.0);

        $this->assertSame(0.0, $band[0]['low']);
    }

    public function test_forecast_picks_the_trend_for_a_trending_series(): void
    {
        $y = array_map(fn ($i) => 50 + 0.1 * $i, range(0, 80));
        $out = $this->f->forecast($y, 5, 5, 30, 'mape');

        $this->assertSame(SeriesForecaster::DAMPED, $out['method']);
        $this->assertCount(5, $out['values']);
        $this->assertGreaterThan(58.0, $out['values'][0]);
        $this->assertLessThan(0.1, $out['error']);
        $this->assertSame(30, $out['error_points']);
    }

    public function test_forecast_picks_seasonal_naive_for_a_repeating_pattern(): void
    {
        $pattern = [10, 12, 15, 11, 9];
        $y = [];
        for ($i = 0; $i < 60; $i++) {
            $y[] = $pattern[$i % 5];
        }
        $out = $this->f->forecast($y, 5, 5, 30, 'mae');

        $this->assertSame(SeriesForecaster::SEASONAL_NAIVE, $out['method']);
        $this->assertSame([10, 12, 15, 11, 9], $out['values']);
        $this->assertEqualsWithDelta(0.0, $out['error'], 1e-9);
    }

    public function test_forecast_needs_enough_history(): void
    {
        $this->assertNull($this->f->forecast([1, 2, 3], 3, 1, 10, 'mae'));
    }
}
