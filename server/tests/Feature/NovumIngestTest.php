<?php

namespace Tests\Feature;

use App\Models\NewsArticle;
use App\Models\NewsStory;
use App\Services\News\StoryClusterer;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class NovumIngestTest extends TestCase
{
    use RefreshDatabase;

    public const FEEDS = [
        ['outlet' => 'Fixture News', 'outlet_url' => 'https://news.example.com', 'category' => 'top', 'url' => 'https://news.example.com/rss.xml', 'fixture' => 'rss2.xml'],
        ['outlet' => 'Fixture Atom', 'outlet_url' => 'https://atom.example.org', 'category' => 'technology', 'url' => 'https://atom.example.org/feed', 'fixture' => 'atom.xml'],
        ['outlet' => 'Fixture RDF', 'outlet_url' => null, 'category' => 'world', 'url' => 'https://rdf.example.net/rdf', 'fixture' => 'rdf.xml'],
        ['outlet' => 'Fixture Broken', 'outlet_url' => null, 'category' => 'world', 'url' => 'https://broken.example.com/rss', 'fixture' => 'broken.xml'],
        ['outlet' => 'Fixture Down', 'outlet_url' => null, 'category' => 'world', 'url' => 'https://down.example.com/rss', 'fixture' => null],
    ];

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-12-22 12:00:00');
        config(['novum.feeds' => self::FEEDS, 'novum.ai_url' => '', 'novum.ai_secret' => '']);
    }

    public static function fakeFeeds(array $extra = [])
    {
        $responses = [];
        foreach (self::FEEDS as $feed) {
            $responses[$feed['url']] = $feed['fixture'] === null
                ? Http::response('Service Unavailable', 503)
                : Http::response(file_get_contents(base_path('tests/Fixtures/feeds/' . $feed['fixture'])), 200, ['Content-Type' => 'application/rss+xml']);
        }
        Http::fake($extra + $responses);
    }

    public function test_it_stores_articles_from_every_feed_format_and_tolerates_failures(): void
    {
        self::fakeFeeds();

        $this->artisan('novum:ingest')
            ->expectsOutputToContain('Feeds: 5 read, 2 failed, 6 new articles')
            ->assertSuccessful();

        $this->assertSame(6, NewsArticle::count());
        $article = NewsArticle::where(NewsArticle::LINK, 'https://news.example.com/world/chile-earthquake')->firstOrFail();
        $this->assertSame('Fixture News', $article->outlet);
        $this->assertSame('world', $article->category);
        $this->assertSame('https://img.example.com/chile-large.jpg', $article->image);
        $this->assertSame('2026-12-22T08:10:00Z', $article->published_at->toIso8601ZuluString());
        $this->assertSame('business', NewsArticle::where(NewsArticle::LINK, 'https://news.example.com/business/rates')->value(NewsArticle::CATEGORY));
        $this->assertSame('technology', NewsArticle::where(NewsArticle::TITLE, 'like', '%vector search%')->value(NewsArticle::CATEGORY));
        $this->assertSame('sports', NewsArticle::where(NewsArticle::TITLE, 'like', 'Champions League%')->value(NewsArticle::CATEGORY));

        Http::assertSent(fn (Request $request) => str_starts_with($request->header('User-Agent')[0] ?? '', 'Novum/'));
    }

    public function test_a_second_run_adds_no_duplicates_and_keeps_story_ids(): void
    {
        self::fakeFeeds();
        $this->artisan('novum:ingest')->assertSuccessful();
        $stories = NewsArticle::orderBy('id')->pluck(NewsArticle::STORY_ID, NewsArticle::LINK_HASH)->all();

        $this->artisan('novum:ingest')
            ->expectsOutputToContain('0 new articles')
            ->assertSuccessful();

        $this->assertSame(6, NewsArticle::count());
        $this->assertSame($stories, NewsArticle::orderBy('id')->pluck(NewsArticle::STORY_ID, NewsArticle::LINK_HASH)->all());
    }

    public function test_it_groups_the_same_event_and_writes_an_extractive_brief(): void
    {
        self::fakeFeeds();
        $this->artisan('novum:ingest')->assertSuccessful();

        $quake = NewsArticle::where(NewsArticle::TITLE, 'like', '%Chile%')->get();
        $this->assertCount(3, $quake);
        $this->assertCount(1, $quake->pluck(NewsArticle::STORY_ID)->unique());

        $first = $quake->sortBy(NewsArticle::PUBLISHED_AT)->first();
        $story = NewsStory::findOrFail($first->story_id);
        $this->assertSame(StoryClusterer::storyId($first->link_hash), $story->id);
        $this->assertSame(3, $story->source_count);
        $this->assertSame('world', $story->category);
        $this->assertSame('extractive', $story->brief_method);
        $this->assertSame('extractive', $story->brief['method']);
        $this->assertGreaterThanOrEqual(3, count($story->brief['sentences']));
        $ids = $quake->pluck('id')->map(fn ($id) => (string) $id)->all();
        foreach ($story->brief['sentences'] as $sentence) {
            $this->assertNotEmpty(array_intersect($sentence['cites'], $ids));
        }

        $this->assertSame(4, NewsStory::count());
        $this->assertSame(1, NewsStory::whereNotNull(NewsStory::BRIEF)->count());
    }

    public function test_articles_older_than_the_retention_window_are_pruned(): void
    {
        self::fakeFeeds();
        $this->artisan('novum:ingest')->assertSuccessful();

        $this->travelTo('2026-12-25 10:00:00');
        Http::fake(['*' => Http::response('', 304)]);
        $this->artisan('novum:ingest')->assertSuccessful();

        $this->assertSame(1, NewsArticle::count());
        $this->assertSame('Fixture RDF', NewsArticle::first()->outlet);
        $this->assertSame(1, NewsStory::count());
    }
}
