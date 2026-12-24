<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Series extends Model
{
    protected $table = 'series';

    protected $fillable = ['key', 'name', 'unit', 'source_name', 'source_url', 'frequency', 'fetched_at', 'last_error'];

    protected $casts = [
        'fetched_at' => 'datetime',
    ];

    public function points()
    {
        return $this->hasMany(SeriesPoint::class);
    }

    public function forecasts()
    {
        return $this->hasMany(SeriesForecast::class);
    }
}
