<?php

namespace App\Http\Controllers\News;

use App\Http\Controllers\Controller;
use App\Models\Series;
use App\Services\Series\SeriesCatalog;
use App\Services\Series\SeriesReport;
use App\Traits\Responser;
use Symfony\Component\HttpFoundation\Response;

class SeriesController extends Controller
{
    use Responser;

    public const SERIES = 'series';
    public const SHOW = 'show';
    public const DISCLAIMER = 'Estimates, not financial advice. Novum does not recommend buying or selling anything.';
    public const LIMITS = 'Fuel prices and the stock exchange are not included: their public data is PDF-only or paid.';

    public function __construct(private SeriesReport $report)
    {
    }

    public function index()
    {
        $stored = Series::whereIn('key', array_keys(SeriesCatalog::all()))->get()->keyBy('key');
        $series = [];
        foreach (SeriesCatalog::all() as $key => $definition) {
            $series[] = $this->report->summary($key, $definition, $stored->get($key));
        }

        return $this->respond('', ['data' => [
            'series' => $series,
            'disclaimer' => self::DISCLAIMER,
            'limits' => self::LIMITS,
        ]], [], Response::HTTP_OK);
    }

    public function show($key)
    {
        $definition = is_string($key) ? SeriesCatalog::get($key) : null;
        abort_if($definition === null, Response::HTTP_NOT_FOUND);

        return $this->respond('', ['data' => $this->report->detail($key, $definition, Series::where('key', $key)->first()) + [
            'disclaimer' => self::DISCLAIMER,
        ]], [], Response::HTTP_OK);
    }
}
