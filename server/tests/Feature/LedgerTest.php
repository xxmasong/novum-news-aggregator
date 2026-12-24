<?php

namespace Tests\Feature;

use App\Models\Forecast;
use App\Models\ForecastSource;
use App\Services\Forecasts\Ledger;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LedgerTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->travelTo('2026-12-25 09:00:00');
    }

    private function forecast(string $question): Forecast
    {
        return Forecast::create([
            'area' => 'prices',
            'question' => $question,
            'rule' => 'Resolve yes if the reported national average is higher.',
            'deadline_at' => '2027-01-03 12:00:00',
            'probability' => 0.8,
        ]);
    }

    public function test_identical_rows_give_the_same_hash_and_correct_count(): void
    {
        $first = $this->forecast('Will rice prices rise before the deadline?');
        $this->forecast('Will fuel prices rise before the deadline?');
        ForecastSource::create(['forecast_id' => $first->id, 'article_id' => 9]);
        ForecastSource::create(['forecast_id' => $first->id, 'article_id' => 3]);
        $ledger = new Ledger();

        $one = $ledger->fingerprintDay('2026-12-25');
        $two = $ledger->fingerprintDay('2026-12-25');

        $this->assertSame($one->sha256, $two->sha256);
        $this->assertSame(2, $two->row_count);
    }

    public function test_changing_a_question_changes_the_hash(): void
    {
        $forecast = $this->forecast('Will rice prices rise before the deadline?');
        $ledger = new Ledger();
        $before = $ledger->fingerprintDay('2026-12-25')->sha256;

        $forecast->update(['question' => 'Will rice prices fall before the deadline?']);
        $after = $ledger->fingerprintDay('2026-12-25')->sha256;

        $this->assertNotSame($before, $after);
    }
}
