<?php

namespace App\Services\News\Evals;

/*
|--------------------------------------------------------------------------
| Lexical Judge
|--------------------------------------------------------------------------
|
| A cheap, deterministic support check: how many of a claim's content
| words (and all of its numbers) appear in the text of the articles it
| cites. It cannot see paraphrase or negation, so it is a floor and a
| cross-check for the model judge, not a replacement for reading.
|
*/

class LexicalJudge
{
    public const SUPPORTED = 'supported';
    public const PARTIAL = 'partial';
    public const UNSUPPORTED = 'unsupported';

    private const STOP = ['the', 'and', 'for', 'that', 'with', 'from', 'this', 'was', 'were', 'are', 'has', 'have', 'had',
        'its', 'his', 'her', 'their', 'they', 'them', 'who', 'which', 'what', 'when', 'where', 'will', 'would', 'been',
        'said', 'says', 'say', 'into', 'over', 'after', 'before', 'about', 'than', 'also', 'but', 'not', 'all', 'one',
        'more', 'most', 'some', 'such', 'other', 'least', 'according', 'reported', 'report', 'reports', 'while', 'there',
        'these', 'those', 'being', 'under', 'between', 'during', 'out', 'off', 'per', 'can', 'could', 'may', 'new'];

    private const WORDS = ['one' => '1', 'two' => '2', 'three' => '3', 'four' => '4', 'five' => '5', 'six' => '6',
        'seven' => '7', 'eight' => '8', 'nine' => '9', 'ten' => '10', 'twelve' => '12', 'twenty' => '20', 'dozen' => '12'];

    /**
     * @param  string  $claim
     * @param  string[]  $sources  title and description text of each cited article
     * @return array{label: string, coverage: float, missingNumbers: string[]}
     */
    public function judge(string $claim, array $sources)
    {
        $claimTokens = $this->tokens($claim);
        $sourceTokens = array_flip($this->tokens(implode(' ', $sources)));
        $words = array_values(array_unique(array_filter($claimTokens, fn ($t) => !ctype_digit($t))));
        $numbers = array_values(array_unique(array_filter($claimTokens, fn ($t) => ctype_digit($t))));

        $found = count(array_filter($words, fn ($w) => isset($sourceTokens[$w])));
        $coverage = count($words) ? $found / count($words) : 0.0;
        $missingNumbers = array_values(array_filter($numbers, fn ($n) => !isset($sourceTokens[$n])));

        if ($coverage >= 0.75 && empty($missingNumbers)) {
            $label = self::SUPPORTED;
        } elseif ($coverage >= 0.45) {
            $label = self::PARTIAL;
        } else {
            $label = self::UNSUPPORTED;
        }

        return ['label' => $label, 'coverage' => round($coverage, 3), 'missingNumbers' => $missingNumbers];
    }

    /**
     * Lower-cased content tokens, crudely stemmed; number words become digits.
     *
     * @param  string  $text
     * @return string[]
     */
    public function tokens(string $text)
    {
        $text = mb_strtolower($text);
        $text = preg_replace('/(\d),(\d{3})/', '$1$2', $text) ?? $text;
        $out = [];
        foreach (preg_split('/[^\p{L}\p{N}]+/u', $text, -1, PREG_SPLIT_NO_EMPTY) ?: [] as $tok) {
            if (isset(self::WORDS[$tok])) {
                $out[] = self::WORDS[$tok];
                continue;
            }
            if (ctype_digit($tok)) {
                $out[] = ltrim($tok, '0') === '' ? '0' : ltrim($tok, '0');
                continue;
            }
            if (mb_strlen($tok) < 3 || in_array($tok, self::STOP, true)) {
                continue;
            }
            $out[] = $this->stem($tok);
        }

        return $out;
    }

    private function stem(string $tok)
    {
        foreach (['ing', 'ed', 'es', 's'] as $suffix) {
            if (mb_strlen($tok) > mb_strlen($suffix) + 3 && str_ends_with($tok, $suffix)) {
                return mb_substr($tok, 0, -mb_strlen($suffix));
            }
        }

        return $tok;
    }
}
