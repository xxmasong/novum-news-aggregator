<?php

namespace Tests\Unit;

use App\Services\News\AffectedValidator;
use PHPUnit\Framework\TestCase;

class AffectedValidatorTest extends TestCase
{
    private const IDS = ['11', '12'];

    private function validate(array $changes = []): ?array
    {
        return (new AffectedValidator())->validate(array_replace([
            'level' => 'high',
            'summary' => 'Shipping delays are disrupting deliveries.',
            'steps' => [['text' => 'Port closures delay deliveries.', 'cites' => ['11']]],
            'watch' => 'Watch for ports to reopen.',
        ], $changes), self::IDS);
    }

    public function test_a_valid_result_is_kept(): void
    {
        $result = $this->validate();

        $this->assertSame('high', $result['level']);
        $this->assertSame('Shipping delays are disrupting deliveries.', $result['summary']);
        $this->assertSame([['text' => 'Port closures delay deliveries.', 'cites' => ['11']]], $result['steps']);
    }

    public function test_an_unknown_level_is_rejected(): void
    {
        $this->assertNull($this->validate(['level' => 'severe']));
    }

    public function test_cites_are_filtered_and_deduplicated(): void
    {
        $result = $this->validate(['steps' => [
            ['text' => 'Port closures delay deliveries.', 'cites' => ['99', 11, '11', '12']],
        ]]);

        $this->assertSame(['11', '12'], $result['steps'][0]['cites']);
    }

    public function test_a_step_without_allowed_cites_is_dropped(): void
    {
        $result = $this->validate([
            'level' => 'none',
            'steps' => [['text' => 'This has no supported citation.', 'cites' => ['99']]],
        ]);

        $this->assertSame([], $result['steps']);
    }

    public function test_high_without_steps_becomes_unclear(): void
    {
        $result = $this->validate(['steps' => []]);

        $this->assertSame('unclear', $result['level']);
    }

    public function test_an_empty_summary_is_rejected(): void
    {
        $this->assertNull($this->validate(['summary' => '   ']));
    }

    public function test_a_buy_phrase_is_rejected(): void
    {
        $this->assertNull($this->validate(['summary' => 'Readers should buy shares now.']));
    }

    public function test_watch_defaults_to_an_empty_string(): void
    {
        $raw = [
            'level' => 'none',
            'summary' => 'The stories show no link.',
            'steps' => [],
        ];

        $result = (new AffectedValidator())->validate($raw, self::IDS);

        $this->assertSame('', $result['watch']);
    }
}
