<?php

namespace App\Console\Commands;

use App\Services\News\AiClient;
use App\Services\News\BriefValidator;
use App\Services\News\Evals\BriefMetrics;
use App\Services\News\Evals\LexicalJudge;
use App\Services\News\ExtractiveBriefer;
use Illuminate\Console\Command;

/*
|--------------------------------------------------------------------------
| novum:eval
|--------------------------------------------------------------------------
|
| Scores briefs on the golden set (evals/golden.json) and writes the
| results to evals/results/latest.json. The method is in docs/EVALS.md.
|
|   --run=baseline   score the production briefs saved in the golden set
|   --run=generate   ask the brief endpoint again (--prompt=1|2), in eval
|                    mode so the live daily cap is not used
|
| Generated briefs and judge labels are cached in evals/results/, so a
| run can be re-scored without spending Workers AI neurons again.
|
*/

class NovumEval extends Command
{
    protected $signature = 'novum:eval
                            {--run=baseline : baseline (stored production briefs) or generate (call the endpoint)}
                            {--prompt=2 : prompt version for --run=generate}
                            {--judge=model : model (endpoint /judge, plus the lexical check), lexical or none}
                            {--label= : name of this run in the results file}
                            {--limit= : only the first N stories}
                            {--controls : also check the judge on planted supported and unsupported claims}
                            {--fresh : ignore cached briefs and labels}';

    protected $description = 'Score Novum briefs on the golden set: citations, support, agreement, disputes, latency and cost.';

    private array $judgeCache = [];
    private float $judgeNeurons = 0.0;
    private int $judgeCalls = 0;

