<?php

namespace Tests\Feature;

use App\Models\NewsArticle;
use App\Models\NewsStory;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StoriesApiTest extends TestCase
{
    use RefreshDatabase;

    private const ARTICLE_KEYS = ['id', 'title', 'link', 'outlet', 'outletUrl', 'publishedAt', 'description', 'image'];
    private const STORY_KEYS = ['id', 'title', 'category', 'image', 'updatedAt', 'articles', 'brief', 'agreement', 'framing', 'timeline'];

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-12-22 12:00:00');
        config(['novum.feeds' => NovumIngestTest::FEEDS, 'novum.ai_url' => '', 'novum.ai_secret' => '']);
        NovumIngestTest::fakeFeeds();
        $this->artisan('novum:ingest')->assertSuccessful();
    }

    public function test_the_list_matches_the_stories_api_shape(): void
    {
        $response = $this->getJson('/api/news/stories');

        $response->assertOk()
            ->assertJsonStructure(['data', 'page', 'hasMore', 'updatedAt'])
            ->assertJsonPath('page', 1)
            ->assertJsonPath('hasMore', false)
            ->assertJsonPath('updatedAt', '2026-12-22T12:00:00Z')
            ->assertJsonCount(4, 'data');

        $this->assertSame(array_keys($response->json()), ['data', 'page', 'hasMore', 'updatedAt']);
        foreach ($response->json('data') as $story) {
            $this->assertSame(self::STORY_KEYS, array_keys($story));
            $this->assertIsString($story['id']);
            $this->assertMatchesRegularExpression('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/', $story['updatedAt']);
            $this->assertIsArray($story['framing']);
            $this->assertIsArray($story['timeline']);
            foreach ($story['articles'] as $article) {
                $this->assertSame(self::ARTICLE_KEYS, array_keys($article));
                $this->assertIsString($article['id']);
            }
            $dates = array_column($story['articles'], 'publishedAt');
            $sorted = $dates;
            rsort($sorted);
            $this->assertSame($sorted, $dates);
        }

        $quake = collect($response->json('data'))->first(fn ($story) => count($story['articles']) === 3);
        $this->assertSame('world', $quake['category']);
        $this->assertSame('extractive', $quake['brief']['method']);
        $this->assertNull($quake['agreement']);
        $ids = array_column($quake['articles'], 'id');
        foreach ($quake['brief']['sentences'] as $sentence) {
            $this->assertSame(['text', 'cites'], array_keys($sentence));
            $this->assertEmpty(array_diff($sentence['cites'], $ids));
        }
    }

    public function test_category_search_and_paging(): void
    {
        $this->getJson('/api/news/stories?category=sports')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.category', 'sports');

        $this->getJson('/api/news/stories?q=santiago')
            ->assertOk()
            ->assertJsonCount(1, 'data');

        $this->getJson('/api/news/stories?q=no-such-words')
            ->assertOk()
            ->assertJsonCount(0, 'data');

        config(['novum.stories_per_page' => 3]);
        $this->getJson('/api/news/stories?page=1')->assertJsonCount(3, 'data')->assertJsonPath('hasMore', true);
        $this->getJson('/api/news/stories?page=2')->assertJsonCount(1, 'data')->assertJsonPath('hasMore', false)->assertJsonPath('page', 2);

        $this->getJson('/api/news/stories?page=0')->assertStatus(422);
    }

    public function test_one_story_by_id(): void
    {
        $story = NewsStory::where(NewsStory::SOURCE_COUNT, 3)->firstOrFail();

        $response = $this->getJson('/api/news/stories/' . $story->id);
        $response->assertOk()->assertJsonPath('data.id', $story->id);
        $this->assertSame(['data'], array_keys($response->json()));
        $this->assertSame(self::STORY_KEYS, array_keys($response->json('data')));
        $this->assertCount(3, $response->json('data.articles'));

        $this->getJson('/api/news/stories/st0000000000000000')->assertNotFound();
    }

    public function test_the_newsdata_endpoints_are_still_registered(): void
    {
        $this->assertTrue(app('router')->has('news.articles'));
        $this->assertTrue(app('router')->has('news.sources'));
        $this->getJson('/api/news/allCategories')->assertOk();
    }
}
