<?php

namespace Tests\Unit;

use App\Services\Forecasts\ForecastValidator;
use DateTimeImmutable;
use Tests\TestCase;

class ForecastValidatorTest extends TestCase
{
    private ForecastValidator $validator;

    private DateTimeImmutable $now;

    protected function setUp(): void
    {
        parent::setUp();
        $this->validator = new ForecastValidator();
        $this->now = new DateTimeImmutable('2026-12-24T12:00:00+00:00');
    }

    private function valid(array $changes = []): array
    {
        return array_replace([
            'question' => 'Will rice prices rise before the deadline?',
            'rule' => 'Resolve yes if the reported national average is higher.',
            'deadline' => '2027-01-03T12:00:00+00:00',
            'probability' => 0.6432,
            'area' => 'prices',
            'cites' => ['11', 12],
            'range_low' => 50,
            'range_high' => 60,
            'unit' => 'PHP/kg',
            'action' => 'Review the weekly household budget.',
        ], $changes);
    }

    public function test_it_normalizes_a_valid_forecast(): void
    {
        $result = $this->validator->validate($this->valid(), ['11', '12'], $this->now);

        $this->assertSame('2027-01-03T12:00:00Z', $result['deadline']);
        $this->assertSame(0.643, $result['probability']);
        $this->assertSame(['11', '12'], $result['cites']);
        $this->assertSame(50.0, $result['range_low']);
    }

    public function test_a_date_only_deadline_means_the_end_of_that_day(): void
    {
        $result = $this->validator->validate($this->valid(['deadline' => '2027-01-03']), ['11', '12'], $this->now);

        $this->assertSame('2027-01-03T23:59:59Z', $result['deadline']);
    }

    public function test_it_rejects_a_missing_required_key(): void
    {
        $raw = $this->valid();
        unset($raw['rule']);

        $this->assertNull($this->validator->validate($raw, ['11'], $this->now));
    }

    public function test_it_rejects_an_unknown_area(): void
    {
        $this->assertNull($this->validator->validate($this->valid(['area' => 'tech']), ['11'], $this->now));
    }

    public function test_it_accepts_the_events_area(): void
    {
        $result = $this->validator->validate($this->valid(['area' => 'events']), ['11'], $this->now);

        $this->assertSame('events', $result['area']);
    }

    public function test_it_rejects_a_deadline_less_than_one_day_away(): void
    {
        $raw = $this->valid(['deadline' => '2026-12-25T11:59:59Z']);

        $this->assertNull($this->validator->validate($raw, ['11'], $this->now));
    }

    public function test_it_rejects_a_deadline_more_than_thirty_days_away(): void
    {
        $raw = $this->valid(['deadline' => '2027-01-23T12:00:01Z']);

        $this->assertNull($this->validator->validate($raw, ['11'], $this->now));
    }

    public function test_it_clamps_probability_to_the_lower_bound(): void
    {
        $result = $this->validator->validate($this->valid(['probability' => -4]), ['11'], $this->now);

        $this->assertSame(0.05, $result['probability']);
    }

    public function test_it_clamps_probability_to_the_upper_bound(): void
    {
        $result = $this->validator->validate($this->valid(['probability' => 4]), ['11'], $this->now);

        $this->assertSame(0.95, $result['probability']);
    }

    public function test_it_filters_and_deduplicates_cites_in_input_order(): void
    {
        $raw = $this->valid(['cites' => ['12', '99', 11, '12']]);
        $result = $this->validator->validate($raw, ['11', '12'], $this->now);

        $this->assertSame(['12', '11'], $result['cites']);
        $this->assertNull($this->validator->validate($this->valid(['cites' => ['99']]), ['11', '12'], $this->now));
    }

    public function test_it_drops_an_invalid_range_pair(): void
    {
        $result = $this->validator->validate($this->valid(['range_low' => 61, 'range_high' => 60]), ['11'], $this->now);

        $this->assertNull($result['range_low']);
        $this->assertNull($result['range_high']);
    }

    public function test_it_rejects_prohibited_wording(): void
    {
        $raw = $this->valid(['action' => 'Buy rice before the weekend.']);

        $this->assertNull($this->validator->validate($raw, ['11'], $this->now));
    }

    public function test_it_rejects_a_question_without_a_question_mark(): void
    {
        $raw = $this->valid(['question' => 'Rice prices will rise before the deadline.']);

        $this->assertNull($this->validator->validate($raw, ['11'], $this->now));
    }
}
