import react from '@vitejs/plugin-react';
import laravel from 'laravel-vite-plugin';
import tsconfigPaths from 'vite-tsconfig-paths';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    plugins: [
        laravel({
            input: ['resources/js/app.tsx'],
            refresh: true,
        }),
        react(),
        tsconfigPaths(),
    ],
    test: {
        environment: 'jsdom',
        globals: true,
        mockReset: true,
        setupFiles: ['resources/js/setupTests.tsx'],
        exclude: ['**/vendor/**', '**/node_modules/**'],
    },
});
