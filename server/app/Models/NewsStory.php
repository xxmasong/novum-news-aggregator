<?php

namespace App\Models;

use App\Http\Props\ModelProps;
use Illuminate\Support\Collection;

class NewsStory extends ModelProps
{
    /*
    |--------------------------------------------------------------------------
    | Model Definition ...
    |--------------------------------------------------------------------------
    */

    public const TITLE = 'title';
    public const CATEGORY = 'category';
    public const IMAGE = 'image';
    public const ARTICLE_COUNT = 'article_count';
    public const SOURCE_COUNT = 'source_count';
    public const ARTICLES_HASH = 'articles_hash';
    public const LATEST_AT = 'latest_at';
    public const BRIEF = 'brief';
    public const AGREEMENT = 'agreement';
    public const FRAMING = 'framing';
    public const TIMELINE = 'timeline';
    public const BRIEF_METHOD = 'brief_method';
    public const BRIEF_HASH = 'brief_hash';
    public const BRIEF_AT = 'brief_at';

    public const METHOD_MODEL = 'model';
    public const METHOD_EXTRACTIVE = 'extractive';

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
    protected $table = 'news_stories';

    /**
     * Indicates if the model's ID is auto-incrementing.
     *
     * @var bool
     */
    public $incrementing = false;

    /**
     * The data type of the primary key.
     *
     * @var string
     */
    protected $keyType = 'string';

    /**
     * The attributes that are mass assignable.
     *
     * @var string[]
     */
    protected $fillable = [
        'id',
        self::TITLE,
        self::CATEGORY,
        self::IMAGE,
        self::ARTICLE_COUNT,
        self::SOURCE_COUNT,
        self::ARTICLES_HASH,
        self::LATEST_AT,
        self::BRIEF,
        self::AGREEMENT,
        self::FRAMING,
        self::TIMELINE,
        self::BRIEF_METHOD,
        self::BRIEF_HASH,
        self::BRIEF_AT,
    ];

    /**
     * The attributes that should be cast.
     *
     * @var array
     */
    protected $casts = [
        self::LATEST_AT => 'datetime',
        self::BRIEF_AT => 'datetime',
        self::BRIEF => 'array',
        self::AGREEMENT => 'array',
        self::FRAMING => 'array',
        self::TIMELINE => 'array',
    ];

    /*
    |--------------------------------------------------------------------------
    | Relations ...
    |--------------------------------------------------------------------------
    */

    public function articles()
    {
        return $this->hasMany(NewsArticle::class, NewsArticle::STORY_ID);
    }

    /*
    |--------------------------------------------------------------------------
    | Query ...
    |--------------------------------------------------------------------------
    */

    /**
     * Keeps the newest article of each outlet, newest first. This is the set
     * a story shows and the set its brief cites.
     *
     * @param  \Illuminate\Support\Collection  $articles
     * @return \Illuminate\Support\Collection
     */
    public static function sourceArticles(Collection $articles)
    {
        return $articles
            ->sortByDesc(fn ($article) => [$article->published_at->getTimestamp(), $article->id])
            ->unique(NewsArticle::OUTLET)
            ->values();
    }

    /**
     * Fingerprint of the articles a brief is generated from.
     *
     * @param  \Illuminate\Support\Collection  $articles
     * @return string
     */
    public static function hashArticles(Collection $articles)
    {
        return sha1($articles->pluck('id')->map(fn ($id) => (string) $id)->sort()->implode(','));
    }

    /**
     * Returns the story in the shape of the stories API.
     *
     * @return array
     */
    public function toStory()
    {
        $articles = self::sourceArticles($this->articles);

        return [
            'id' => $this->id,
            'title' => $this->title,
            'category' => $this->category,
            'image' => $this->image,
            'updatedAt' => $this->latest_at->toIso8601ZuluString(),
            'articles' => $articles->map(fn ($article) => $article->toStoryArticle())->all(),
            'brief' => $this->brief,
            'agreement' => $this->agreement,
            'framing' => $this->framing ?? [],
            'timeline' => $this->timeline ?? [],
        ];
    }
}
