<?php

namespace App\Services\Series;

/*
|--------------------------------------------------------------------------
| Series Catalog
|--------------------------------------------------------------------------
|
| Every number series Novum tracks, where it comes from and how it is
| forecast. Only free, keyless sources. Fuel prices and the stock exchange
| are left out on purpose: their public data is PDF-only or paid.
|
| method:   'provider' = show the source's own forecast (Open-Meteo),
|           'auto'     = Novum's damped trend or seasonal-naive, whichever
|                        had the smaller backtest error.
| metric:   'mape' (percent) or 'mae' (in the series unit) for the typical
|           error. MAE is used where values sit near zero (rain, inflation).
|
*/

class SeriesCatalog
{
    public const CITIES = [
        'manila' => ['name' => 'Manila', 'latitude' => 14.5995, 'longitude' => 120.9842],
        'cebu' => ['name' => 'Cebu', 'latitude' => 10.3157, 'longitude' => 123.8854],
        'davao' => ['name' => 'Davao', 'latitude' => 7.1907, 'longitude' => 125.4553],
    ];

    public const FRANKFURTER_URL = 'https://api.frankfurter.dev/v1';
    public const OPEN_METEO_ARCHIVE_URL = 'https://archive-api.open-meteo.com/v1/archive';
    public const OPEN_METEO_FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
    public const OPEN_METEO_PREVIOUS_URL = 'https://previous-runs-api.open-meteo.com/v1/forecast';
    public const WORLD_BANK_URL = 'https://api.worldbank.org/v2/country/PHL/indicator/FP.CPI.TOTL.ZG';

    public const TIMEZONE = 'Asia/Manila';

    public static function all(): array
    {
        $series = [
            'usd_php' => self::fx('USD', 'US dollar'),
            'eur_php' => self::fx('EUR', 'Euro'),
        ];

        foreach (self::CITIES as $city => $info) {
            $series["{$city}_temp_max"] = self::weather($city, $info['name'], 'temperature_2m_max', 'daily high temperature', '°C', 'mape');
            $series["{$city}_rain"] = self::weather($city, $info['name'], 'precipitation_sum', 'daily rainfall', 'mm', 'mae', 0.0);
        }

        $series['ph_inflation'] = [
            'name' => 'Philippine inflation (consumer prices, yearly)',
            'unit' => '%',
            'source_name' => 'World Bank (FP.CPI.TOTL.ZG)',
            'source_url' => 'https://data.worldbank.org/indicator/FP.CPI.TOTL.ZG?locations=PH',
            'frequency' => 'annual',
            'fetch' => ['type' => 'world_bank'],
            'method' => 'auto',
            'metric' => 'mae',
            'horizon' => 3,
            'backtest' => 10,
            'season' => 1,
            'min' => null,
        ];

        return $series;
    }

    public static function get(string $key): ?array
    {
        return self::all()[$key] ?? null;
    }

    private static function fx(string $base, string $label): array
    {
        return [
            'name' => "{$label} to Philippine peso",
            'unit' => 'PHP',
            'source_name' => 'Frankfurter (European Central Bank reference rates)',
            'source_url' => 'https://frankfurter.dev/',
            'frequency' => 'daily',
            'fetch' => ['type' => 'frankfurter', 'base' => $base],
            'method' => 'auto',
            'metric' => 'mape',
            'horizon' => 10,
            'backtest' => 30,
            // ECB rates exist on working days only, so a "season" is a working week.
            'season' => 5,
            'min' => null,
        ];
    }

    private static function weather(string $city, string $cityName, string $variable, string $label, string $unit, string $metric, ?float $min = null): array
    {
        return [
            'name' => "{$cityName}: {$label}",
            'unit' => $unit,
            'source_name' => 'Open-Meteo',
            'source_url' => 'https://open-meteo.com/',
            'frequency' => 'daily',
            'fetch' => ['type' => 'open_meteo', 'city' => $city, 'variable' => $variable],
            'method' => 'provider',
            'metric' => $metric,
            'horizon' => 7,
            'backtest' => 30,
            'season' => 7,
            'min' => $min,
        ];
    }
}
