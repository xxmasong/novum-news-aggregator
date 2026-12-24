<?php

namespace Tests\Support;

use App\Models\NewsArticle;
use App\Models\NewsStory;
use Carbon\Carbon;

/** A small last-three-days corpus for the ask tests. */
trait AskFixtures
{
    protected function seedAskCorpus(): array
    {
        $now = Carbon::now();
        $story = function (string $id, string $title, int $sources) use ($now) {
            NewsStory::create([
                'id' => $id, 'title' => $title, 'category' => 'world', 'article_count' => $sources,
                'source_count' => $sources, 'latest_at' => $now->copy()->subHour(),
            ]);
        };
        $ids = [];
        $article = function (string $key, ?string $story, string $outlet, string $title, ?string $description, int $hoursAgo) use ($now, &$ids) {
            $a = NewsArticle::create([
                'link_hash' => sha1($key), 'link' => "https://{$key}.example.com/a", 'outlet' => $outlet,
                'outlet_url' => null, 'feed_url' => 'https://feed.example.com', 'title' => $title,
                'description' => $description, 'image' => null, 'category' => 'world',
                'published_at' => $now->copy()->subHours($hoursAgo), 'story_id' => $story,
            ]);
            $ids[$key] = (string) $a->id;
        };

        $story('st_iran', 'Iran and US resume nuclear talks in Oman', 3);
        $story('st_ukraine', 'Ukraine peace talks stall in Geneva', 1);
        $story('st_quake', 'Earthquake strikes central Chile', 2);

        $article('iran-a1', 'st_iran', 'Outlet A', 'Iran and US resume nuclear talks in Oman', 'Negotiators from Iran and the United States met in Muscat on Thursday.', 2);
        $article('iran-a2', 'st_iran', 'Outlet A', 'Iran talks: what we know so far', 'Iranian officials said the talks were constructive.', 3);
        $article('iran-b', 'st_iran', 'Outlet B', 'Nuclear talks between Iran and Washington restart', 'Talks restarted in Oman after months of pause, Iranian media said.', 4);
        $article('iran-c', 'st_iran', 'Outlet C', 'Oman hosts Iran-US talks', 'The Iranian foreign minister arrived in Muscat for talks.', 5);
        $article('ukraine', 'st_ukraine', 'Outlet D', 'Ukraine peace talks stall in Geneva', 'Talks between delegations ended without agreement.', 2);
        $article('quake', 'st_quake', 'Outlet B', 'Earthquake strikes central Chile', 'A magnitude 7.1 earthquake damaged buildings in Santiago.', 1);
        $article('iran-old', null, 'Outlet E', 'Iran nuclear talks collapse', 'Old talks ended in failure.', 100);

        return $ids;
    }
}
