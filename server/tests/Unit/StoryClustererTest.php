<?php

namespace Tests\Unit;

use App\Services\News\StoryClusterer;
use Tests\TestCase;

class StoryClustererTest extends TestCase
{
    private const HOUR = 3600;

    private function documents()
    {
        $base = 1766390400;

        return [
            ['id' => '1', 'title' => 'Strong earthquake strikes central Chile, damaging buildings in Santiago', 'text' => 'A magnitude 7.1 earthquake struck central Chile, damaging buildings in the capital Santiago.', 'time' => $base, 'story' => null, 'key' => 'a'],
            ['id' => '2', 'title' => 'Chile earthquake: magnitude 7.1 quake damages buildings in Santiago', 'text' => 'The earthquake shook central Chile and damaged buildings across Santiago; 12 injured.', 'time' => $base + self::HOUR, 'story' => null, 'key' => 'b'],
            ['id' => '3', 'title' => 'Earthquake in Chile injures 12 and damages buildings in Santiago', 'text' => 'Chile emergency office said a 7.1 magnitude earthquake injured 12 people in Santiago.', 'time' => $base + 2 * self::HOUR, 'story' => null, 'key' => 'c'],
            ['id' => '4', 'title' => 'Central bank holds interest rates steady as inflation cools', 'text' => 'The central bank kept its benchmark rate unchanged and signalled cuts next year.', 'time' => $base + self::HOUR, 'story' => null, 'key' => 'd'],
            ['id' => '5', 'title' => 'Champions League draw pairs holders with finalists', 'text' => 'The draw for the last 16 was held in Nyon.', 'time' => $base, 'story' => null, 'key' => 'e'],
            ['id' => '6', 'title' => 'Bank of England holds interest rates as inflation cools further', 'text' => 'The central bank held its benchmark interest rate and said inflation cools.', 'time' => $base + 3 * self::HOUR, 'story' => null, 'key' => 'f'],
        ];
    }

    public function test_it_groups_one_event_from_several_outlets(): void
    {
        $assignments = (new StoryClusterer(0.3, 36 * self::HOUR))->cluster($this->documents());

        $this->assertSame($assignments['1'], $assignments['2']);
        $this->assertSame($assignments['1'], $assignments['3']);
        $this->assertSame($assignments['4'], $assignments['6']);
        $this->assertNotSame($assignments['1'], $assignments['4']);
        $this->assertNotSame($assignments['1'], $assignments['5']);
        $this->assertNotSame($assignments['4'], $assignments['5']);
        $this->assertCount(3, array_unique($assignments));
    }

    public function test_story_ids_come_from_the_first_article_and_stay_stable(): void
    {
        $clusterer = new StoryClusterer(0.3, 36 * self::HOUR);
        $documents = $this->documents();
        $first = $clusterer->cluster($documents);

        $this->assertSame(StoryClusterer::storyId('a'), $first['1']);
        $this->assertSame(StoryClusterer::storyId('e'), $first['5']);

        foreach ($documents as &$document) {
            $document['story'] = $first[$document['id']];
        }
        unset($document);
        $documents[] = ['id' => '7', 'title' => 'Aftershocks rattle Santiago a day after Chile earthquake damaged buildings', 'text' => 'Chile earthquake aftershocks in Santiago.', 'time' => 1766390400 + 20 * self::HOUR, 'story' => null, 'key' => 'g'];
        $second = $clusterer->cluster($documents);

        foreach ($first as $id => $story) {
            $this->assertSame($story, $second[$id]);
        }
        $this->assertSame($first['1'], $second['7']);
    }

    public function test_the_same_input_gives_the_same_ids_in_any_order(): void
    {
        $clusterer = new StoryClusterer(0.3, 36 * self::HOUR);
        $documents = $this->documents();
        $forward = $clusterer->cluster($documents);
        $backward = $clusterer->cluster(array_reverse($documents));

        ksort($forward);
        ksort($backward);
        $this->assertSame($forward, $backward);
    }

    public function test_articles_outside_the_time_window_start_a_new_story(): void
    {
        $documents = $this->documents();
        $documents[2]['time'] += 48 * self::HOUR;
        $assignments = (new StoryClusterer(0.3, 36 * self::HOUR))->cluster($documents);

        $this->assertSame($assignments['1'], $assignments['2']);
        $this->assertNotSame($assignments['1'], $assignments['3']);
    }

    public function test_a_higher_threshold_splits_stories(): void
    {
        $assignments = (new StoryClusterer(0.99, 36 * self::HOUR))->cluster($this->documents());

        $this->assertCount(6, array_unique($assignments));
    }

    public function test_tokenize_drops_stopwords_and_normalizes_plurals(): void
    {
        $terms = (new StoryClusterer())->tokenize("The Earthquakes hit Chile's capital in 2026, officials say");

        $this->assertSame(['earthquake', 'hit', 'chile', 'capital', 'official'], $terms);
    }

    public function test_cosine_similarity(): void
    {
        $this->assertEqualsWithDelta(1.0, StoryClusterer::cosine(['a' => 1.0, 'b' => 2.0], ['a' => 2.0, 'b' => 4.0]), 1e-9);
        $this->assertSame(0.0, StoryClusterer::cosine(['a' => 1.0], ['b' => 1.0]));
        $this->assertSame(0.0, StoryClusterer::cosine([], ['b' => 1.0]));
    }
}
