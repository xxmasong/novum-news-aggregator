<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SeriesForecast extends Model
{
    protected $fillable = ['series_id', 'source', 'date', 'horizon', 'issued_on', 'value'];

    protected $casts = [
        'value' => 'float',
        'horizon' => 'integer',
    ];
}
