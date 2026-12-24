<?php

namespace Tests\Feature;

use App\Models\NewsStory;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class QualityApiTest extends TestCase
{
    use RefreshDatabase;

    private string $dir;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-12-24 12:00:00');
        $this->dir = sys_get_temp_dir() . '/novum-eval-' . uniqid();
        mkdir($this->dir . '/results', 0777, true);
        config(['novum.eval_dir' => $this->dir]);
    }

    protected function tearDown(): void
    {
        @unlink($this->dir . '/results/latest.json');
        @rmdir($this->dir . '/results');
        @rmdir($this->dir);
        parent::tearDown();
    }

    private function story(string $id, int $sources, ?string $method, ?array $agreement, string $briefAt = '2026-12-24 10:00:00')
    {
        return NewsStory::create([
            'id' => $id, 'title' => "Story {$id}", 'category' => 'world', 'source_count' => $sources, 'article_count' => $sources,
            'latest_at' => '2026-12-24 09:00:00', 'brief_method' => $method, 'brief_at' => $method ? $briefAt : null,
            'agreement' => $agreement, 'brief' => $method ? ['sentences' => [['text' => 'x', 'cites' => ['1']]], 'method' => $method] : null,
        ]);
    }

    public function test_it_returns_the_eval_summary_and_live_stats(): void
    {
        file_put_contents($this->dir . '/results/latest.json', json_encode([
            'golden' => 'novum-golden-v1',
            'updatedAt' => '2026-12-24T08:00:00Z',
            'runs' => [
                'baseline' => ['ranAt' => '2026-12-24T08:00:00Z', 'config' => ['run' => 'baseline', 'prompt' => 1], 'summary' => ['stories' => 25], 'records' => [['id' => 'x']]],
                'prompt2' => ['ranAt' => '2026-12-24T08:10:00Z', 'config' => ['run' => 'generate', 'prompt' => 2], 'summary' => ['stories' => 25]],
            ],
        ]));
        $dispute = ['shared' => [['text' => 's', 'cites' => ['1', '2']]], 'partial' => [], 'disputed' => [['text' => 'Death toll', 'sides' => []]]];
        $this->story('st1', 4, NewsStory::METHOD_MODEL, $dispute);
        $this->story('st2', 2, NewsStory::METHOD_MODEL, ['shared' => [], 'partial' => [['text' => 'p', 'cites' => ['1']]], 'disputed' => []]);
        $this->story('st3', 2, NewsStory::METHOD_EXTRACTIVE, null);
        $this->story('st4', 3, NewsStory::METHOD_MODEL, null, '2026-12-22 10:00:00');
        $this->story('st5', 1, null, null);

        $response = $this->getJson('/api/news/quality');

        $response->assertOk()
            ->assertJsonPath('data.eval.golden', 'novum-golden-v1')
            ->assertJsonPath('data.eval.runs.0.label', 'baseline')
            ->assertJsonPath('data.eval.runs.1.config.prompt', 2)
            ->assertJsonMissingPath('data.eval.runs.0.records')
            ->assertJsonPath('data.live.stories', 5)
            ->assertJsonPath('data.live.multiSourceStories', 4)
            ->assertJsonPath('data.live.avgSourcesPerStory', 2.4)
            ->assertJsonPath('data.live.avgSourcesPerMultiSourceStory', 2.75)
            ->assertJsonPath('data.live.briefsLast24h', ['model' => 2, 'extractive' => 1])
            ->assertJsonPath('data.live.modelBriefs', 3)
            ->assertJsonPath('data.live.modelBriefsWithShared', 1)
            ->assertJsonPath('data.live.storiesWithDisputes', 1)
            ->assertJsonPath('data.live.examples.0.id', 'st1')
            ->assertJsonPath('data.live.examples.0.disputed', ['Death toll']);
    }

    public function test_it_works_without_an_eval_file_or_stories(): void
    {
        $this->getJson('/api/news/quality')
            ->assertOk()
            ->assertJsonPath('data.eval', null)
            ->assertJsonPath('data.live.stories', 0)
            ->assertJsonPath('data.live.avgSourcesPerStory', null)
            ->assertJsonPath('data.live.briefsLast24h', ['model' => 0, 'extractive' => 0])
            ->assertJsonPath('data.live.examples', []);
    }
}
