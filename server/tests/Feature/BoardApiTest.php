<?php

namespace Tests\Feature;

use App\Http\Controllers\News\BoardController;
use App\Models\Board;
use App\Models\BoardEvent;
use App\Models\BoardFact;
use App\Models\BoardItem;
use App\Models\BoardNote;
use App\Models\Forecast;
use App\Models\NewsArticle;
use App\Models\User;
use App\Services\Board\DemoBoard;
use App\Services\News\AffectedChecker;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Laravel\Sanctum\Sanctum;
use LogicException;
use Tests\Support\AskFixtures;
use Tests\TestCase;

class BoardApiTest extends TestCase
{
    use RefreshDatabase, AskFixtures;

    private array $articles;
    private Board $board;
    private User $owner;
    private User $member;
    private User $viewer;
    private User $outsider;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-12-22 12:00:00');
        Cache::flush();
        config(['novum.ai_url' => '', 'novum.ai_secret' => '']);
        $this->articles = $this->seedAskCorpus();
        $this->board = Board::team();
        $user = fn (string $name) => User::create(['name' => $name, 'email' => strtolower($name) . '@example.com', 'password' => bcrypt('Secret1!')]);
        $this->owner = $user('Owner');
        $this->member = $user('Member');
        $this->viewer = $user('Viewer');
        $this->outsider = $user('Outsider');
        foreach ([[$this->owner, Board::OWNER], [$this->member, Board::MEMBER], [$this->viewer, Board::VIEWER]] as [$who, $role]) {
            $this->board->members()->create(['user_id' => $who->id, 'role' => $role]);
        }
    }

    private function item(string $subject, string $stage = 'watching'): BoardItem
    {
        Sanctum::actingAs($this->member);

        return BoardItem::findOrFail($this->postJson('/api/news/board/items', ['subject' => $subject, 'stage' => $stage])
            ->assertCreated()
            ->json('data.id'));
    }

    private function stage(string $key): array
    {
        $stages = collect($this->getJson('/api/news/board')->assertOk()->json('data.stages'));

        return array_column($stages->firstWhere('key', $key)['items'], 'subject');
    }

    public function test_the_board_lists_items_grouped_in_the_four_stages(): void
    {
        $this->item('Iran', 'researching');
        $this->item('Oman');

        $response = $this->getJson('/api/news/board')->assertOk()
            ->assertJsonPath('data.board.name', Board::TEAM_NAME)
            ->assertJsonPath('data.role', Board::MEMBER)
            ->assertJsonPath('data.can_edit', true)
            ->assertJsonPath('data.disclaimer', BoardController::DISCLAIMER);
        $this->assertSame(['watching', 'researching', 'affected', 'prediction'], array_column($response->json('data.stages'), 'key'));
        $this->assertSame(['Watching', 'Researching', 'Affected', 'Prediction'], array_column($response->json('data.stages'), 'label'));
        $this->assertSame(['Oman'], $this->stage('watching'));
        $this->assertSame(['Iran'], $this->stage('researching'));
    }

    public function test_visitors_read_the_board_as_viewers(): void
    {
        $this->item('Iran');
        $this->app['auth']->forgetGuards();

        $this->getJson('/api/news/board')->assertOk()
            ->assertJsonPath('data.role', Board::VIEWER)
            ->assertJsonPath('data.can_edit', false)
            ->assertJsonPath('data.stages.0.items.0.subject', 'Iran');
    }

    public function test_members_create_move_and_delete_items(): void
    {
        $iran = $this->item('Iran');
        $oman = $this->item('  Oman  ');
        $chile = $this->item('Chile');
        $this->assertSame('Oman', $oman->subject);
        $this->assertSame(['Iran', 'Oman', 'Chile'], $this->stage('watching'));

        $this->postJson('/api/news/board/items', ['subject' => 'iran'])
            ->assertStatus(422)
            ->assertJsonStructure(['message', 'errors' => ['subject']]);
        $this->postJson('/api/news/board/items', ['subject' => 'Iran?'])
            ->assertStatus(422)
            ->assertJsonStructure(['message', 'errors' => ['subject']]);
        $this->postJson('/api/news/board/items', ['subject' => 'Chad', 'stage' => 'sold'])
            ->assertStatus(422)
            ->assertJsonStructure(['message', 'errors' => ['stage']]);

        $this->patchJson("/api/news/board/items/{$chile->id}", ['stage' => 'watching', 'position' => 0])
            ->assertOk()
            ->assertJsonPath('data.position', 0);
        $this->assertSame(['Chile', 'Iran', 'Oman'], $this->stage('watching'));

        $this->patchJson("/api/news/board/items/{$iran->id}", ['stage' => 'affected'])
            ->assertOk()
            ->assertJsonPath('data.stage', 'affected')
            ->assertJsonPath('data.position', 0);
        $this->assertSame(['Chile', 'Oman'], $this->stage('watching'));
        $this->assertSame([0, 1], BoardItem::where('stage', 'watching')->orderBy('position')->pluck('position')->all());

        $this->patchJson("/api/news/board/items/{$iran->id}", ['stage' => 'later'])->assertStatus(422);
        $this->patchJson('/api/news/board/items/9999', ['stage' => 'affected'])->assertNotFound();

        $this->deleteJson("/api/news/board/items/{$oman->id}")->assertNoContent();
        $this->assertSame(['Chile'], $this->stage('watching'));
        $this->getJson("/api/news/board/items/{$oman->id}")->assertNotFound();
    }

    public function test_history_is_written_and_kept_after_a_delete(): void
    {
        $iran = $this->item('Iran');
        $this->patchJson("/api/news/board/items/{$iran->id}", ['stage' => 'researching'])->assertOk();
        $this->postJson("/api/news/board/items/{$iran->id}/notes", ['body' => 'Check the talks.'])->assertCreated();
        $this->postJson("/api/news/board/items/{$iran->id}/facts", ['text' => 'Talks resumed in Oman.', 'article_id' => $this->articles['iran-a1']])->assertCreated();
        $this->deleteJson("/api/news/board/items/{$iran->id}")->assertNoContent();

        $this->assertSame(0, BoardNote::count());
        $this->assertSame(0, BoardFact::count());

        $history = $this->getJson("/api/news/board/history?item={$iran->id}")->assertOk()->json('data');
        $this->assertSame(['deleted', 'fact_added', 'note_added', 'moved', 'created'], array_column($history, 'action'));
        $this->assertSame('Member', $history[0]['actor']);
        $this->assertSame(['subject' => 'Iran', 'stage' => 'researching', 'notes' => 1, 'facts' => 1], $history[0]['payload']);
        $this->assertSame(['subject' => 'Iran', 'from' => 'watching', 'to' => 'researching', 'position' => 0], $history[3]['payload']);
        $this->assertCount(5, $this->getJson('/api/news/board/history')->assertOk()->json('data'));
    }

    public function test_history_rows_cannot_be_changed_or_removed(): void
    {
        $this->item('Iran');
        $event = BoardEvent::firstOrFail();

        $this->expectException(LogicException::class);
        $event->update(['action' => 'edited']);
    }

    public function test_history_rows_cannot_be_deleted(): void
    {
        $this->item('Iran');

        $this->expectException(LogicException::class);
        BoardEvent::firstOrFail()->delete();
    }

    public function test_notes_crud(): void
    {
        $iran = $this->item('Iran');

        $id = $this->postJson("/api/news/board/items/{$iran->id}/notes", ['body' => '  First look.  '])
            ->assertCreated()
            ->assertJsonPath('data.body', 'First look.')
            ->assertJsonPath('data.author', 'Member')
            ->json('data.id');
        $this->postJson("/api/news/board/items/{$iran->id}/notes", ['body' => ''])
            ->assertStatus(422)
            ->assertJsonStructure(['message', 'errors' => ['body']]);

        $this->patchJson("/api/news/board/notes/{$id}", ['body' => 'Second look.'])
            ->assertOk()
            ->assertJsonPath('data.body', 'Second look.');
        $this->getJson("/api/news/board/items/{$iran->id}")->assertOk()
            ->assertJsonPath('data.item.notes.0.body', 'Second look.')
            ->assertJsonPath('data.item.notes_count', 1);

        $this->deleteJson("/api/news/board/notes/{$id}")->assertNoContent();
        $this->getJson("/api/news/board/items/{$iran->id}")->assertJsonPath('data.item.notes', []);
        $this->deleteJson("/api/news/board/notes/{$id}")->assertNotFound();

        $actions = array_column($this->getJson("/api/news/board/history?item={$iran->id}")->json('data'), 'action');
        $this->assertSame(['note_removed', 'note_edited', 'note_added', 'created'], $actions);
    }

    public function test_a_fact_needs_an_article_that_exists(): void
    {
        $iran = $this->item('Iran');

        $this->postJson("/api/news/board/items/{$iran->id}/facts", ['text' => 'Talks resumed.'])
            ->assertStatus(422)
            ->assertJsonPath('errors.article_id.0', 'Every fact needs a source article.');
        $this->postJson("/api/news/board/items/{$iran->id}/facts", ['text' => 'Talks resumed.', 'article_id' => 999999])
            ->assertStatus(422)
            ->assertJsonPath('errors.article_id.0', 'That source article is not in Novum.');
        $this->postJson("/api/news/board/items/{$iran->id}/facts", ['text' => 'Talks resumed.', 'article_id' => 'abc'])
            ->assertStatus(422)
            ->assertJsonStructure(['message', 'errors' => ['article_id']]);
        $this->assertSame(0, BoardFact::count());

        $article = NewsArticle::findOrFail($this->articles['iran-b']);
        $fact = $this->postJson("/api/news/board/items/{$iran->id}/facts", ['text' => 'Talks restarted in Oman.', 'article_id' => $article->id])
            ->assertCreated()
            ->assertJsonPath('data.text', 'Talks restarted in Oman.')
            ->assertJsonPath('data.source.article_id', (string) $article->id)
            ->assertJsonPath('data.source.title', $article->title)
            ->assertJsonPath('data.source.outlet', 'Outlet B')
            ->assertJsonPath('data.source.link', $article->link)
            ->json('data.id');

        // The citation outlives the article leaving the retention window.
        $article->delete();
        $this->getJson("/api/news/board/items/{$iran->id}")->assertOk()
            ->assertJsonPath('data.item.facts.0.source.link', 'https://iran-b.example.com/a');

        $this->deleteJson("/api/news/board/facts/{$fact}")->assertNoContent();
        $this->assertSame(0, BoardFact::count());
        $this->assertSame(['fact_removed', 'fact_added', 'created'], array_column($this->getJson('/api/news/board/history')->json('data'), 'action'));
    }

    public function test_viewers_and_outsiders_get_403_and_visitors_401(): void
    {
        $iran = $this->item('Iran');
        $note = $this->postJson("/api/news/board/items/{$iran->id}/notes", ['body' => 'Note'])->json('data.id');
        $fact = $this->postJson("/api/news/board/items/{$iran->id}/facts", ['text' => 'Fact', 'article_id' => $this->articles['iran-a1']])->json('data.id');
        $writes = [
            ['postJson', '/api/news/board/items', ['subject' => 'Oman']],
            ['patchJson', "/api/news/board/items/{$iran->id}", ['stage' => 'affected']],
            ['deleteJson', "/api/news/board/items/{$iran->id}", []],
            ['postJson', "/api/news/board/items/{$iran->id}/notes", ['body' => 'Mine']],
            ['patchJson', "/api/news/board/notes/{$note}", ['body' => 'Changed']],
            ['deleteJson', "/api/news/board/notes/{$note}", []],
            ['postJson', "/api/news/board/items/{$iran->id}/facts", ['text' => 'Fact', 'article_id' => $this->articles['iran-b']]],
            ['deleteJson', "/api/news/board/facts/{$fact}", []],
        ];

        foreach ([$this->viewer, $this->outsider] as $user) {
            Sanctum::actingAs($user);
            $this->getJson('/api/news/board')->assertOk()->assertJsonPath('data.can_edit', false);
            $this->getJson("/api/news/board/items/{$iran->id}")->assertOk();
            foreach ($writes as [$method, $url, $body]) {
                $this->{$method}($url, $body)
                    ->assertForbidden()
                    ->assertJsonPath('message', BoardController::READ_ONLY);
            }
        }

        $this->app['auth']->forgetGuards();
        foreach ($writes as [$method, $url, $body]) {
            $this->{$method}($url, $body)->assertUnauthorized();
        }

        $this->assertSame(1, BoardItem::count());
        $this->assertSame('watching', $iran->fresh()->stage);
        $this->assertSame(1, BoardNote::count());
        $this->assertSame(1, BoardFact::count());
        $this->assertSame(3, BoardEvent::count());
    }

    public function test_owners_can_edit(): void
    {
        Sanctum::actingAs($this->owner);
        $this->postJson('/api/news/board/items', ['subject' => 'Oman'])->assertCreated();
        $this->getJson('/api/news/board')->assertJsonPath('data.role', Board::OWNER);
    }

    public function test_items_show_related_open_forecasts(): void
    {
        $matching = Forecast::create([
            'area' => 'events', 'question' => 'Will IRAN announce an agreement by next week?',
            'rule' => 'Resolve yes if an agreement is announced.', 'deadline_at' => '2026-12-30 12:00:00',
            'probability' => 0.65, 'status' => 'open',
        ]);
        Forecast::create([
            'area' => 'events', 'question' => 'Will Iran announce a later agreement?',
            'rule' => 'Resolve yes if an agreement is announced.', 'deadline_at' => '2027-01-02 12:00:00',
            'probability' => 0.55, 'status' => 'no',
        ]);
        Forecast::create([
            'area' => 'events', 'question' => 'Will Chile report a second quake?',
            'rule' => 'Resolve yes if one is reported.', 'deadline_at' => '2026-12-30 12:00:00',
            'probability' => 0.2, 'status' => 'open',
        ]);
        $iran = $this->item('iran');

        $this->getJson('/api/news/board')->assertOk()
            ->assertJsonCount(1, 'data.stages.0.items.0.forecasts')
            ->assertJsonPath('data.stages.0.items.0.forecasts.0.id', $matching->id)
            ->assertJsonPath('data.stages.0.items.0.forecasts.0.probability', 0.65);
        $this->getJson("/api/news/board/items/{$iran->id}")->assertOk()
            ->assertJsonCount(1, 'data.item.forecasts')
            ->assertJsonPath('data.item.forecasts.0.question', 'Will IRAN announce an agreement by next week?')
            ->assertJsonPath('data.item.affected.forecasts.0.id', $matching->id);
    }

    public function test_items_show_the_affected_result_from_the_shared_service(): void
    {
        $iran = $this->item('Iran');

        $this->getJson("/api/news/board/items/{$iran->id}")->assertOk()
            ->assertJsonPath('data.item.affected.subject', 'Iran')
            ->assertJsonPath('data.item.affected.level', 'unclear')
            ->assertJsonPath('data.item.affected.summary', AffectedChecker::UNCLEAR)
            ->assertJsonPath('data.item.affected.disclaimer', AffectedChecker::DISCLAIMER);

        // A result cached by POST /api/news/affected shows on the card without a new model call.
        $base = 'https://novum-brief.test';
        config(['novum.ai_url' => $base, 'novum.ai_secret' => 'test-secret']);
        Http::fake([$base . '/affected' => Http::response(['level' => 'none', 'summary' => 'No stated effect.', 'steps' => [], 'watch' => ''])]);
        $this->app['auth']->forgetGuards();
        $this->postJson('/api/news/affected', ['q' => 'Iran'])->assertOk()->assertJsonPath('data.level', 'none');

        $this->getJson('/api/news/board')->assertJsonPath('data.stages.0.items.0.affected_level', 'none');
        $this->getJson("/api/news/board/items/{$iran->id}")->assertJsonPath('data.item.affected.summary', 'No stated effect.');
        Http::assertSentCount(1);
    }

    public function test_the_demo_board_is_built_from_real_articles(): void
    {
        BoardItem::query()->delete();

        $added = app(DemoBoard::class)->seed($this->owner);

        $this->assertGreaterThanOrEqual(3, $added);
        $items = BoardItem::with('facts')->get();
        $this->assertCount($added, $items);
        $corpus = NewsArticle::all();
        foreach ($items as $item) {
            $this->assertTrue($corpus->contains(fn ($a) => DemoBoard::contains($a->title . ' ' . $a->description, $item->subject)), $item->subject);
            $this->assertNotEmpty($item->facts, $item->subject);
            foreach ($item->facts as $fact) {
                $article = NewsArticle::findOrFail($fact->article_id);
                $this->assertStringContainsString($fact->text, $article->title . ' ' . $article->description);
                $this->assertSame($article->link, $fact->source_link);
            }
        }
        $this->assertSame(0, app(DemoBoard::class)->seed($this->owner), 'never adds to a board with items');
    }

    public function test_the_demo_board_adds_nothing_without_articles(): void
    {
        NewsArticle::query()->delete();

        $this->assertSame(0, app(DemoBoard::class)->seed($this->owner));
        $this->assertSame(0, BoardItem::count());
    }
}
