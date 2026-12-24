<?php

namespace Tests\Feature;

use App\Models\Forecast;
use App\Models\ForecastSource;
use App\Models\NewsArticle;
use App\Models\NewsStory;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class NovumForecastTest extends TestCase
{
    use RefreshDatabase;

    private const BASE_URL = 'https://brief.example.workers.dev';

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-12-24 12:00:00');
        config([
            'novum.ai_url' => self::BASE_URL,
            'novum.ai_secret' => 'test-secret',
        ]);
    }

    private function seedStory(): array
    {
        $story = NewsStory::create([
            'id' => '100',
            NewsStory::TITLE => 'Fuel suppliers announce a temporary refinery shutdown',
            NewsStory::CATEGORY => 'business',
            NewsStory::ARTICLE_COUNT => 3,
            NewsStory::SOURCE_COUNT => 2,
            NewsStory::LATEST_AT => now()->subHour(),
        ]);
        $articles = collect([
            ['Outlet One', 'Fuel suppliers announce refinery shutdown'],
            ['Outlet Two', 'Refinery shutdown could affect fuel deliveries'],
            ['Outlet One', 'Company gives details of temporary shutdown'],
        ])->map(function ($item, $index) use ($story) {
            $link = 'https://news.example.com/refinery-' . $index;

            return NewsArticle::create([
                NewsArticle::LINK_HASH => NewsArticle::hashLink($link),
                NewsArticle::LINK => $link,
                NewsArticle::OUTLET => $item[0],
                NewsArticle::FEED_URL => 'https://news.example.com/feed',
                NewsArticle::TITLE => $item[1],
                NewsArticle::DESCRIPTION => 'The refinery will be shut temporarily while suppliers monitor deliveries.',
                NewsArticle::CATEGORY => 'business',
                NewsArticle::PUBLISHED_AT => now()->subMinutes(60 - $index),
                NewsArticle::STORY_ID => $story->id,
            ]);
        });

        return [$story, $articles];
    }

    private function fakeForecasts(array $articleIds): void
    {
        Http::fake([
            self::BASE_URL . '/forecast' => Http::response(['forecasts' => [
                [
                    'question' => 'Will fuel delivery costs rise within the next two weeks?',
                    'rule' => 'Yes if either cited outlet reports higher fuel delivery costs.',
                    'deadline' => now()->addDays(14)->toIso8601ZuluString(),
                    'probability' => 0.65,
                    'area' => 'prices',
                    'cites' => [$articleIds[0], $articleIds[1]],
                ],
                [
                    'question' => 'Will fuel deliveries be delayed during the shutdown?',
                    'rule' => 'Yes if later reporting confirms a delivery delay caused by the shutdown.',
                    'deadline' => now()->addDays(10)->toIso8601ZuluString(),
                    'probability' => 0.55,
                    'area' => 'prices',
                    'cites' => ['999999'],
                ],
                [
                    'question' => 'Will refinery operations remain stopped for two months?',
                    'rule' => 'Yes if the refinery remains closed continuously through the deadline.',
                    'deadline' => now()->addDays(60)->toIso8601ZuluString(),
                    'probability' => 0.4,
                    'area' => 'jobs',
                    'cites' => [$articleIds[0]],
                ],
            ]]),
        ]);
    }

    public function test_it_saves_only_valid_forecasts_and_their_sources(): void
    {
        [$story, $articles] = $this->seedStory();
        $ids = NewsStory::sourceArticles($articles)->pluck('id')->map(fn ($id) => (string) $id)->all();
        $this->fakeForecasts($ids);

        $this->artisan('novum:forecast')
            ->expectsOutput('story 100: 1 saved, 2 dropped')
            ->assertSuccessful();

        $forecast = Forecast::sole();
        $this->assertSame($story->id, (string) $forecast->story_id);
        $this->assertSame('open', $forecast->status);
        $this->assertSame([$ids[0], $ids[1]], ForecastSource::orderBy('id')->pluck('article_id')->map(fn ($id) => (string) $id)->all());
    }

    public function test_a_story_with_a_forecast_is_not_processed_again(): void
    {
        [, $articles] = $this->seedStory();
        $ids = NewsStory::sourceArticles($articles)->pluck('id')->map(fn ($id) => (string) $id)->all();
        $this->fakeForecasts($ids);

        $this->artisan('novum:forecast')->assertSuccessful();
        $this->artisan('novum:forecast')->assertSuccessful();

        $this->assertSame(1, Forecast::count());
        Http::assertSentCount(1);
    }

    public function test_it_stops_when_forecasts_are_off(): void
    {
        config(['novum.ai_url' => '']);

        $this->artisan('novum:forecast')
            ->expectsOutput('Forecasts are off')
            ->assertSuccessful();
    }
}
