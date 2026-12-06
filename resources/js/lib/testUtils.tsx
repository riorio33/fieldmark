import { RenderOptions, render as rtlRender } from '@testing-library/react';
import { ReactElement } from 'react';
import { Toaster } from 'sonner';

export * from '@testing-library/react';

export const render = (component: ReactElement, options?: RenderOptions) =>
    rtlRender(component, {
        wrapper: ({ children }) => (
            <>
                {children}
                <Toaster />
            </>
        ),
        ...options,
    });
