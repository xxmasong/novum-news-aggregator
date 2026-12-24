<?php

namespace App\Console\Commands;

use App\Services\Forecasts\Ledger;
use Illuminate\Console\Command;

class NovumLedger extends Command
{
    protected $signature = 'novum:ledger {--day=}';

    protected $description = 'Fingerprint one UTC day of forecasts.';

    public function handle(Ledger $ledger)
    {
        $day = $this->option('day') ?: now()->utc()->subDay()->format('Y-m-d');
        $row = $ledger->fingerprintDay($day);
        $this->info($row->sha256);

        return self::SUCCESS;
    }
}
