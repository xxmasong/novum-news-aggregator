<?php

namespace Tests\Feature;

use App\Services\News\AskRetriever;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Tests\Support\AskFixtures;
use Tests\TestCase;

class AskRetrieverTest extends TestCase
{
    use RefreshDatabase, AskFixtures;

    private array $ids;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-12-22 12:00:00');
        $this->ids = $this->seedAskCorpus();
    }

    public static function engines(): array
    {
        return ['fts5' => [true], 'tf-idf' => [false]];
    }

    public function test_the_migration_builds_the_fts5_index(): void
    {
        $this->assertTrue(Schema::hasTable(AskRetriever::FTS_TABLE));
        $this->assertTrue((new AskRetriever())->usesFts());
    }

    /** @dataProvider engines */
    public function test_it_ranks_the_story_that_answers_the_question_first(bool $fts): void
    {
        $results = (new AskRetriever($fts))->retrieve('What happened with the Iran talks today?');
        $ids = array_column($results, 'id');

        $this->assertNotEmpty($ids);
        $this->assertContains($ids[0], [$this->ids['iran-a1'], $this->ids['iran-b'], $this->ids['iran-a2'], $this->ids['iran-c']]);
        // Only loosely related (talks, but not Iran), too old, or off topic: left out.
        $this->assertNotContains($this->ids['ukraine'], $ids);
        $this->assertNotContains($this->ids['iran-old'], $ids);
        $this->assertNotContains($this->ids['quake'], $ids);
        // At most two per story, from different outlets.
        $this->assertCount(2, $results);
        $this->assertCount(2, array_unique(array_column($results, 'outlet')));
        $this->assertSame(['id', 'storyId', 'outlet', 'outletUrl', 'title', 'description', 'link', 'image', 'publishedAt', 'score'], array_keys($results[0]));
    }

    /** @dataProvider engines */
    public function test_a_question_with_no_matching_articles_returns_nothing(bool $fts): void
    {
        $this->assertSame([], (new AskRetriever($fts))->retrieve('Who won the Super Bowl?'));
        $this->assertSame([], (new AskRetriever($fts))->retrieve('what is the latest?'));
    }

    /** @dataProvider engines */
    public function test_word_forms_match(bool $fts): void
    {
        $ids = array_column((new AskRetriever($fts))->retrieve('earthquakes in Chile'), 'id');
        $this->assertSame([$this->ids['quake']], $ids);
    }

    public function test_the_index_follows_updates_and_deletes(): void
    {
        \App\Models\NewsArticle::where('id', $this->ids['quake'])->update(['title' => 'Volcano erupts in Iceland', 'description' => 'Lava reached a town.']);
        $retriever = new AskRetriever(true);
        $this->assertSame([], $retriever->retrieve('Chile earthquake'));
        $this->assertSame([$this->ids['quake']], array_column($retriever->retrieve('Iceland volcano'), 'id'));
        \App\Models\NewsArticle::where('id', $this->ids['quake'])->delete();
        $this->assertSame([], $retriever->retrieve('Iceland volcano'));
    }

    public function test_selection_spreads_stories_and_outlets(): void
    {
        $ranked = [];
        foreach (range(1, 6) as $i) {
            $ranked[] = ['id' => "s1-$i", 'storyId' => 's1', 'outlet' => 'O' . ($i % 2), 'score' => 10 - $i];
        }
        foreach (range(1, 6) as $i) {
            $ranked[] = ['id' => "x-$i", 'storyId' => "s-$i", 'outlet' => 'Same', 'score' => 3 - $i / 10];
        }
        $picked = (new AskRetriever(false))->select($ranked, 10);
        $ids = array_column($picked, 'id');

        $this->assertSame(['s1-1', 's1-2'], array_values(array_filter($ids, fn ($id) => str_starts_with($id, 's1-'))));
        $this->assertLessThanOrEqual(3, count(array_filter($picked, fn ($a) => $a['outlet'] === 'Same')));
        $this->assertLessThanOrEqual(12, count($picked));
    }
}
