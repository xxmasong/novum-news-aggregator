<?php

namespace App\Http\Controllers\News;

use App\Http\Controllers\Controller;
use App\Models\Forecast;
use App\Models\LedgerDay;
use App\Services\Forecasts\ForecastValidator;
use App\Services\Forecasts\Ledger;
use App\Traits\Responser;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\Response;

class ForecastController extends Controller
{
    use Responser;

    public const FORECASTS = 'forecasts';
    public const RECORD = 'record';
    public const SHOW = 'show';
    public const DISCLAIMER = 'Forecasts are estimates, not financial advice. Novum does not recommend buying or selling anything.';

    public function index(Request $request)
    {
        $filters = $request->validate([
            'area' => ['sometimes', 'string', Rule::in(ForecastValidator::AREAS)],
            'status' => ['sometimes', 'string', Rule::in(['open', 'yes', 'no', 'unresolvable'])],
        ]);
        $query = Forecast::with('sources.article')->orderByDesc('created_at')->orderByDesc('id');
        if (isset($filters['area'])) {
            $query->where('area', $filters['area']);
        }
        if (isset($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        return $this->respond('', ['data' => [
            'forecasts' => $query->limit(50)->get()->map(fn (Forecast $forecast) => $this->forecast($forecast))->all(),
            'disclaimer' => self::DISCLAIMER,
        ]], [], Response::HTTP_OK);
    }

    public function show($id)
    {
        $forecast = Forecast::with('sources.article')->findOrFail($id);
        $data = $this->forecast($forecast);
        $data['supersedes_id'] = $forecast->supersedes_id;
        $data['superseded_by'] = Forecast::where('supersedes_id', $forecast->id)->orderBy('id')->value('id');

        return $this->respond('', ['data' => [
            'forecast' => $data,
            'disclaimer' => self::DISCLAIMER,
        ]], [], Response::HTTP_OK);
    }

    public function record(Ledger $ledger)
    {
        $resolved = Forecast::with('sources.article')
            ->whereIn('status', ['yes', 'no'])
            ->orderByDesc('resolved_at')
            ->limit(20)
            ->get()
            ->map(fn (Forecast $forecast) => $this->forecast($forecast))
            ->all();

        return $this->respond('', ['data' => [
            'summary' => $ledger->scoreSummary(),
            'ledger_days' => LedgerDay::orderByDesc('day')->limit(30)->get()->toArray(),
            'forecasts' => $resolved,
            'disclaimer' => self::DISCLAIMER,
        ]], [], Response::HTTP_OK);
    }

    private function forecast(Forecast $forecast): array
    {
        return [
            'id' => $forecast->id,
            'area' => $forecast->area,
            'question' => $forecast->question,
            'rule' => $forecast->rule,
            'deadline_at' => $forecast->deadline_at->utc()->toIso8601ZuluString(),
            'probability' => $forecast->probability,
            'range_low' => $forecast->range_low,
            'range_high' => $forecast->range_high,
            'unit' => $forecast->unit,
            'action' => $forecast->action,
            'story_id' => $forecast->story_id,
            'status' => $forecast->status,
            'resolved_at' => $forecast->resolved_at?->utc()->toIso8601ZuluString(),
            'resolution_note' => $forecast->resolution_note,
            'resolution_article_id' => $forecast->resolution_article_id,
            'sources' => $forecast->sources->filter(fn ($source) => $source->article !== null)->map(fn ($source) => [
                'id' => $source->article_id,
                'title' => $source->article->title,
                'source_id' => $source->article->outlet,
                'link' => $source->article->link,
            ])->values()->all(),
        ];
    }
}
