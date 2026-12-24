<?php

namespace App\Services\News;

use App\Models\NewsStory;

/*
|--------------------------------------------------------------------------
| Brief Generator
|--------------------------------------------------------------------------
|
| Fills in briefs for stories covered by enough outlets. A brief is cached
| on the story with the fingerprint of the articles it was made from, and
| is made again only when those articles change. Model calls are capped
| per run; every other story gets an extractive brief.
|
*/

class BriefGenerator
{
    public function __construct(
        private AiClient $client,
        private BriefValidator $validator,
        private ExtractiveBriefer $extractive,
    ) {
    }

    /**
     * Generate missing or outdated briefs.
     *
     * @param  int|null  $limit  most model calls in this run
     * @return array{model: int, extractive: int, failed: int}
     */
    public function generate(?int $limit = null)
    {
        $limit = $limit ?? (int) config('novum.brief_max_per_run', 15);
        $summary = ['model' => 0, 'extractive' => 0, 'failed' => 0];
        $calls = 0;
        $useModel = $this->client->enabled();

        $stories = NewsStory::where(NewsStory::SOURCE_COUNT, '>=', max(2, (int) config('novum.brief_min_sources', 2)))
            ->orderByDesc(NewsStory::SOURCE_COUNT)
            ->orderByDesc(NewsStory::LATEST_AT)
            ->with('articles')
            ->get();

        foreach ($stories as $story) {
            $current = $story->brief_hash === $story->articles_hash;
            $upgrade = $useModel && $story->brief_method !== NewsStory::METHOD_MODEL
                && ($story->brief_at === null || $story->brief_at->lessThan(now()->subHour()));
            if ($current && !$upgrade) {
                continue;
            }
            if ($current && $calls >= $limit) {
                continue;
            }

            $tryModel = $useModel && $calls < $limit;
            if ($tryModel) {
                $calls++;
            }
            $method = $this->refresh($story, $tryModel);
            if ($method === null) {
                $summary['failed']++;
            } else {
                $summary[$method]++;
            }
        }

        return $summary;
    }

    /**
     * Generate the brief of one story and save it.
     *
     * @param  \App\Models\NewsStory  $story
     * @param  bool  $tryModel
     * @return string|null  the method used
     */
    public function refresh(NewsStory $story, bool $tryModel)
    {
        $articles = NewsStory::sourceArticles($story->articles)
            ->take(max(2, (int) config('novum.brief_max_articles', 12)))
            ->sortBy(fn ($article) => [$article->published_at->getTimestamp(), $article->id])
            ->values();
        $hash = $story->articles_hash;
        $payload = $articles->map(fn ($article) => [
            'id' => (string) $article->id,
            'outlet' => $article->outlet,
            'title' => $article->title,
            'description' => $article->description,
            'publishedAt' => $article->published_at->toIso8601ZuluString(),
            'link' => $article->link,
        ])->all();

        $result = null;
        if ($tryModel) {
            $response = $this->client->brief([
                'id' => $story->id,
                'title' => $story->title,
                'category' => $story->category,
            ], $payload);
            $result = $response === null ? null : $this->validator->validate($response, array_column($payload, 'id'));
        }

        if ($result === null) {
            $brief = $this->extractive->brief($payload);
            if ($brief === null) {
                $story->fill([
                    NewsStory::BRIEF => null,
                    NewsStory::AGREEMENT => null,
                    NewsStory::FRAMING => null,
                    NewsStory::TIMELINE => null,
                    NewsStory::BRIEF_METHOD => null,
                    NewsStory::BRIEF_HASH => $hash,
                    NewsStory::BRIEF_AT => now(),
                ])->save();
                return null;
            }
            $result = ['title' => null, 'brief' => $brief, 'agreement' => null, 'framing' => [], 'timeline' => []];
        }

        $story->fill([
            NewsStory::BRIEF => $result['brief'],
            NewsStory::AGREEMENT => $result['agreement'],
            NewsStory::FRAMING => $result['framing'],
            NewsStory::TIMELINE => $result['timeline'],
            NewsStory::BRIEF_METHOD => $result['brief']['method'],
            NewsStory::BRIEF_HASH => $hash,
            NewsStory::BRIEF_AT => now(),
        ]);
        if (!empty($result['title'])) {
            $story->title = $result['title'];
        }
        $story->save();

        return $result['brief']['method'];
    }
}
