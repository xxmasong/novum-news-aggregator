<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/*
| The research board (Dealflow merge): one team board with members and roles,
| items in four stages, notes, facts that each cite an article, and an
| append-only history that survives item deletes.
*/
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('boards', function (Blueprint $table) {
            $table->id();
            $table->string('slug', 40)->unique();
            $table->string('name', 80);
            $table->timestamps();
        });

        Schema::create('board_members', function (Blueprint $table) {
            $table->id();
            $table->foreignId('board_id')->constrained('boards')->cascadeOnDelete();
            $table->unsignedBigInteger('user_id')->index();
            $table->string('role', 10);
            $table->timestamps();
            $table->unique(['board_id', 'user_id']);
        });

        Schema::create('board_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('board_id')->constrained('boards')->cascadeOnDelete();
            $table->string('subject', 60);
            $table->enum('stage', ['watching', 'researching', 'affected', 'prediction'])->default('watching');
            $table->unsignedInteger('position')->default(0);
            $table->unsignedBigInteger('created_by')->nullable();
            $table->timestamps();
            $table->index(['board_id', 'stage', 'position']);
        });

        Schema::create('board_notes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('board_item_id')->constrained('board_items')->cascadeOnDelete();
            $table->unsignedBigInteger('user_id')->nullable();
            $table->text('body');
            $table->timestamps();
        });

        // article_id is required. Articles leave the window after a few days,
        // so the cited title, outlet and link are copied when the fact is added.
        Schema::create('board_facts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('board_item_id')->constrained('board_items')->cascadeOnDelete();
            $table->unsignedBigInteger('article_id')->index();
            $table->string('text', 500);
            $table->string('source_title', 500);
            $table->string('source_outlet', 120)->nullable();
            $table->string('source_link', 2048);
            $table->unsignedBigInteger('created_by')->nullable();
            $table->timestamps();
        });

        // Append-only. No foreign key on board_item_id: history outlives the item.
        Schema::create('board_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('board_id')->constrained('boards')->cascadeOnDelete();
            $table->unsignedBigInteger('board_item_id')->nullable()->index();
            $table->unsignedBigInteger('actor_id')->nullable();
            $table->string('action', 30);
            $table->json('payload');
            $table->timestamp('created_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('board_events');
        Schema::dropIfExists('board_facts');
        Schema::dropIfExists('board_notes');
        Schema::dropIfExists('board_items');
        Schema::dropIfExists('board_members');
        Schema::dropIfExists('boards');
    }
};