    public function handle(AiClient $client, BriefValidator $validator, ExtractiveBriefer $extractive, LexicalJudge $lexical)
    {
        $dir = config('novum.eval_dir', base_path('evals'));
        $golden = json_decode((string) @file_get_contents($dir . '/golden.json'), true);
        if (!is_array($golden['stories'] ?? null)) {
            $this->error("No golden set at {$dir}/golden.json.");
            return self::FAILURE;
        }
        $stories = $golden['stories'];
        if ($this->option('limit')) {
            $stories = array_slice($stories, 0, max(1, (int) $this->option('limit')));
        }

        $run = $this->option('run');
        $prompt = (int) $this->option('prompt');
        $judgeMode = $this->option('judge');
        $label = $this->option('label') ?: ($run === 'generate' ? "prompt{$prompt}" : 'baseline');
        if (!in_array($run, ['baseline', 'generate'], true) || !in_array($judgeMode, ['model', 'lexical', 'none'], true)) {
            $this->error('Use --run=baseline|generate and --judge=model|lexical|none.');
            return self::FAILURE;
        }
        if (($run === 'generate' || $judgeMode === 'model') && !$client->enabled()) {
            $this->error('NOVUM_AI_URL and NOVUM_AI_SECRET must be set for this run.');
            return self::FAILURE;
        }

        $resultsDir = $dir . '/results';
        @mkdir($resultsDir, 0775, true);
        $briefCacheFile = "{$resultsDir}/briefs-prompt{$prompt}.json";
        $judgeCacheFile = "{$resultsDir}/judge-cache.json";
        $briefCache = $this->option('fresh') ? [] : $this->readJson($briefCacheFile);
        $this->judgeCache = $this->option('fresh') ? [] : $this->readJson($judgeCacheFile);

        $records = [];
        $genNeurons = 0.0;
        foreach ($stories as $i => $story) {
            $articles = $story['articles'];
            $ids = array_map(fn ($a) => (string) $a['id'], $articles);
            $byId = array_combine($ids, $articles);
            $record = [
                'id' => $story['id'],
                'title' => $story['title'],
                'sources' => count($articles),
                'expectDispute' => (bool) ($story['labels']['expectDispute'] ?? false),
                'articleIds' => $ids,
                'rawCites' => null,
                'ms' => null,
                'neurons' => null,
            ];

            if ($run === 'baseline') {
                $base = $story['baseline'] ?? [];
                $record['method'] = ($base['method'] ?? null) === 'model' ? 'model' : 'extractive';
                $record['brief'] = $base['brief'] ?? null;
                $record['agreement'] = $base['agreement'] ?? null;
            } else {
                $response = $briefCache[$story['id']] ?? null;
                if ($response === null) {
                    $t0 = microtime(true);
                    $response = $client->brief(
                        ['id' => $story['id'], 'title' => $story['title'], 'category' => $story['category']],
                        $articles,
                        ['eval' => true, 'prompt' => $prompt],
                    ) ?? ['error' => 'failed'];
                    $response['wallMs'] = (int) round((microtime(true) - $t0) * 1000);
                    $briefCache[$story['id']] = $response;
                    $this->writeJson($briefCacheFile, $briefCache);
                }
                $meta = $response['meta'] ?? [];
                $valid = isset($response['error']) ? null : $validator->validate($response, $ids);
                $record['ms'] = $response['wallMs'] ?? ($meta['ms'] ?? null);
                $record['neurons'] = $meta['usage']['neurons'] ?? null;
                $genNeurons += (float) ($record['neurons'] ?? 0);
                $raw = $meta['agreement'] ?? [];
                if (isset($raw['citesSeen'])) {
                    $record['rawCites'] = ['seen' => (int) $raw['citesSeen'], 'valid' => (int) ($raw['citesValid'] ?? 0)];
                }
                $record['cleaning'] = ['moved' => (int) ($raw['moved'] ?? 0), 'promoted' => (int) ($raw['promoted'] ?? 0)];
                if ($valid === null) {
                    $record['method'] = 'extractive';
                    $record['brief'] = $extractive->brief($articles);
                    $record['agreement'] = null;
                } else {
                    $record['method'] = str_contains((string) ($meta['model'] ?? ''), '70b') ? 'model' : 'fallback';
                    $record['brief'] = $valid['brief'];
                    $record['agreement'] = $valid['agreement'];
                }
            }

            $claims = [];
            foreach ($record['brief']['sentences'] ?? [] as $s) {
                $claims[] = ['kind' => 'brief', 'text' => $s['text'], 'cites' => array_map('strval', $s['cites'])];
            }
            foreach ($record['agreement']['shared'] ?? [] as $s) {
                $claims[] = ['kind' => 'shared', 'text' => $s['text'], 'cites' => array_map('strval', $s['cites'])];
            }
            // Extractive sentences are copied from the articles, so only the free lexical check runs on them.
            $record['claims'] = $this->judgeClaims($client, $lexical, $claims, $byId, $record['method'] === 'extractive' && $judgeMode === 'model' ? 'lexical' : $judgeMode);
            $records[] = $record;
            $this->line(sprintf('  %2d %-20s %-10s %d claims %s', $i + 1, $story['id'], $record['method'], count($claims),
                $record['ms'] ? "{$record['ms']} ms" : ''));
        }
        $this->writeJson($judgeCacheFile, $this->judgeCache);

        $controls = $this->option('controls') ? $this->controls($client, $lexical, $golden['stories'], $judgeMode) : [];
        $this->writeJson($judgeCacheFile, $this->judgeCache);

        $summary = BriefMetrics::summarize($records, $controls);
        $summary['modelOnly'] = BriefMetrics::summarize(array_values(array_filter($records, fn ($r) => $r['method'] !== 'extractive')));
        $summary['judge'] = $judgeMode === 'model' ? '@cf/meta/llama-3.1-8b-instruct-fast via /judge' : $judgeMode;
        $summary['neuronsSpent'] = ['generation' => round($genNeurons, 1), 'judge' => round($this->judgeNeurons, 1), 'judgeCalls' => $this->judgeCalls];

        $outFile = "{$resultsDir}/latest.json";
        $results = $this->readJson($outFile);
        $results['golden'] = $golden['name'] ?? 'golden';
        $results['updatedAt'] = now()->toIso8601ZuluString();
        $results['runs'][$label] = [
            'ranAt' => now()->toIso8601ZuluString(),
            'config' => ['run' => $run, 'prompt' => $run === 'generate' ? $prompt : 1, 'judge' => $judgeMode, 'stories' => count($records)],
            'summary' => $summary,
            'records' => array_map(fn ($r) => [
                'id' => $r['id'], 'title' => $r['title'], 'sources' => $r['sources'], 'method' => $r['method'],
                'expectDispute' => $r['expectDispute'], 'ms' => $r['ms'], 'neurons' => $r['neurons'], 'rawCites' => $r['rawCites'],
                'cleaning' => $r['cleaning'] ?? null,
                'shared' => count($r['agreement']['shared'] ?? []), 'disputed' => array_column($r['agreement']['disputed'] ?? [], 'text'),
                'claims' => array_map(fn ($c) => ['kind' => $c['kind'], 'text' => $c['text'], 'cites' => $c['cites'],
                    'judge' => $c['judge'], 'lexical' => $c['lexical']], $r['claims']),
            ], $records),
            'controls' => $controls,
        ];
        $this->writeJson($outFile, $results);

        $s = $summary;
        $this->info(sprintf('%s: %d stories, shared in %s of model briefs, disputes caught %s/%s, brief support %s (judge) %s (lexical), p50 %s ms, %s neurons.',
            $label, $s['stories'], $this->pct($s['agreement']['withSharedRate']), $s['disputes']['captured'], $s['disputes']['expected'],
            $this->pct($s['support']['brief']['judge']['supportedRate']), $this->pct($s['support']['brief']['lexical']['supportedRate']),
            $s['latencyMs']['p50'] ?? '-', round($genNeurons + $this->judgeNeurons)));

        return self::SUCCESS;
    }

