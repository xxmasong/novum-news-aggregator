<?php

namespace App\Http\Controllers\News;

use App\Http\Controllers\Controller;
use App\Http\Props\Routes\BoardRouteProps;
use App\Http\Routes;
use App\Models\Board;
use App\Models\BoardEvent;
use App\Models\BoardFact;
use App\Models\BoardItem;
use App\Models\BoardNote;
use App\Models\NewsArticle;
use App\Models\User;
use App\Services\News\AffectedChecker;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;

/*
|--------------------------------------------------------------------------
| Board Controller
|--------------------------------------------------------------------------
|
| The team research board (from the Dealflow merge): items move through
| Watching, Researching, Affected and Prediction, with notes, facts that
| cite an article, and an append-only history. Anyone can read the board;
| only owners and members can change it.
|
*/

class BoardController extends Controller
{
    public const BOARD = 'board';
    public const HISTORY = 'history';
    public const MOVE = 'move';
    public const NOTE_STORE = 'noteStore';
    public const NOTE_UPDATE = 'noteUpdate';
    public const NOTE_DESTROY = 'noteDestroy';
    public const FACT_STORE = 'factStore';
    public const FACT_DESTROY = 'factDestroy';

    public const READ_ONLY = 'Viewers can read the board but not change it.';
    public const DISCLAIMER = 'Research notes from recent news. Not financial advice; Novum does not recommend buying or selling anything.';
    private const HISTORY_LIMIT = 100;

    public function __construct(private AffectedChecker $checker)
    {
    }

    public function index(Request $request)
    {
        $board = Board::team();
        $user = $this->user($request);
        $open = AffectedChecker::openForecasts();
        $items = $board->items()
            ->withCount(['notes', 'facts'])
            ->orderBy('position')
            ->orderBy('id')
            ->get();

        $stages = array_map(fn (string $stage) => [
            'key' => $stage,
            'label' => Board::STAGE_LABELS[$stage],
            'items' => $items->where('stage', $stage)->values()->map(fn (BoardItem $item) => $this->card($item, $open))->all(),
        ], Board::STAGES);

        return $this->json(['data' => [
            ...$this->boardMeta($board, $user),
            'stages' => $stages,
            'disclaimer' => self::DISCLAIMER,
        ]]);
    }

    public function show(Request $request, $id)
    {
        $board = Board::team();
        $item = $this->item($board, $id);
        $item->load(['notes.author', 'facts', 'creator']);
        $item->loadCount(['notes', 'facts']);

        return $this->json(['data' => [
            ...$this->boardMeta($board, $this->user($request)),
            'item' => [
                ...$this->card($item, AffectedChecker::openForecasts()),
                'created_by' => $item->creator?->name,
                'notes' => $item->notes->map(fn (BoardNote $note) => $this->note($note))->all(),
                'facts' => $item->facts->map(fn (BoardFact $fact) => $this->fact($fact))->all(),
                'affected' => $this->checker->check($item->subject),
                'history' => $this->events($board->events()->where('board_item_id', $item->id)),
            ],
            'disclaimer' => self::DISCLAIMER,
        ]]);
    }

    public function store(Request $request)
    {
        [$board, $user] = $this->editor($request);
        $subject = $request->input(BoardRouteProps::SUBJECT);
        if (is_string($subject)) {
            $request->merge([BoardRouteProps::SUBJECT => trim(preg_replace('/\s+/u', ' ', $subject))]);
        }
        $valid = $request->validate(Routes::getRequestAttributes(BoardRouteProps::STORE));
        $subject = $valid[BoardRouteProps::SUBJECT];
        $stage = $valid[BoardRouteProps::STAGE] ?? Board::STAGES[0];

        $taken = $board->items()->whereRaw('lower(subject) = ?', [mb_strtolower($subject)])->exists();
        if ($taken) {
            throw ValidationException::withMessages([BoardRouteProps::SUBJECT => 'That subject is already on the board.']);
        }

        $item = DB::transaction(function () use ($board, $user, $subject, $stage) {
            $item = $board->items()->create([
                'subject' => $subject,
                'stage' => $stage,
                'position' => $board->items()->where('stage', $stage)->count(),
                'created_by' => $user->id,
            ]);
            $board->record($user, 'created', $item, ['subject' => $subject, 'stage' => $stage]);

            return $item;
        });
        $item->loadCount(['notes', 'facts']);

        return $this->json(['data' => $this->card($item, AffectedChecker::openForecasts())], Response::HTTP_CREATED);
    }

