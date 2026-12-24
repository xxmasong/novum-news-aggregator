<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class LedgerDay extends Model
{
    protected $primaryKey = 'day';

    public $incrementing = false;

    protected $keyType = 'string';

    protected $fillable = ['day', 'row_count', 'sha256'];
}
