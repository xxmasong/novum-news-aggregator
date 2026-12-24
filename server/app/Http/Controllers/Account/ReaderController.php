<?php

namespace App\Http\Controllers\Account;

use App\Http\Controllers\Controller;
use App\Models\NewsStory;
use App\Models\UserFollow;
use App\Models\UserSavedStory;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\Response;

/*
|--------------------------------------------------------------------------
| Reader Controller
|--------------------------------------------------------------------------
|
| Follows and saved stories of a signed-in reader. Readers without an
| account keep both on their device; on sign-in the client sends them to
| `reader/sync`, which merges them into the account and returns the union.
|
*/

class ReaderController extends Controller
{
    public const MAX_FOLLOWS = 100;
    public const MAX_SAVED = 500;
    private const MAX_SNAPSHOT_BYTES = 200000;
    private const STORY_KEYS = ['id', 'title', 'category', 'image', 'updatedAt', 'articles', 'brief', 'agreement', 'framing', 'timeline'];
    private const ARTICLE_KEYS = ['id', 'title', 'link', 'outlet', 'outletUrl', 'publishedAt', 'description', 'image'];

    public const FOLLOWS = 'follows';
    public function follows(Request $request)
    {
        return $this->json(['data' => $this->followList($request->user()->id)]);
    }

    public const FOLLOW = 'follow';
    public function follow(Request $request)
    {
        $valid = $request->validate($this->followRules(''));
        $userId = $request->user()->id;
        $value = UserFollow::normalize($valid['value']);
        if ($value === '') {
            return $this->json(['message' => 'Nothing to follow.'], Response::HTTP_UNPROCESSABLE_ENTITY);
        }
        $existing = UserFollow::where(['user_id' => $userId, 'kind' => $valid['kind'], 'value' => $value])->first();
        if ($existing) {
            return $this->json(['data' => $existing->toFollow()]);
        }
        if (UserFollow::where('user_id', $userId)->count() >= self::MAX_FOLLOWS) {
            return $this->json(['message' => 'You follow the most topics allowed. Unfollow one first.'], Response::HTTP_UNPROCESSABLE_ENTITY);
        }
        $follow = UserFollow::create(['user_id' => $userId, 'kind' => $valid['kind'], 'value' => $value]);

        return $this->json(['data' => $follow->toFollow()], Response::HTTP_CREATED);
    }

    public const UNFOLLOW = 'unfollow';
    public function unfollow(Request $request, string $kind, string $value)
    {
        UserFollow::where([
            'user_id' => $request->user()->id,
            'kind' => $kind,
            'value' => UserFollow::normalize(rawurldecode($value)),
        ])->delete();

        return response()->noContent();
    }

    public const SAVED = 'saved';
    public function saved(Request $request)
    {
        return $this->json(['data' => $this->savedList($request->user()->id)]);
    }

    public const SAVE = 'save';
    public function save(Request $request)
    {
        $valid = $request->validate([
            'id' => ['required', 'string', 'max:64'],
            'story' => ['sometimes', 'nullable', 'array'],
        ]);
        $userId = $request->user()->id;
        $existing = UserSavedStory::where(['user_id' => $userId, 'story_id' => $valid['id']])->first();
        if ($existing) {
            return $this->json(['data' => $existing->toSaved()]);
        }
        if (UserSavedStory::where('user_id', $userId)->count() >= self::MAX_SAVED) {
            return $this->json(['message' => 'Your saved list is full. Remove a story first.'], Response::HTTP_UNPROCESSABLE_ENTITY);
        }
        $snapshot = $this->snapshot($valid['id'], $valid['story'] ?? null);
        if ($snapshot === null) {
            return $this->json(['message' => 'Story not found.'], Response::HTTP_NOT_FOUND);
        }
        $saved = UserSavedStory::create([
            'user_id' => $userId,
            'story_id' => $valid['id'],
            'snapshot' => $snapshot,
            'saved_at' => now(),
        ]);

        return $this->json(['data' => $saved->toSaved()], Response::HTTP_CREATED);
    }

