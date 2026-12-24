<?php

namespace App\Services\News;

/*
|--------------------------------------------------------------------------
| Story Clusterer
|--------------------------------------------------------------------------
|
| Groups articles into stories with TF-IDF cosine similarity. Articles that
| already belong to a story keep it, so story ids stay stable across runs;
| only new articles are placed, oldest first, into the most similar story
| within the time window, or start a story of their own.
|
*/

class StoryClusterer
{
    private const STOPWORDS = [
        'a', 'about', 'above', 'after', 'again', 'against', 'all', 'also', 'am', 'an', 'and', 'any', 'are', 'around',
        'as', 'at', 'be', 'because', 'been', 'before', 'being', 'below', 'between', 'both', 'but', 'by', 'can',
        'could', 'did', 'do', 'does', 'doing', 'down', 'during', 'each', 'few', 'for', 'from', 'further', 'get',
        'gets', 'got', 'had', 'has', 'have', 'having', 'he', 'her', 'here', 'hers', 'him', 'his', 'how', 'i', 'if',
        'in', 'into', 'is', 'it', 'its', 'just', 'like', 'make', 'makes', 'may', 'me', 'might', 'more', 'most',
        'much', 'must', 'my', 'new', 'no', 'nor', 'not', 'now', 'of', 'off', 'on', 'once', 'one', 'only', 'or',
        'other', 'our', 'out', 'over', 'own', 'people', 'said', 'same', 'say', 'says', 'she', 'should', 'since',
        'so', 'some', 'still', 'such', 'than', 'that', 'the', 'their', 'them', 'then', 'there', 'these', 'they',
        'this', 'those', 'through', 'to', 'too', 'two', 'under', 'until', 'up', 'us', 'very', 'was', 'way', 'we',
        'were', 'what', 'when', 'where', 'which', 'while', 'who', 'whom', 'why', 'will', 'with', 'would', 'year',
        'years', 'yet', 'you', 'your', 'first', 'last', 'week', 'day', 'days', 'time', 'back', 'amid', 'set',
        'news', 'live', 'latest', 'update', 'updates', 'video', 'watch', 'read', 'report', 'reports', 'according',
        'told', 'tell', 'took', 'take', 'takes', 'many', 'even', 'well', 'three', 'four', 'today', 'monday',
        'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday', 'mr', 'ms', 'mrs',
    ];

    private array $stopwords;

    /**
     * @param  float  $threshold  minimum cosine similarity to join a story
     * @param  int  $windowSeconds  how far an article may be from a story's newest article
     */
    public function __construct(
        private float $threshold = 0.3,
        private int $windowSeconds = 129600,
    ) {
        $this->stopwords = array_flip(self::STOPWORDS);
    }

    /**
     * Assign every document to a story.
     *
     * Each document: ['id' => string|int, 'title' => string, 'text' => ?string,
     * 'time' => int unix seconds, 'story' => ?string, 'key' => string].
     * `key` seeds the id of a story the document starts.
     *
     * @param  array  $documents
     * @return array<string, string>  document id => story id
     */
    public function cluster(array $documents)
    {
        $vectors = $this->vectorize($documents);

        $clusters = [];
        $assignments = [];
        $pending = [];
        foreach ($documents as $index => $document) {
            $id = (string) $document['id'];
            if (!empty($document['story'])) {
                $story = (string) $document['story'];
                $assignments[$id] = $story;
                $this->addToCluster($clusters, $story, $vectors[$index], (int) $document['time']);
            } else {
                $pending[] = $index;
            }
        }

        usort($pending, function ($a, $b) use ($documents) {
            return [(int) $documents[$a]['time'], (string) $documents[$a]['id']]
                <=> [(int) $documents[$b]['time'], (string) $documents[$b]['id']];
        });

        foreach ($pending as $index) {
            $document = $documents[$index];
            $time = (int) $document['time'];
            $vector = $vectors[$index];

            $best = null;
            $bestScore = 0.0;
            if (!empty($vector)) {
                foreach ($clusters as $story => $cluster) {
                    if ($time > $cluster['latest'] + $this->windowSeconds || $time < $cluster['earliest'] - $this->windowSeconds) {
                        continue;
                    }
                    $score = $this->centroidScore($vector, $cluster);
                    if ($score > $bestScore || ($score === $bestScore && $best !== null && strcmp($story, $best) < 0)) {
                        $best = (string) $story;
                        $bestScore = $score;
                    }
                }
            }

            $story = ($best !== null && $bestScore >= $this->threshold)
                ? $best
                : self::storyId((string) ($document['key'] ?? $document['id']));
            $assignments[(string) $document['id']] = $story;
            $this->addToCluster($clusters, $story, $vector, $time);
        }

        return $assignments;
    }

