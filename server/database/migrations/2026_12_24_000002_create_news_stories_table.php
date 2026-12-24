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
        Schema::create('news_stories', function (Blueprint $table) {
            $table->string('id', 32)->primary();
            $table->string('title', 500);
            $table->string('category', 32)->index();
            $table->text('image')->nullable();
            $table->unsignedInteger('article_count')->default(0);
            $table->unsignedInteger('source_count')->default(0)->index();
            $table->char('articles_hash', 40)->nullable();
            $table->timestamp('latest_at')->index();
            $table->json('brief')->nullable();
            $table->json('agreement')->nullable();
            $table->json('framing')->nullable();
            $table->json('timeline')->nullable();
            $table->string('brief_method', 16)->nullable();
            $table->char('brief_hash', 40)->nullable();
            $table->timestamp('brief_at')->nullable();
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('news_stories');
    }
};
