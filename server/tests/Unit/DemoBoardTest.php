<?php

namespace Tests\Unit;

use App\Services\Board\DemoBoard;
use PHPUnit\Framework\TestCase;

class DemoBoardTest extends TestCase
{
    private function article(int $id, string $outlet, string $title, ?string $description): array
    {
        return ['id' => $id, 'outlet' => $outlet, 'title' => $title, 'description' => $description];
    }

    public function test_subjects_are_names_that_recur_across_articles(): void
    {
        $subjects = DemoBoard::subjects([
            $this->article(1, 'A', 'Fuel prices rise again', 'Shares of Petron Corp fell on Monday after the Department of Energy spoke.'),
            $this->article(2, 'B', 'Pump prices climb', 'Analysts said Petron Corp and Shell raised prices.'),
            $this->article(3, 'C', 'Oil Firms Raise Prices Again This Week', 'Retailers such as Shell said prices rise on Tuesday.'),
            $this->article(4, 'C', 'Only once', 'Officials in Davao said the market was calm.'),
        ]);

        $this->assertSame(['Petron Corp', 'Shell'], $subjects);
    }

    public function test_title_case_headlines_and_sentence_starts_are_not_names(): void
    {
        $subjects = DemoBoard::subjects([
            $this->article(1, 'A', 'Markets Slide As Investors Worry About Rates', 'Markets slid.'),
            $this->article(2, 'B', 'Markets Slide As Investors Worry About Rates', 'Markets slid again.'),
        ]);

        $this->assertSame([], $subjects);
    }

    public function test_a_shorter_name_inside_a_chosen_one_is_skipped(): void
    {
        $subjects = DemoBoard::subjects([
            $this->article(1, 'A', 'x', 'Reports say Ayala Land and Ayala grew.'),
            $this->article(2, 'B', 'y', 'Reports say Ayala Land expanded.'),
            $this->article(3, 'C', 'z', 'Reports say Ayala hired.'),
        ]);

        $this->assertSame(['Ayala Land'], $subjects);
    }

    public function test_the_quote_is_the_sentence_that_names_the_subject(): void
    {
        $this->assertSame(
            'Analysts said Petron Corp raised prices.',
            DemoBoard::quote('Petron Corp', 'Pump prices climb', 'Prices rose. Analysts said Petron Corp raised prices. Others waited.'),
        );
        $this->assertSame('Shell cuts jobs', DemoBoard::quote('shell', 'Shell cuts jobs', 'The company said it would cut jobs.'));
        $this->assertNull(DemoBoard::quote('Shell', 'Pump prices climb', 'Shellfish prices rose.'));
    }
}
