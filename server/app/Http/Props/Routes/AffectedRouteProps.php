<?php

namespace App\Http\Props\Routes;

use App\Http\Controllers\News\AffectedController;
use App\Http\Props\RouteProps;

class AffectedRouteProps extends RouteProps
{
    public const QUERY = 'q';

    public const AFFECTED = [
        parent::GROUP => [parent::PREFIX => NewsRouteProps::NEWS],
        parent::NAME => NewsRouteProps::NEWS . parent::SP . AffectedController::AFFECTED,
        parent::MIDDLEWARE => [parent::MIDDLEWARE_GUEST, 'throttle:5,1'],
        parent::ROUTE => '/' . AffectedController::AFFECTED,
        parent::METHOD => parent::POST,
        parent::CONTROLLER => AffectedController::class,
        parent::ACTION => AffectedController::AFFECTED,
        parent::ATTRIBUTES => [
            parent::REQUEST => [
                self::QUERY => ['required', 'string', 'min:2', 'max:60', 'regex:/^[\p{L}\p{N} &.,\'-]+$/u'],
            ],
            parent::RESPONSE => [],
        ],
        parent::MESSAGES => [
            parent::REQUEST => [],
            parent::RESPONSE => [],
        ],
    ];
}
