<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class BoardItem extends Model
{
    protected $fillable = ['board_id', 'subject', 'stage', 'position', 'created_by'];

    protected $casts = [
        'position' => 'integer',
    ];

    public function board()
    {
        return $this->belongsTo(Board::class);
    }

    public function notes()
    {
        return $this->hasMany(BoardNote::class)->orderBy('created_at')->orderBy('id');
    }

    public function facts()
    {
        return $this->hasMany(BoardFact::class)->orderBy('created_at')->orderBy('id');
    }

    public function creator()
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
