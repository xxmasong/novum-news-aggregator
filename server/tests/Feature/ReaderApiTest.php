<?php

namespace Tests\Feature;

use App\Models\NewsArticle;
use App\Models\NewsStory;
use App\Models\User;
use App\Models\UserSavedStory;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ReaderApiTest extends TestCase
{
    use RefreshDatabase;

    private User $user;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-12-22 12:00:00');
        config(['novum.feeds' => NovumIngestTest::FEEDS, 'novum.ai_url' => '', 'novum.ai_secret' => '']);
        NovumIngestTest::fakeFeeds();
        $this->artisan('novum:ingest')->assertSuccessful();
        $this->user = User::create(['name' => 'Reader', 'email' => 'reader@example.com', 'password' => bcrypt('Secret1!')]);
    }

    private function story(): NewsStory
    {
        return NewsStory::where(NewsStory::SOURCE_COUNT, 3)->firstOrFail();
    }

    public function test_the_reader_routes_need_an_account(): void
    {
        $this->getJson('/api/account/follows')->assertUnauthorized();
        $this->getJson('/api/account/saved')->assertUnauthorized();
        $this->postJson('/api/account/reader/sync', [])->assertUnauthorized();
    }

    public function test_follow_list_and_unfollow(): void
    {
        Sanctum::actingAs($this->user);

        $this->postJson('/api/account/follows', ['kind' => 'category', 'value' => 'Technology'])
            ->assertCreated()
            ->assertJsonPath('data.kind', 'category')
            ->assertJsonPath('data.value', 'technology');
        $this->postJson('/api/account/follows', ['kind' => 'keyword', 'value' => '  Climate   Talks '])->assertCreated();
        $this->postJson('/api/account/follows', ['kind' => 'category', 'value' => 'technology'])->assertOk();
        $this->postJson('/api/account/follows', ['kind' => 'person', 'value' => 'x'])->assertStatus(422);

        $this->getJson('/api/account/follows')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.1.value', 'climate talks');

        $this->deleteJson('/api/account/follows/keyword/' . rawurlencode('climate talks'))->assertNoContent();
        $this->getJson('/api/account/follows')->assertJsonCount(1, 'data');
    }

    public function test_saving_keeps_a_snapshot_that_survives_the_article_cleanup(): void
    {
        Sanctum::actingAs($this->user);
        $story = $this->story();

        $this->postJson('/api/account/saved', ['id' => $story->id])
            ->assertCreated()
            ->assertJsonPath('data.id', $story->id)
            ->assertJsonPath('data.story.title', $story->title)
            ->assertJsonCount(3, 'data.story.articles');
        $this->postJson('/api/account/saved', ['id' => $story->id])->assertOk();
        $this->postJson('/api/account/saved', ['id' => 'st-missing'])->assertNotFound();

        NewsArticle::query()->delete();
        NewsStory::query()->delete();

        $this->getJson('/api/account/saved')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.story.title', $story->title)
            ->assertJsonCount(3, 'data.0.story.articles');

        $this->deleteJson('/api/account/saved/' . $story->id)->assertNoContent();
        $this->getJson('/api/account/saved')->assertJsonCount(0, 'data');
    }

    public function test_sync_merges_device_data_into_the_account(): void
    {
        Sanctum::actingAs($this->user);
        $story = $this->story();
        $this->postJson('/api/account/follows', ['kind' => 'category', 'value' => 'world'])->assertCreated();
        $this->postJson('/api/account/saved', ['id' => $story->id])->assertCreated();

        $gone = [
            'id' => 'st-gone', 'title' => 'A story the server already pruned', 'category' => 'science',
            'image' => null, 'updatedAt' => '2026-12-19T10:00:00Z',
            'articles' => [['id' => '9', 'title' => 'Old', 'link' => 'https://x.example/old', 'outlet' => 'X', 'outletUrl' => null,
                'publishedAt' => '2026-12-19T10:00:00Z', 'description' => null, 'image' => null, 'extra' => 'dropped']],
            'brief' => null, 'agreement' => null, 'framing' => [], 'timeline' => [], 'origin' => 'api',
        ];

        $response = $this->postJson('/api/account/reader/sync', [
            'follows' => [
                ['kind' => 'category', 'value' => 'World'],
                ['kind' => 'keyword', 'value' => 'Earthquake'],
            ],
            'saved' => [
                ['id' => $story->id, 'savedAt' => '2026-12-21T09:00:00Z'],
                ['id' => 'st-gone', 'savedAt' => '2026-12-20T09:00:00Z', 'story' => $gone],
                ['id' => 'st-nothing'],
            ],
        ]);

        $response->assertOk()
            ->assertJsonCount(2, 'follows')
            ->assertJsonCount(2, 'saved')
            ->assertJsonPath('follows.1.value', 'earthquake')
            ->assertJsonPath('saved.0.id', $story->id)
            ->assertJsonPath('saved.1.id', 'st-gone')
            ->assertJsonPath('saved.1.savedAt', '2026-12-20T09:00:00Z');
        $snapshot = UserSavedStory::where('story_id', 'st-gone')->firstOrFail()->snapshot;
        $this->assertArrayNotHasKey('origin', $snapshot);
        $this->assertArrayNotHasKey('extra', $snapshot['articles'][0]);

        // Running it again changes nothing.
        $this->postJson('/api/account/reader/sync', ['follows' => [['kind' => 'keyword', 'value' => 'earthquake']]])
            ->assertJsonCount(2, 'follows')
            ->assertJsonCount(2, 'saved');
    }

    public function test_each_account_sees_only_its_own_data(): void
    {
        $other = User::create(['name' => 'Other', 'email' => 'other@example.com', 'password' => bcrypt('Secret1!')]);
        Sanctum::actingAs($other);
        $this->postJson('/api/account/follows', ['kind' => 'keyword', 'value' => 'secret'])->assertCreated();

        Sanctum::actingAs($this->user);
        $this->getJson('/api/account/follows')->assertJsonCount(0, 'data');
    }
}
