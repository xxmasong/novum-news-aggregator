<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('forecasts', function (Blueprint $table) {
            $table->bigIncrements('id');
            $table->string('area', 20);
            $table->string('question', 300);
            $table->text('rule');
            $table->timestamp('deadline_at');
            $table->decimal('probability', 4, 3);
            $table->decimal('range_low', 14, 4)->nullable();
            $table->decimal('range_high', 14, 4)->nullable();
            $table->string('unit', 20)->nullable();
            $table->string('action', 200)->nullable();
            $table->unsignedBigInteger('story_id')->nullable()->index();
            $table->string('status', 16)->default('open');
            $table->timestamp('resolved_at')->nullable();
            $table->text('resolution_note')->nullable();
            $table->unsignedBigInteger('resolution_article_id')->nullable();
            $table->unsignedBigInteger('supersedes_id')->nullable();
            $table->timestamps();
            $table->index(['status', 'deadline_at']);
            $table->index(['area', 'created_at']);
        });

        Schema::create('forecast_sources', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('forecast_id')->index();
            $table->unsignedBigInteger('article_id')->index();
            $table->unique(['forecast_id', 'article_id']);
        });

        Schema::create('ledger_days', function (Blueprint $table) {
            $table->date('day')->primary();
            $table->unsignedInteger('row_count');
            $table->char('sha256', 64);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('ledger_days');
        Schema::dropIfExists('forecast_sources');
        Schema::dropIfExists('forecasts');
    }
};
