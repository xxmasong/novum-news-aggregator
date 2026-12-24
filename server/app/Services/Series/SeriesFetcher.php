<?php

namespace App\Services\Series;

use Illuminate\Support\Facades\Http;
use RuntimeException;

/*
|--------------------------------------------------------------------------
| Series Fetcher
|--------------------------------------------------------------------------
|
| Reads the free, keyless sources and returns plain [date => value] maps.
| Anything malformed or missing is skipped, never guessed. A failed request
| throws, so the caller can log it and keep the other series going.
|
*/

class SeriesFetcher
{
    public const WEATHER_VARIABLES = ['temperature_2m_max', 'precipitation_sum'];

    // Hourly variable in the previous-runs API => how to turn 24 hours into the daily value.
    private const PREVIOUS_RUNS = [
        'temperature_2m_max' => ['hourly' => 'temperature_2m', 'aggregate' => 'max'],
        'precipitation_sum' => ['hourly' => 'precipitation', 'aggregate' => 'sum'],
    ];

    public const PROVIDER_HORIZONS = 7;

    /**
     * Daily ECB reference rate of one currency in pesos, from $start to today.
     *
     * @return array<string, float>
     */
    public function frankfurter(string $base, string $start): array
    {
        $json = $this->get(SeriesCatalog::FRANKFURTER_URL . '/' . $start . '..', ['from' => $base, 'to' => 'PHP']);
        if (!isset($json['rates']) || !is_array($json['rates'])) {
            throw new RuntimeException('Frankfurter: no rates in the response');
        }

        $out = [];
        foreach ($json['rates'] as $date => $rates) {
            $value = $rates['PHP'] ?? null;
            if ($this->isDate($date) && $this->isNumber($value) && $value > 0) {
                $out[$date] = (float) $value;
            }
        }
        ksort($out);

        return $out;
    }

    /**
     * Observed daily weather for one city (Open-Meteo historical weather).
     *
     * @return array<string, array<string, float>> variable => [date => value]
     */
    public function openMeteoArchive(string $city, string $start, string $end): array
    {
        $json = $this->get(SeriesCatalog::OPEN_METEO_ARCHIVE_URL, $this->cityQuery($city) + [
            'start_date' => $start,
            'end_date' => $end,
            'daily' => implode(',', self::WEATHER_VARIABLES),
        ]);

        return $this->daily($json, 'Open-Meteo archive');
    }

    /**
     * Open-Meteo's own forecast for today and the next 7 days.
     *
     * @return array<string, array<string, float>> variable => [date => value]
     */
    public function openMeteoForecast(string $city): array
    {
        $json = $this->get(SeriesCatalog::OPEN_METEO_FORECAST_URL, $this->cityQuery($city) + [
            'daily' => implode(',', self::WEATHER_VARIABLES),
            'forecast_days' => self::PROVIDER_HORIZONS + 1,
        ]);

        return $this->daily($json, 'Open-Meteo forecast');
    }

    /**
     * What Open-Meteo forecast 1..7 days ahead for each of the last $days days,
     * rebuilt from its previous-runs archive (hourly values, aggregated per day).
     * Used to score Open-Meteo's own forecasts against what then happened.
     *
     * @return array<string, array<int, array<string, float>>> variable => horizon => [date => value]
     */
    public function openMeteoPreviousRuns(string $city, int $days = 31): array
    {
        $hourly = [];
        foreach (self::PREVIOUS_RUNS as $spec) {
            for ($h = 1; $h <= self::PROVIDER_HORIZONS; $h++) {
                $hourly[] = "{$spec['hourly']}_previous_day{$h}";
            }
        }
        $json = $this->get(SeriesCatalog::OPEN_METEO_PREVIOUS_URL, $this->cityQuery($city) + [
            'hourly' => implode(',', $hourly),
            'past_days' => $days,
            'forecast_days' => 0,
        ]);
        $times = $json['hourly']['time'] ?? null;
        if (!is_array($times)) {
            throw new RuntimeException('Open-Meteo previous runs: no hourly data in the response');
        }

        $out = [];
        foreach (self::PREVIOUS_RUNS as $variable => $spec) {
            for ($h = 1; $h <= self::PROVIDER_HORIZONS; $h++) {
                $values = $json['hourly']["{$spec['hourly']}_previous_day{$h}"] ?? [];
                $byDay = [];
                foreach ($times as $i => $time) {
                    $value = $values[$i] ?? null;
                    if (!is_string($time) || !$this->isNumber($value)) {
                        continue;
                    }
                    $byDay[substr($time, 0, 10)][] = (float) $value;
                }
                foreach ($byDay as $date => $list) {
                    // A day counts only when all 24 hours were forecast.
                    if (count($list) === 24 && $this->isDate($date)) {
                        $out[$variable][$h][$date] = round($spec['aggregate'] === 'max' ? max($list) : array_sum($list), 2);
                    }
                }
            }
        }

        return $out;
    }

    /**
     * Yearly consumer price inflation for the Philippines.
     *
     * @return array<string, float> 'YYYY-01-01' => percent
     */
    public function worldBank(): array
    {
        $json = $this->get(SeriesCatalog::WORLD_BANK_URL, ['format' => 'json', 'per_page' => 100]);
        if (!isset($json[1]) || !is_array($json[1])) {
            throw new RuntimeException('World Bank: no observations in the response');
        }

        $out = [];
        foreach ($json[1] as $row) {
            $year = $row['date'] ?? null;
            $value = $row['value'] ?? null;
            if (is_string($year) && preg_match('/^\d{4}$/', $year) && $this->isNumber($value)) {
                $out["{$year}-01-01"] = (float) $value;
            }
        }
        ksort($out);

        return $out;
    }

    private function cityQuery(string $city): array
    {
        $info = SeriesCatalog::CITIES[$city] ?? null;
        if ($info === null) {
            throw new RuntimeException("Unknown city {$city}");
        }

        return [
            'latitude' => $info['latitude'],
            'longitude' => $info['longitude'],
            'timezone' => SeriesCatalog::TIMEZONE,
        ];
    }

    private function daily(array $json, string $label): array
    {
        $times = $json['daily']['time'] ?? null;
        if (!is_array($times)) {
            throw new RuntimeException("{$label}: no daily data in the response");
        }

        $out = array_fill_keys(self::WEATHER_VARIABLES, []);
        foreach (self::WEATHER_VARIABLES as $variable) {
            $values = $json['daily'][$variable] ?? [];
            foreach ($times as $i => $date) {
                $value = $values[$i] ?? null;
                if ($this->isDate($date) && $this->isNumber($value)) {
                    $out[$variable][$date] = (float) $value;
                }
            }
        }

        return $out;
    }

    private function get(string $url, array $query): array
    {
        $response = Http::withUserAgent(config('novum.user_agent'))
            ->acceptJson()
            ->timeout(30)
            ->connectTimeout(10)
            ->get($url, $query);

        if (!$response->successful()) {
            throw new RuntimeException("HTTP {$response->status()} from {$url}");
        }
        $json = $response->json();
        if (!is_array($json)) {
            throw new RuntimeException("Not JSON from {$url}");
        }
        if (($json['error'] ?? false) === true) {
            throw new RuntimeException('Source error: ' . ($json['reason'] ?? 'unknown'));
        }

        return $json;
    }

    private function isNumber(mixed $value): bool
    {
        return (is_int($value) || is_float($value)) && is_finite((float) $value);
    }

    private function isDate(mixed $value): bool
    {
        return is_string($value) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $value) === 1;
    }
}
