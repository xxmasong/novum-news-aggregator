<?php

namespace Tests\Feature;

use App\Models\Forecast;
use App\Models\NewsArticle;
use App\Services\Forecasts\Ledger;
use App\Services\News\AskRetriever;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Mockery\MockInterface;
use Tests\TestCase;

class NovumResolveTest extends TestCase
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

    private function forecast(string $deadline = '2026-12-23 12:00:00'): Forecast
    {
        $forecast = Forecast::create([
            'area' => 'events',
            'question' => 'Will the ceasefire agreement take effect before the deadline?',
            'rule' => 'Yes if a cited report confirms the ceasefire took effect by the deadline.',
            'deadline_at' => $deadline,
            'probability' => 0.7,
            'status' => 'open',
        ]);
        $forecast->created_at = '2026-12-20 12:00:00';
        $forecast->save();

        return $forecast->fresh();
    }

    private function article(): array
    {
        $link = 'https://news.example.com/ceasefire-takes-effect';
        $article = NewsArticle::create([
            NewsArticle::LINK_HASH => NewsArticle::hashLink($link),
            NewsArticle::LINK => $link,
            NewsArticle::OUTLET => 'Outlet One',
            NewsArticle::FEED_URL => 'https://news.example.com/feed',
            NewsArticle::TITLE => 'Ceasefire agreement takes effect',
            NewsArticle::DESCRIPTION => 'Officials confirmed that the ceasefire took effect before the deadline.',
            NewsArticle::CATEGORY => 'world',
            NewsArticle::PUBLISHED_AT => '2026-12-23 10:00:00',
        ]);

        return [
            'id' => (string) $article->id,
            'storyId' => null,
            'outlet' => $article->outlet,
            'outletUrl' => null,
            'title' => $article->title,
            'description' => $article->description,
            'link' => $article->link,
            'image' => null,
            'publishedAt' => $article->published_at->utc()->toIso8601ZuluString(),
            'score' => 1.0,
        ];
    }

    private function mockArticles(array $articles): void
    {
        $this->mock(AskRetriever::class, function (MockInterface $mock) use ($articles) {
            $mock->shouldReceive('retrieve')->once()->andReturn($articles);
        });
    }

    public function test_a_yes_outcome_with_a_valid_cite_settles_the_forecast(): void
    {
        $forecast = $this->forecast();
        $article = $this->article();
        $this->mockArticles([$article]);
        Http::fake([
            self::BASE_URL . '/resolve' => Http::response([
                'outcome' => 'yes',
                'cites' => [$article['id']],
                'note' => 'The ceasefire took effect before the deadline.',
            ]),
        ]);

        $this->artisan('novum:resolve')
            ->expectsOutput("forecast {$forecast->id}: yes")
            ->assertSuccessful();

        $forecast->refresh();
        $this->assertSame('yes', $forecast->status);
        $this->assertNotNull($forecast->resolved_at);
        $this->assertSame('The ceasefire took effect before the deadline.', $forecast->resolution_note);
        $this->assertSame((int) $article['id'], $forecast->resolution_article_id);
    }

    public function test_an_unknown_cite_does_not_settle_a_recent_forecast(): void
    {
        $forecast = $this->forecast();
        $article = $this->article();
        $this->mockArticles([$article]);
        Http::fake([
            self::BASE_URL . '/resolve' => Http::response([
                'outcome' => 'yes',
                'cites' => ['999999'],
                'note' => 'The ceasefire took effect before the deadline.',
            ]),
        ]);

        $this->artisan('novum:resolve')
            ->expectsOutput("forecast {$forecast->id}: open")
            ->assertSuccessful();

        $forecast->refresh();
        $this->assertSame('open', $forecast->status);
        $this->assertNull($forecast->resolved_at);
        $this->assertNull($forecast->resolution_article_id);
    }

    public function test_unknown_more_than_three_days_after_the_deadline_is_unresolvable(): void
    {
        $forecast = $this->forecast('2026-12-20 11:59:59');
        $article = $this->article();
        $this->mockArticles([$article]);
        Http::fake([
            self::BASE_URL . '/resolve' => Http::response([
                'outcome' => 'unknown',
                'cites' => [],
                'note' => 'The articles do not clearly settle the forecast.',
            ]),
        ]);

        $this->artisan('novum:resolve')
            ->expectsOutput("forecast {$forecast->id}: unresolvable")
            ->assertSuccessful();

        $forecast->refresh();
        $this->assertSame('unresolvable', $forecast->status);
        $this->assertNotNull($forecast->resolved_at);
        $this->assertSame('No clear report was found by the deadline.', $forecast->resolution_note);
    }

    public function test_a_future_forecast_is_not_touched(): void
    {
        $forecast = $this->forecast('2026-12-25 12:00:00');
        Http::fake();

        $this->artisan('novum:resolve')->assertSuccessful();

        $forecast->refresh();
        $this->assertSame('open', $forecast->status);
        $this->assertNull($forecast->resolved_at);
        Http::assertNothingSent();
    }

    public function test_resolving_does_not_change_the_ledger_fingerprint(): void
    {
        $forecast = $this->forecast();
        $article = $this->article();
        $this->mockArticles([$article]);
        Http::fake([
            self::BASE_URL . '/resolve' => Http::response([
                'outcome' => 'yes',
                'cites' => [$article['id']],
                'note' => 'The ceasefire took effect before the deadline.',
            ]),
        ]);
        $ledger = app(Ledger::class);
        $before = $ledger->fingerprintDay('2026-12-20')->sha256;

        $this->artisan('novum:resolve')->assertSuccessful();

        $after = $ledger->fingerprintDay('2026-12-20')->sha256;
        $this->assertSame($before, $after);
        $this->assertSame('yes', $forecast->fresh()->status);
    }
}
