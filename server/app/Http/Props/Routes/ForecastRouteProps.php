<?php

namespace App\Http\Props\Routes;

use App\Http\Controllers\News\ForecastController;
use App\Http\Props\RouteProps;

class ForecastRouteProps extends RouteProps
{
    public const FORECASTS = [
        parent::GROUP => [parent::PREFIX => ForecastController::FORECASTS],
        parent::NAME => ForecastController::FORECASTS . parent::SP . parent::INDEX,
        parent::MIDDLEWARE => [parent::MIDDLEWARE_GUEST],
        parent::ROUTE => '/',
        parent::METHOD => parent::GET,
        parent::CONTROLLER => ForecastController::class,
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

    public const RECORD = [
        ...self::FORECASTS,
        parent::NAME => ForecastController::FORECASTS . parent::SP . ForecastController::RECORD,
        parent::ROUTE => '/' . ForecastController::RECORD,
        parent::ACTION => ForecastController::RECORD,
    ];

    public const SHOW = [
        ...self::FORECASTS,
        parent::NAME => ForecastController::FORECASTS . parent::SP . ForecastController::SHOW,
        parent::ROUTE => '/{id}',
        parent::ACTION => ForecastController::SHOW,
    ];
}
