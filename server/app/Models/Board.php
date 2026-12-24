<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** A team research board (from the Dealflow merge). Novum runs one team board. */
class Board extends Model
{
    public const TEAM = 'team';
    public const TEAM_NAME = 'Team research board';

    public const STAGES = ['watching', 'researching', 'affected', 'prediction'];
    public const STAGE_LABELS = [
        'watching' => 'Watching',
        'researching' => 'Researching',
        'affected' => 'Affected',
        'prediction' => 'Prediction',
    ];

    public const OWNER = 'owner';
    public const MEMBER = 'member';
    public const VIEWER = 'viewer';
    public const ROLES = [self::OWNER, self::MEMBER, self::VIEWER];
    /** Roles that may change the board. Viewers, non-members and visitors only read. */
    public const EDITORS = [self::OWNER, self::MEMBER];

    protected $fillable = ['slug', 'name'];

    public static function team(): self
    {
        return self::firstOrCreate(['slug' => self::TEAM], ['name' => self::TEAM_NAME]);
    }

    public function members()
    {
        return $this->hasMany(BoardMember::class);
    }

    public function items()
    {
        return $this->hasMany(BoardItem::class);
    }

    public function events()
    {
        return $this->hasMany(BoardEvent::class);
    }

    /** The user's role on this board; visitors and non-members are viewers. */
    public function roleOf(?User $user): string
    {
        if (!$user) {
            return self::VIEWER;
        }

        return $this->members()->where('user_id', $user->id)->value('role') ?? self::VIEWER;
    }

    public function canEdit(?User $user): bool
    {
        return in_array($this->roleOf($user), self::EDITORS, true);
    }

    /** Appends one history row. */
    public function record(?User $actor, string $action, ?BoardItem $item, array $payload = []): BoardEvent
    {
        return BoardEvent::create([
            'board_id' => $this->id,
            'board_item_id' => $item?->id,
            'actor_id' => $actor?->id,
            'action' => $action,
            'payload' => $payload,
        ]);
    }
}
