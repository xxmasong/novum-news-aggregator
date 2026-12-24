<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** A topic a reader follows: a category slug or a keyword. */
class UserFollow extends Model
{
    public const KIND_CATEGORY = 'category';
    public const KIND_KEYWORD = 'keyword';
    public const KINDS = [self::KIND_CATEGORY, self::KIND_KEYWORD];

    protected $table = 'user_follows';

    protected $fillable = ['user_id', 'kind', 'value'];

    /** Lower-cased, single-spaced, at most 64 characters. */
    public static function normalize(string $value): string
    {
        return mb_substr(trim(preg_replace('/\s+/u', ' ', mb_strtolower($value))), 0, 64);
    }

    public function toFollow(): array
    {
        return [
            'kind' => $this->kind,
            'value' => $this->value,
            'followedAt' => $this->created_at?->utc()->toIso8601ZuluString(),
        ];
    }
}
