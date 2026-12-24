<?php

namespace Tests\Feature;

use App\Models\Forecast;
use App\Models\ForecastSource;
use App\Models\NewsArticle;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ForecastApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-12-24 12:00:00');
    }

    private function forecast(array $changes = []): Forecast
    {
        return Forecast::create(array_replace([
            'area' => 'prices',
            'question' => 'Will rice prices rise before the deadline?',
            'rule' => 'Resolve yes if the national average is higher.',
            'deadline_at' => '2027-01-03 12:00:00',
            'probability' => 0.8,
            'status' => 'open',
        ], $changes));
    }

    private function article(string $title = 'Rice prices edge higher'): NewsArticle
    {
        $link = 'https://example.com/' . uniqid();

        return NewsArticle::create([
            'link_hash' => NewsArticle::hashLink($link),
            'link' => $link,
            'outlet' => 'Example News',
            'feed_url' => 'https://example.com/feed',
            'title' => $title,
            'category' => 'business',
            'published_at' => '2026-12-24 10:00:00',
        ]);
    }

    public function test_index_filters_by_area_and_includes_sources_and_disclaimer(): void
    {
        $prices = $this->forecast();
        $this->forecast(['area' => 'weather', 'question' => 'Will rainfall exceed the weekly average?']);
        $article = $this->article();
        ForecastSource::create(['forecast_id' => $prices->id, 'article_id' => $article->id]);

        $this->getJson('/api/forecasts?area=prices')
            ->assertOk()
            ->assertJsonCount(1, 'data.forecasts')
            ->assertJsonPath('data.forecasts.0.id', $prices->id)
            ->assertJsonPath('data.forecasts.0.sources.0.id', $article->id)
            ->assertJsonPath('data.forecasts.0.sources.0.title', 'Rice prices edge higher')
            ->assertJsonPath('data.forecasts.0.sources.0.source_id', 'Example News')
            ->assertJsonPath('data.disclaimer', 'Forecasts are estimates, not financial advice. Novum does not recommend buying or selling anything.');
    }

    public function test_show_returns_not_found_for_a_missing_forecast(): void
    {
        $this->getJson('/api/forecasts/999')->assertNotFound();
    }

    public function test_show_includes_the_forecast_that_supersedes_it(): void
    {
        $original = $this->forecast();
        $replacement = $this->forecast([
            'question' => 'Will retail rice prices rise by next week?',
            'supersedes_id' => $original->id,
        ]);

        $this->getJson('/api/forecasts/' . $original->id)
            ->assertOk()
            ->assertJsonPath('data.forecast.supersedes_id', null)
            ->assertJsonPath('data.forecast.superseded_by', $replacement->id);
    }

    public function test_record_returns_known_scores_and_recent_resolutions(): void
    {
        $this->forecast(['status' => 'yes', 'probability' => 0.8, 'resolved_at' => '2026-12-23 10:00:00']);
        $this->forecast(['status' => 'yes', 'probability' => 0.8, 'resolved_at' => '2026-12-23 11:00:00']);
        $this->forecast(['status' => 'no', 'probability' => 0.7, 'resolved_at' => '2026-12-23 12:00:00']);
        $this->forecast(['status' => 'unresolvable', 'probability' => 0.6, 'resolved_at' => '2026-12-23 13:00:00']);

        $this->getJson('/api/forecasts/record')
            ->assertOk()
            ->assertJsonPath('data.summary.resolved', 3)
            ->assertJsonPath('data.summary.unresolvable', 1)
            ->assertJsonPath('data.summary.mean_brier', 0.19)
            ->assertJsonPath('data.summary.rolling_brier', 0.19)
            ->assertJsonPath('data.summary.baseline_brier', 0.25)
            ->assertJsonPath('data.summary.likely_total', 3)
            ->assertJsonPath('data.summary.likely_hit', 2)
            ->assertJsonCount(3, 'data.forecasts');
    }
}
