<?php

namespace Database\Seeders;

use App\Services\Board\DemoBoard;
use Illuminate\Database\Seeder;

/**
 * The demo research board, built from the articles already in Novum.
 * Runs with `migrate --seed`; after the first ingest, run it again with
 * `php artisan db:seed --class=BoardDemoSeeder`. It never adds to a board that has items.
 */
class BoardDemoSeeder extends Seeder
{
    public function run(DemoBoard $demo)
    {
        $added = $demo->seed();
        $this->command?->getOutput()->writeln($added > 0
            ? " Research board: {$added} items from recent articles."
            : ' Research board: nothing added (it already has items, or there are no articles yet).');
    }
}
