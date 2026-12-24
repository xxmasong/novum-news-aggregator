<?php

namespace Tests\Unit;

use App\Services\News\BriefValidator;
use Tests\TestCase;

class BriefValidatorTest extends TestCase
{
    private const IDS = ['11', '12', '13'];

    public function test_it_keeps_only_sentences_that_cite_articles_of_the_story(): void
    {
        $result = (new BriefValidator())->validate([
            'brief' => ['sentences' => [
                ['text' => 'A 7.1 earthquake struck central Chile.', 'cites' => ['11', '12']],
                ['text' => 'Cites an article from another story.', 'cites' => ['11', '99']],
                ['text' => 'Cites nothing.', 'cites' => []],
                ['text' => '', 'cites' => ['11']],
                ['text' => 'Twelve people were injured.', 'cites' => [13, '13']],
                'not an object',
            ], 'method' => 'extractive'],
        ], self::IDS);

        $this->assertSame([
            ['text' => 'A 7.1 earthquake struck central Chile.', 'cites' => ['11', '12']],
            ['text' => 'Twelve people were injured.', 'cites' => ['13']],
        ], $result['brief']['sentences']);
        $this->assertSame('model', $result['brief']['method']);
        $this->assertNull($result['agreement']);
        $this->assertSame([], $result['framing']);
        $this->assertSame([], $result['timeline']);
    }

    public function test_a_brief_without_any_valid_sentence_is_rejected(): void
    {
        $validator = new BriefValidator();

        $this->assertNull($validator->validate(['brief' => ['sentences' => [['text' => 'Made up.', 'cites' => ['42']]]]], self::IDS));
        $this->assertNull($validator->validate(['brief' => []], self::IDS));
        $this->assertNull($validator->validate('not json', self::IDS));
        $this->assertNull($validator->validate(null, self::IDS));
    }

    public function test_it_validates_agreement_framing_and_timeline(): void
    {
        $result = (new BriefValidator())->validate([
            'title' => 'Earthquake strikes central Chile',
            'brief' => ['sentences' => [['text' => 'An earthquake struck Chile.', 'cites' => ['11']]]],
            'agreement' => [
                'shared' => [['text' => 'The quake was magnitude 7.1.', 'cites' => ['11', '12', '13']]],
                'partial' => [['text' => 'Power was cut.', 'cites' => ['11']], ['text' => 'Invented.', 'cites' => ['50']]],
                'disputed' => [
                    ['text' => 'Number of injured', 'sides' => [
                        ['text' => 'At least 12 injured.', 'cites' => ['11']],
                        ['text' => 'Thirteen injured.', 'cites' => ['12']],
                    ]],
                    ['text' => 'One-sided', 'sides' => [['text' => 'Only one side.', 'cites' => ['11']]]],
                ],
            ],
            'framing' => [
                ['articleId' => '11', 'headline' => 'Strong earthquake strikes Chile', 'tone' => 'neutral'],
                ['articleId' => '12', 'headline' => 'Terror in Santiago', 'tone' => 'scary'],
                ['articleId' => '77', 'headline' => 'Unknown article', 'tone' => 'neutral'],
                ['articleId' => '13', 'headline' => 'Chile quake injures 12', 'tone' => 'alarming'],
            ],
            'timeline' => [
                ['at' => '2026-12-22T10:00:00Z', 'text' => 'Aftershocks continued.', 'cites' => ['12']],
                ['at' => '2026-12-22T08:10:00+00:00', 'text' => 'The quake struck.', 'cites' => ['11']],
                ['at' => 'yesterday', 'text' => 'Bad date.', 'cites' => ['11']],
                ['at' => '2026-12-22T09:00:00Z', 'text' => 'Uncited.', 'cites' => []],
            ],
        ], self::IDS);

        $this->assertSame('Earthquake strikes central Chile', $result['title']);
        $this->assertCount(1, $result['agreement']['shared']);
        $this->assertSame([['text' => 'Power was cut.', 'cites' => ['11']]], $result['agreement']['partial']);
        $this->assertCount(1, $result['agreement']['disputed']);
        $this->assertCount(2, $result['agreement']['disputed'][0]['sides']);
        $this->assertSame(['11', '13'], array_column($result['framing'], 'articleId'));
        $this->assertSame([
            ['at' => '2026-12-22T08:10:00Z', 'text' => 'The quake struck.', 'cites' => ['11']],
            ['at' => '2026-12-22T10:00:00Z', 'text' => 'Aftershocks continued.', 'cites' => ['12']],
        ], $result['timeline']);
    }

    public function test_shared_needs_two_outlets_and_partial_one(): void
    {
        $result = (new BriefValidator())->validate([
            'brief' => ['sentences' => [['text' => 'An earthquake struck Chile.', 'cites' => ['11']]]],
            'agreement' => [
                'shared' => [['text' => 'Only one outlet.', 'cites' => ['11']], ['text' => 'Two outlets.', 'cites' => ['11', '12']]],
                'partial' => [['text' => 'Also two.', 'cites' => ['12', '13']], ['text' => 'One.', 'cites' => ['13']]],
                'disputed' => [],
            ],
        ], self::IDS);

        $this->assertSame(['Two outlets.', 'Also two.'], array_column($result['agreement']['shared'], 'text'));
        $this->assertSame(['Only one outlet.', 'One.'], array_column($result['agreement']['partial'], 'text'));
    }
}

