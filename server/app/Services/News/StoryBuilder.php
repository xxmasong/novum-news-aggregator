<?php

namespace App\Services\News;

use App\Models\NewsArticle;
use App\Models\NewsStory;
use Illuminate\Support\Facades\DB;

/*
|--------------------------------------------------------------------------
| Story Builder
|--------------------------------------------------------------------------
|
| Runs the clusterer over the stored articles, saves each article's story
| id and keeps one story row per cluster with its headline, category,
| image, counts and a fingerprint of its articles.
|
*/

class StoryBuilder
{
    /**
     * Group stored articles and refresh the stories table.
     *
     * @return array{stories: int, changed: int}
     */
    public function build()
    {
        $clusterer = new StoryClusterer(
            (float) config('novum.cluster_threshold', 0.3),
            (int) config('novum.cluster_window_hours', 36) * 3600,
        );

        $articles = NewsArticle::orderBy(NewsArticle::PUBLISHED_AT)->orderBy('id')->get();
        $documents = $articles->map(fn ($article) => [
            'id' => (string) $article->id,
            'title' => $article->title,
            'text' => $article->description,
            'time' => $article->published_at->getTimestamp(),
            'story' => $article->story_id,
            'key' => $article->link_hash,
        ])->all();

        $assignments = $clusterer->cluster($documents);

        DB::transaction(function () use ($articles, $assignments) {
            $byStory = [];
            foreach ($articles as $article) {
                $story = $assignments[(string) $article->id];
                if ($article->story_id !== $story) {
                    $byStory[$story][] = $article->id;
                    $article->story_id = $story;
                }
            }
            foreach ($byStory as $story => $ids) {
                foreach (array_chunk($ids, 500) as $chunk) {
                    NewsArticle::whereIn('id', $chunk)->update([NewsArticle::STORY_ID => $story]);
                }
            }
        });

        $vectors = $clusterer->vectorize($documents);
        $vectorById = [];
        foreach ($documents as $index => $document) {
            $vectorById[$document['id']] = $vectors[$index];
        }

        $changed = 0;
        $groups = $articles->groupBy(NewsArticle::STORY_ID);
        foreach ($groups as $storyId => $members) {
            $sources = NewsStory::sourceArticles($members);
            $attributes = [
                NewsStory::TITLE => $this->headline($members, $vectorById),
                NewsStory::CATEGORY => $this->category($members),
                NewsStory::IMAGE => optional($sources->first(fn ($article) => !empty($article->image)))->image,
                NewsStory::ARTICLE_COUNT => $members->count(),
                NewsStory::SOURCE_COUNT => $sources->count(),
                NewsStory::ARTICLES_HASH => NewsStory::hashArticles($sources),
                NewsStory::LATEST_AT => $members->max(NewsArticle::PUBLISHED_AT),
            ];
            $story = NewsStory::find($storyId);
            if ($story === null) {
                NewsStory::create(['id' => $storyId, ...$attributes]);
                $changed++;
            } else {
                if ($story->brief_method === NewsStory::METHOD_MODEL && $story->brief_hash === $attributes[NewsStory::ARTICLES_HASH]) {
                    unset($attributes[NewsStory::TITLE]);
                }
                $story->fill($attributes);
                if ($story->isDirty()) {
                    $story->save();
                    $changed++;
                }
            }
        }

        NewsStory::whereNotIn('id', $groups->keys()->all())->delete();

        return ['stories' => $groups->count(), 'changed' => $changed];
    }

    /**
     * The member headline closest to the story's centroid.
     */
    private function headline($members, array $vectorById)
    {
        if ($members->count() === 1) {
            return $members->first()->title;
        }
        $sum = [];
        foreach ($members as $article) {
            foreach ($vectorById[(string) $article->id] ?? [] as $term => $weight) {
                $sum[$term] = ($sum[$term] ?? 0.0) + $weight;
            }
        }
        $best = $members->first();
        $bestScore = -1.0;
        foreach ($members as $article) {
            $score = StoryClusterer::cosine($vectorById[(string) $article->id] ?? [], $sum);
            if ($score > $bestScore) {
                $best = $article;
                $bestScore = $score;
            }
        }

        return $best->title;
    }

    /**
     * The most common specific category among the members.
     */
    private function category($members)
    {
        $counts = $members->countBy(NewsArticle::CATEGORY)->sortDesc();
        $specific = $counts->except('top');

        return (string) ($specific->keys()->first() ?? $counts->keys()->first() ?? 'top');
    }
}
