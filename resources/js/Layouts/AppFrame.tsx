import { appName } from '@/lib/brand';
import { Link } from '@inertiajs/react';
import { PropsWithChildren } from 'react';

const Logo = () => (
    <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden="true">
        <rect width="32" height="32" rx="8" className="fill-violet-700" />
        <path
            d="M16 6.5c-3.6 0-6.5 2.8-6.5 6.3 0 4.6 6.5 12.2 6.5 12.2s6.5-7.6 6.5-12.2c0-3.5-2.9-6.3-6.5-6.3Z"
            fill="#fff"
        />
        <circle cx="16" cy="12.8" r="2.4" className="fill-violet-700" />
    </svg>
);

export default function AppFrame({ children }: PropsWithChildren) {
    return (
        <div className="min-h-[calc(100vh-100px)] w-full">
            <nav className="flex h-16 w-full items-center gap-4 border-b bg-card px-10">
                <Link
                    href={route('fieldmark.index')}
                    className="flex items-center gap-3"
                >
                    <Logo />
                    <h1 className="text-xl font-bold tracking-tight">
                        {appName}
                    </h1>
                </Link>
                <span className="hidden text-sm text-muted-foreground sm:inline">
                    Building benchmarks on a map
                </span>
                <span className="ml-auto rounded-full border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">
                    Demo &middot; all data is fictional
                </span>
            </nav>
            <main className="w-full">{children}</main>
        </div>
    );
}
