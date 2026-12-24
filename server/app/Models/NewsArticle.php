<?php

namespace App\Models;

use App\Http\Props\ModelProps;

class NewsArticle extends ModelProps
{
    /*
    |--------------------------------------------------------------------------
    | Model Definition ...
    |--------------------------------------------------------------------------
    */

    public const LINK_HASH = 'link_hash';
    public const LINK = 'link';
    public const OUTLET = 'outlet';
    public const OUTLET_URL = 'outlet_url';
    public const FEED_URL = 'feed_url';
    public const TITLE = 'title';
    public const DESCRIPTION = 'description';
    public const IMAGE = 'image';
    public const CATEGORY = 'category';
    public const PUBLISHED_AT = 'published_at';
    public const STORY_ID = 'story_id';

    /*
    |--------------------------------------------------------------------------
    | Table Properties ...
    |--------------------------------------------------------------------------
    */

    /**
     * The table associated with the model.
     *
     * @var string
     */
    protected $table = 'news_articles';

    /**
     * The attributes that are mass assignable.
     *
     * @var string[]
     */
    protected $fillable = [
        self::LINK_HASH,
        self::LINK,
        self::OUTLET,
        self::OUTLET_URL,
        self::FEED_URL,
        self::TITLE,
        self::DESCRIPTION,
        self::IMAGE,
        self::CATEGORY,
        self::PUBLISHED_AT,
        self::STORY_ID,
    ];

    /**
     * The attributes that should be cast.
     *
     * @var array
     */
    protected $casts = [
        self::PUBLISHED_AT => 'datetime',
    ];

    /*
    |--------------------------------------------------------------------------
    | Relations ...
    |--------------------------------------------------------------------------
    */

    public function story()
    {
        return $this->belongsTo(NewsStory::class, self::STORY_ID);
    }

    /*
    |--------------------------------------------------------------------------
    | Query ...
    |--------------------------------------------------------------------------
    */

    public static function hashLink(string $link)
    {
        return sha1($link);
    }

    /**
     * Returns the article in the shape of the stories API.
     *
     * @return array
     */
    public function toStoryArticle()
    {
        return [
            'id' => (string) $this->id,
            'title' => $this->title,
            'link' => $this->link,
            'outlet' => $this->outlet,
            'outletUrl' => $this->outlet_url,
            'publishedAt' => $this->published_at->toIso8601ZuluString(),
            'description' => $this->description,
            'image' => $this->image,
        ];
    }
}
