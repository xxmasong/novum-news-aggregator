<?php

namespace Tests\Feature;

use App\Models\NewsFeedStatus;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StatusApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-12-22 12:00:00');
        config(['novum.feeds' => NovumIngestTest::FEEDS, 'novum.ai_url' => '', 'novum.ai_secret' => '']);
    }

    public function test_before_any_ingest_the_status_is_unknown(): void
    {
        $this->getJson('/api/news/status')
            ->assertOk()
            ->assertJsonPath('state', 'unknown')
            ->assertJsonPath('lastIngestAt', null)
            ->assertJsonPath('feeds.total', 5)
            ->assertJsonPath('feeds.unchecked', 5);
    }

    public function test_the_ingest_records_each_feed_and_the_status_reports_it(): void
    {
        NovumIngestTest::fakeFeeds();
        $this->artisan('novum:ingest')->assertSuccessful();

        $this->assertSame(5, NewsFeedStatus::count());
        $down = NewsFeedStatus::where('url', 'https://down.example.com/rss')->firstOrFail();
        $this->assertNull($down->last_success_at);
        $this->assertNotNull($down->last_error);

        $response = $this->getJson('/api/news/status');
        $response->assertOk()
            ->assertJsonPath('state', 'degraded')
            ->assertJsonPath('lastIngestAt', '2026-12-22T12:00:00Z')
            ->assertJsonPath('feeds.ok', 3)
            ->assertJsonPath('feeds.failing', 2)
            ->assertJsonPath('feeds.unchecked', 0)
            ->assertJsonPath('last24h.articles', 6)
            ->assertJsonPath('totals.articles', 6);
        $this->assertGreaterThan(0, $response->json('last24h.stories'));
        $failing = collect($response->json('feeds.list'))->where('state', 'failing')->pluck('outlet')->sort()->values()->all();
        $this->assertSame(['Fixture Broken', 'Fixture Down'], $failing);

        // A feed that recovers is OK again and keeps when it last failed.
        $this->travel(10)->minutes();
        NewsFeedStatus::record(NovumIngestTest::FEEDS[4], 2, null);
        $down->refresh();
        $this->assertNull($down->last_error);
        $this->assertNotNull($down->last_error_at);
        $this->getJson('/api/news/status')->assertJsonPath('feeds.failing', 1);
    }

    public function test_an_old_ingest_is_reported_as_stale(): void
    {
        NovumIngestTest::fakeFeeds();
        $this->artisan('novum:ingest')->assertSuccessful();
        $this->travel(3)->hours();

        $this->getJson('/api/news/status')->assertJsonPath('state', 'stale');
    }
}
