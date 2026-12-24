<?php

namespace App\Services\News;

use App\Models\NewsStory;
use Carbon\Carbon;
use Throwable;

/*
|--------------------------------------------------------------------------
| Brief Validator
|--------------------------------------------------------------------------
|
| Checks a generated brief against the stories API types. Anything that
| doesn't cite real articles of the story is dropped; a brief with no
| valid sentence left is rejected as a whole.
|
*/

class BriefValidator
{
    public const TONES = ['neutral', 'alarming', 'positive', 'critical'];
    public const MAX_TEXT = 600;
    public const MAX_SENTENCES = 8;
    public const MAX_ITEMS = 12;

    /**
     * Validate a decoded endpoint response.
     *
     * @param  mixed  $payload
     * @param  string[]  $articleIds  ids of the articles in this story
     * @return array{title: ?string, brief: array, agreement: ?array, framing: array, timeline: array}|null
     */
    public function validate(mixed $payload, array $articleIds)
    {
        if (!is_array($payload)) {
            return null;
        }
        $allowed = array_flip(array_map('strval', $articleIds));

        $sentences = $this->citedList($payload['brief']['sentences'] ?? null, $allowed, self::MAX_SENTENCES);
        if (empty($sentences)) {
            return null;
        }

        return [
            'title' => $this->text($payload['title'] ?? null, 200),
            'brief' => ['sentences' => $sentences, 'method' => NewsStory::METHOD_MODEL],
            'agreement' => $this->agreement($payload['agreement'] ?? null, $allowed),
            'framing' => $this->framing($payload['framing'] ?? null, $allowed),
            'timeline' => $this->timeline($payload['timeline'] ?? null, $allowed),
        ];
    }

    /**
     * Validate one cited sentence.
     *
     * @param  mixed  $item
     * @param  array  $allowed  flipped article ids
     * @return array{text: string, cites: string[]}|null
     */
    public function cited(mixed $item, array $allowed)
    {
        if (!is_array($item)) {
            return null;
        }
        $text = $this->text($item['text'] ?? null);
        $cites = $item['cites'] ?? null;
        if ($text === null || !is_array($cites) || empty($cites)) {
            return null;
        }
        $clean = [];
        foreach ($cites as $cite) {
            if ((!is_string($cite) && !is_int($cite)) || !isset($allowed[(string) $cite])) {
                return null;
            }
            $clean[(string) $cite] = true;
        }

        return ['text' => $text, 'cites' => array_map('strval', array_keys($clean))];
    }

    private function citedList(mixed $items, array $allowed, int $limit = self::MAX_ITEMS)
    {
        if (!is_array($items) || !array_is_list($items)) {
            return [];
        }
        $valid = [];
        foreach ($items as $item) {
            $cited = $this->cited($item, $allowed);
            if ($cited !== null) {
                $valid[] = $cited;
            }
            if (count($valid) >= $limit) {
                break;
            }
        }

        return $valid;
    }

    private function agreement(mixed $agreement, array $allowed)
    {
        if (!is_array($agreement)) {
            return null;
        }
        $disputed = [];
        foreach (is_array($agreement['disputed'] ?? null) ? $agreement['disputed'] : [] as $item) {
            $text = is_array($item) ? $this->text($item['text'] ?? null) : null;
            $sides = is_array($item) ? $this->citedList($item['sides'] ?? null, $allowed) : [];
            $sides = array_values(array_filter($sides, fn ($side) => !$this->isAbsence($side['text'])));
            if ($text !== null && count($sides) >= 2 && $this->sidesDiffer($sides)) {
                $disputed[] = ['text' => $text, 'sides' => $sides];
            }
        }
        // Shared means two or more outlets (each article of a story is a different outlet), partial means one.
        $shared = [];
        $partial = [];
        foreach ([...$this->citedList($agreement['shared'] ?? null, $allowed), ...$this->citedList($agreement['partial'] ?? null, $allowed)] as $item) {
            if (count($item['cites']) >= 2) {
                $shared[] = $item;
            } else {
                $partial[] = $item;
            }
        }
        $result = [
            'shared' => array_slice($shared, 0, self::MAX_ITEMS),
            'partial' => array_slice($partial, 0, self::MAX_ITEMS),
            'disputed' => array_slice($disputed, 0, self::MAX_ITEMS),
        ];

        return (empty($result['shared']) && empty($result['partial']) && empty($result['disputed'])) ? null : $result;
    }

    private const NUMBER_WORDS = ['one' => 1, 'two' => 2, 'three' => 3, 'four' => 4, 'five' => 5, 'six' => 6, 'seven' => 7,
        'eight' => 8, 'nine' => 9, 'ten' => 10, 'eleven' => 11, 'twelve' => 12, 'fifteen' => 15, 'twenty' => 20, 'dozen' => 12];

