<?php

namespace Tests\Feature;

use App\Models\Series;
use App\Models\SeriesForecast;
use App\Models\SeriesPoint;
use App\Services\Series\SeriesCatalog;
use App\Services\Series\SeriesFetcher;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Tests\Support\SeriesFixtures;
use Tests\TestCase;

class NovumSeriesTest extends TestCase
{
    use RefreshDatabase;

    private const TODAY = '2026-12-24';

    protected function setUp(): void
    {
        parent::setUp();
        // 12:00 in Manila.
        $this->travelTo('2026-12-24 04:00:00');
    }

    private function points(string $key): int
    {
        return SeriesPoint::where('series_id', Series::where('key', $key)->value('id'))->count();
    }

    public function test_frankfurter_fetcher_reads_daily_peso_rates(): void
    {
        Http::fake(['api.frankfurter.dev/*' => Http::response([
            'amount' => 1.0, 'base' => 'USD', 'start_date' => '2026-12-21', 'end_date' => '2026-12-23',
            'rates' => ['2026-12-22' => ['PHP' => 64.225], '2026-12-21' => ['PHP' => 64.279], '2026-12-23' => ['PHP' => 'n/a']],
        ])]);

        $rates = app(SeriesFetcher::class)->frankfurter('USD', '2026-12-21');

        $this->assertSame(['2026-12-21' => 64.279, '2026-12-22' => 64.225], $rates);
        Http::assertSent(fn ($request) => str_starts_with($request->url(), 'https://api.frankfurter.dev/v1/2026-12-21..?')
            && str_contains($request->url(), 'from=USD') && str_contains($request->url(), 'to=PHP'));
    }

    public function test_open_meteo_fetchers_read_daily_values_and_rebuild_previous_forecasts(): void
    {
        Http::fake([
            'archive-api.open-meteo.com/*' => Http::response(SeriesFixtures::daily('2026-12-20', '2026-12-21', 32.0, 2.0)),
            'previous-runs-api.open-meteo.com/*' => Http::response(SeriesFixtures::previous('2026-12-20', '2026-12-21', 31.5, 0.1)),
        ]);
        $fetcher = app(SeriesFetcher::class);

        $observed = $fetcher->openMeteoArchive('cebu', '2026-12-20', '2026-12-21');
        $previous = $fetcher->openMeteoPreviousRuns('cebu');

        $this->assertSame(['2026-12-20' => 32.0, '2026-12-21' => 32.0], $observed['temperature_2m_max']);
        $this->assertSame(['2026-12-20' => 2.0, '2026-12-21' => 2.0], $observed['precipitation_sum']);
        // Daily max of the hourly forecasts, and the 24-hour rain total.
        $this->assertSame(32.5, $previous['temperature_2m_max'][1]['2026-12-20']);
        $this->assertSame(2.4, $previous['precipitation_sum'][7]['2026-12-21']);
        Http::assertSent(fn ($request) => str_contains($request->url(), 'latitude=10.3157') && str_contains($request->url(), 'timezone=Asia%2FManila'));
    }

    public function test_world_bank_fetcher_skips_missing_years(): void
    {
        Http::fake(['api.worldbank.org/*' => Http::response(SeriesFixtures::worldBank())]);

        $values = app(SeriesFetcher::class)->worldBank();

        $this->assertCount(20, $values);
        $this->assertArrayNotHasKey('2026-01-01', $values);
        $this->assertSame(3.0, $values['2025-01-01']);
        $this->assertSame('2006-01-01', array_key_first($values));
    }

    public function test_it_backfills_every_series_and_keeps_forecasts_apart(): void
    {
        SeriesFixtures::fake(self::TODAY);

        $this->artisan('novum:series')
            ->expectsOutputToContain('Series: 9 checked, 0 failed')
            ->assertSuccessful();

        $this->assertSame(count(SeriesCatalog::all()), Series::count());
        // About two years of working days, two years of days, and the yearly values.
        $this->assertGreaterThan(500, $this->points('usd_php'));
        $this->assertSame(730, $this->points('manila_temp_max'));
        $this->assertSame(730, $this->points('davao_rain'));
        $this->assertSame(20, $this->points('ph_inflation'));
        $this->assertSame('2026-12-23', SeriesPoint::max('date'));
        // Open-Meteo's forecast for today onwards is stored as a forecast, never as a point.
        $manila = Series::where('key', 'manila_temp_max')->first();
        $this->assertSame(8, SeriesForecast::where('series_id', $manila->id)->where('issued_on', self::TODAY)->count());
        $this->assertSame(0, SeriesPoint::where('date', '>=', self::TODAY)->count());
        $this->assertNotNull($manila->fetched_at);
        $this->assertNull($manila->last_error);
    }

    public function test_running_twice_is_idempotent_and_refreshes_recent_values(): void
    {
        SeriesFixtures::fake(self::TODAY);
        $this->artisan('novum:series')->assertSuccessful();
        $points = SeriesPoint::count();
        $forecasts = SeriesForecast::count();
        $usd = Series::where('key', 'usd_php')->first();
        $latest = SeriesPoint::where('series_id', $usd->id)->orderByDesc('date')->first();
        $old = SeriesPoint::where('series_id', $usd->id)->orderBy('date')->first();
        $latestValue = $latest->value;
        $latest->update(['value' => 999]);
        $old->update(['value' => 1]);

        $this->artisan('novum:series')->assertSuccessful();

        $this->assertSame($points, SeriesPoint::count());
        $this->assertSame($forecasts, SeriesForecast::count());
        $this->assertSame(1, Series::where('key', 'usd_php')->count());
        // Recent days are re-read, so a revised value is picked up ...
        $this->assertEqualsWithDelta($latestValue, $latest->fresh()->value, 1e-6);
        // ... while older history is not fetched again.
        $this->assertSame(1.0, $old->fresh()->value);
        Http::assertSent(fn ($request) => str_contains($request->url(), 'api.frankfurter.dev/v1/2026-12-09..'));
    }

    public function test_a_failing_source_is_logged_and_the_others_still_update(): void
    {
        Log::spy();
        SeriesFixtures::fake(self::TODAY, ['api.frankfurter.dev']);

        $this->artisan('novum:series')
            ->expectsOutputToContain('usd_php: HTTP 503')
            ->expectsOutputToContain('Series: 9 checked, 2 failed')
            ->assertSuccessful();

        $this->assertSame(0, $this->points('usd_php'));
        $this->assertSame(0, $this->points('eur_php'));
        $this->assertStringContainsString('HTTP 503', Series::where('key', 'usd_php')->value('last_error'));
        $this->assertSame(730, $this->points('cebu_temp_max'));
        $this->assertSame(20, $this->points('ph_inflation'));
        Log::shouldHaveReceived('warning')->withArgs(fn ($message) => $message === 'novum:series fetch failed')->twice();
    }

    public function test_malformed_responses_count_as_failures(): void
    {
        Http::fake([
            'api.worldbank.org/*' => Http::response([['message' => [['id' => '120', 'value' => 'Invalid value']]]]),
            '*' => Http::response('Service Unavailable', 503),
        ]);

        $this->artisan('novum:series', ['--only' => ['ph_inflation']])
            ->expectsOutputToContain('Series: 1 checked, 1 failed')
            ->assertSuccessful();

        $this->assertSame(0, SeriesPoint::count());
    }
}
