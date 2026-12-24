<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use LogicException;

/** One history row. Append-only: rows are never changed or deleted by the app. */
class BoardEvent extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = ['board_id', 'board_item_id', 'actor_id', 'action', 'payload'];

    protected $casts = [
        'payload' => 'array',
        'board_item_id' => 'integer',
    ];

    protected static function booted(): void
    {
        static::updating(fn () => throw new LogicException('Board history is append-only.'));
        static::deleting(fn () => throw new LogicException('Board history is append-only.'));
    }

    public function actor()
    {
        return $this->belongsTo(User::class, 'actor_id');
    }
}
