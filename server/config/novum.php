<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Feed Ingestion
    |--------------------------------------------------------------------------
    |
    | Public RSS/Atom feeds read by `php artisan novum:ingest`. Each feed has
    | an outlet display name, the outlet's home page and the Novum category
    | its items fall back to when their own tags don't map to one.
    |
    */

    'user_agent' => env('NOVUM_USER_AGENT', 'Novum/1.0 (news reader; +' . env('APP_URL', 'http://localhost') . ')'),

    'timeout' => (int) env('NOVUM_FEED_TIMEOUT', 10),

    'connect_timeout' => (int) env('NOVUM_FEED_CONNECT_TIMEOUT', 5),

    'pause_ms' => (int) env('NOVUM_FEED_PAUSE_MS', 500),

    'retention_days' => (int) env('NOVUM_RETENTION_DAYS', 3),

    'max_items_per_feed' => (int) env('NOVUM_MAX_ITEMS_PER_FEED', 60),

    'feeds' => [
        ['outlet' => 'BBC News', 'outlet_url' => 'https://www.bbc.com/news', 'category' => 'world', 'url' => 'https://feeds.bbci.co.uk/news/world/rss.xml'],
        ['outlet' => 'BBC News', 'outlet_url' => 'https://www.bbc.com/news', 'category' => 'business', 'url' => 'https://feeds.bbci.co.uk/news/business/rss.xml'],
        ['outlet' => 'BBC News', 'outlet_url' => 'https://www.bbc.com/news', 'category' => 'technology', 'url' => 'https://feeds.bbci.co.uk/news/technology/rss.xml'],
        ['outlet' => 'BBC News', 'outlet_url' => 'https://www.bbc.com/news', 'category' => 'science', 'url' => 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml'],
        ['outlet' => 'The Guardian', 'outlet_url' => 'https://www.theguardian.com', 'category' => 'world', 'url' => 'https://www.theguardian.com/world/rss'],
        ['outlet' => 'The Guardian', 'outlet_url' => 'https://www.theguardian.com', 'category' => 'business', 'url' => 'https://www.theguardian.com/uk/business/rss'],
        ['outlet' => 'The Guardian', 'outlet_url' => 'https://www.theguardian.com', 'category' => 'technology', 'url' => 'https://www.theguardian.com/uk/technology/rss'],
        ['outlet' => 'Al Jazeera', 'outlet_url' => 'https://www.aljazeera.com', 'category' => 'world', 'url' => 'https://www.aljazeera.com/xml/rss/all.xml'],
        ['outlet' => 'NPR', 'outlet_url' => 'https://www.npr.org', 'category' => 'top', 'url' => 'https://feeds.npr.org/1001/rss.xml'],
        ['outlet' => 'NPR', 'outlet_url' => 'https://www.npr.org', 'category' => 'world', 'url' => 'https://feeds.npr.org/1004/rss.xml'],
        ['outlet' => 'DW', 'outlet_url' => 'https://www.dw.com/en', 'category' => 'world', 'url' => 'https://rss.dw.com/xml/rss-en-all'],
        ['outlet' => 'France 24', 'outlet_url' => 'https://www.france24.com/en', 'category' => 'world', 'url' => 'https://www.france24.com/en/rss'],
        ['outlet' => 'Sky News', 'outlet_url' => 'https://news.sky.com', 'category' => 'world', 'url' => 'https://feeds.skynews.com/feeds/rss/world.xml'],
        ['outlet' => 'The New York Times', 'outlet_url' => 'https://www.nytimes.com', 'category' => 'world', 'url' => 'https://rss.nytimes.com/services/xml/rss/nyt/World.xml'],
        ['outlet' => 'CBS News', 'outlet_url' => 'https://www.cbsnews.com', 'category' => 'top', 'url' => 'https://www.cbsnews.com/latest/rss/main'],
        ['outlet' => 'PBS NewsHour', 'outlet_url' => 'https://www.pbs.org/newshour', 'category' => 'top', 'url' => 'https://www.pbs.org/newshour/feeds/rss/headlines'],
        ['outlet' => 'CNBC', 'outlet_url' => 'https://www.cnbc.com', 'category' => 'business', 'url' => 'https://www.cnbc.com/id/100003114/device/rss/rss.html'],
        ['outlet' => 'Ars Technica', 'outlet_url' => 'https://arstechnica.com', 'category' => 'technology', 'url' => 'https://feeds.arstechnica.com/arstechnica/index'],
        ['outlet' => 'The Verge', 'outlet_url' => 'https://www.theverge.com', 'category' => 'technology', 'url' => 'https://www.theverge.com/rss/index.xml'],
        ['outlet' => 'ScienceDaily', 'outlet_url' => 'https://www.sciencedaily.com', 'category' => 'science', 'url' => 'https://www.sciencedaily.com/rss/top/science.xml'],
    ],

    /*
    |--------------------------------------------------------------------------
    | Category Mapping
    |--------------------------------------------------------------------------
    |
    | Keywords found in an item's own <category> tags or in its link path,
    | mapped to Novum category slugs. The first match wins.
    |
    */

    'category_keywords' => [
        'politics' => ['politics', 'election', 'elections', 'government', 'congress', 'parliament'],
        'business' => ['business', 'economy', 'markets', 'market', 'finance', 'money', 'companies'],
        'technology' => ['technology', 'tech', 'gadgets', 'ai', 'gaming', 'internet', 'software'],
        'science' => ['science', 'space', 'research'],
        'health' => ['health', 'medicine', 'wellness', 'coronavirus'],
        'environment' => ['environment', 'climate', 'climate-crisis', 'energy'],
        'sports' => ['sport', 'sports', 'football', 'soccer', 'tennis', 'cricket', 'nba', 'nfl'],
        'entertainment' => ['entertainment', 'arts', 'culture', 'film', 'music', 'tv', 'books', 'celebrity'],
        'world' => ['world', 'international', 'europe', 'asia', 'africa', 'americas', 'middle-east', 'middleeast'],
    ],

    /*
    |--------------------------------------------------------------------------
    | Story Grouping
    |--------------------------------------------------------------------------
    |
    | Articles join a story when the TF-IDF cosine similarity between the
    | article and the story's centroid reaches the threshold, and the article
    | was published within the window of the story's newest article.
    |
    */

    'cluster_threshold' => (float) env('NOVUM_CLUSTER_THRESHOLD', 0.3),

    'cluster_window_hours' => (int) env('NOVUM_CLUSTER_WINDOW_HOURS', 36),

    'stories_per_page' => (int) env('NOVUM_STORIES_PER_PAGE', 20),

    /*
    |--------------------------------------------------------------------------
    | Story Briefs
    |--------------------------------------------------------------------------
    |
    | Briefs are generated during ingestion for stories with at least
    | `brief_min_sources` outlets. With NOVUM_AI_URL set, up to
    | `brief_max_per_run` stories are sent to the endpoint per run; any
    | other story, or a failed call, gets an extractive brief instead.
    |
    */

    'ai_url' => env('NOVUM_AI_URL', ''),

    'ai_secret' => env('NOVUM_AI_SECRET', ''),

    'ai_timeout' => (int) env('NOVUM_AI_TIMEOUT', 45),

    'brief_min_sources' => (int) env('NOVUM_BRIEF_MIN_SOURCES', 2),

    'brief_max_per_run' => (int) env('NOVUM_BRIEF_MAX_PER_RUN', 15),

    'brief_max_articles' => (int) env('NOVUM_BRIEF_MAX_ARTICLES', 12),

    /*
    |--------------------------------------------------------------------------
    | Evals
    |--------------------------------------------------------------------------
    |
    | `php artisan novum:eval` reads the golden set from this folder and
    | writes results/latest.json, which GET /api/news/quality serves.
    |
    */

    'eval_dir' => env('NOVUM_EVAL_DIR', base_path('evals')),
];
