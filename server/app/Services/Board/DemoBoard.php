<?php

namespace App\Services\Board;

use App\Models\Board;
use App\Models\BoardFact;
use App\Models\BoardItem;
use App\Models\NewsArticle;
use App\Models\User;
use App\Services\News\AffectedChecker;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/*
|--------------------------------------------------------------------------
| Demo Board
|--------------------------------------------------------------------------
|
| Fills the team board from the articles Novum already holds: subjects are
| names that recur in those articles, and every fact quotes and cites one
| of them. Nothing is made up; with no articles, nothing is added.
|
*/

class DemoBoard
{
    public const MIN_ITEMS = 6;
    public const MAX_ITEMS = 8;
    private const FACTS_PER_ITEM = 2;
    private const SUBJECT_RULE = '/^[\p{L}\p{N} &.,\'-]+$/u';

    /**
     * Subjects a research team would track: companies, industries, goods and places. The demo
     * picks the ones recent articles actually mention; facts still quote those articles.
     */
    public const CANDIDATES = [
        'Apple', 'Google', 'Meta', 'Microsoft', 'Nvidia', 'Tesla', 'Amazon', 'Netflix', 'Boeing', 'Airbus',
        'OpenAI', 'TikTok', 'Samsung', 'Toyota', 'Shell', 'Disney', 'Intel', 'TSMC', 'SpaceX', 'X',
        'airlines', 'shipping', 'oil', 'gas', 'gold', 'rice', 'wheat', 'coffee', 'chips', 'semiconductors',
        'tariffs', 'electric vehicles', 'banks', 'tourism', 'insurance', 'crypto', 'bitcoin', 'steel',
        'China', 'Ukraine', 'Russia', 'Philippines', 'Japan', 'India', 'Iran', 'Israel', 'Gaza', 'Taiwan',
        'European Union', 'Germany', 'Venezuela', 'Mexico', 'Canada',
    ];

    /** At most this many places, so the demo board is not all countries. */
    private const MAX_PLACES = 3;

    private const PLACES = [
        'China', 'Ukraine', 'Russia', 'Philippines', 'Japan', 'India', 'Iran', 'Israel', 'Gaza', 'Taiwan',
        'European Union', 'Germany', 'Venezuela', 'Mexico', 'Canada',
    ];

    /** Adjectives and fragments that look like names but are not subjects. */
    private const NOT_SUBJECTS = [
        'russian', 'ukrainian', 'chinese', 'american', 'israeli', 'palestinian', 'european', 'british',
        'iranian', 'japanese', 'korean', 'indian', 'filipino', 'german', 'french', 'eve', 'u.s', 'u.k',
    ];

    private const STOPWORDS = [
        'a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'from', 'he', 'her', 'his', 'i', 'if', 'in', 'is', 'it',
        'its', 'my', 'no', 'not', 'of', 'on', 'or', 'our', 'she', 'so', 'that', 'the', 'their', 'there', 'these',
        'they', 'this', 'those', 'to', 'up', 'we', 'what', 'when', 'where', 'which', 'who', 'why', 'how',
        'with', 'you', 'your', 'after', 'before', 'over', 'under', 'into', 'about', 'more', 'most', 'new', 'all',
        'mr', 'mrs', 'ms', 'dr', 'st', 'says', 'said', 'live', 'watch', 'video', 'photos', 'opinion', 'analysis',
        'breaking', 'update', 'updates', 'news', 'here', 'today', 'yesterday', 'tomorrow', 'read', 'more', 'also',
        'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday',
        'january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october',
        'november', 'december', 'christmas', 'continue', 'reading', 'click', 'subscribe', 'sign',
    ];

