<?php

namespace Tests\Feature;

use App\Http\Controllers\News\AskController;
use App\Services\News\AskRetriever;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\Support\AskFixtures;
use Tests\TestCase;

class AskApiTest extends TestCase
{
    use RefreshDatabase, AskFixtures;

    private const URL = 'https://novum-ask.test/';
    private array $ids;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-12-22 12:00:00');
        $this->ids = $this->seedAskCorpus();
        config(['novum_ask.url' => self::URL, 'novum_ask.secret' => 'test-secret']);
    }

    /** The id of the best article the retriever finds for a question. */
    private function top(string $q): string
    {
        return (new AskRetriever())->retrieve($q)[0]['id'];
    }

    private function fakeWorker(array $body, int $status = 200): void
    {
        Http::fake([self::URL => Http::response($body, $status)]);
    }

    public function test_it_answers_with_validated_citations(): void
    {
        $top = $this->top('What happened with the Iran talks today?');
        $this->fakeWorker([
            'answer' => ['sentences' => [
                ['text' => 'Iran and the US resumed nuclear talks in Oman.', 'cites' => [$top, '9999']],
                ['text' => 'This one cites nothing that was sent.', 'cites' => [$this->ids['quake']]],
            ]],
            'followups' => ['Where were the talks held?'],
            'meta' => ['model' => '@cf/meta/llama-3.3-70b-instruct-fp8-fast', 'ms' => 900],
        ]);

        $response = $this->postJson('/api/news/ask', ['q' => 'What happened with the Iran talks today?']);

        $response->assertOk()
            ->assertJsonPath('answer.sentences', [['text' => 'Iran and the US resumed nuclear talks in Oman.', 'cites' => [$top]]])
            ->assertJsonPath('followups', ['Where were the talks held?'])
            ->assertJsonPath('note', null)
            ->assertJsonPath('meta.model', '@cf/meta/llama-3.3-70b-instruct-fp8-fast')
            ->assertJsonPath('meta.cached', false);
        $this->assertSame(['answer', 'sources', 'followups', 'note', 'meta'], array_keys($response->json()));
        $this->assertSame(['id', 'storyId', 'outlet', 'outletUrl', 'title', 'description', 'link', 'image', 'publishedAt'], array_keys($response->json('sources.0')));
        $this->assertIsInt($response->json('meta.ms'));

        Http::assertSent(function (Request $request) use ($top) {
            $ids = array_column($request['articles'], 'id');
            return $request->url() === self::URL
                && $request->hasHeader('Authorization', 'Bearer test-secret')
                && $request['question'] === 'What happened with the Iran talks today?'
                && in_array($top, $ids, true)
                && !in_array($this->ids['quake'], $ids, true);
        });
    }

    public function test_answers_are_cached_by_normalized_question(): void
    {
        $this->fakeWorker(['answer' => ['sentences' => [['text' => 'Talks resumed.', 'cites' => [$this->top('Iran talks')]]]], 'followups' => []]);

        $this->postJson('/api/news/ask', ['q' => 'Iran talks?'])->assertOk()->assertJsonPath('meta.cached', false);
        $this->postJson('/api/news/ask', ['q' => '  iran   TALKS '])->assertOk()->assertJsonPath('meta.cached', true)
            ->assertJsonPath('answer.sentences.0.text', 'Talks resumed.');
        Http::assertSentCount(1);
        $this->assertSame('iran talks', AskController::normalize(' Iran, talks?! '));
    }

    public function test_a_refusal_says_the_articles_do_not_cover_it(): void
    {
        $this->fakeWorker(['answer' => ['sentences' => []], 'followups' => []]);

        $this->postJson('/api/news/ask', ['q' => 'What did the Iran talks decide about oil prices?'])
            ->assertOk()
            ->assertJsonPath('answer.sentences', [])
            ->assertJsonPath('note', AskController::NOT_COVERED);
    }

    public function test_nothing_retrieved_skips_the_worker(): void
    {
        Http::fake();

        $this->postJson('/api/news/ask', ['q' => 'Who won the Super Bowl?'])
            ->assertOk()
            ->assertJsonPath('answer.sentences', [])
            ->assertJsonPath('sources', [])
            ->assertJsonPath('note', AskController::NOT_COVERED);
        Http::assertNothingSent();
    }

    public function test_without_the_worker_it_returns_the_sources_with_a_note(): void
    {
        config(['novum_ask.url' => '', 'novum_ask.secret' => '']);
        Http::fake();

        $response = $this->postJson('/api/news/ask', ['q' => 'Iran talks'])
            ->assertOk()
            ->assertJsonPath('answer.sentences', [])
            ->assertJsonPath('note', AskController::UNAVAILABLE)
            ->assertJsonPath('meta.model', null);
        $this->assertNotEmpty($response->json('sources'));
        Http::assertNothingSent();
    }

    public function test_a_failing_or_invalid_worker_falls_back_and_is_not_cached(): void
    {
        $top = $this->top('Iran talks');
        Http::fake([self::URL => Http::sequence()
            ->push(['error' => 'model failed'], 502)
            ->push(['answer' => ['sentences' => [['text' => 'Invented.', 'cites' => ['424242']]]], 'followups' => []])
            ->push(['answer' => ['sentences' => [['text' => 'Talks resumed.', 'cites' => [$top]]]], 'followups' => []])]);

        $this->postJson('/api/news/ask', ['q' => 'Iran talks'])->assertOk()->assertJsonPath('note', AskController::UNAVAILABLE);
        $this->postJson('/api/news/ask', ['q' => 'Iran talks'])->assertOk()->assertJsonPath('note', AskController::UNAVAILABLE)
            ->assertJsonPath('answer.sentences', []);
        $this->postJson('/api/news/ask', ['q' => 'Iran talks'])->assertOk()->assertJsonPath('note', null);
        Http::assertSentCount(3);
    }

    public function test_the_question_length_is_validated(): void
    {
        Http::fake();
        $this->postJson('/api/news/ask', [])->assertStatus(422);
        $this->postJson('/api/news/ask', ['q' => 'hi'])->assertStatus(422);
        $this->postJson('/api/news/ask', ['q' => str_repeat('a', 301)])->assertStatus(422);
        $this->postJson('/api/news/ask', ['q' => ['x']])->assertStatus(422);
        Http::assertNothingSent();
    }

    public function test_it_is_rate_limited_per_ip(): void
    {
        config(['novum_ask.url' => '', 'novum_ask.secret' => '']);
        foreach (range(1, 5) as $i) {
            $this->postJson('/api/news/ask', ['q' => "Iran talks $i"])->assertOk();
        }
        $this->postJson('/api/news/ask', ['q' => 'Iran talks 6'])->assertStatus(429);
        $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.9'])
            ->postJson('/api/news/ask', ['q' => 'Iran talks 7'])->assertOk();
    }
}
