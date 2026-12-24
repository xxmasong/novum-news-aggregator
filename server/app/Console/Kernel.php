<?php

namespace App\Console;

use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Console\Kernel as ConsoleKernel;

class Kernel extends ConsoleKernel
{
    /**
     * Define the application's command schedule.
     */
    protected function schedule(Schedule $schedule): void
    {
        $schedule->command('novum:ingest')
            ->everyFifteenMinutes()
            ->withoutOverlapping(30)
            ->runInBackground();
        $schedule->command('novum:forecast')->dailyAt('23:00')->withoutOverlapping();
        $schedule->command('novum:resolve')->dailyAt('22:30')->withoutOverlapping();
        $schedule->command('novum:ledger')->dailyAt('00:05');
        $schedule->command('novum:series')->dailyAt('16:30')->withoutOverlapping();
    }

    /**
     * Register the commands for the application.
     */
    protected function commands(): void
    {
        $this->load(__DIR__.'/Commands');

        require base_path('routes/console.php');
    }
}
