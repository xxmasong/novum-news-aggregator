<?php

namespace App\Services\News;

use App\Models\NewsStory;

/*
|--------------------------------------------------------------------------
| Extractive Briefer
|--------------------------------------------------------------------------
|
| Builds a brief without a model: three or four sentences taken word for
| word from the article descriptions, each citing the article it came
| from. Lead sentences closest to the story as a whole come first, near
| duplicates and sentences that lean on earlier context are skipped, and
| each outlet is used once before any repeats.
|
*/

class ExtractiveBriefer
{
    public const MIN_SENTENCES = 3;
    public const MAX_SENTENCES = 4;
    private const MIN_LENGTH = 40;
    private const MAX_LENGTH = 320;
    private const REDUNDANT = 0.45;

    private StoryClusterer $text;

    public function __construct()
    {
        $this->text = new StoryClusterer();
    }

    /**
     * Build an extractive brief.
     *
     * @param  array  $articles  each ['id' => string, 'title' => string, 'description' => ?string, 'publishedAt' => string]
     * @return array{sentences: array, method: string}|null
     */
    public function brief(array $articles)
    {
        $candidates = [];
        foreach (array_values($articles) as $order => $article) {
            foreach ($this->sentences((string) ($article['description'] ?? '')) as $position => $sentence) {
                $candidates[] = [
                    'id' => (string) $article['id'],
                    'text' => $sentence,
                    'title' => (string) ($article['title'] ?? ''),
                    'order' => $order,
                    'position' => $position,
                    'publishedAt' => (string) ($article['publishedAt'] ?? ''),
                ];
            }
        }
        if (empty($candidates)) {
            return null;
        }

        $vectors = $this->text->vectorize(array_map(fn ($candidate) => [
            'title' => '',
            'text' => $candidate['text'],
        ], $candidates));
        $centroid = [];
        foreach ($vectors as $vector) {
            foreach ($vector as $term => $weight) {
                $centroid[$term] = ($centroid[$term] ?? 0.0) + $weight;
            }
        }
        foreach ($candidates as $index => &$candidate) {
            $candidate['vector'] = $vectors[$index];
            $candidate['score'] = StoryClusterer::cosine($vectors[$index], $centroid) - 0.15 * $candidate['position'];
        }
        unset($candidate);
        usort($candidates, fn ($a, $b) => [$b['score'], $a['order']] <=> [$a['score'], $b['order']]);

        $chosen = [];
        foreach ([true, false] as $onePerArticle) {
            foreach ($candidates as $candidate) {
                if (count($chosen) >= self::MAX_SENTENCES) {
                    break 2;
                }
                if ($onePerArticle && collect($chosen)->contains('id', $candidate['id'])) {
                    continue;
                }
                if ($this->isRedundant($candidate, $chosen)) {
                    continue;
                }
                $chosen[] = $candidate;
            }
            if (count($chosen) >= self::MIN_SENTENCES) {
                break;
            }
        }

        return [
            'sentences' => array_map(fn ($candidate) => [
                'text' => $candidate['text'],
                'cites' => [$candidate['id']],
            ], $chosen),
            'method' => NewsStory::METHOD_EXTRACTIVE,
        ];
    }

    /**
     * Split a description into usable sentences.
     *
     * @param  string  $text
     * @return string[]
     */
    public function sentences(string $text)
    {
        $text = trim(preg_replace('/\s+/u', ' ', $text) ?? '');
        if ($text === '') {
            return [];
        }
        $parts = preg_split('/(?:(?<=[.!?])|(?<=[.!?]["”’]))\s+(?=["“‘]?\p{Lu})/u', $text) ?: [$text];

        $merged = [];
        foreach ($parts as $part) {
            $last = count($merged) - 1;
            if ($last >= 0 && preg_match('/(?:\b\p{Lu}\.){1,3}$|\b(?:Mr|Mrs|Ms|Dr|St|Jr|Sr|Gen|Gov|Sen|Rep|Prof|No|Lt|Col|Capt)\.$/u', $merged[$last])) {
                $merged[$last] .= ' ' . $part;
            } else {
                $merged[] = $part;
            }
        }

        $sentences = [];
        foreach ($merged as $part) {
            $part = trim($part);
            if (str_ends_with($part, '…') || str_ends_with($part, '...')) {
                continue;
            }
            if (!preg_match('/[.!?]["”’]?$/u', $part)) {
                $part .= '.';
            }
            if (preg_match('/^["“‘]?(?:It|Its|This|That|These|Those|They|He|She|His|Her|Their|But|And|Also|However|Meanwhile|Instead)\b/u', $part)) {
                continue;
            }
            $length = mb_strlen($part);
            if ($length >= self::MIN_LENGTH && $length <= self::MAX_LENGTH) {
                $sentences[] = $part;
            }
        }

        return $sentences;
    }

    private function isRedundant(array $candidate, array $chosen)
    {
        foreach ($chosen as $existing) {
            if ($existing['text'] === $candidate['text']
                || StoryClusterer::cosine($existing['vector'], $candidate['vector']) >= self::REDUNDANT) {
                return true;
            }
        }

        return false;
    }
}
