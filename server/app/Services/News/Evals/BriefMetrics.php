<?php

namespace App\Services\News\Evals;

/*
|--------------------------------------------------------------------------
| Brief Metrics
|--------------------------------------------------------------------------
|
| Turns per-story eval records into the numbers in docs/EVALS.md. Every
| function here is pure, so the metrics are unit-tested on their own.
|
| A record is:
|   id, sources (article count), expectDispute (bool), method
|   ('model' | 'fallback' | 'extractive'), ms, neurons,
|   brief, agreement, articleIds, rawCites (['seen', 'valid'] or null),
|   claims: [['kind' => 'brief'|'shared', 'judge' => label|null, 'lexical' => label]]
|
*/

class BriefMetrics
{
    public const LABELS = ['supported', 'partial', 'unsupported'];

    /**
     * Share of cites in the stored brief and agreement that name an article of the story.
     *
     * @param  array|null  $brief
     * @param  array|null  $agreement
     * @param  string[]  $articleIds
     * @return array{total: int, valid: int}
     */
    public static function citations(?array $brief, ?array $agreement, array $articleIds)
    {
        $allowed = array_flip(array_map('strval', $articleIds));
        $total = 0;
        $valid = 0;
        $count = function ($items) use (&$total, &$valid, $allowed) {
            foreach (is_array($items) ? $items : [] as $item) {
                foreach (is_array($item['cites'] ?? null) ? $item['cites'] : [] as $cite) {
                    $total++;
                    if ((is_string($cite) || is_int($cite)) && isset($allowed[(string) $cite])) {
                        $valid++;
                    }
                }
            }
        };
        $count($brief['sentences'] ?? null);
        $count($agreement['shared'] ?? null);
        $count($agreement['partial'] ?? null);
        foreach (is_array($agreement['disputed'] ?? null) ? $agreement['disputed'] : [] as $point) {
            $count($point['sides'] ?? null);
        }

        return ['total' => $total, 'valid' => $valid];
    }

    /**
     * Label counts and rates. A null label (judge failed) is counted as unjudged and left out of the rates.
     *
     * @param  array<int, string|null>  $labels
     * @return array{n: int, judged: int, supported: int, partial: int, unsupported: int, supportedRate: ?float, unsupportedRate: ?float}
     */
    public static function support(array $labels)
    {
        $counts = array_fill_keys(self::LABELS, 0);
        foreach ($labels as $label) {
            if (isset($counts[$label])) {
                $counts[$label]++;
            }
        }
        $judged = array_sum($counts);

        return [
            'n' => count($labels),
            'judged' => $judged,
            ...$counts,
            'supportedRate' => self::rate($counts['supported'], $judged),
            'unsupportedRate' => self::rate($counts['unsupported'], $judged),
        ];
    }

    /**
     * Nearest-rank percentile.
     *
     * @param  array<int, int|float>  $values
     * @param  float  $p  0..100
     * @return int|float|null
     */
    public static function percentile(array $values, float $p)
    {
        $values = array_values(array_filter($values, fn ($v) => is_int($v) || is_float($v)));
        if (empty($values)) {
            return null;
        }
        sort($values);
        $rank = max(1, (int) ceil($p / 100 * count($values)));

        return $values[min($rank, count($values)) - 1];
    }

    /**
     * Whether a story's agreement lists at least one disputed point.
     */
    public static function hasDispute(?array $agreement)
    {
        return !empty($agreement['disputed']);
    }

