<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SeriesPoint extends Model
{
    protected $fillable = ['series_id', 'date', 'value'];

    protected $casts = [
        'value' => 'float',
    ];
}
