<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('series', function (Blueprint $table) {
            $table->id();
            $table->string('key', 40)->unique();
            $table->string('name', 120);
            $table->string('unit', 20);
            $table->string('source_name', 120);
            $table->string('source_url', 300);
            $table->string('frequency', 10);
            $table->timestamp('fetched_at')->nullable();
            $table->text('last_error')->nullable();
            $table->timestamps();
        });

        // Observed values only. Forecasts never go in this table.
        Schema::create('series_points', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('series_id');
            $table->date('date');
            $table->decimal('value', 16, 6);
            $table->timestamps();
            $table->unique(['series_id', 'date']);
        });

        // Forecasts published by a data provider (Open-Meteo), kept apart from
        // the observations so they can be scored against them later.
        Schema::create('series_forecasts', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('series_id');
            $table->string('source', 20);
            $table->date('date');
            $table->unsignedTinyInteger('horizon');
            $table->date('issued_on');
            $table->decimal('value', 16, 6);
            $table->timestamps();
            $table->unique(['series_id', 'source', 'date', 'horizon']);
            $table->index(['series_id', 'source', 'issued_on']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('series_forecasts');
        Schema::dropIfExists('series_points');
        Schema::dropIfExists('series');
    }
};
