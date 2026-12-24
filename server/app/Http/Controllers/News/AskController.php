<?php

namespace App\Http\Controllers\News;

use App\Http\Controllers\Controller;
use App\Http\Requests\News\AskRequest;
use App\Services\News\AskClient;
use App\Services\News\AskRetriever;
use App\Services\News\AskValidator;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response;

/*
|--------------------------------------------------------------------------
| Ask Controller
|--------------------------------------------------------------------------
|
| POST /api/news/ask {q}: answers a question from Novum's recent articles
| only. Contract: docs/ASK-API.md.
|
*/

class AskController extends Controller
{
    public const ASK = 'ask';

    public const NOT_COVERED = "Novum's recent articles don't cover that.";
    public const UNAVAILABLE = 'Answers are unavailable right now; here are the most relevant articles.';

    public function __construct(
        private AskRetriever $retriever,
        private AskClient $client,
        private AskValidator $validator,
    ) {
    }

    public function ask(AskRequest $request)
    {
        $t0 = microtime(true);
        $question = $request->question();
        $key = 'novum:ask:v1:' . sha1(self::normalize($question));

        $cached = Cache::get($key);
        if (is_array($cached)) {
            $cached['meta']['cached'] = true;
            $cached['meta']['ms'] = $this->ms($t0);
            return response()->json($cached, Response::HTTP_OK);
        }

        $sources = $this->retriever->retrieve(
            $question,
            (int) config('novum_ask.max_articles', 10),
            (int) config('novum_ask.window_hours', 72),
        );

        if (!$sources) {
            return $this->reply($key, $t0, [], [], [], self::NOT_COVERED, null, true);
        }
        if (!$this->client->enabled()) {
            return $this->reply($key, $t0, [], $sources, [], self::UNAVAILABLE, null, false);
        }

        $result = $this->validator->validate($this->client->ask($question, $sources), array_column($sources, 'id'));

        return match ($result['status']) {
            AskValidator::OK => $this->reply($key, $t0, $result['sentences'], $sources, $result['followups'], null, $result['model'], true),
            AskValidator::REFUSED => $this->reply($key, $t0, [], $sources, $result['followups'], self::NOT_COVERED, $result['model'], true),
            default => $this->reply($key, $t0, [], $sources, [], self::UNAVAILABLE, null, false),
        };
    }

    /** Lower case, letters and digits only, single spaces: the cache key of a question. */
    public static function normalize(string $question)
    {
        return trim(preg_replace('/[^\p{L}\p{N}]+/u', ' ', mb_strtolower($question)));
    }

    private function reply(string $key, float $t0, array $sentences, array $sources, array $followups, ?string $note, ?string $model, bool $cache)
    {
        $body = [
            'answer' => ['sentences' => $sentences],
            'sources' => array_map(fn ($s) => array_diff_key($s, ['score' => true]), $sources),
            'followups' => $followups,
            'note' => $note,
            'meta' => ['ms' => $this->ms($t0), 'model' => $model, 'cached' => false],
        ];
        if ($cache) {
            Cache::put($key, $body, now()->addMinutes(max(1, (int) config('novum_ask.cache_minutes', 15))));
        }

        return response()->json($body, Response::HTTP_OK);
    }

    private function ms(float $t0)
    {
        return (int) round((microtime(true) - $t0) * 1000);
    }
}