    /**
     * Summary of one run.
     *
     * @param  array  $records
     * @param  array  $controls  judge controls: each ['expect' => label, 'judge' => label|null, 'lexical' => label]
     * @return array
     */
    public static function summarize(array $records, array $controls = [])
    {
        $n = count($records);
        $methods = ['model' => 0, 'fallback' => 0, 'extractive' => 0];
        $cites = ['total' => 0, 'valid' => 0];
        $raw = ['seen' => 0, 'valid' => 0, 'briefs' => 0];
        $claims = ['brief' => ['judge' => [], 'lexical' => []], 'shared' => ['judge' => [], 'lexical' => []]];
        $agreeJudgeLexical = ['same' => 0, 'n' => 0];
        $ms = [];
        $neurons = [];
        $withShared = 0;
        $sharedItems = 0;
        $sharedMulti = 0;
        $modelBriefs = 0;
        $disputes = ['expected' => 0, 'captured' => 0, 'notExpected' => 0, 'falseAlarms' => 0, 'missed' => []];

        foreach ($records as $r) {
            $method = $r['method'] ?? 'extractive';
            $methods[$method] = ($methods[$method] ?? 0) + 1;
            $c = self::citations($r['brief'] ?? null, $r['agreement'] ?? null, $r['articleIds'] ?? []);
            $cites['total'] += $c['total'];
            $cites['valid'] += $c['valid'];
            if (is_array($r['rawCites'] ?? null)) {
                $raw['seen'] += (int) ($r['rawCites']['seen'] ?? 0);
                $raw['valid'] += (int) ($r['rawCites']['valid'] ?? 0);
                $raw['briefs']++;
            }
            if (isset($r['ms']) && is_numeric($r['ms'])) {
                $ms[] = (int) $r['ms'];
            }
            if (isset($r['neurons']) && is_numeric($r['neurons'])) {
                $neurons[] = (float) $r['neurons'];
            }
            foreach ($r['claims'] ?? [] as $claim) {
                $kind = $claim['kind'] === 'shared' ? 'shared' : 'brief';
                $claims[$kind]['judge'][] = $claim['judge'] ?? null;
                $claims[$kind]['lexical'][] = $claim['lexical'] ?? null;
                if (($claim['judge'] ?? null) !== null) {
                    $agreeJudgeLexical['n']++;
                    $agreeJudgeLexical['same'] += $claim['judge'] === ($claim['lexical'] ?? null) ? 1 : 0;
                }
            }
            if ($method !== 'extractive') {
                $modelBriefs++;
                $shared = $r['agreement']['shared'] ?? [];
                $withShared += empty($shared) ? 0 : 1;
                $sharedItems += count($shared);
                $sharedMulti += count(array_filter($shared, fn ($s) => count(array_unique($s['cites'] ?? [])) >= 2));
            }
            $has = self::hasDispute($r['agreement'] ?? null);
            if (!empty($r['expectDispute'])) {
                $disputes['expected']++;
                $disputes['captured'] += $has ? 1 : 0;
                if (!$has) {
                    $disputes['missed'][] = $r['id'] ?? null;
                }
            } else {
                $disputes['notExpected']++;
                $disputes['falseAlarms'] += $has ? 1 : 0;
            }
        }

        $controlSummary = null;
        if (!empty($controls)) {
            $right = ['judge' => 0, 'lexical' => 0, 'judged' => 0];
            foreach ($controls as $control) {
                if (($control['judge'] ?? null) !== null) {
                    $right['judged']++;
                    $right['judge'] += $control['judge'] === $control['expect'] ? 1 : 0;
                }
                $right['lexical'] += ($control['lexical'] ?? null) === $control['expect'] ? 1 : 0;
            }
            $controlSummary = [
                'n' => count($controls),
                'judgeAccuracy' => self::rate($right['judge'], $right['judged']),
                'lexicalAccuracy' => self::rate($right['lexical'], count($controls)),
            ];
        }

        return [
            'stories' => $n,
            'methods' => $methods,
            'methodShare' => array_map(fn ($v) => self::rate($v, $n), $methods),
            'citations' => [
                'stored' => [...$cites, 'validRate' => self::rate($cites['valid'], $cites['total'])],
                'raw' => $raw['briefs'] ? [...$raw, 'validRate' => self::rate($raw['valid'], $raw['seen'])] : null,
            ],
            'support' => [
                'brief' => ['judge' => self::support($claims['brief']['judge']), 'lexical' => self::support($claims['brief']['lexical'])],
                'shared' => ['judge' => self::support($claims['shared']['judge']), 'lexical' => self::support($claims['shared']['lexical'])],
                'judgeLexicalAgreement' => self::rate($agreeJudgeLexical['same'], $agreeJudgeLexical['n']),
            ],
            'agreement' => [
                'modelBriefs' => $modelBriefs,
                'withShared' => $withShared,
                'withSharedRate' => self::rate($withShared, $modelBriefs),
                'sharedPerBrief' => $modelBriefs ? round($sharedItems / $modelBriefs, 2) : null,
                'sharedMultiSourceRate' => self::rate($sharedMulti, $sharedItems),
            ],
            'disputes' => [
                ...$disputes,
                'captureRate' => self::rate($disputes['captured'], $disputes['expected']),
                'falseAlarmRate' => self::rate($disputes['falseAlarms'], $disputes['notExpected']),
            ],
            'latencyMs' => ['n' => count($ms), 'p50' => self::percentile($ms, 50), 'p95' => self::percentile($ms, 95)],
            'neurons' => [
                'n' => count($neurons),
                'perBrief' => count($neurons) ? round(array_sum($neurons) / count($neurons), 1) : null,
                'total' => round(array_sum($neurons), 1),
            ],
            'judgeControls' => $controlSummary,
        ];
    }

    private static function rate(int|float $part, int|float $whole)
    {
        return $whole > 0 ? round($part / $whole, 3) : null;
    }
}
