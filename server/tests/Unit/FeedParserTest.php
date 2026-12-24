<?php

namespace Tests\Unit;

use App\Services\News\FeedParser;
use Tests\TestCase;

class FeedParserTest extends TestCase
{
    private function fixture(string $name)
    {
        return file_get_contents(base_path('tests/Fixtures/feeds/' . $name));
    }

    public function test_it_parses_rss2_items(): void
    {
        $items = (new FeedParser())->parse($this->fixture('rss2.xml'));

        $this->assertCount(3, $items);
        $first = $items[0];
        $this->assertSame('Strong earthquake strikes central Chile, damaging buildings in Santiago', $first['title']);
        $this->assertSame('https://news.example.com/world/chile-earthquake?utm_source=rss&utm_medium=feed', $first['link']);
        $this->assertStringStartsWith('A magnitude 7.1 earthquake struck central Chile', $first['description']);
        $this->assertStringNotContainsString('<p>', $first['description']);
        $this->assertSame('https://img.example.com/chile-large.jpg', $first['image']);
        $this->assertSame('2026-12-22T08:10:00Z', $first['publishedAt']->toIso8601ZuluString());
        $this->assertSame(['World'], $first['categories']);

        $this->assertSame('https://img.example.com/rates.png', $items[1]['image']);
        $this->assertStringContainsString('4.25% on Tuesday & signalled', $items[1]['description']);
    }

    public function test_it_parses_atom_entries(): void
    {
        $items = (new FeedParser())->parse($this->fixture('atom.xml'));

        $this->assertCount(2, $items);
        $this->assertSame('https://atom.example.org/2026/12/22/chile-earthquake-santiago', $items[0]['link']);
        $this->assertSame('https://img.example.org/quake.jpg', $items[0]['image']);
        $this->assertSame('2026-12-22T09:30:00Z', $items[0]['publishedAt']->toIso8601ZuluString());
        $this->assertStringStartsWith('The magnitude 7.1 earthquake', $items[0]['description']);
        $this->assertSame(['World'], $items[0]['categories']);

        $this->assertSame('2026-12-22T07:00:00Z', $items[1]['publishedAt']->toIso8601ZuluString());
        $this->assertStringStartsWith("The project's latest version", $items[1]['description']);
        $this->assertNull($items[1]['image']);
    }

    public function test_it_parses_rdf_items(): void
    {
        $items = (new FeedParser())->parse($this->fixture('rdf.xml'));

        $this->assertCount(2, $items);
        $this->assertSame('https://rdf.example.net/en/chile-quake/a-1', $items[0]['link']);
        $this->assertSame('2026-12-22T10:15:00Z', $items[0]['publishedAt']->toIso8601ZuluString());
        $this->assertSame(['Sports'], $items[1]['categories']);
    }

    public function test_broken_or_empty_documents_yield_no_items(): void
    {
        $parser = new FeedParser();

        $this->assertSame([], $parser->parse($this->fixture('broken.xml')));
        $this->assertSame([], $parser->parse(''));
        $this->assertSame([], $parser->parse('<html><body>Not a feed</body></html>'));
    }

    public function test_plain_text_strips_markup_and_truncates(): void
    {
        $this->assertSame('Hello world & friends', FeedParser::plainText('<p>Hello <b>world</b> &amp; friends</p><script>x()</script>'));
        $this->assertNull(FeedParser::plainText('<p> </p>'));
        $this->assertSame('Standfirst without a stop. The body starts here.', FeedParser::plainText('<p>Standfirst without a stop</p><p>The body starts here.</p>'));
        $this->assertSame('Line one continues on line two', FeedParser::plainText("Line one\n continues on line two"));
        $long = FeedParser::plainText(str_repeat('word ', 400), 100);
        $this->assertLessThanOrEqual(101, mb_strlen($long));
        $this->assertStringEndsWith('…', $long);
    }
}