    /**
     * Stable story id derived from the document that started it.
     *
     * @param  string  $key
     * @return string
     */
    public static function storyId(string $key)
    {
        return 'st' . substr(sha1($key), 0, 16);
    }

    /**
     * Cosine similarity of two sparse vectors.
     *
     * @param  array<string, float>  $a
     * @param  array<string, float>  $b
     * @return float
     */
    public static function cosine(array $a, array $b)
    {
        if (empty($a) || empty($b)) {
            return 0.0;
        }
        if (count($a) > count($b)) {
            [$a, $b] = [$b, $a];
        }
        $dot = 0.0;
        foreach ($a as $term => $weight) {
            if (isset($b[$term])) {
                $dot += $weight * $b[$term];
            }
        }
        $norm = sqrt(array_sum(array_map(fn ($w) => $w * $w, $a))) * sqrt(array_sum(array_map(fn ($w) => $w * $w, $b)));

        return $norm > 0 ? $dot / $norm : 0.0;
    }

    /**
     * Unit TF-IDF vectors for the documents, keyed like the input.
     *
     * @param  array  $documents
     * @return array<int|string, array<string, float>>
     */
    public function vectorize(array $documents)
    {
        $frequencies = [];
        $documentFrequency = [];
        foreach ($documents as $index => $document) {
            $terms = array_merge(
                $this->tokenize((string) ($document['title'] ?? '')),
                $this->tokenize((string) ($document['title'] ?? '')),
                $this->tokenize((string) ($document['text'] ?? '')),
            );
            $counts = array_count_values($terms);
            $frequencies[$index] = $counts;
            foreach (array_keys($counts) as $term) {
                $documentFrequency[$term] = ($documentFrequency[$term] ?? 0) + 1;
            }
        }

        $total = count($documents);
        $vectors = [];
        foreach ($frequencies as $index => $counts) {
            $vector = [];
            foreach ($counts as $term => $count) {
                $vector[$term] = (1 + log($count)) * (log(($total + 1) / ($documentFrequency[$term] + 1)) + 1);
            }
            $norm = sqrt(array_sum(array_map(fn ($w) => $w * $w, $vector)));
            if ($norm > 0) {
                foreach ($vector as $term => $weight) {
                    $vector[$term] = $weight / $norm;
                }
            }
            $vectors[$index] = $vector;
        }

        return $vectors;
    }

    /**
     * Split text into normalized terms.
     *
     * @param  string  $text
     * @return string[]
     */
    public function tokenize(string $text)
    {
        $text = mb_strtolower($text);
        $text = preg_replace("/['’]s\b/u", '', $text) ?? $text;
        $words = preg_split('/[^\p{L}\p{N}]+/u', $text, -1, PREG_SPLIT_NO_EMPTY) ?: [];

        $terms = [];
        foreach ($words as $word) {
            if (mb_strlen($word) < 3 || ctype_digit($word) || isset($this->stopwords[$word])) {
                continue;
            }
            $terms[] = $this->stem($word);
        }

        return $terms;
    }

    private function stem(string $word)
    {
        $length = mb_strlen($word);
        if ($length > 4 && str_ends_with($word, 'ies')) {
            return mb_substr($word, 0, $length - 3) . 'y';
        }
        if ($length > 4 && str_ends_with($word, 's') && !str_ends_with($word, 'ss') && !str_ends_with($word, 'us')) {
            return mb_substr($word, 0, $length - 1);
        }

        return $word;
    }

    private function centroidScore(array $vector, array $cluster)
    {
        if ($cluster['norm'] <= 0) {
            return 0.0;
        }
        $dot = 0.0;
        foreach ($vector as $term => $weight) {
            if (isset($cluster['sum'][$term])) {
                $dot += $weight * $cluster['sum'][$term];
            }
        }

        return $dot / $cluster['norm'];
    }

    private function addToCluster(array &$clusters, string $story, array $vector, int $time)
    {
        if (!isset($clusters[$story])) {
            $clusters[$story] = ['sum' => [], 'norm' => 0.0, 'latest' => $time, 'earliest' => $time];
        }
        foreach ($vector as $term => $weight) {
            $clusters[$story]['sum'][$term] = ($clusters[$story]['sum'][$term] ?? 0.0) + $weight;
        }
        $clusters[$story]['norm'] = sqrt(array_sum(array_map(fn ($w) => $w * $w, $clusters[$story]['sum'])));
        $clusters[$story]['latest'] = max($clusters[$story]['latest'], $time);
        $clusters[$story]['earliest'] = min($clusters[$story]['earliest'], $time);
    }
}
