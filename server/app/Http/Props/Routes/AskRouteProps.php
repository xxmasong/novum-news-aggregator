<?php

namespace App\Http\Props\Routes;

use App\Http\Controllers\News\AskController;
use App\Http\Props\RouteProps;

class AskRouteProps extends RouteProps
{
    public const QUERY = 'q';

    public const ASK = [
        parent::GROUP => [parent::PREFIX => NewsRouteProps::NEWS],
        parent::NAME => NewsRouteProps::NEWS . parent::SP . AskController::ASK,
        parent::MIDDLEWARE => [parent::MIDDLEWARE_GUEST, 'throttle:5,1'],
        parent::ROUTE => '/' . AskController::ASK,
        parent::METHOD => parent::POST,
        parent::CONTROLLER => AskController::class,
        parent::ACTION => AskController::ASK,
        parent::ATTRIBUTES => [
            parent::REQUEST => [
                self::QUERY => ['required', 'string', 'min:3', 'max:300'],
            ],
            parent::RESPONSE => [],
        ],
        parent::MESSAGES => [
            parent::REQUEST => [],
            parent::RESPONSE => [],
        ],
    ];
}
