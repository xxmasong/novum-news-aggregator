<?php

namespace App\Http\Requests\News;

use App\Http\Routes;
use App\Http\Props\Routes\NewsRouteProps as NewsProps;
use Illuminate\Foundation\Http\FormRequest;

class StoryRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     *
     * @return bool
     */
    public function authorize()
    {
        return true;
    }

    /**
     * Get the validated data from the request.
     *
     * @return array
     */
    public function validated($key = null, $default = null)
    {
        $validData = parent::validated();
        $validData[NewsProps::CATEGORY] = strtolower(trim((string) ($validData[NewsProps::CATEGORY] ?? '')));
        $validData[NewsProps::QUERY] = trim((string) ($validData[NewsProps::QUERY] ?? ''));
        $validData[NewsProps::PAGE] = max(1, (int) ($validData[NewsProps::PAGE] ?? 1));

        return [$validData];
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array
     */
    public function rules()
    {
        return Routes::getRequestAttributes(NewsProps::STORIES);
    }

    /**
     * Get the error messages for the defined validation rules.
     *
     * @return array
     */
    public function messages()
    {
        return Routes::getRequestMessages(NewsProps::STORIES);
    }
}
