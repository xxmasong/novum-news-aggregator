<?php

namespace Tests\Feature;

use App\Models\NewsArticle;
use App\Models\NewsStory;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class StoryBriefTest extends TestCase
{
    use RefreshDatabase;

    private const AI_URL = 'https://brief.example.workers.dev/brief';

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-12-22 12:00:00');
        config([
            'novum.feeds' => NovumIngestTest::FEEDS,
            'novum.ai_url' => self::AI_URL,
            'novum.ai_secret' => 'test-secret',
        ]);
    }

    private static function modelResponse()
    {
        return function (Request $request) {
            $ids = array_column($request->data()['articles'], 'id');
            return Http::response([
                'title' => 'Magnitude 7.1 earthquake hits central Chile',
                'brief' => ['sentences' => [
                    ['text' => 'A magnitude 7.1 earthquake struck central Chile.', 'cites' => $ids],
                    ['text' => 'A sentence citing an article outside the story.', 'cites' => ['999999']],
                    ['text' => 'Twelve people were injured in Santiago.', 'cites' => [$ids[0]]],
                ]],
                'agreement' => [
                    'shared' => [['text' => 'Buildings were damaged in Santiago.', 'cites' => $ids]],
                    'partial' => [],
                    'disputed' => [],
                ],
                'framing' => [['articleId' => $ids[0], 'headline' => 'Strong earthquake strikes central Chile', 'tone' => 'neutral']],
                'timeline' => [['at' => '2026-12-22T08:10:00Z', 'text' => 'The earthquake struck.', 'cites' => [$ids[0]]]],
            ]);
        };
    }

    private function quakeStory()
    {
        return NewsStory::findOrFail(NewsArticle::where(NewsArticle::TITLE, 'like', '%Chile%')->value(NewsArticle::STORY_ID));
    }

    public function test_a_valid_model_brief_is_stored_without_uncited_sentences(): void
    {
        NovumIngestTest::fakeFeeds([self::AI_URL => self::modelResponse()]);

        $this->artisan('novum:ingest')
            ->expectsOutputToContain('Briefs: 1 model, 0 extractive')
            ->assertSuccessful();

        $story = $this->quakeStory();
        $this->assertSame('model', $story->brief_method);
        $this->assertSame('Magnitude 7.1 earthquake hits central Chile', $story->title);
        $this->assertSame([
            'A magnitude 7.1 earthquake struck central Chile.',
            'Twelve people were injured in Santiago.',
        ], array_column($story->brief['sentences'], 'text'));
        $this->assertCount(1, $story->agreement['shared']);
        $this->assertCount(1, $story->framing);
        $this->assertCount(1, $story->timeline);

        Http::assertSent(function (Request $request) {
            return $request->url() === self::AI_URL
                && $request->hasHeader('Authorization', 'Bearer test-secret')
                && $request->data()['version'] === 1
                && count($request->data()['articles']) === 3;
        });
    }

    public function test_briefs_are_cached_until_the_story_articles_change(): void
    {
        NovumIngestTest::fakeFeeds([self::AI_URL => self::modelResponse()]);
        $this->artisan('novum:ingest')->assertSuccessful();
        $this->artisan('novum:ingest')
            ->expectsOutputToContain('Briefs: 0 model, 0 extractive')
            ->assertSuccessful();

        $calls = collect(Http::recorded())->filter(fn ($pair) => $pair[0]->url() === self::AI_URL)->count();
        $this->assertSame(1, $calls);

        $story = $this->quakeStory();
        $hash = $story->brief_hash;
        NewsArticle::create([
            NewsArticle::LINK_HASH => NewsArticle::hashLink('https://late.example.com/chile'),
            NewsArticle::LINK => 'https://late.example.com/chile',
            NewsArticle::OUTLET => 'Late Outlet',
            NewsArticle::FEED_URL => 'https://late.example.com/rss',
            NewsArticle::TITLE => 'Chile earthquake: aftershocks hit Santiago as damaged buildings are checked',
            NewsArticle::DESCRIPTION => 'Aftershocks from the 7.1 magnitude earthquake shook Santiago, Chile, where buildings were damaged.',
            NewsArticle::CATEGORY => 'world',
            NewsArticle::PUBLISHED_AT => now()->subMinutes(30),
        ]);
        $this->artisan('novum:ingest --no-fetch')
            ->expectsOutputToContain('Briefs: 1 model')
            ->assertSuccessful();

        $story->refresh();
        $this->assertSame(4, $story->source_count);
        $this->assertNotSame($hash, $story->brief_hash);
        $this->assertSame($story->articles_hash, $story->brief_hash);
    }

    public function test_a_failed_or_invalid_call_falls_back_to_an_extractive_brief(): void
    {
        NovumIngestTest::fakeFeeds([self::AI_URL => Http::response(['brief' => ['sentences' => [['text' => 'Invented.', 'cites' => ['nope']]]]])]);
        $this->artisan('novum:ingest')
            ->expectsOutputToContain('Briefs: 0 model, 1 extractive')
            ->assertSuccessful();
        $this->assertSame('extractive', $this->quakeStory()->brief_method);
        $this->assertNull($this->quakeStory()->agreement);

        NewsStory::query()->update([NewsStory::BRIEF_HASH => null]);
        Http::fake([self::AI_URL => Http::response('Bad gateway', 502), '*' => Http::response('', 304)]);
        $this->artisan('novum:ingest')->expectsOutputToContain('1 extractive')->assertSuccessful();
        $this->assertSame('extractive', $this->quakeStory()->brief['method']);
    }

    public function test_the_per_run_cap_limits_model_calls(): void
    {
        NovumIngestTest::fakeFeeds([self::AI_URL => self::modelResponse()]);

        $this->artisan('novum:ingest --briefs=0')
            ->expectsOutputToContain('Briefs: 0 model, 1 extractive')
            ->assertSuccessful();

        Http::assertNotSent(fn (Request $request) => $request->url() === self::AI_URL);
    }
}
