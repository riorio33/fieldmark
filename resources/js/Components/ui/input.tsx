import * as React from 'react';

import { cn } from '@/lib/utils';

const BLOCKED_KEYS_NON_NEGATIVE = new Set(['-', 'e', 'E', '+']);

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<'input'>>(
    ({ className, type, min, onKeyDown, onPaste, ...props }, ref) => {
        // Block disallowed keys for non-negative number inputs (type="number" with min >= 0)
        const isNonNegative =
            type === 'number' && min != null && Number(min) >= 0;

        const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
            if (isNonNegative && BLOCKED_KEYS_NON_NEGATIVE.has(e.key)) {
                e.preventDefault();
            }
            onKeyDown?.(e);
        };

        const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
            if (isNonNegative) {
                const pasted = e.clipboardData.getData('text');
                if (/[eE\-+]/.test(pasted)) {
                    e.preventDefault();
                    const sanitized = pasted.replace(/[eE\-+]/g, '');
                    if (sanitized) {
                        document.execCommand('insertText', false, sanitized);
                    }
                    return;
                }
            }
            onPaste?.(e);
        };

        return (
            <input
                type={type}
                min={min}
                className={cn(
                    'flex h-9 w-full rounded-md border border-input bg-white px-3 py-1 text-base shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
                    className,
                )}
                ref={ref}
                onKeyDown={handleKeyDown}
                onPaste={handlePaste}
                {...props}
            />
        );
    },
);
Input.displayName = 'Input';

export { Input };
