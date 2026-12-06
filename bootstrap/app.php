<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // In production the app sits behind a reverse proxy that terminates HTTPS.
        // Trusting its X-Forwarded-* headers makes generated URLs use https.
        $middleware->trustProxies(at: '*');

        $middleware->web(append: [
            \App\Http\Middleware\SignInDemoUser::class,
            \App\Http\Middleware\HandleInertiaRequests::class,
        ]);

        // The demo sign-in has to happen before the "auth" middleware checks for a user.
        $middleware->prependToPriorityList(
            before: \Illuminate\Contracts\Auth\Middleware\AuthenticatesRequests::class,
            prepend: \App\Http\Middleware\SignInDemoUser::class,
        );
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        //
    })->create();
