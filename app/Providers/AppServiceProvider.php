<?php

namespace App\Providers;

use App\Contracts\ProjectDirectory;
use App\Services\Projects\DemoProjectDirectory;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->bind(ProjectDirectory::class, DemoProjectDirectory::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        //
    }
}
