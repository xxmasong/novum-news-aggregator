<?php

namespace Tests\Unit;

use App\Services\News\ExtractiveBriefer;
use Tests\TestCase;

class ExtractiveBrieferTest extends TestCase
{
    private function articles()
    {
        return [
            ['id' => '1', 'title' => 'Strong earthquake strikes central Chile', 'publishedAt' => '2026-12-22T08:10:00Z',
                'description' => 'A magnitude 7.1 earthquake struck central Chile on Tuesday, damaging buildings in the capital Santiago. Emergency services said at least 12 people were injured.'],
            ['id' => '2', 'title' => 'Chile earthquake damages buildings', 'publishedAt' => '2026-12-22T09:30:00Z',
                'description' => 'The earthquake shook central Chile and damaged buildings across Santiago. Officials said aftershocks continued through the morning in the U.S. Embassy district and beyond.'],
            ['id' => '3', 'title' => 'Earthquake in Chile injures 12', 'publishedAt' => '2026-12-22T10:15:00Z',
                'description' => "Chile's emergency office said a 7.1 magnitude earthquake injured 12 people in Santiago. Rescue teams were checking damaged buildings in the capital."],
        ];
    }

    public function test_it_builds_three_to_four_cited_sentences_from_descriptions(): void
    {
        $articles = $this->articles();
        $brief = (new ExtractiveBriefer())->brief($articles);

        $this->assertSame('extractive', $brief['method']);
        $this->assertGreaterThanOrEqual(3, count($brief['sentences']));
        $this->assertLessThanOrEqual(4, count($brief['sentences']));

        $byId = array_column($articles, 'description', 'id');
        foreach ($brief['sentences'] as $sentence) {
            $this->assertCount(1, $sentence['cites']);
            $this->assertArrayHasKey($sentence['cites'][0], $byId);
            $this->assertStringContainsString(rtrim($sentence['text'], '.'), $byId[$sentence['cites'][0]]);
        }
        $this->assertEqualsCanonicalizing(['1', '2', '3'], array_unique(array_merge(...array_column($brief['sentences'], 'cites'))));
    }

    public function test_it_returns_null_without_usable_descriptions(): void
    {
        $briefer = new ExtractiveBriefer();

        $this->assertNull($briefer->brief([['id' => '1', 'title' => 'T', 'description' => null, 'publishedAt' => '2026-12-22T08:00:00Z']]));
        $this->assertNull($briefer->brief([['id' => '1', 'title' => 'T', 'description' => 'Too short.', 'publishedAt' => '2026-12-22T08:00:00Z']]));
    }

    public function test_sentence_split_keeps_abbreviations_and_drops_truncated_endings(): void
    {
        $sentences = (new ExtractiveBriefer())->sentences('Officials in the U.S. State Department said the talks would resume in January. The second sentence is long enough to keep as well. A cut-off sentence that ends with…');

        $this->assertSame([
            'Officials in the U.S. State Department said the talks would resume in January.',
            'The second sentence is long enough to keep as well.',
        ], $sentences);
    }
}