    /**
     * Label each claim against only its cited articles, with the model judge (cached) and the lexical check.
     */
    private function judgeClaims(AiClient $client, LexicalJudge $lexical, array $claims, array $byId, string $mode)
    {
        $pending = [];
        foreach ($claims as $k => $claim) {
            $sources = array_values(array_filter(array_map(fn ($id) => $byId[$id] ?? null, $claim['cites'])));
            $claims[$k]['lexical'] = $lexical->judge($claim['text'], array_map(fn ($a) => $a['title'] . '. ' . ($a['description'] ?? ''), $sources))['label'];
            $claims[$k]['judge'] = null;
            if ($mode !== 'model' || empty($sources)) {
                continue;
            }
            $key = sha1($claim['text'] . '|' . implode(',', $claim['cites']));
            if (array_key_exists($key, $this->judgeCache) && $this->judgeCache[$key] !== null) {
                $claims[$k]['judge'] = $this->judgeCache[$key];
                continue;
            }
            $pending[$key] = ['id' => $key, 'text' => $claim['text'], 'sources' => array_map(fn ($a) => [
                'outlet' => $a['outlet'], 'title' => $a['title'], 'description' => $a['description'],
            ], $sources)];
        }
        foreach (array_chunk($pending, 16, true) as $batch) {
            $response = $client->judge(array_values($batch));
            $this->judgeCalls++;
            $this->judgeNeurons += (float) ($response['meta']['usage']['neurons'] ?? 0);
            foreach ($response['results'] ?? [] as $result) {
                if (isset($result['id'], $batch[$result['id']])) {
                    $this->judgeCache[$result['id']] = in_array($result['label'] ?? null, BriefMetrics::LABELS, true) ? $result['label'] : null;
                }
            }
        }
        foreach ($claims as $k => $claim) {
            if ($claims[$k]['judge'] === null && $mode === 'model') {
                $claims[$k]['judge'] = $this->judgeCache[sha1($claim['text'] . '|' . implode(',', $claim['cites']))] ?? null;
            }
        }

        return $claims;
    }

    /**
     * Planted claims with known answers: an article's own headline citing that article (supported), and a
     * headline from an unrelated story citing this story's articles (unsupported).
     */
    private function controls(AiClient $client, LexicalJudge $lexical, array $stories, string $mode)
    {
        $n = count($stories);
        $take = min(12, $n);
        $claims = [];
        $byId = [];
        for ($i = 0; $i < $take; $i++) {
            $story = $stories[$i];
            $first = $story['articles'][0];
            $last = $story['articles'][count($story['articles']) - 1];
            $other = $stories[($i + intdiv($n, 2)) % $n]['articles'][0];
            foreach ($story['articles'] as $a) {
                $byId[(string) $a['id']] = $a;
            }
            $claims[] = ['kind' => 'control', 'expect' => 'supported', 'text' => $last['title'], 'cites' => [(string) $last['id']]];
            $claims[] = ['kind' => 'control', 'expect' => 'unsupported', 'text' => $other['title'], 'cites' => [(string) $first['id']]];
        }
        $judged = $this->judgeClaims($client, $lexical, $claims, $byId, $mode);

        return array_map(fn ($c) => ['expect' => $c['expect'], 'text' => $c['text'], 'cites' => $c['cites'],
            'judge' => $c['judge'], 'lexical' => $c['lexical']], $judged);
    }

    private function readJson(string $file)
    {
        $data = is_file($file) ? json_decode((string) file_get_contents($file), true) : null;

        return is_array($data) ? $data : [];
    }

    private function writeJson(string $file, array $data)
    {
        file_put_contents($file, json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE) . "\n");
    }

    private function pct(?float $rate)
    {
        return $rate === null ? '-' : round($rate * 100) . '%';
    }
}
