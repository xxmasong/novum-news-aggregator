<?php

namespace Tests\Feature;

use App\Http\Controllers\News\AffectedController;
use App\Models\Forecast;
use App\Services\News\AskRetriever;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\Support\AskFixtures;
use Tests\TestCase;

class AffectedApiTest extends TestCase
{
    use RefreshDatabase, AskFixtures;

    private const BASE_URL = 'https://novum-brief.test';

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-12-22 12:00:00');
        Cache::flush();
        $this->seedAskCorpus();
        config(['novum.ai_url' => self::BASE_URL, 'novum.ai_secret' => 'test-secret']);
    }

    private function top(string $q): string
    {
        return (new AskRetriever())->retrieve($q, 12, 72)[0]['id'];
    }

    private function fakeWorker(array $body, int $status = 200): void
    {
        Http::fake([self::BASE_URL . '/affected' => Http::response($body, $status)]);
    }

    public function test_it_returns_a_high_result_with_cited_steps_and_sources(): void
    {
        $top = $this->top('Iran');
        $this->fakeWorker([
            'level' => 'high',
            'summary' => 'The talks directly affect Iran.',
            'steps' => [['text' => 'Iranian officials joined renewed talks.', 'cites' => [$top, '9999']]],
            'watch' => 'Watch for an agreement.',
        ]);

        $response = $this->postJson('/api/news/affected', ['q' => 'Iran']);

        $response->assertOk()
            ->assertJsonPath('data.subject', 'Iran')
            ->assertJsonPath('data.level', 'high')
            ->assertJsonPath('data.steps', [['text' => 'Iranian officials joined renewed talks.', 'cites' => [$top]]])
            ->assertJsonPath('data.disclaimer', AffectedController::DISCLAIMER);
        $this->assertNotEmpty($response->json('data.sources'));
        $this->assertSame(['id', 'outlet', 'title', 'link', 'publishedAt'], array_keys($response->json('data.sources.0')));

        Http::assertSent(function (Request $request) use ($top) {
            return $request->url() === self::BASE_URL . '/affected'
                && $request->hasHeader('Authorization', 'Bearer test-secret')
                && $request['subject'] === 'Iran'
                && in_array($top, array_column($request['articles'], 'id'), true);
        });
    }

    public function test_the_subject_is_validated(): void
    {
        Http::fake();

        $this->postJson('/api/news/affected', ['q' => 'Iran?'])
            ->assertStatus(422)
            ->assertJsonStructure(['message', 'errors' => ['q']]);
        Http::assertNothingSent();
    }

    public function test_no_matching_articles_returns_none(): void
    {
        Http::fake();

        $this->postJson('/api/news/affected', ['q' => 'Netflix'])
            ->assertOk()
            ->assertJsonPath('data.level', 'none')
            ->assertJsonPath('data.summary', AffectedController::NOT_MENTIONED)
            ->assertJsonPath('data.steps', [])
            ->assertJsonPath('data.sources', []);
        Http::assertNothingSent();
    }

    public function test_a_failing_service_returns_the_unclear_fallback_with_sources(): void
    {
        $this->fakeWorker(['error' => 'model failed'], 502);

        $response = $this->postJson('/api/news/affected', ['q' => 'Iran'])
            ->assertOk()
            ->assertJsonPath('data.level', 'unclear')
            ->assertJsonPath('data.summary', AffectedController::UNCLEAR)
            ->assertJsonPath('data.steps', []);
        $this->assertNotEmpty($response->json('data.sources'));
    }

    public function test_related_open_forecasts_are_included(): void
    {
        $matching = Forecast::create([
            'area' => 'events',
            'question' => 'Will IRAN announce an agreement by next week?',
            'rule' => 'Resolve yes if an agreement is announced.',
            'deadline_at' => '2026-12-30 12:00:00',
            'probability' => 0.65,
            'status' => 'open',
        ]);
        Forecast::create([
            'area' => 'events',
            'question' => 'Will Iran announce a later agreement?',
            'rule' => 'Resolve yes if an agreement is announced.',
            'deadline_at' => '2027-01-02 12:00:00',
            'probability' => 0.55,
            'status' => 'yes',
        ]);
        $this->fakeWorker(['level' => 'none', 'summary' => 'The stories show no stated effect.', 'steps' => [], 'watch' => '']);

        $this->postJson('/api/news/affected', ['q' => 'iran'])
            ->assertOk()
            ->assertJsonCount(1, 'data.forecasts')
            ->assertJsonPath('data.forecasts.0.id', $matching->id)
            ->assertJsonPath('data.forecasts.0.probability', 0.65);
    }

    public function test_the_second_identical_request_is_served_from_cache(): void
    {
        $top = $this->top('Iran');
        $this->fakeWorker([
            'level' => 'moderate',
            'summary' => 'The talks may indirectly affect Iran.',
            'steps' => [['text' => 'Officials resumed talks.', 'cites' => [$top]]],
            'watch' => '',
        ]);

        $this->postJson('/api/news/affected', ['q' => 'Iran'])->assertOk();
        $this->postJson('/api/news/affected', ['q' => 'Iran'])->assertOk()
            ->assertJsonPath('data.level', 'moderate');
        Http::assertSentCount(1);
    }
}
