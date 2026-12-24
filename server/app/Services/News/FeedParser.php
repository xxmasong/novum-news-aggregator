<?php

namespace App\Services\News;

use Carbon\Carbon;
use SimpleXMLElement;
use Throwable;

/*
|--------------------------------------------------------------------------
| Feed Parser
|--------------------------------------------------------------------------
|
| Turns an RSS 2.0, RSS 1.0 (RDF) or Atom document into a flat list of
| items. It never throws on bad input; a broken feed yields no items.
|
*/

class FeedParser
{
    private const NS_MEDIA = 'http://search.yahoo.com/mrss/';
    private const NS_CONTENT = 'http://purl.org/rss/1.0/modules/content/';
    private const NS_DC = 'http://purl.org/dc/elements/1.1/';
    private const NS_ATOM = 'http://www.w3.org/2005/Atom';
    private const NS_RSS1 = 'http://purl.org/rss/1.0/';

    public const MAX_DESCRIPTION = 1000;
    private const BLOCK = "\u{1E}";

    /**
     * Parse a feed document.
     *
     * @param  string  $xml
     * @return array<int, array{title: string, link: string, description: ?string, image: ?string, publishedAt: ?\Carbon\Carbon, categories: string[]}>
     */
    public function parse(string $xml)
    {
        $root = $this->load($xml);
        if ($root === null) {
            return [];
        }

        $items = [];
        $name = strtolower($root->getName());
        if ($name === 'feed') {
            foreach ($root->children(self::NS_ATOM)->entry ?? [] as $entry) {
                $items[] = $this->parseAtomEntry($entry);
            }
            if (empty($items)) {
                foreach ($root->entry ?? [] as $entry) {
                    $items[] = $this->parseAtomEntry($entry);
                }
            }
        } elseif ($name === 'rdf') {
            $entries = $root->children(self::NS_RSS1)->item;
            if (count($entries ?? []) === 0) {
                $entries = $root->item;
            }
            foreach ($entries ?? [] as $entry) {
                $items[] = $this->parseRssItem($entry, true);
            }
        } else {
            foreach ($root->channel->item ?? [] as $entry) {
                $items[] = $this->parseRssItem($entry, false);
            }
        }

        return array_values(array_filter($items, function ($item) {
            return $item['title'] !== '' && $this->isHttpUrl($item['link']);
        }));
    }