    /**
     * A side that only says an outlet does not mention something is not a version of the facts.
     */
    private function isAbsence(string $text)
    {
        return (bool) preg_match('/^\s*(none|n\/a|unknown|unspecified|not (stated|mentioned|specified|reported|given)|no [\w\s]{0,30}(mentioned|stated|given|reported|specified))\b/i', $text);
    }

    /**
     * Whether at least two sides give different specific values. "6 months" and "six months", "48-hour" and
     * "two-day", "three" and "at least 3" are the same value; "thousands" beside "4,400" is vagueness, not a dispute.
     */
    public function sidesDiffer(array $sides)
    {
        $values = [];
        foreach ($sides as $side) {
            $value = $this->canonical($side['text']);
            if ($value === null) {
                continue;
            }
            $values[$value] = true;
        }

        return count($values) >= 2;
    }

    /**
     * Comparable form of a side's value, or null when it is only vague ("thousands", "dozens").
     */
    private function canonical(string $text)
    {
        $t = mb_strtolower($text);
        $t = preg_replace('/(\d),(\d{3})/', '$1$2', $t);
        $t = preg_replace_callback('/\b(' . implode('|', array_keys(self::NUMBER_WORDS)) . ')\b/', fn ($m) => (string) self::NUMBER_WORDS[$m[1]], $t);
        $t = preg_replace_callback('/\b(\d+)[\s-]*decades?\b/', fn ($m) => ($m[1] * 10) . ' year', $t);
        $t = preg_replace('/\bdecades?\b/', '10 year', $t);
        $t = preg_replace_callback('/\b(\d+)[\s-]*hours?\b/', fn ($m) => $m[1] % 24 === 0 ? ($m[1] / 24) . ' day' : $m[1] . ' hour', $t);
        $t = preg_replace('/\b(at least|at most|more than|less than|fewer than|over|about|around|nearly|almost|approximately|roughly|some|up to|a total of|reportedly|killed|people|dead)\b/', ' ', $t);
        $hasDigit = (bool) preg_match('/\d/', $t);
        if (!$hasDigit && preg_match('/\b(thousands|hundreds|dozens|scores|several|many|numerous|multiple|a number)\b/', $t)) {
            return null;
        }
        $words = preg_split('/[^\p{L}\p{N}]+/u', $t, -1, PREG_SPLIT_NO_EMPTY) ?: [];
        $words = array_map(fn ($w) => strlen($w) > 3 && str_ends_with($w, 's') ? substr($w, 0, -1) : $w, $words);
        $words = array_values(array_diff($words, ['a', 'an', 'the', 'of', 'in', 'to', 'by', 'for', 'and', 'long', 'period']));

        return $words ? implode(' ', $words) : null;
    }

    private function framing(mixed $framing, array $allowed)
    {
        if (!is_array($framing)) {
            return [];
        }
        $valid = [];
        foreach ($framing as $item) {
            if (!is_array($item)) {
                continue;
            }
            $articleId = $item['articleId'] ?? null;
            $headline = $this->text($item['headline'] ?? null, 300);
            $tone = $item['tone'] ?? null;
            if ((!is_string($articleId) && !is_int($articleId)) || !isset($allowed[(string) $articleId])
                || $headline === null || !in_array($tone, self::TONES, true) || isset($valid[(string) $articleId])) {
                continue;
            }
            $valid[(string) $articleId] = ['articleId' => (string) $articleId, 'headline' => $headline, 'tone' => $tone];
        }

        return array_values($valid);
    }

    private function timeline(mixed $timeline, array $allowed)
    {
        if (!is_array($timeline)) {
            return [];
        }
        $valid = [];
        foreach ($timeline as $item) {
            if (!is_array($item) || !is_string($item['at'] ?? null) || !preg_match('/^\d{4}-\d{2}-\d{2}/', $item['at'])) {
                continue;
            }
            $cited = $this->cited($item, $allowed);
            if ($cited === null) {
                continue;
            }
            try {
                $at = Carbon::parse($item['at'])->utc()->toIso8601ZuluString();
            } catch (Throwable $e) {
                continue;
            }
            $valid[] = ['at' => $at, ...$cited];
        }
        usort($valid, fn ($a, $b) => strcmp($a['at'], $b['at']));

        return array_slice($valid, 0, self::MAX_ITEMS);
    }

    private function text(mixed $value, int $limit = self::MAX_TEXT)
    {
        if (!is_string($value)) {
            return null;
        }
        $value = trim(preg_replace('/\s+/u', ' ', strip_tags($value)) ?? '');
        if ($value === '' || mb_strlen($value) > $limit) {
            return null;
        }

        return $value;
    }
}
