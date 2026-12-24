<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/*
| Full-text index for "Ask the news". SQLite only, and only when the SQLite
| build has FTS5; otherwise the retriever falls back to TF-IDF in PHP. The
| index is an external-content table kept in step with news_articles by
| triggers, so ingestion code does not change.
*/

return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() !== 'sqlite') {
            return;
        }

        try {
            DB::statement("CREATE VIRTUAL TABLE IF NOT EXISTS news_articles_fts USING fts5(title, description, content='news_articles', content_rowid='id', tokenize='porter unicode61')");
        } catch (\Throwable $e) {
            Log::info('novum:ask FTS5 is not available, using TF-IDF', ['error' => $e->getMessage()]);
            return;
        }

        DB::statement("CREATE TRIGGER IF NOT EXISTS news_articles_fts_ai AFTER INSERT ON news_articles BEGIN
            INSERT INTO news_articles_fts(rowid, title, description) VALUES (new.id, new.title, COALESCE(new.description, ''));
        END");
        DB::statement("CREATE TRIGGER IF NOT EXISTS news_articles_fts_ad AFTER DELETE ON news_articles BEGIN
            INSERT INTO news_articles_fts(news_articles_fts, rowid, title, description) VALUES ('delete', old.id, old.title, COALESCE(old.description, ''));
        END");
        DB::statement("CREATE TRIGGER IF NOT EXISTS news_articles_fts_au AFTER UPDATE OF title, description ON news_articles BEGIN
            INSERT INTO news_articles_fts(news_articles_fts, rowid, title, description) VALUES ('delete', old.id, old.title, COALESCE(old.description, ''));
            INSERT INTO news_articles_fts(rowid, title, description) VALUES (new.id, new.title, COALESCE(new.description, ''));
        END");
        DB::statement("INSERT INTO news_articles_fts(news_articles_fts) VALUES ('rebuild')");
    }

    public function down(): void
    {
        if (DB::getDriverName() !== 'sqlite') {
            return;
        }
        DB::statement('DROP TRIGGER IF EXISTS news_articles_fts_ai');
        DB::statement('DROP TRIGGER IF EXISTS news_articles_fts_ad');
        DB::statement('DROP TRIGGER IF EXISTS news_articles_fts_au');
        DB::statement('DROP TABLE IF EXISTS news_articles_fts');
    }
};
