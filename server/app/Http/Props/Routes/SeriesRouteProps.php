<?php

namespace App\Http\Props\Routes;

use App\Http\Controllers\News\SeriesController;
use App\Http\Props\RouteProps;

class SeriesRouteProps extends RouteProps
{
    public const SERIES = [
        parent::GROUP => [parent::PREFIX => NewsRouteProps::NEWS],
        parent::NAME => NewsRouteProps::NEWS . parent::SP . SeriesController::SERIES,
        parent::MIDDLEWARE => [parent::MIDDLEWARE_GUEST],
        parent::ROUTE => '/' . SeriesController::SERIES,
        parent::METHOD => parent::GET,
        parent::CONTROLLER => SeriesController::class,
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

    public const SHOW = [
        ...self::SERIES,
        parent::NAME => NewsRouteProps::NEWS . parent::SP . SeriesController::SERIES . parent::SP . SeriesController::SHOW,
        parent::ROUTE => '/' . SeriesController::SERIES . '/{key}',
        parent::ACTION => SeriesController::SHOW,
    ];
}
