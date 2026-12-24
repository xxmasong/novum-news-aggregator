<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Forecast extends Model
{
    protected $fillable = [
        'area',
        'question',
        'rule',
        'deadline_at',
        'probability',
        'range_low',
        'range_high',
        'unit',
        'action',
        'story_id',
        'status',
        'resolved_at',
        'resolution_note',
        'resolution_article_id',
        'supersedes_id',
    ];

    protected $casts = [
        'probability' => 'float',
        'range_low' => 'float',
        'range_high' => 'float',
        'deadline_at' => 'datetime',
        'resolved_at' => 'datetime',
    ];

    public function sources()
    {
        return $this->hasMany(ForecastSource::class);
    }

    public function brier(): ?float
    {
        if (!in_array($this->status, ['yes', 'no'], true)) {
            return null;
        }

        $outcome = $this->status === 'yes' ? 1.0 : 0.0;

        return ($this->probability - $outcome) ** 2;
    }
}
