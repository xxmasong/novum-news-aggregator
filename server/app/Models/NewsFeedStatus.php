<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Health of one configured feed, written by `novum:ingest`. */
class NewsFeedStatus extends Model
{
    protected $table = 'news_feed_status';

    protected $fillable = [
        'url_hash', 'url', 'outlet', 'category',
        'last_checked_at', 'last_success_at', 'last_error_at', 'last_error', 'last_stored',
    ];

    protected $casts = [
        'last_checked_at' => 'datetime',
        'last_success_at' => 'datetime',
        'last_error_at' => 'datetime',
        'last_stored' => 'integer',
    ];

    /** Records one fetch of a configured feed. */
    public static function record(array $feed, int $stored, ?string $error): void
    {
        $now = now()->utc();
        $row = self::firstOrNew(['url_hash' => sha1($feed['url'])]);
        $row->fill([
            'url' => $feed['url'],
            'outlet' => mb_substr((string) ($feed['outlet'] ?? ''), 0, 120),
            'category' => mb_substr((string) ($feed['category'] ?? 'top'), 0, 32),
            'last_checked_at' => $now,
            'last_stored' => $stored,
        ]);
        if ($error === null) {
            $row->last_success_at = $now;
            $row->last_error = null;
        } else {
            $row->last_error_at = $now;
            $row->last_error = mb_substr($error, 0, 500);
        }
        $row->save();
    }

    /** OK when the latest check succeeded. */
    public function isOk(): bool
    {
        return $this->last_error === null && $this->last_success_at !== null;
    }
}
