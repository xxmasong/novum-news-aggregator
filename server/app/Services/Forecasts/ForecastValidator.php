<?php

namespace App\Services\Forecasts;

use DateTimeImmutable;
use DateTimeInterface;
use DateTimeZone;
use Throwable;

class ForecastValidator
{
    public const AREAS = ['prices', 'money', 'markets', 'weather', 'jobs', 'events'];

    private const REQUIRED = ['question', 'rule', 'deadline', 'probability', 'area', 'cites'];

    public function validate(mixed $raw, array $allowedArticleIds, DateTimeInterface $now): ?array
    {
        if (!is_array($raw) || array_diff(self::REQUIRED, array_keys($raw))) {
            return null;
        }

        $question = $this->text($raw['question'], 10, 300);
        $rule = $this->text($raw['rule'], 10, 1000);
        $action = $this->optionalText($raw['action'] ?? null, 200);
        if ($question === null || !str_ends_with($question, '?') || $rule === null
            || !in_array($raw['area'], self::AREAS, true)
            || $this->prohibited($question)
            || (is_string($raw['action'] ?? null) && $this->prohibited($raw['action']))) {
            return null;
        }

        $deadline = $this->deadline($raw['deadline'], $now);
        if ($deadline === null || !is_numeric($raw['probability']) || !is_array($raw['cites'])) {
            return null;
        }

        $allowed = array_fill_keys(array_map('strval', $allowedArticleIds), true);
        $cites = [];
        foreach ($raw['cites'] as $cite) {
            if (!is_scalar($cite)) {
                continue;
            }
            $id = (string) $cite;
            if (isset($allowed[$id]) && !in_array($id, $cites, true)) {
                $cites[] = $id;
            }
        }
        if (empty($cites)) {
            return null;
        }

        [$rangeLow, $rangeHigh] = $this->range($raw);

        return [
            'question' => $question,
            'rule' => $rule,
            'deadline' => $deadline,
            'probability' => round(max(0.05, min(0.95, (float) $raw['probability'])), 3),
            'area' => $raw['area'],
            'cites' => $cites,
            'range_low' => $rangeLow,
            'range_high' => $rangeHigh,
            'unit' => $this->optionalText($raw['unit'] ?? null, 20),
            'action' => $action,
        ];
    }

    private function deadline(mixed $value, DateTimeInterface $now): ?string
    {
        if (is_string($value) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $value)) {
            $value .= 'T23:59:59Z';
        }
        if (!is_string($value)
            || !preg_match('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/', $value)) {
            return null;
        }
        try {
            $deadline = new DateTimeImmutable($value);
        } catch (Throwable $e) {
            return null;
        }
        $errors = DateTimeImmutable::getLastErrors();
        if (is_array($errors) && ($errors['warning_count'] > 0 || $errors['error_count'] > 0)) {
            return null;
        }
        $start = DateTimeImmutable::createFromInterface($now);
        if ($deadline < $start->modify('+1 day') || $deadline > $start->modify('+30 days')) {
            return null;
        }

        return $deadline->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d\TH:i:s\Z');
    }

    private function range(array $raw): array
    {
        $low = $raw['range_low'] ?? null;
        $high = $raw['range_high'] ?? null;
        if (!is_numeric($low) || !is_numeric($high) || (float) $low > (float) $high) {
            return [null, null];
        }

        return [(float) $low, (float) $high];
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

    private function optionalText(mixed $value, int $max): ?string
    {
        if (!is_string($value)) {
            return null;
        }
        $value = trim($value);

        return $value !== '' && mb_strlen($value) <= $max ? $value : null;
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
