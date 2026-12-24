<?php

namespace App\Http\Controllers\News;

use App\Http\Controllers\Controller;
use App\Http\Props\Routes\AffectedRouteProps;
use App\Http\Routes;
use App\Services\News\AffectedChecker;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class AffectedController extends Controller
{
    public const AFFECTED = 'affected';
    public const DISCLAIMER = AffectedChecker::DISCLAIMER;
    public const NOT_MENTIONED = AffectedChecker::NOT_MENTIONED;
    public const UNCLEAR = AffectedChecker::UNCLEAR;

    public function __construct(private AffectedChecker $checker)
    {
    }

    public function affected(Request $request)
    {
        $query = $request->input(AffectedRouteProps::QUERY);
        if (is_string($query)) {
            $request->merge([AffectedRouteProps::QUERY => trim($query)]);
        }
        $valid = $request->validate(Routes::getRequestAttributes(AffectedRouteProps::AFFECTED));

        return response()->json(['data' => $this->checker->check($valid[AffectedRouteProps::QUERY])], Response::HTTP_OK);
    }
}
