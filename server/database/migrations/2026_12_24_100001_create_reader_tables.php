<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Follows, saved stories and per-feed ingest health.
     */
    public function up(): void
    {
        Schema::create('user_follows', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnUpdate()->cascadeOnDelete();
            $table->string('kind', 16);
            $table->string('value', 64);
            $table->timestamps();
            $table->unique(['user_id', 'kind', 'value']);
        });

        // The snapshot keeps a saved story readable after its articles are pruned.
        Schema::create('user_saved_stories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained('users')->cascadeOnUpdate()->cascadeOnDelete();
            $table->string('story_id', 64);
            $table->json('snapshot');
            $table->timestamp('saved_at')->index();
            $table->timestamps();
            $table->unique(['user_id', 'story_id']);
        });

        Schema::create('news_feed_status', function (Blueprint $table) {
            $table->id();
            $table->char('url_hash', 40)->unique();
            $table->text('url');
            $table->string('outlet', 120);
            $table->string('category', 32);
            $table->timestamp('last_checked_at')->nullable();
            $table->timestamp('last_success_at')->nullable();
            $table->timestamp('last_error_at')->nullable();
            $table->string('last_error', 500)->nullable();
            $table->unsignedInteger('last_stored')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('news_feed_status');
        Schema::dropIfExists('user_saved_stories');
        Schema::dropIfExists('user_follows');
    }
};
