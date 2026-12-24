<?php

namespace App\Http\Tables;

use App\Http\Props\RouteProps;
use App\Http\Props\Routes\AuthenticationRouteProps;
use App\Http\Props\Routes\AccountRouteProps;
use App\Http\Props\Routes\AffectedRouteProps;
use App\Http\Props\Routes\AskRouteProps;
use App\Http\Props\Routes\BoardRouteProps;
use App\Http\Props\Routes\CommonRouteProps;
use App\Http\Props\Routes\ForecastRouteProps;
use App\Http\Props\Routes\NewsRouteProps;
use App\Http\Props\Routes\ReaderRouteProps;
use App\Http\Props\Routes\SeriesRouteProps;

class RoutesTable extends RouteProps
{
    public const ROUTE_TABLE = [
        self::ROUTE_API => [
            AuthenticationRouteProps::REGISTER,
            AuthenticationRouteProps::LOGIN,
            AuthenticationRouteProps::LOGOUT,
            AccountRouteProps::CURRENT_USER,
            AccountRouteProps::CURRENT_COUNTRY,
            AccountRouteProps::CURRENT_CATEGORIES,
            NewsRouteProps::ALL_COUNTRIES,
            NewsRouteProps::ALL_CATEGORIES,
            NewsRouteProps::ARTICLES,
            NewsRouteProps::SOURCES,
            NewsRouteProps::STORIES,
            NewsRouteProps::STORY,
            AskRouteProps::ASK,
            AffectedRouteProps::AFFECTED,
            ForecastRouteProps::FORECASTS,
            ForecastRouteProps::RECORD,
            ForecastRouteProps::SHOW,
            BoardRouteProps::INDEX,
            BoardRouteProps::HISTORY,
            BoardRouteProps::SHOW,
            BoardRouteProps::STORE,
            BoardRouteProps::MOVE,
            BoardRouteProps::DESTROY,
            BoardRouteProps::NOTE_STORE,
            BoardRouteProps::NOTE_UPDATE,
            BoardRouteProps::NOTE_DESTROY,
            BoardRouteProps::FACT_STORE,
            BoardRouteProps::FACT_DESTROY,
            SeriesRouteProps::SERIES,
            SeriesRouteProps::SHOW,
            NewsRouteProps::QUALITY,
            AccountRouteProps::UPDATE_USER,
            AccountRouteProps::UPDATE_COUNTRY,
            AccountRouteProps::UPDATE_CATEGORY,
            ReaderRouteProps::FOLLOWS,
            ReaderRouteProps::FOLLOW,
            ReaderRouteProps::UNFOLLOW,
            ReaderRouteProps::SAVED,
            ReaderRouteProps::SAVE,
            ReaderRouteProps::UNSAVE,
            ReaderRouteProps::SYNC,
            ReaderRouteProps::STATUS,
        ],
        self::ROUTE_WEB => [
            CommonRouteProps::VIEW_TELESCOPE,
            CommonRouteProps::VIEW_MODELS,
            CommonRouteProps::VIEW_ROUTES,
            CommonRouteProps::VIEW_MESSAGES,
            CommonRouteProps::VIEW_DATABASE,
            CommonRouteProps::LOAD_PROPS,
        ],
    ];
}
