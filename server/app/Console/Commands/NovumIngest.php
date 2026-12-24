<?php

namespace App\Console\Commands;

use App\Models\NewsFeedStatus;
use App\Services\News\BriefGenerator;
use App\Services\News\FeedIngestor;
use App\Services\News\StoryBuilder;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Cache;

class NovumIngest extends Command
{
    public const LAST_RUN = 'novum:ingested_at';

    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'novum:ingest
                            {--no-fetch : Regroup stored articles without reading the feeds}
                            {--no-briefs : Skip brief generation}
                            {--briefs= : Most model calls in this run}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Read the configured RSS/Atom feeds, group articles into stories and generate their briefs.';

    /**
     * Execute the console command.
     *
     * @return int
     */
    public function handle(FeedIngestor $ingestor, StoryBuilder $builder, BriefGenerator $briefs)
    {
        if (!$this->option('no-fetch')) {
            $feeds = collect(config('novum.feeds', []))->keyBy('url');
            $summary = $ingestor->ingest(function (string $url, int $stored, ?string $error) use ($feeds) {
                NewsFeedStatus::record($feeds->get($url, ['url' => $url]), $stored, $error);
                if ($error !== null) {
                    $this->warn("  {$url}: {$error}");
                } elseif ($this->output->isVerbose()) {
                    $this->line("  {$url}: {$stored} new");
                }
            });
            $this->info("Feeds: {$summary['feeds']} read, {$summary['failed']} failed, {$summary['stored']} new articles, {$summary['pruned']} pruned.");
        } else {
            $pruned = $ingestor->prune();
            $this->info("Feeds skipped, {$pruned} pruned.");
        }

        $stories = $builder->build();
        $this->info("Stories: {$stories['stories']} in total, {$stories['changed']} changed.");

        if (!$this->option('no-briefs')) {
            $limit = $this->option('briefs');
            $result = $briefs->generate($limit !== null ? max(0, (int) $limit) : null);
            $this->info("Briefs: {$result['model']} model, {$result['extractive']} extractive, {$result['failed']} without enough text.");
        }

        Cache::forever(self::LAST_RUN, now()->toIso8601ZuluString());

        return Command::SUCCESS;
    }
}
