<?php

namespace Tests\Unit;

use App\Models\Forecast;
use PHPUnit\Framework\TestCase;

class ForecastBrierTest extends TestCase
{
    public function test_yes_outcome_uses_one(): void
    {
        $forecast = new Forecast(['probability' => 0.8, 'status' => 'yes']);

        $this->assertEqualsWithDelta(0.04, $forecast->brier(), 0.000001);
    }

    public function test_no_outcome_uses_zero(): void
    {
        $forecast = new Forecast(['probability' => 0.7, 'status' => 'no']);

        $this->assertEqualsWithDelta(0.49, $forecast->brier(), 0.000001);
    }

    public function test_open_forecast_has_no_score(): void
    {
        $forecast = new Forecast(['probability' => 0.7, 'status' => 'open']);

        $this->assertNull($forecast->brier());
    }
}
