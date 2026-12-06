<?php

namespace App\Http\Middleware;

use App\Models\User;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

/**
 * The demo has no sign-in screen: every visitor is signed in as the shared demo user.
 */
class SignInDemoUser
{
    public function handle(Request $request, Closure $next): Response
    {
        if (Auth::guest()) {
            Auth::login(User::demo());
        }

        return $next($request);
    }
}