    /**
     * Names that recur across articles, most widely covered first. Candidates are runs of capitalised
     * words inside sentences (not the first word), from descriptions and from sentence-case titles.
     *
     * @param  iterable<array{id:int|string, outlet:?string, title:string, description:?string}>  $articles
     * @return string[]
     */
    public static function subjects(iterable $articles, int $limit = self::MAX_ITEMS): array
    {
        $seen = [];
        foreach ($articles as $article) {
            $texts = [(string) ($article['description'] ?? '')];
            if (!self::isTitleCase((string) $article['title'])) {
                $texts[] = (string) $article['title'];
            }
            $names = [];
            foreach ($texts as $text) {
                foreach (self::names($text) as $name) {
                    $names[mb_strtolower($name)] = $name;
                }
            }
            foreach ($names as $key => $name) {
                $seen[$key] ??= ['name' => $name, 'articles' => [], 'outlets' => []];
                $seen[$key]['articles'][(string) $article['id']] = true;
                $seen[$key]['outlets'][(string) ($article['outlet'] ?? '')] = true;
            }
        }

        $ranked = collect($seen)
            ->filter(fn ($row) => count($row['articles']) >= 2
                && mb_strlen($row['name']) >= 3
                && !in_array(rtrim(mb_strtolower($row['name']), '.'), self::NOT_SUBJECTS, true))
            ->sort(fn ($a, $b) => [count($b['articles']), count($b['outlets']), substr_count($b['name'], ' '), $a['name']]
                <=> [count($a['articles']), count($a['outlets']), substr_count($a['name'], ' '), $b['name']])
            ->pluck('name');

        $chosen = [];
        foreach ($ranked as $name) {
            $overlaps = collect($chosen)->contains(fn ($kept) => self::contains($kept, $name) || self::contains($name, $kept));
            if (!$overlaps) {
                $chosen[] = $name;
            }
            if (count($chosen) >= $limit) {
                break;
            }
        }

        return $chosen;
    }

    /**
     * Known subjects that at least 2 articles mention, most mentioned first, with at most
     * MAX_PLACES places. A one-letter name such as X must match its exact case.
     *
     * @param  iterable<array{id:int|string, title:string, description:?string}>  $articles
     * @return string[]
     */
    public static function curated(iterable $articles, int $limit = self::MAX_ITEMS): array
    {
        $counts = [];
        foreach ($articles as $article) {
            $text = $article['title'] . ' ' . ($article['description'] ?? '');
            foreach (self::CANDIDATES as $name) {
                $hit = mb_strlen($name) <= 2
                    ? (bool) preg_match('/(?<![\p{L}\p{N}])' . preg_quote($name, '/') . '(?![\p{L}\p{N}])/u', $text)
                    : self::contains($text, $name);
                if ($hit) {
                    $counts[$name] = ($counts[$name] ?? 0) + 1;
                }
            }
        }
        $ranked = collect($counts)->filter(fn ($n) => $n >= 2)->sortDesc()->keys();

        $chosen = [];
        $places = 0;
        foreach ($ranked as $name) {
            $isPlace = in_array($name, self::PLACES, true);
            if ($isPlace && $places >= self::MAX_PLACES) {
                continue;
            }
            $places += $isPlace ? 1 : 0;
            $chosen[] = $name;
            if (count($chosen) >= $limit) {
                break;
            }
        }

        return $chosen;
    }

    /** The sentence of an article that names the subject, or its title; quoted as the fact. */
    public static function quote(string $subject, string $title, ?string $description): ?string
    {
        foreach (self::sentences((string) $description) as $sentence) {
            if (self::contains($sentence, $subject)) {
                return mb_substr($sentence, 0, 500);
            }
        }

        return self::contains($title, $subject) ? mb_substr(trim($title), 0, 500) : null;
    }

    /** Whole-word, case-insensitive match. */
    public static function contains(string $text, string $phrase): bool
    {
        return (bool) preg_match('/(?<![\p{L}\p{N}])' . preg_quote($phrase, '/') . '(?![\p{L}\p{N}])/iu', $text);
    }

