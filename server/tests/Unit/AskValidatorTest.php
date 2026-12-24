<?php

namespace Tests\Unit;

use App\Services\News\AskValidator;
use PHPUnit\Framework\TestCase;

class AskValidatorTest extends TestCase
{
    private const IDS = ['11', '12', '13'];

    private function check(array $sentences, array $followups = []): array
    {
        return (new AskValidator())->validate(['answer' => ['sentences' => $sentences], 'followups' => $followups, 'meta' => ['model' => 'm']], self::IDS);
    }

    public function test_valid_sentences_are_kept_with_their_cites(): void
    {
        $r = $this->check([['text' => 'Talks resumed in Oman.', 'cites' => ['11', 12]]], ['Who attended?']);
        $this->assertSame(AskValidator::OK, $r['status']);
        $this->assertSame([['text' => 'Talks resumed in Oman.', 'cites' => ['11', '12']]], $r['sentences']);
        $this->assertSame(['Who attended?'], $r['followups']);
        $this->assertSame('m', $r['model']);
    }

    public function test_unknown_or_loose_cites_are_dropped_strictly(): void
    {
        $r = $this->check([
            ['text' => 'Kept with one cite.', 'cites' => ['99', '>11', 'id:12', '13', '13']],
            ['text' => 'Dropped: no valid cite.', 'cites' => ['99', '1']],
            ['text' => 'Dropped: no cites.', 'cites' => []],
        ]);
        $this->assertSame([['text' => 'Kept with one cite.', 'cites' => ['13']]], $r['sentences']);
    }

    public function test_text_with_inline_citations_or_markup_is_dropped(): void
    {
        $r = $this->check([
            ['text' => 'Talks resumed cites:[11]', 'cites' => ['11']],
            ['text' => 'Talks resumed [11].', 'cites' => ['11']],
            ['text' => '<b>Talks</b>', 'cites' => ['11']],
        ]);
        $this->assertSame(AskValidator::INVALID, $r['status']);
        $this->assertSame([], $r['sentences']);
    }

    public function test_an_empty_answer_is_a_refusal(): void
    {
        $r = $this->check([], ['Ignored?']);
        $this->assertSame(AskValidator::REFUSED, $r['status']);
    }

    public function test_malformed_responses_are_invalid(): void
    {
        $v = new AskValidator();
        foreach ([null, 'text', [], ['answer' => 'x'], ['answer' => ['sentences' => 'x']]] as $raw) {
            $this->assertSame(AskValidator::INVALID, $v->validate($raw, self::IDS)['status']);
        }
    }

    public function test_followups_are_trimmed_deduplicated_and_capped(): void
    {
        $r = $this->check([['text' => 'A fact.', 'cites' => ['11']]], ['  Who met?  ', 'who met?', 'x', 5, 'Q two?', 'Q three?', 'Q four?', 'Q five?']);
        $this->assertSame(['Who met?', 'Q two?', 'Q three?', 'Q four?'], $r['followups']);
    }
}
