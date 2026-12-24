<?php

namespace Tests\Support;

use Carbon\CarbonImmutable;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;

/*
| Small synthetic responses in each source's real JSON shape. The numbers are
| test inputs only; nothing here is shown to readers.
*/

class SeriesFixtures
{
    public static function frankfurter(string $base, string $start, string $end, float $first, float $step): array
    {
        $rates = [];
        $date = CarbonImmutable::parse($start);
        $value = $first;
        while ($date->toDateString() <= $end) {
            if (!$date->isWeekend()) {
                $rates[$date->toDateString()] = ['PHP' => round($value, 3)];
                $value += $step;
            }
            $date = $date->addDay();
        }

        return ['amount' => 1.0, 'base' => $base, 'start_date' => $start, 'end_date' => $end, 'rates' => $rates];
    }

    public static function daily(string $start, string $end, float $temp, float $rain): array
    {
        $time = [];
        $temps = [];
        $rains = [];
        for ($date = CarbonImmutable::parse($start); $date->toDateString() <= $end; $date = $date->addDay()) {
            $time[] = $date->toDateString();
            $temps[] = $temp;
            $rains[] = $rain;
        }

        return ['timezone' => 'Asia/Manila', 'daily' => ['time' => $time, 'temperature_2m_max' => $temps, 'precipitation_sum' => $rains]];
    }

    /** Previous runs: every hour forecast $temp °C and $rainPerHour mm, at every horizon. */
    public static function previous(string $start, string $end, float $temp, float $rainPerHour): array
    {
        $hourly = ['time' => []];
        for ($date = CarbonImmutable::parse($start); $date->toDateString() <= $end; $date = $date->addDay()) {
            for ($hour = 0; $hour < 24; $hour++) {
                $hourly['time'][] = $date->toDateString() . sprintf('T%02d:00', $hour);
            }
        }
        $count = count($hourly['time']);
        for ($h = 1; $h <= 7; $h++) {
            // The afternoon peak is 1 °C above the rest, so the daily max is $temp + 1.
            $hourly["temperature_2m_previous_day{$h}"] = array_map(fn ($i) => $i % 24 === 14 ? $temp + 1 : $temp, range(0, $count - 1));
            $hourly["precipitation_previous_day{$h}"] = array_fill(0, $count, $rainPerHour);
        }

        return ['timezone' => 'Asia/Manila', 'hourly' => $hourly];
    }

    public static function worldBank(): array
    {
        $rows = [];
        foreach (range(2025, 2006) as $i => $year) {
            $rows[] = ['date' => (string) $year, 'value' => 3.0 + ($i % 3) * 0.5];
        }
        $rows[] = ['date' => '2026', 'value' => null];

        return [['page' => 1, 'pages' => 1, 'per_page' => 100, 'total' => count($rows)], $rows];
    }

    /**
     * Fake every source. $today is Manila's date. $fail lists hosts that answer 503.
     */
    public static function fake(string $today, array $fail = [], float $fxStep = 0.01): void
    {
        $yesterday = CarbonImmutable::parse($today)->subDay()->toDateString();
        Http::fake(function (Request $request) use ($today, $yesterday, $fail, $fxStep) {
            $host = parse_url($request->url(), PHP_URL_HOST);
            if (in_array($host, $fail, true)) {
                return Http::response('Service Unavailable', 503);
            }
            parse_str((string) parse_url($request->url(), PHP_URL_QUERY), $query);
            switch ($host) {
                case 'api.frankfurter.dev':
                    preg_match('#/v1/(\d{4}-\d{2}-\d{2})\.\.#', $request->url(), $m);
                    $first = $query['from'] === 'USD' ? 58.0 : 63.0;
                    $start = CarbonImmutable::parse($m[1]);
                    // The value on a date is the same whatever the start: count working days from a fixed origin.
                    $origin = CarbonImmutable::parse('2024-01-01');
                    $offset = 0;
                    for ($d = $origin; $d < $start; $d = $d->addDay()) {
                        $offset += $d->isWeekend() ? 0 : 1;
                    }
                    return Http::response(self::frankfurter($query['from'], $m[1], $yesterday, $first + $offset * $fxStep, $fxStep));
                case 'archive-api.open-meteo.com':
                    return Http::response(self::daily($query['start_date'], $query['end_date'], 32.0, 2.0));
                case 'api.open-meteo.com':
                    return Http::response(self::daily($today, CarbonImmutable::parse($today)->addDays(7)->toDateString(), 33.0, 1.0));
                case 'previous-runs-api.open-meteo.com':
                    return Http::response(self::previous(CarbonImmutable::parse($today)->subDays(31)->toDateString(), $yesterday, 31.5, 0.1));
                case 'api.worldbank.org':
                    return Http::response(self::worldBank());
            }

            return Http::response('Not found', 404);
        });
    }
}
