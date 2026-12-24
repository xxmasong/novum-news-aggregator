<?php

namespace App\Http\Controllers\News;

use App\Console\Commands\NovumIngest;
use App\Http\Controllers\Controller;
use App\Http\Props\Routes\NewsRouteProps as NewsProps;
use App\Http\Requests\News\StoryRequest;
use App\Models\NewsArticle;
use App\Models\NewsStory;
use App\Traits\Responser;
use Illuminate\Support\Facades\Cache;
use Symfony\Component\HttpFoundation\Response;

class StoryController extends Controller
{
    use Responser;

    public const STORIES = 'stories';
    public function stories(StoryRequest $request)
    {
        [$validData] = $request->validated();
        $perPage = max(1, (int) config('novum.stories_per_page', 20));
        $page = $validData[NewsProps::PAGE];

        $query = NewsStory::query();
        if ($validData[NewsProps::CATEGORY] !== '') {
            $query->where(NewsStory::CATEGORY, $validData[NewsProps::CATEGORY]);
        }
        if ($validData[NewsProps::QUERY] !== '') {
            $like = '%' . addcslashes($validData[NewsProps::QUERY], '%_\\') . '%';
            $query->where(function ($where) use ($like) {
                $where->where(NewsStory::TITLE, 'like', $like)
                    ->orWhereHas('articles', function ($article) use ($like) {
                        $article->where(NewsArticle::TITLE, 'like', $like)
                            ->orWhere(NewsArticle::DESCRIPTION, 'like', $like);
                    });
            });
        }

        $stories = $query
            ->orderByDesc(NewsStory::LATEST_AT)
            ->orderByDesc(NewsStory::SOURCE_COUNT)
            ->orderBy('id')
            ->skip(($page - 1) * $perPage)
            ->take($perPage + 1)
            ->with('articles')
            ->get();

        return $this->respond('', [
            'data' => $stories->take($perPage)->map(fn ($story) => $story->toStory())->values()->all(),
            'page' => $page,
            'hasMore' => $stories->count() > $perPage,
            'updatedAt' => $this->updatedAt(),
        ], [], Response::HTTP_OK);
    }

    public const STORY = 'story';
    public function story(string $id)
    {
        $story = NewsStory::with('articles')->find($id);
        if ($story === null) {
            return $this->respond('Story not found.', null, [], Response::HTTP_NOT_FOUND);
        }

        return $this->respond('', ['data' => $story->toStory()], [], Response::HTTP_OK);
    }

    private function updatedAt()
    {
        $lastRun = Cache::get(NovumIngest::LAST_RUN);
        if (!empty($lastRun)) {
            return $lastRun;
        }
        $latest = NewsStory::max(NewsStory::LATEST_AT);

        return $latest ? \Carbon\Carbon::parse($latest)->utc()->toIso8601ZuluString() : null;
    }
}