    public function move(Request $request, $id)
    {
        [$board, $user] = $this->editor($request);
        $item = $this->item($board, $id);
        $valid = $request->validate(Routes::getRequestAttributes(BoardRouteProps::MOVE));
        $to = $valid[BoardRouteProps::STAGE];
        $from = $item->stage;
        $fromPosition = $item->position;

        DB::transaction(function () use ($board, $user, $item, $to, $from, $fromPosition, $valid) {
            $target = $board->items()->where('stage', $to)->where('id', '!=', $item->id)
                ->orderBy('position')->orderBy('id')->get();
            $position = min($valid[BoardRouteProps::POSITION] ?? $target->count(), $target->count());
            $target->splice($position, 0, [$item]);
            $item->stage = $to;
            $this->renumber($target);
            if ($from !== $to) {
                $this->renumber($board->items()->where('stage', $from)->orderBy('position')->orderBy('id')->get());
            }
            if ($from !== $to || $fromPosition !== $position) {
                $board->record($user, 'moved', $item, [
                    'subject' => $item->subject,
                    'from' => $from,
                    'to' => $to,
                    'position' => $position,
                ]);
            }
        });
        $item->refresh()->loadCount(['notes', 'facts']);

        return $this->json(['data' => $this->card($item, AffectedChecker::openForecasts())]);
    }

    public function destroy(Request $request, $id)
    {
        [$board, $user] = $this->editor($request);
        $item = $this->item($board, $id);

        DB::transaction(function () use ($board, $user, $item) {
            $board->record($user, 'deleted', $item, [
                'subject' => $item->subject,
                'stage' => $item->stage,
                'notes' => $item->notes()->count(),
                'facts' => $item->facts()->count(),
            ]);
            BoardNote::where('board_item_id', $item->id)->delete();
            BoardFact::where('board_item_id', $item->id)->delete();
            $stage = $item->stage;
            $item->delete();
            $this->renumber($board->items()->where('stage', $stage)->orderBy('position')->orderBy('id')->get());
        });

        return response()->noContent();
    }

    public function noteStore(Request $request, $id)
    {
        [$board, $user] = $this->editor($request);
        $item = $this->item($board, $id);
        $valid = $request->validate(Routes::getRequestAttributes(BoardRouteProps::NOTE_STORE));

        $note = DB::transaction(function () use ($board, $user, $item, $valid) {
            $note = $item->notes()->create(['user_id' => $user->id, 'body' => trim($valid[BoardRouteProps::BODY])]);
            $board->record($user, 'note_added', $item, ['subject' => $item->subject, 'note_id' => $note->id]);

            return $note;
        });

        return $this->json(['data' => $this->note($note->load('author'))], Response::HTTP_CREATED);
    }

    public function noteUpdate(Request $request, $id)
    {
        [$board, $user] = $this->editor($request);
        $note = $this->boardNote($board, $id);
        $valid = $request->validate(Routes::getRequestAttributes(BoardRouteProps::NOTE_UPDATE));

        DB::transaction(function () use ($board, $user, $note, $valid) {
            $note->update(['body' => trim($valid[BoardRouteProps::BODY])]);
            $board->record($user, 'note_edited', $note->item, ['subject' => $note->item->subject, 'note_id' => $note->id]);
        });

        return $this->json(['data' => $this->note($note->load('author'))]);
    }

    public function noteDestroy(Request $request, $id)
    {
        [$board, $user] = $this->editor($request);
        $note = $this->boardNote($board, $id);

        DB::transaction(function () use ($board, $user, $note) {
            $board->record($user, 'note_removed', $note->item, ['subject' => $note->item->subject, 'note_id' => $note->id]);
            $note->delete();
        });

        return response()->noContent();
    }

    public function factStore(Request $request, $id)
    {
        [$board, $user] = $this->editor($request);
        $item = $this->item($board, $id);
        $text = $request->input(BoardRouteProps::TEXT);
        if (is_string($text)) {
            $request->merge([BoardRouteProps::TEXT => trim($text)]);
        }
        $valid = $request->validate(
            Routes::getRequestAttributes(BoardRouteProps::FACT_STORE),
            Routes::getRequestMessages(BoardRouteProps::FACT_STORE),
        );
        $article = NewsArticle::findOrFail($valid[BoardRouteProps::ARTICLE_ID]);

        $fact = DB::transaction(function () use ($board, $user, $item, $article, $valid) {
            $fact = BoardFact::citing($item, $article, $valid[BoardRouteProps::TEXT], $user);
            $board->record($user, 'fact_added', $item, [
                'subject' => $item->subject,
                'fact_id' => $fact->id,
                'article_id' => $article->id,
            ]);

            return $fact;
        });

        return $this->json(['data' => $this->fact($fact)], Response::HTTP_CREATED);
    }

