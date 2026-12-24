<?php

namespace App\Services\News;

/*
|--------------------------------------------------------------------------
| Ask Validator
|--------------------------------------------------------------------------
|
| Checks a Worker answer against the articles that were sent. A sentence is
| kept only when its text is plain prose and every cite it keeps is one of
| the sent ids; a sentence left without a valid cite is dropped. Cites are
| matched strictly: the id as a string or an integer, nothing looser.
|
*/

class AskValidator
{
    public const OK = 'ok';
    public const REFUSED = 'refused';
    public const INVALID = 'invalid';

    private const MAX_SENTENCES = 6;
    private const MAX_FOLLOWUPS = 4;

    /**
     * @param  mixed  $raw  the decoded Worker response
     * @param  string[]  $ids  the article ids that were sent
     * @return array{status: string, sentences: array, followups: string[], model: ?string}
     */
    public function validate(mixed $raw, array $ids)
    {
        $result = ['status' => self::INVALID, 'sentences' => [], 'followups' => [], 'model' => null];
        if (!is_array($raw) || !is_array($raw['answer'] ?? null) || !is_array($raw['answer']['sentences'] ?? null)) {
            return $result;
        }
        $known = array_flip(array_map('strval', $ids));
        $result['model'] = is_string($raw['meta']['model'] ?? null) ? mb_substr($raw['meta']['model'], 0, 80) : null;
        $result['followups'] = $this->followups($raw['followups'] ?? []);

        $given = $raw['answer']['sentences'];
        if (!$given) {
            $result['status'] = self::REFUSED;
            return $result;
        }

        foreach ($given as $sentence) {
            if (count($result['sentences']) >= self::MAX_SENTENCES) break;
            if (!is_array($sentence) || !is_string($sentence['text'] ?? null) || !is_array($sentence['cites'] ?? null)) continue;
            $text = trim(preg_replace('/\s+/u', ' ', $sentence['text']));
            if ($text === '' || mb_strlen($text) > 600 || preg_match('/\bcites?\s*:|<[a-z\/]|\[\s*\d/i', $text)) continue;
            $cites = [];
            foreach ($sentence['cites'] as $cite) {
                if ((is_string($cite) || is_int($cite)) && isset($known[(string) $cite]) && !in_array((string) $cite, $cites, true)) {
                    $cites[] = (string) $cite;
                }
            }
            if (!$cites) continue;
            $result['sentences'][] = ['text' => $text, 'cites' => $cites];
        }

        $result['status'] = $result['sentences'] ? self::OK : self::INVALID;

        return $result;
    }

    /** @return string[] */
    private function followups(mixed $list)
    {
        $out = [];
        foreach (is_array($list) ? $list : [] as $item) {
            if (!is_string($item)) continue;
            $text = trim(preg_replace('/\s+/u', ' ', $item));
            if (mb_strlen($text) < 6 || mb_strlen($text) > 140) continue;
            if (!in_array(mb_strtolower($text), array_map('mb_strtolower', $out), true)) $out[] = $text;
            if (count($out) >= self::MAX_FOLLOWUPS) break;
        }

        return $out;
    }
}