    public const UNSAVE = 'unsave';
    public function unsave(Request $request, string $id)
    {
        UserSavedStory::where(['user_id' => $request->user()->id, 'story_id' => $id])->delete();

        return response()->noContent();
    }

    public const SYNC = 'sync';
    public function sync(Request $request)
    {
        $valid = $request->validate([
            'follows' => ['sometimes', 'array', 'max:' . self::MAX_FOLLOWS],
            ...$this->followRules('follows.*.'),
            'saved' => ['sometimes', 'array', 'max:' . self::MAX_SAVED],
            'saved.*.id' => ['required', 'string', 'max:64'],
            'saved.*.savedAt' => ['sometimes', 'nullable', 'date'],
            'saved.*.story' => ['sometimes', 'nullable', 'array'],
        ]);
        $userId = $request->user()->id;

        DB::transaction(function () use ($valid, $userId) {
            $follows = UserFollow::where('user_id', $userId)->get()
                ->map(fn ($f) => $f->kind . ':' . $f->value)->flip();
            foreach ($valid['follows'] ?? [] as $item) {
                $value = UserFollow::normalize($item['value']);
                $key = $item['kind'] . ':' . $value;
                if ($value === '' || $follows->has($key) || $follows->count() >= self::MAX_FOLLOWS) {
                    continue;
                }
                UserFollow::create(['user_id' => $userId, 'kind' => $item['kind'], 'value' => $value]);
                $follows->put($key, true);
            }

            $saved = UserSavedStory::where('user_id', $userId)->pluck('story_id')->flip();
            foreach ($valid['saved'] ?? [] as $item) {
                if ($saved->has($item['id']) || $saved->count() >= self::MAX_SAVED) {
                    continue;
                }
                $snapshot = $this->snapshot($item['id'], $item['story'] ?? null);
                if ($snapshot === null) {
                    continue;
                }
                $savedAt = !empty($item['savedAt']) ? Carbon::parse($item['savedAt'])->utc() : now();
                UserSavedStory::create([
                    'user_id' => $userId,
                    'story_id' => $item['id'],
                    'snapshot' => $snapshot,
                    'saved_at' => $savedAt->greaterThan(now()) ? now() : $savedAt,
                ]);
                $saved->put($item['id'], true);
            }
        });

        return $this->json([
            'follows' => $this->followList($userId),
            'saved' => $this->savedList($userId),
        ]);
    }

    private function followRules(string $prefix): array
    {
        return [
            $prefix . 'kind' => ['required', 'string', Rule::in(UserFollow::KINDS)],
            $prefix . 'value' => ['required', 'string', 'max:64'],
        ];
    }

    private function followList(int $userId): array
    {
        return UserFollow::where('user_id', $userId)->orderBy('created_at')->orderBy('id')->get()
            ->map(fn ($f) => $f->toFollow())->all();
    }

    private function savedList(int $userId): array
    {
        return UserSavedStory::where('user_id', $userId)->orderByDesc('saved_at')->orderByDesc('id')->get()
            ->map(fn ($s) => $s->toSaved())->all();
    }

    /**
     * The story to keep: the server's own copy when it still has the story,
     * otherwise the copy the client sent, cut down to the stories API shape.
     */
    private function snapshot(string $id, ?array $story): ?array
    {
        $live = NewsStory::with('articles')->find($id);
        if ($live !== null) {
            return $live->toStory();
        }
        if (empty($story) || ($story['id'] ?? null) !== $id || !is_string($story['title'] ?? null)
            || !is_array($story['articles'] ?? null)) {
            return null;
        }
        $clean = array_intersect_key($story, array_flip(self::STORY_KEYS));
        $clean['articles'] = array_values(array_map(
            fn ($article) => is_array($article) ? array_intersect_key($article, array_flip(self::ARTICLE_KEYS)) : [],
            array_slice($story['articles'], 0, 50),
        ));
        if (strlen(json_encode($clean)) > self::MAX_SNAPSHOT_BYTES) {
            return null;
        }

        return $clean;
    }

    private function json(array $data, int $status = Response::HTTP_OK)
    {
        return response()->json($data, $status, [], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }
}