    public function factDestroy(Request $request, $id)
    {
        [$board, $user] = $this->editor($request);
        $fact = BoardFact::with('item')->findOrFail($id);
        abort_if($fact->item->board_id !== $board->id, Response::HTTP_NOT_FOUND);

        DB::transaction(function () use ($board, $user, $fact) {
            $board->record($user, 'fact_removed', $fact->item, [
                'subject' => $fact->item->subject,
                'fact_id' => $fact->id,
                'article_id' => $fact->article_id,
            ]);
            $fact->delete();
        });

        return response()->noContent();
    }

    public function history(Request $request)
    {
        $board = Board::team();
        $valid = $request->validate(Routes::getRequestAttributes(BoardRouteProps::HISTORY));
        $query = $board->events();
        if (isset($valid[BoardRouteProps::ITEM])) {
            $query->where('board_item_id', $valid[BoardRouteProps::ITEM]);
        }

        return $this->json(['data' => $this->events($query)]);
    }

    /*
    |--------------------------------------------------------------------------
    | Helpers ...
    |--------------------------------------------------------------------------
    */

    private function json(array $body, int $status = Response::HTTP_OK)
    {
        return response()->json($body, $status, [], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    /** The signed-in user on open routes too (a bearer token is optional there). */
    private function user(Request $request): ?User
    {
        $user = $request->user() ?? Auth::guard('sanctum')->user();

        return $user instanceof User ? $user : null;
    }

    /** The board and the signed-in editor, or 403 for viewers. */
    private function editor(Request $request): array
    {
        $board = Board::team();
        $user = $this->user($request);
        abort_unless($board->canEdit($user), Response::HTTP_FORBIDDEN, self::READ_ONLY);

        return [$board, $user];
    }

    private function boardMeta(Board $board, ?User $user): array
    {
        $role = $board->roleOf($user);

        return [
            'board' => ['id' => $board->id, 'name' => $board->name],
            'role' => $role,
            'can_edit' => in_array($role, Board::EDITORS, true),
        ];
    }

    private function item(Board $board, $id): BoardItem
    {
        return $board->items()->whereKey($id)->firstOrFail();
    }

    private function boardNote(Board $board, $id): BoardNote
    {
        $note = BoardNote::with('item')->findOrFail($id);
        abort_if($note->item->board_id !== $board->id, Response::HTTP_NOT_FOUND);

        return $note;
    }

    private function renumber(Collection $items): void
    {
        foreach ($items->values() as $index => $item) {
            if ($item->position !== $index || $item->isDirty('stage')) {
                $item->position = $index;
                $item->save();
            }
        }
    }

    private function card(BoardItem $item, Collection $open): array
    {
        $cached = $this->checker->cached($item->subject);

        return [
            'id' => $item->id,
            'subject' => $item->subject,
            'stage' => $item->stage,
            'position' => $item->position,
            'notes_count' => (int) ($item->notes_count ?? 0),
            'facts_count' => (int) ($item->facts_count ?? 0),
            'forecasts' => $this->checker->forecasts($item->subject, 3, $open),
            'affected_level' => $cached['level'] ?? null,
            'updated_at' => $item->updated_at?->utc()->toIso8601ZuluString(),
        ];
    }

    private function note(BoardNote $note): array
    {
        return [
            'id' => $note->id,
            'body' => $note->body,
            'author' => $note->author?->name,
            'created_at' => $note->created_at?->utc()->toIso8601ZuluString(),
            'updated_at' => $note->updated_at?->utc()->toIso8601ZuluString(),
        ];
    }

    private function fact(BoardFact $fact): array
    {
        return [
            'id' => $fact->id,
            'text' => $fact->text,
            'source' => [
                'article_id' => (string) $fact->article_id,
                'title' => $fact->source_title,
                'outlet' => $fact->source_outlet,
                'link' => $fact->source_link,
            ],
            'created_at' => $fact->created_at?->utc()->toIso8601ZuluString(),
        ];
    }

    private function events($query): array
    {
        return $query->with('actor')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->limit(self::HISTORY_LIMIT)
            ->get()
            ->map(fn (BoardEvent $event) => [
                'id' => $event->id,
                'item_id' => $event->board_item_id,
                'action' => $event->action,
                'actor' => $event->actor?->name,
                'payload' => $event->payload,
                'created_at' => $event->created_at?->utc()->toIso8601ZuluString(),
            ])
            ->all();
    }
}