    /**
     * Seeds the team board. Returns the number of items added; 0 when the board already has items
     * or Novum has no articles that share names.
     */
    public function seed(?User $owner = null): int
    {
        $board = Board::team();
        if ($board->items()->exists()) {
            return 0;
        }
        $owner ??= User::query()->orderBy('id')->first();
        if ($owner) {
            $board->members()->firstOrCreate(['user_id' => $owner->id], ['role' => Board::OWNER]);
        }

        $articles = NewsArticle::query()
            ->orderByDesc(NewsArticle::PUBLISHED_AT)
            ->orderByDesc('id')
            ->limit(400)
            ->get(['id', 'outlet', 'title', 'description', 'link', 'published_at']);
        $rows = $articles->map(fn (NewsArticle $a) => $a->only(['id', 'outlet', 'title', 'description']));
        $subjects = self::curated($rows);
        if (count($subjects) < self::MIN_ITEMS) {
            foreach (self::subjects($rows) as $name) {
                $overlaps = collect($subjects)->contains(fn ($kept) => self::contains($kept, $name) || self::contains($name, $kept));
                if (!$overlaps) {
                    $subjects[] = $name;
                }
                if (count($subjects) >= self::MAX_ITEMS) {
                    break;
                }
            }
        }
        if (!$subjects) {
            return 0;
        }

        $open = AffectedChecker::openForecasts();
        $rotation = ['watching', 'researching', 'affected'];
        $positions = array_fill_keys(Board::STAGES, 0);

        DB::transaction(function () use ($board, $owner, $articles, $subjects, $open, $rotation, &$positions) {
            $spread = 0;
            foreach ($subjects as $subject) {
                $hasForecast = $open->contains(fn ($forecast) => mb_stripos($forecast->question, $subject) !== false);
                // Prediction holds at most 3, so every column shows something.
                $stage = $hasForecast && $positions['prediction'] < 3
                    ? 'prediction'
                    : $rotation[$spread++ % count($rotation)];
                $item = $board->items()->create([
                    'subject' => $subject,
                    'stage' => $stage,
                    'position' => $positions[$stage]++,
                    'created_by' => $owner?->id,
                ]);
                $board->record($owner, 'created', $item, ['subject' => $subject, 'stage' => $stage, 'seed' => true]);

                $mentions = $articles->filter(fn (NewsArticle $a) => self::contains($a->title . ' ' . $a->description, $subject));
                $this->facts($board, $item, $mentions, $owner);

                $note = $item->notes()->create([
                    'user_id' => $owner?->id,
                    'body' => sprintf(
                        'Added for the demo: %d recent Novum %s %s. The stage was picked for the demo.',
                        $mentions->count(),
                        $mentions->count() === 1 ? 'article mentions' : 'articles mention',
                        $subject,
                    ),
                ]);
                $board->record($owner, 'note_added', $item, ['subject' => $subject, 'note_id' => $note->id, 'seed' => true]);
            }
        });

        return count($subjects);
    }

    private function facts(Board $board, BoardItem $item, Collection $mentions, ?User $owner): void
    {
        $added = 0;
        foreach ($mentions as $article) {
            $quote = self::quote($item->subject, $article->title, $article->description);
            if ($quote === null || mb_strlen($quote) < 3) {
                continue;
            }
            $fact = BoardFact::citing($item, $article, $quote, $owner);
            $board->record($owner, 'fact_added', $item, [
                'subject' => $item->subject,
                'fact_id' => $fact->id,
                'article_id' => $article->id,
                'seed' => true,
            ]);
            if (++$added >= self::FACTS_PER_ITEM) {
                return;
            }
        }
    }

    /** @return string[] */
    private static function sentences(string $text): array
    {
        $text = trim(preg_replace('/\s+/u', ' ', strip_tags($text)));
        if ($text === '') {
            return [];
        }

        return array_values(array_filter(array_map('trim', preg_split('/(?<=[.!?])\s+/u', $text))));
    }

    /** @return string[] */
    private static function names(string $text): array
    {
        $names = [];
        foreach (self::sentences($text) as $sentence) {
            foreach (preg_split('/\s*[:;,()"“”|–—]\s*|\s-\s/u', $sentence) as $clauseIndex => $clause) {
                $words = preg_split('/\s+/u', trim($clause));
                $run = [];
                foreach ($words as $i => $raw) {
                    $word = preg_replace("/(?:'s|’s)$/u", '', trim($raw, ".!?'‘’\""));
                    $first = $clauseIndex === 0 && $i === 0;
                    $capital = $word !== '' && preg_match('/^\p{Lu}[\p{L}\p{N}&.\'-]*$/u', $word) && !in_array(mb_strtolower($word), self::STOPWORDS, true);
                    if ($capital && !$first) {
                        $run[] = $word;
                    } else {
                        $names = [...$names, ...self::run($run)];
                        $run = [];
                    }
                    if ($word !== $raw && preg_match('/[.!?]$/u', $raw)) {
                        $names = [...$names, ...self::run($run)];
                        $run = [];
                    }
                }
                $names = [...$names, ...self::run($run)];
            }
        }

        return $names;
    }

    /** @return string[] */
    private static function run(array $run): array
    {
        if (!$run || count($run) > 3) {
            return [];
        }
        $name = rtrim(implode(' ', $run), '.');
        if (mb_strlen($name) < 3 || mb_strlen($name) > 60 || !preg_match(self::SUBJECT_RULE, $name)) {
            return [];
        }

        return [$name];
    }

    private static function isTitleCase(string $title): bool
    {
        $words = array_values(array_filter(preg_split('/\s+/u', trim($title)), fn ($w) => preg_match('/^\p{L}/u', $w)));
        $long = array_filter($words, fn ($w) => mb_strlen($w) > 3);
        if (count($long) < 3) {
            return false;
        }
        $capitals = array_filter($long, fn ($w) => preg_match('/^\p{Lu}/u', $w));

        return count($capitals) / count($long) >= 0.6;
    }
}
