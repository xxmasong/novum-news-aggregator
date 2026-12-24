<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class BoardNote extends Model
{
    protected $fillable = ['board_item_id', 'user_id', 'body'];

    public function item()
    {
        return $this->belongsTo(BoardItem::class, 'board_item_id');
    }

    public function author()
    {
        return $this->belongsTo(User::class, 'user_id');
    }
}
