<?php

namespace App\Services\News;

class AffectedValidator
{
    private const LEVELS = ['none', 'low', 'moderate', 'high', 'unclear'];

    public function validate(mixed $raw, array $allowedIds): ?array
    {
        if (!is_array($raw) || !in_array($raw['level'] ?? null, self::LEVELS, true)) {
            return null;
        }

        $summary = $this->text($raw['summary'] ?? null, 1, 160);
        $watch = array_key_exists('watch', $raw) ? $this->text($raw['watch'], 0, 100) : '';
        if ($summary === null || $watch === null || $this->prohibited($summary) || $this->prohibited($watch)) {
            return null;
        }

        $allowed = array_fill_keys(array_map('strval', $allowedIds), true);
        $steps = [];
        foreach (is_array($raw['steps'] ?? null) ? $raw['steps'] : [] as $step) {
            if (!is_array($step) || !is_string($step['text'] ?? null)) {
                continue;
            }
            $text = trim($step['text']);
            if ($this->prohibited($text)) {
                return null;
            }
            if (mb_strlen($text) < 5 || mb_strlen($text) > 300 || !is_array($step['cites'] ?? null)) {
                continue;
            }
            $cites = [];
            foreach ($step['cites'] as $cite) {
                if ((is_string($cite) || is_int($cite)) && isset($allowed[(string) $cite]) && !in_array((string) $cite, $cites, true)) {
                    $cites[] = (string) $cite;
                }
            }
            if ($cites && count($steps) < 4) {
                $steps[] = ['text' => $text, 'cites' => $cites];
            }
        }

        $level = $raw['level'];
        if (!$steps && in_array($level, ['low', 'moderate', 'high'], true)) {
            $level = 'unclear';
        }

        return ['level' => $level, 'summary' => $summary, 'steps' => $steps, 'watch' => $watch];
    }

    private function text(mixed $value, int $min, int $max): ?string
    {
        if (!is_string($value)) {
            return null;
        }
        $value = trim($value);
        $length = mb_strlen($value);

        return $length >= $min && $length <= $max ? $value : null;
    }

    private function prohibited(string $value): bool
    {
        $value = mb_strtolower($value);

        return str_contains($value, 'buy ')
            || str_contains($value, 'sell ')
            || str_contains($value, 'price target')
            || str_contains($value, 'guaranteed');
    }
}
