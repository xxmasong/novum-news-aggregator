<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * A story a reader saved. The snapshot is the story as it was when saved,
 * so it stays readable after the articles behind it are pruned.
 */
class UserSavedStory extends Model
{
    protected $table = 'user_saved_stories';

    protected $fillable = ['user_id', 'story_id', 'snapshot', 'saved_at'];

    protected $casts = [
        'snapshot' => 'array',
        'saved_at' => 'datetime',
    ];

    public function toSaved(): array
    {
        return [
            'id' => $this->story_id,
            'savedAt' => $this->saved_at->utc()->toIso8601ZuluString(),
            'story' => $this->snapshot,
        ];
    }
}
