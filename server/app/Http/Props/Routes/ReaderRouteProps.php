<?php

namespace App\Http\Props\Routes;

use App\Http\Controllers\Account\ReaderController;
use App\Http\Controllers\News\StatusController;
use App\Http\Props\RouteProps;

/** Follows and saved stories (account), and the public ingest status (news). */
class ReaderRouteProps extends RouteProps
{
    private const BASE = [
        ...AccountRouteProps::ACCOUNT_PROPS,
        parent::CONTROLLER => ReaderController::class,
    ];


    public const FOLLOWS = [
        ...self::BASE,
        parent::NAME => 'account.' . ReaderController::FOLLOWS,
        parent::ROUTE => '/follows',
        parent::METHOD => parent::GET,
        parent::ACTION => ReaderController::FOLLOWS,
    ];

    public const FOLLOW = [
        ...self::BASE,
        parent::NAME => 'account.' . ReaderController::FOLLOW,
        parent::ROUTE => '/follows',
        parent::METHOD => parent::POST,
        parent::ACTION => ReaderController::FOLLOW,
    ];

    public const UNFOLLOW = [
        ...self::BASE,
        parent::NAME => 'account.' . ReaderController::UNFOLLOW,
        parent::ROUTE => '/follows/{kind}/{value}',
        parent::METHOD => parent::DELETE,
        parent::ACTION => ReaderController::UNFOLLOW,
    ];

    public const SAVED = [
        ...self::BASE,
        parent::NAME => 'account.' . ReaderController::SAVED,
        parent::ROUTE => '/saved',
        parent::METHOD => parent::GET,
        parent::ACTION => ReaderController::SAVED,
    ];

    public const SAVE = [
        ...self::BASE,
        parent::NAME => 'account.' . ReaderController::SAVE,
        parent::ROUTE => '/saved',
        parent::METHOD => parent::POST,
        parent::ACTION => ReaderController::SAVE,
    ];

    public const UNSAVE = [
        ...self::BASE,
        parent::NAME => 'account.' . ReaderController::UNSAVE,
        parent::ROUTE => '/saved/{id}',
        parent::METHOD => parent::DELETE,
        parent::ACTION => ReaderController::UNSAVE,
    ];

    public const SYNC = [
        ...self::BASE,
        parent::NAME => 'account.' . ReaderController::SYNC,
        parent::ROUTE => '/reader/sync',
        parent::METHOD => parent::POST,
        parent::ACTION => ReaderController::SYNC,
    ];

    public const STATUS = [
        ...NewsRouteProps::NEWS_PROPS,
        parent::NAME => 'news.' . StatusController::STATUS,
        parent::ROUTE => '/' . StatusController::STATUS,
        parent::ACTION => StatusController::STATUS,
        parent::CONTROLLER => StatusController::class,
    ];
}
