<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('news_articles', function (Blueprint $table) {
            $table->id();
            $table->char('link_hash', 40)->unique();
            $table->text('link');
            $table->string('outlet', 120);
            $table->string('outlet_url', 255)->nullable();
            $table->string('feed_url', 255);
            $table->string('title', 500);
            $table->text('description')->nullable();
            $table->text('image')->nullable();
            $table->string('category', 32)->index();
            $table->timestamp('published_at')->index();
            $table->string('story_id', 32)->nullable()->index();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('news_articles');
    }
};