    /**
     * Strip markup from feed text and collapse whitespace.
     *
     * @param  string|null  $html
     * @param  int  $limit
     * @return string|null
     */
    public static function plainText(?string $html, int $limit = self::MAX_DESCRIPTION)
    {
        if ($html === null) {
            return null;
        }
        $text = preg_replace('#<(script|style)\b[^>]*>.*?</\1>#is', ' ', $html) ?? $html;
        $text = preg_replace('#<br\s*/?>|</(?:p|div|h[1-6]|li)>#i', self::BLOCK, $text) ?? $text;
        $text = strip_tags($text);
        $text = html_entity_decode($text, ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $text = strip_tags($text);
        $text = preg_replace('/[\x{200B}-\x{200D}\x{2060}\x{FEFF}\x{00AD}]/u', '', $text) ?? $text;
        $blocks = [];
        foreach (explode(self::BLOCK, $text) ?: [] as $block) {
            $block = trim(preg_replace('/\s+/u', ' ', $block) ?? $block);
            if ($block !== '') {
                $blocks[] = $block;
            }
        }
        foreach ($blocks as $index => $block) {
            if ($index < count($blocks) - 1 && !preg_match('/[.!?:;…"”’)]$/u', $block)) {
                $blocks[$index] = $block . '.';
            }
        }
        $text = implode(' ', $blocks);
        if ($text === '') {
            return null;
        }
        if (mb_strlen($text) > $limit) {
            $cut = mb_substr($text, 0, $limit);
            $space = mb_strrpos($cut, ' ');
            $text = rtrim(mb_substr($cut, 0, $space > $limit * 0.6 ? $space : $limit), " ,;:") . '…';
        }

        return $text;
    }

    private function load(string $xml)
    {
        $xml = trim($xml);
        if ($xml === '') {
            return null;
        }
        $previous = libxml_use_internal_errors(true);
        try {
            $root = simplexml_load_string($xml, SimpleXMLElement::class, LIBXML_NOCDATA | LIBXML_NONET | LIBXML_NOWARNING | LIBXML_NOERROR);
            return $root === false ? null : $root;
        } catch (Throwable $e) {
            return null;
        } finally {
            libxml_clear_errors();
            libxml_use_internal_errors($previous);
        }
    }

    private function parseRssItem(SimpleXMLElement $item, bool $rdf)
    {
        $dc = $item->children(self::NS_DC);
        $content = $item->children(self::NS_CONTENT);

        $title = self::plainText((string) $item->title, 500) ?? '';
        $link = trim((string) $item->link);
        if ($link === '' && !$rdf) {
            $guid = trim((string) $item->guid);
            $isPermaLink = strtolower((string) ($item->guid['isPermaLink'] ?? 'true')) !== 'false';
            if ($isPermaLink) {
                $link = $guid;
            }
        }
        if ($link === '' && $rdf) {
            $link = trim((string) $item->attributes('http://www.w3.org/1999/02/22-rdf-syntax-ns#')['about']);
        }

        $rawDescription = (string) $item->description;
        $rawContent = (string) ($content->encoded ?? '');
        $description = self::plainText($rawDescription !== '' ? $rawDescription : $rawContent);

        $categories = [];
        foreach ($item->category ?? [] as $category) {
            $categories[] = trim((string) $category);
        }
        foreach ($dc->subject ?? [] as $subject) {
            $categories[] = trim((string) $subject);
        }

        $date = (string) $item->pubDate;
        if ($date === '') {
            $date = (string) ($dc->date ?? '');
        }

        return [
            'title' => $title,
            'link' => $link,
            'description' => $description,
            'image' => $this->findImage($item, $rawDescription . ' ' . $rawContent),
            'publishedAt' => $this->parseDate($date),
            'categories' => array_values(array_filter($categories)),
        ];
    }

    private function parseAtomEntry(SimpleXMLElement $entry)
    {
        $atom = $entry->children(self::NS_ATOM);
        if (count($atom) === 0) {
            $atom = $entry;
        }

        $link = '';
        foreach ($atom->link ?? [] as $candidate) {
            $attributes = $candidate->attributes();
            $rel = (string) ($attributes['rel'] ?? 'alternate');
            if ($rel === 'alternate' || $rel === '') {
                $link = trim((string) ($attributes['href'] ?? ''));
                break;
            }
        }

        $rawSummary = (string) ($atom->summary ?? '');
        $rawContent = (string) ($atom->content ?? '');
        $description = self::plainText($rawSummary !== '' ? $rawSummary : $rawContent);

        $categories = [];
        foreach ($atom->category ?? [] as $category) {
            $attributes = $category->attributes();
            $categories[] = trim((string) ($attributes['term'] ?? $attributes['label'] ?? ''));
        }

        $date = (string) ($atom->published ?? '');
        if ($date === '') {
            $date = (string) ($atom->updated ?? '');
        }

        return [
            'title' => self::plainText((string) $atom->title, 500) ?? '',
            'link' => $link,
            'description' => $description,
            'image' => $this->findImage($entry, $rawSummary . ' ' . $rawContent),
            'publishedAt' => $this->parseDate($date),
            'categories' => array_values(array_filter($categories)),
        ];
    }

    private function findImage(SimpleXMLElement $item, string $html)
    {
        $media = $item->children(self::NS_MEDIA);
        $candidates = [];
        foreach ($media->content ?? [] as $content) {
            $attributes = $content->attributes();
            $type = (string) ($attributes['type'] ?? '');
            $medium = (string) ($attributes['medium'] ?? '');
            if ($type === '' || str_starts_with($type, 'image/') || $medium === 'image') {
                $candidates[] = [(int) ($attributes['width'] ?? 0), (string) ($attributes['url'] ?? '')];
            }
        }
        foreach ($media->group->content ?? [] as $content) {
            $attributes = $content->attributes();
            $candidates[] = [(int) ($attributes['width'] ?? 0), (string) ($attributes['url'] ?? '')];
        }
        foreach ($media->thumbnail ?? [] as $thumbnail) {
            $attributes = $thumbnail->attributes();
            $candidates[] = [(int) ($attributes['width'] ?? 0), (string) ($attributes['url'] ?? '')];
        }
        $candidates = array_filter($candidates, fn ($candidate) => $this->isHttpUrl($candidate[1]));
        if (!empty($candidates)) {
            usort($candidates, fn ($a, $b) => $b[0] <=> $a[0]);
            return $candidates[0][1];
        }

        foreach ($item->enclosure ?? [] as $enclosure) {
            $attributes = $enclosure->attributes();
            $url = (string) ($attributes['url'] ?? '');
            if (str_starts_with((string) ($attributes['type'] ?? ''), 'image/') && $this->isHttpUrl($url)) {
                return $url;
            }
        }
        foreach ($item->link ?? [] as $link) {
            $attributes = $link->attributes();
            $url = (string) ($attributes['href'] ?? '');
            if ((string) ($attributes['rel'] ?? '') === 'enclosure' && str_starts_with((string) ($attributes['type'] ?? ''), 'image/') && $this->isHttpUrl($url)) {
                return $url;
            }
        }

        if (preg_match('/<img[^>]+src=["\']([^"\']+)["\']/i', $html, $match)) {
            $url = html_entity_decode($match[1], ENT_QUOTES | ENT_HTML5, 'UTF-8');
            if ($this->isHttpUrl($url)) {
                return $url;
            }
        }

        return null;
    }

    private function parseDate(string $date)
    {
        $date = trim($date);
        if ($date === '') {
            return null;
        }
        try {
            return Carbon::parse($date)->utc();
        } catch (Throwable $e) {
            return null;
        }
    }

    private function isHttpUrl(string $url)
    {
        return (bool) preg_match('#^https?://[^\s]+$#i', $url);
    }
}
