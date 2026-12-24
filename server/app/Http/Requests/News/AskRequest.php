<?php

namespace App\Http\Requests\News;

use App\Http\Routes;
use App\Http\Props\Routes\AskRouteProps;
use Illuminate\Foundation\Http\FormRequest;

class AskRequest extends FormRequest
{
    public function authorize()
    {
        return true;
    }

    /**
     * The question with its whitespace collapsed.
     *
     * @return string
     */
    public function question()
    {
        return trim(preg_replace('/\s+/u', ' ', (string) $this->validated()[AskRouteProps::QUERY]));
    }

    public function rules()
    {
        return Routes::getRequestAttributes(AskRouteProps::ASK);
    }

    public function messages()
    {
        return Routes::getRequestMessages(AskRouteProps::ASK);
    }
}
