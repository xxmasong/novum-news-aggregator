<?php

namespace App\Http\Props\Routes;

use App\Http\Controllers\News\BoardController;
use App\Http\Props\RouteProps;

/** The team research board under /api/news/board. Reads are open; changes need an owner or member. */
class BoardRouteProps extends RouteProps
{
    public const SUBJECT = 'subject';
    public const STAGE = 'stage';
    public const POSITION = 'position';
    public const BODY = 'body';
    public const TEXT = 'text';
    public const ARTICLE_ID = 'article_id';
    public const ITEM = 'item';

    private const NAME_PREFIX = NewsRouteProps::NEWS . parent::SP . BoardController::BOARD . parent::SP;

    private const READ = [
        parent::GROUP => [parent::PREFIX => NewsRouteProps::NEWS . '/' . BoardController::BOARD],
        parent::NAME => self::NAME_PREFIX . parent::INDEX,
        // Not `guest`: that redirects signed-in readers, and members read the board too.
        parent::MIDDLEWARE => ['throttle:120,1'],
        parent::ROUTE => '/',
        parent::METHOD => parent::GET,
        parent::CONTROLLER => BoardController::class,
        parent::ACTION => parent::INDEX,
        parent::ATTRIBUTES => [
            parent::REQUEST => [],
            parent::RESPONSE => [],
        ],
        parent::MESSAGES => [
            parent::REQUEST => [],
            parent::RESPONSE => [],
        ],
    ];

    private const WRITE = [
        ...self::READ,
        parent::MIDDLEWARE => [parent::MIDDLEWARE_AUTH, 'throttle:60,1'],
    ];

    public const INDEX = self::READ;

    public const HISTORY = [
        ...self::READ,
        parent::NAME => self::NAME_PREFIX . BoardController::HISTORY,
        parent::ROUTE => '/' . BoardController::HISTORY,
        parent::ACTION => BoardController::HISTORY,
        parent::ATTRIBUTES => [
            parent::REQUEST => [
                self::ITEM => ['sometimes', 'integer', 'min:1'],
            ],
            parent::RESPONSE => [],
        ],
    ];

    // Reading one item may run "Is it affected?", so it is rate-limited like that route.
    public const SHOW = [
        ...self::READ,
        parent::NAME => self::NAME_PREFIX . parent::SHOW,
        parent::MIDDLEWARE => ['throttle:20,1'],
        parent::ROUTE => '/items/{id}',
        parent::ACTION => parent::SHOW,
    ];

    public const STORE = [
        ...self::WRITE,
        parent::NAME => self::NAME_PREFIX . parent::STORE,
        parent::ROUTE => '/items',
        parent::METHOD => parent::POST,
        parent::ACTION => parent::STORE,
        parent::ATTRIBUTES => [
            parent::REQUEST => [
                self::SUBJECT => AffectedRouteProps::AFFECTED[parent::ATTRIBUTES][parent::REQUEST][AffectedRouteProps::QUERY],
                self::STAGE => ['sometimes', 'string', 'in:watching,researching,affected,prediction'],
            ],
            parent::RESPONSE => [],
        ],
    ];

    public const MOVE = [
        ...self::WRITE,
        parent::NAME => self::NAME_PREFIX . BoardController::MOVE,
        parent::ROUTE => '/items/{id}',
        parent::METHOD => parent::PATCH,
        parent::ACTION => BoardController::MOVE,
        parent::ATTRIBUTES => [
            parent::REQUEST => [
                self::STAGE => ['required', 'string', 'in:watching,researching,affected,prediction'],
                self::POSITION => ['sometimes', 'integer', 'min:0', 'max:1000'],
            ],
            parent::RESPONSE => [],
        ],
    ];

    public const DESTROY = [
        ...self::WRITE,
        parent::NAME => self::NAME_PREFIX . parent::DESTROY,
        parent::ROUTE => '/items/{id}',
        parent::METHOD => parent::DELETE,
        parent::ACTION => parent::DESTROY,
    ];

    private const NOTE_RULES = [
        self::BODY => ['required', 'string', 'min:1', 'max:2000'],
    ];

    public const NOTE_STORE = [
        ...self::WRITE,
        parent::NAME => self::NAME_PREFIX . BoardController::NOTE_STORE,
        parent::ROUTE => '/items/{id}/notes',
        parent::METHOD => parent::POST,
        parent::ACTION => BoardController::NOTE_STORE,
        parent::ATTRIBUTES => [
            parent::REQUEST => self::NOTE_RULES,
            parent::RESPONSE => [],
        ],
    ];

    public const NOTE_UPDATE = [
        ...self::WRITE,
        parent::NAME => self::NAME_PREFIX . BoardController::NOTE_UPDATE,
        parent::ROUTE => '/notes/{id}',
        parent::METHOD => parent::PATCH,
        parent::ACTION => BoardController::NOTE_UPDATE,
        parent::ATTRIBUTES => [
            parent::REQUEST => self::NOTE_RULES,
            parent::RESPONSE => [],
        ],
    ];

    public const NOTE_DESTROY = [
        ...self::WRITE,
        parent::NAME => self::NAME_PREFIX . BoardController::NOTE_DESTROY,
        parent::ROUTE => '/notes/{id}',
        parent::METHOD => parent::DELETE,
        parent::ACTION => BoardController::NOTE_DESTROY,
    ];

    public const FACT_STORE = [
        ...self::WRITE,
        parent::NAME => self::NAME_PREFIX . BoardController::FACT_STORE,
        parent::ROUTE => '/items/{id}/facts',
        parent::METHOD => parent::POST,
        parent::ACTION => BoardController::FACT_STORE,
        parent::ATTRIBUTES => [
            parent::REQUEST => [
                self::TEXT => ['required', 'string', 'min:3', 'max:500'],
                self::ARTICLE_ID => ['required', 'integer', 'exists:news_articles,id'],
            ],
            parent::RESPONSE => [],
        ],
        parent::MESSAGES => [
            parent::REQUEST => [
                self::ARTICLE_ID . '.required' => 'Every fact needs a source article.',
                self::ARTICLE_ID . '.exists' => 'That source article is not in Novum.',
            ],
            parent::RESPONSE => [],
        ],
    ];

    public const FACT_DESTROY = [
        ...self::WRITE,
        parent::NAME => self::NAME_PREFIX . BoardController::FACT_DESTROY,
        parent::ROUTE => '/facts/{id}',
        parent::METHOD => parent::DELETE,
        parent::ACTION => BoardController::FACT_DESTROY,
    ];
}
