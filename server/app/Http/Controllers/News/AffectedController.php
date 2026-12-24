<?php

namespace App\Http\Controllers\News;

use App\Http\Controllers\Controller;
use App\Http\Props\Routes\AffectedRouteProps;
use App\Http\Routes;
use App\Models\Forecast;
use App\Services\News\AffectedValidator;
use App\Services\News\AiClient;
use App\Services\News\AskRetriever;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response;

class AffectedController extends Controller
{
    public const AFFECTED = 'affected';
    public const DISCLAIMER = 'Based only on recent news. Not financial advice.';
    public const NOT_MENTIONED = "Recent news doesn't mention this.";
    public const UNCLEAR = 'These recent stories mention it. Read them to judge the effect.';

    public function __construct(
        private AskRetriever $retriever,
        private AiClient $client,
        private AffectedValidator $validator,
    ) {
    }

    public function affected(Request $request)
    {
        $query = $request->input(AffectedRouteProps::QUERY);
        if (is_string($query)) {
            $request->merge([AffectedRouteProps::QUERY => trim($query)]);
        }
        $valid = $request->validate(Routes::getRequestAttributes(AffectedRouteProps::AFFECTED));
        $subject = $valid[AffectedRouteProps::QUERY];
        $key = 'novum:affected:' . sha1(mb_strtolower($subject));

        $cached = Cache::get($key);
        if (is_array($cached)) {
            return response()->json(['data' => $cached], Response::HTTP_OK);
        }

        $articles = $this->retriever->retrieve($subject, 12, 72);
        if (!$articles) {
            return $this->reply($key, $subject, [
                'level' => 'none',
                'summary' => self::NOT_MENTIONED,
                'steps' => [],
                'watch' => '',
            ], [], true);
        }

        $result = $this->client->enabled()
            ? $this->validator->validate($this->client->affected($subject, $articles), array_column($articles, 'id'))
            : null;

        if ($result === null) {
            $result = ['level' => 'unclear', 'summary' => self::UNCLEAR, 'steps' => [], 'watch' => ''];
        }

        return $this->reply($key, $subject, $result, $articles, $result['level'] !== 'unclear' || $result['summary'] !== self::UNCLEAR);
    }

    private function reply(string $key, string $subject, array $result, array $articles, bool $cache)
    {
        $data = [
            'subject' => $subject,
            ...$result,
            'sources' => array_map(fn ($article) => [
                'id' => (string) $article['id'],
                'outlet' => $article['outlet'],
                'title' => $article['title'],
                'link' => $article['link'],
                'publishedAt' => $article['publishedAt'],
            ], $articles),
            'forecasts' => $this->forecasts($subject),
            'disclaimer' => self::DISCLAIMER,
        ];
        if ($cache) {
            Cache::put($key, $data, now()->addHours(6));
        }

        return response()->json(['data' => $data], Response::HTTP_OK);
    }

    private function forecasts(string $subject): array
    {
        return Forecast::query()
            ->where('status', 'open')
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->get(['id', 'question', 'probability', 'deadline_at'])
            ->filter(fn (Forecast $forecast) => mb_stripos($forecast->question, $subject) !== false)
            ->take(3)
            ->map(fn (Forecast $forecast) => [
                'id' => $forecast->id,
                'question' => $forecast->question,
                'probability' => $forecast->probability,
                'deadline_at' => $forecast->deadline_at->utc()->toIso8601ZuluString(),
            ])
            ->values()
            ->all();
    }
}
