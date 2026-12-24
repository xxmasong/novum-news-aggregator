<?php

namespace Tests\Unit;

use App\Services\News\Evals\BriefMetrics;
use App\Services\News\Evals\LexicalJudge;
use PHPUnit\Framework\TestCase;

class BriefMetricsTest extends TestCase
{
    public function test_citations_count_ids_of_the_story_only(): void
    {
        $result = BriefMetrics::citations(
            ['sentences' => [['text' => 'A.', 'cites' => ['1', '2']], ['text' => 'B.', 'cites' => ['9']]]],
            ['shared' => [['text' => 'C.', 'cites' => ['1', '2']]], 'partial' => [], 'disputed' => [
                ['text' => 'D', 'sides' => [['text' => 'x', 'cites' => ['1']], ['text' => 'y', 'cites' => [['bad']]]]],
            ]],
            ['1', '2'],
        );

        $this->assertSame(['total' => 7, 'valid' => 5], $result);
    }

    public function test_support_leaves_unjudged_claims_out_of_the_rates(): void
    {
        $result = BriefMetrics::support(['supported', 'supported', 'partial', 'unsupported', null]);

        $this->assertSame(5, $result['n']);
        $this->assertSame(4, $result['judged']);
        $this->assertSame(0.5, $result['supportedRate']);
        $this->assertSame(0.25, $result['unsupportedRate']);
        $this->assertNull(BriefMetrics::support([])['supportedRate']);
    }

    public function test_percentile_uses_nearest_rank(): void
    {
        $values = [100, 300, 200, 500, 400, 600, 700, 800, 900, 1000];

        $this->assertSame(500, BriefMetrics::percentile($values, 50));
        $this->assertSame(1000, BriefMetrics::percentile($values, 95));
        $this->assertSame(100, BriefMetrics::percentile($values, 1));
        $this->assertNull(BriefMetrics::percentile([], 50));
    }

    public function test_summary_counts_methods_shared_disputes_and_cost(): void
    {
        $records = [
            [
                'id' => 'a', 'method' => 'model', 'expectDispute' => true, 'ms' => 1000, 'neurons' => 100.0,
                'articleIds' => ['1', '2'], 'rawCites' => ['seen' => 10, 'valid' => 9],
                'brief' => ['sentences' => [['text' => 'x', 'cites' => ['1']]]],
                'agreement' => ['shared' => [['text' => 's', 'cites' => ['1', '2']]], 'partial' => [], 'disputed' => [['text' => 'n', 'sides' => []]]],
                'claims' => [['kind' => 'brief', 'judge' => 'supported', 'lexical' => 'supported'], ['kind' => 'shared', 'judge' => 'partial', 'lexical' => 'supported']],
            ],
            [
                'id' => 'b', 'method' => 'fallback', 'expectDispute' => true, 'ms' => 3000, 'neurons' => 20.0,
                'articleIds' => ['3', '4'], 'rawCites' => null,
                'brief' => ['sentences' => [['text' => 'y', 'cites' => ['3']]]],
                'agreement' => ['shared' => [], 'partial' => [], 'disputed' => []],
                'claims' => [['kind' => 'brief', 'judge' => 'unsupported', 'lexical' => 'unsupported']],
            ],
            [
                'id' => 'c', 'method' => 'extractive', 'expectDispute' => false,
                'articleIds' => ['5'], 'brief' => ['sentences' => [['text' => 'z', 'cites' => ['5']]]], 'agreement' => null,
                'claims' => [['kind' => 'brief', 'judge' => null, 'lexical' => 'supported']],
            ],
        ];
        $controls = [
            ['expect' => 'supported', 'judge' => 'supported', 'lexical' => 'supported'],
            ['expect' => 'unsupported', 'judge' => 'partial', 'lexical' => 'unsupported'],
        ];

        $s = BriefMetrics::summarize($records, $controls);

        $this->assertSame(['model' => 1, 'fallback' => 1, 'extractive' => 1], $s['methods']);
        $this->assertSame(1.0, $s['citations']['stored']['validRate']);
        $this->assertSame(0.9, $s['citations']['raw']['validRate']);
        $this->assertSame(2, $s['agreement']['modelBriefs']);
        $this->assertSame(0.5, $s['agreement']['withSharedRate']);
        $this->assertSame(1.0, $s['agreement']['sharedMultiSourceRate']);
        $this->assertSame(1, $s['disputes']['captured']);
        $this->assertSame(['b'], $s['disputes']['missed']);
        $this->assertSame(0.5, $s['disputes']['captureRate']);
        $this->assertSame(0.0, $s['disputes']['falseAlarmRate']);
        $this->assertSame(0.5, $s['support']['brief']['judge']['supportedRate']);
        $this->assertSame(2, $s['support']['brief']['judge']['judged']);
        $this->assertSame(0.667, $s['support']['judgeLexicalAgreement']);
        $this->assertSame(['n' => 2, 'p50' => 1000, 'p95' => 3000], $s['latencyMs']);
        $this->assertSame(60.0, $s['neurons']['perBrief']);
        $this->assertSame(0.5, $s['judgeControls']['judgeAccuracy']);
        $this->assertSame(1.0, $s['judgeControls']['lexicalAccuracy']);
    }

    public function test_lexical_judge_labels_by_word_and_number_overlap(): void
    {
        $judge = new LexicalJudge();
        $source = ['Russian strikes kill at least 14 in Ukraine. Those killed include a mother and her two daughters in Zaporizhzhia.'];

        $this->assertSame('supported', $judge->judge('Russian strikes killed at least 14 people in Ukraine.', $source)['label']);
        $this->assertSame('partial', $judge->judge('Russian strikes killed at least 19 people in Ukraine.', $source)['label']);
        $this->assertSame(['19'], $judge->judge('Russian strikes killed at least 19 people in Ukraine.', $source)['missingNumbers']);
        $this->assertSame('unsupported', $judge->judge('The central bank raised interest rates by half a point.', $source)['label']);
        $this->assertSame('supported', $judge->judge('Two daughters were killed in Zaporizhzhia.', $source)['label']);
    }
}
