<?php

namespace Tests\Feature;

use App\Models\SeriesPoint;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\Support\SeriesFixtures;
use Tests\TestCase;

class SeriesApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-12-24 04:00:00');
    }

    private function load(): void
    {
        SeriesFixtures::fake('2026-12-24');
        $this->artisan('novum:series')->assertSuccessful();
    }

    public function test_before_any_fetch_every_series_says_no_data_yet(): void
    {
        $this->getJson('/api/news/series')
            ->assertOk()
            ->assertJsonCount(9, 'data.series')
            ->assertJsonPath('data.series.0.key', 'usd_php')
            ->assertJsonPath('data.series.0.status', 'no_data')
            ->assertJsonPath('data.series.0.latest', null)
            ->assertJsonPath('data.series.0.spark', [])
            ->assertJsonPath('data.limits', 'Fuel prices and the stock exchange are not included: their public data is PDF-only or paid.');

        $this->getJson('/api/news/series/usd_php')
            ->assertOk()
            ->assertJsonPath('data.series.status', 'no_data')
            ->assertJsonPath('data.points', [])
            ->assertJsonPath('data.forecast', null)
            ->assertJsonPath('data.backtest', null);
    }

    public function test_unknown_series_is_not_found(): void
    {
        $this->getJson('/api/news/series/bitcoin')->assertNotFound();
    }

    public function test_list_shows_the_latest_value_its_change_and_a_sparkline(): void
    {
        $this->load();

        $response = $this->getJson('/api/news/series')->assertOk();
        $usd = collect($response->json('data.series'))->firstWhere('key', 'usd_php');

        $this->assertSame('ok', $usd['status']);
        $this->assertSame('2026-12-23', $usd['latest']['date']);
        $this->assertEqualsWithDelta(0.01, $usd['change']['value'], 1e-6);
        $this->assertSame('2026-12-22', $usd['change']['from_date']);
        $this->assertCount(30, $usd['spark']);
        $this->assertSame('Frankfurter (European Central Bank reference rates)', $usd['source_name']);
        $this->assertStringStartsWith('Estimates, not financial advice.', $response->json('data.disclaimer'));
    }

    public function test_detail_returns_a_novum_forecast_with_band_and_backtest_error(): void
    {
        $this->load();

        $response = $this->getJson('/api/news/series/usd_php')
            ->assertOk()
            ->assertJsonPath('data.forecast.method', 'damped_trend')
            ->assertJsonPath('data.forecast.label', 'Novum estimate (damped trend)')
            ->assertJsonPath('data.forecast.band_level', 0.8)
            ->assertJsonCount(10, 'data.forecast.points')
            ->assertJsonCount(10, 'data.band')
            ->assertJsonPath('data.backtest.metric', 'mape')
            ->assertJsonPath('data.backtest.unit', '%')
            ->assertJsonPath('data.backtest.points', 30)
            ->assertJsonPath('data.series.source_url', 'https://frankfurter.dev/');

        $data = $response->json('data');
        $this->assertCount(180, $data['points']);
        // Next working days after Wednesday 23 December: 24, 25, then Monday 28.
        $this->assertSame(['2026-12-24', '2026-12-25', '2026-12-28'], array_column(array_slice($data['forecast']['points'], 0, 3), 'date'));
        foreach ($data['forecast']['points'] as $i => $point) {
            $this->assertLessThanOrEqual($point['value'], $data['band'][$i]['low']);
            $this->assertGreaterThanOrEqual($point['value'], $data['band'][$i]['high']);
        }
        $this->assertLessThan(0.1, $data['backtest']['value']);
        $this->assertStringStartsWith('Estimates, not financial advice.', $data['disclaimer']);
        // The forecast was not written into the data.
        $this->assertSame(0, SeriesPoint::where('date', '>', '2026-12-23')->count());
    }

    public function test_weather_uses_open_meteo_forecast_scored_against_observations(): void
    {
        $this->load();

        $data = $this->getJson('/api/news/series/manila_temp_max')
            ->assertOk()
            ->assertJsonPath('data.forecast.method', 'provider')
            ->assertJsonPath('data.forecast.label', 'Open-Meteo forecast')
            ->assertJsonPath('data.series.source_name', 'Open-Meteo')
            ->json('data');

        $this->assertSame('2026-12-24', $data['forecast']['points'][0]['date']);
        $this->assertSame('2026-12-31', end($data['forecast']['points'])['date']);
        $this->assertSame(33.0, (float) $data['forecast']['points'][0]['value']);
        // Past day-ahead forecasts said 32.5 °C, observed 32 °C: 0.5 / 32 = 1.5625%.
        $this->assertSame(1.56, (float) $data['backtest']['value']);
        $this->assertSame(30, $data['backtest']['points']);
        // Every past forecast was 0.5 °C high, so the band sits 0.5 °C below the forecast.
        $this->assertEqualsWithDelta(32.5, $data['band'][0]['low'], 1e-6);
        $this->assertEqualsWithDelta(33.0, $data['band'][0]['high'], 1e-6);

        $rain = $this->getJson('/api/news/series/manila_rain')->json('data');
        $this->assertSame('mae', $rain['backtest']['metric']);
        $this->assertSame('mm', $rain['backtest']['unit']);
        $this->assertEqualsWithDelta(0.4, $rain['backtest']['value'], 1e-6);
    }

    public function test_yearly_inflation_forecasts_the_next_years(): void
    {
        $this->load();

        $data = $this->getJson('/api/news/series/ph_inflation')->assertOk()->json('data');

        $this->assertSame('annual', $data['series']['frequency']);
        $this->assertCount(20, $data['points']);
        $this->assertSame(['2026-01-01', '2027-01-01', '2028-01-01'], array_column($data['forecast']['points'], 'date'));
        $this->assertSame('mae', $data['backtest']['metric']);
        $this->assertSame('percentage points', $data['backtest']['unit']);
        $this->assertSame(10, $data['backtest']['points']);
    }
}
