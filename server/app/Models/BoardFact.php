<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** A company fact. Every fact cites one article; its title, outlet and link are kept with the fact. */
class BoardFact extends Model
{
    protected $fillable = ['board_item_id', 'article_id', 'text', 'source_title', 'source_outlet', 'source_link', 'created_by'];

    protected $casts = [
        'article_id' => 'integer',
    ];

    public function item()
    {
        return $this->belongsTo(BoardItem::class, 'board_item_id');
    }

    public function article()
    {
        return $this->belongsTo(NewsArticle::class, 'article_id');
    }

    /** Builds a fact from an article, copying the citation. */
    public static function citing(BoardItem $item, NewsArticle $article, string $text, ?User $by): self
    {
        return self::create([
            'board_item_id' => $item->id,
            'article_id' => $article->id,
            'text' => $text,
            'source_title' => mb_substr($article->title, 0, 500),
            'source_outlet' => $article->outlet ? mb_substr($article->outlet, 0, 120) : null,
            'source_link' => $article->link,
            'created_by' => $by?->id,
        ]);
    }
}
