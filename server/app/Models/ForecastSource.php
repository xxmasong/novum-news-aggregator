<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ForecastSource extends Model
{
    public $timestamps = false;

    protected $fillable = ['forecast_id', 'article_id'];

    public function article()
    {
        return $this->belongsTo(NewsArticle::class, 'article_id');
    }
}
