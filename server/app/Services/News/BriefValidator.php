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
            if ($text !== null && count($sides) >= 2) {
                $disputed[] = ['text' => $text, 'sides' => $sides];
            }
        }
        $result = [
            'shared' => $this->citedList($agreement['shared'] ?? null, $allowed),
            'partial' => $this->citedList($agreement['partial'] ?? null, $allowed),
            'disputed' => array_slice($disputed, 0, self::MAX_ITEMS),
        ];

        return (empty($result['shared']) && empty($result['partial']) && empty($result['disputed'])) ? null : $result;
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
