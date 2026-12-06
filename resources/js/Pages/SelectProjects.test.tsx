import { mockUsePageReturnValue } from '@/setupTests';
import { render, screen } from '@/lib/testUtils';
import { router } from '@inertiajs/react';
import userEvent from '@testing-library/user-event';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SelectProjects from './SelectProjects';

vi.mock('../Components/Transparency', () => ({
    default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('../Components/LoadingOverlay', () => ({
    default: ({ isSearching }: { isSearching: boolean }) => (
        <div data-testid="loading-overlay">
            {isSearching ? 'Loading' : 'Idle'}
        </div>
    ),
}));

vi.mock('../Components/FloatingLegend', () => ({
    default: () => <div data-testid="floating-legend" />,
}));

vi.mock('../Components/FloatingSettingsBar', () => ({
    default: ({ showPopulated }: { showPopulated: boolean }) => (
        <div data-testid="settings-bar">
            showPopulated: {String(showPopulated)}
        </div>
    ),
}));

vi.mock('../Components/FloatingActionChip', () => ({
    default: ({
        visible,
        message,
        actionLabel,
        onAction,
    }: {
        visible: boolean;
        message: string;
        actionLabel: string;
        onAction: () => void;
    }) =>
        visible ? (
            <div>
                <span>{message}</span>
                <button type="button" onClick={onAction}>
                    {actionLabel}
                </button>
            </div>
        ) : null,
}));

vi.mock('../Components/ParameterSearch', () => ({
    default: ({
        onSelectedParameterChange,
    }: {
        parameterOptions: any[];
        onUserInput: (terms: string) => void;
        onSearchButtonPressed: (
            parameterTypeId: string,
            inputValue?: string | number,
            operator?: string,
        ) => void;
        onProjectSearch: (projectCode: string) => void;
        hasLoadedProjects: boolean;
        onSelectedParameterChange: (parameterId: string | null) => void;
    }) => (
        <div>
            <button
                type="button"
                onClick={() => onSelectedParameterChange('param-1')}
            >
                Select parameter
            </button>
            <button type="button" onClick={() => onSelectedParameterChange(null)}>
                Clear parameter
            </button>
        </div>
    ),
}));

vi.mock('../Components/ProjectResultList', () => ({
    default: ({
        selectedProjects,
        onProjectSelectionToggle,
        onCompareProjectsClick,
        onResetSearch,
    }: {
        visibleIndividualProjects: any[];
        selectedProjects: any[];
        onProjectSelectionToggle: (project: any) => void;
        onResetSearch: () => void;
        onCompareProjectsClick: () => void;
        onProjectHover: (projectKey: string | null) => void;
        maxSelections: number;
    }) => (
        <div>
            <div data-testid="selected-count">{selectedProjects.length}</div>
            <button
                type="button"
                onClick={() =>
                    onProjectSelectionToggle({
                        project_code: '12345',
                        project_id: '12345',
                    })
                }
            >
                Toggle project
            </button>
            <button type="button" onClick={onCompareProjectsClick}>
                Compare projects
            </button>
            <button type="button" onClick={onResetSearch}>
                Reset search
            </button>
        </div>
    ),
}));

vi.mock('../Components/WorldMap', async () => {
    const ReactImport = await import('react');
    return {
        default: ReactImport.forwardRef((_props: any, ref: any) => {
            ReactImport.useImperativeHandle(ref, () => ({
                setProjects: vi.fn(),
                zoomToBounds: vi.fn(),
                zoomToWorld: vi.fn(),
            }));
            return <div data-testid="world-map" />;
        }),
    };
});

describe('SelectProjects Page', () => {
    const originalRoute = window.route;

    beforeEach(() => {
        window.route = vi.fn((name: string, params?: Record<string, string>) => {
            if (name === 'fieldmark.compare') {
                return `/fieldmark/compare?projectCodes=${params?.projectCodes ?? ''}`;
            }

            return `/${name}`;
        }) as any;

        Object.assign(mockUsePageReturnValue.props, {
            auth: { user: { is_admin: false, tutorial_disabled: false, id: 1 } },
            initialProjects: [
                {
                    project_code: '12345',
                    project_id: '12345',
                    latitude: 10,
                    longitude: 20,
                },
            ],
            initialBounds: {
                north: 50,
                south: -50,
                east: 120,
                west: -120,
            },
            countryCounts: [{ country: 'GB', count: 1 }],
        });

        (router.visit as any).mockClear();
    });

    afterEach(() => {
        window.route = originalRoute;
    });

    it('renders the app shell and core controls', () => {
        render(<SelectProjects />);

        expect(
            screen.getByRole('heading', { name: /fieldmark/i }),
        ).toBeInTheDocument();
        expect(screen.getByText(/all data is fictional/i)).toBeInTheDocument();
        expect(screen.getByTestId('world-map')).toBeInTheDocument();
        expect(screen.getByTestId('floating-legend')).toBeInTheDocument();
        expect(screen.getByTestId('loading-overlay')).toHaveTextContent('Idle');
    });

    it('does not navigate to compare page when nothing is selected', async () => {
        const user = userEvent.setup();
        render(<SelectProjects />);

        await user.click(
            screen.getByRole('button', { name: /compare projects/i }),
        );

        expect(router.visit).not.toHaveBeenCalled();
    });

    it('navigates to compare page with selected project codes', async () => {
        const user = userEvent.setup();
        render(<SelectProjects />);

        await user.click(screen.getByRole('button', { name: /toggle project/i }));
        await user.click(
            screen.getByRole('button', { name: /compare projects/i }),
        );

        expect(router.visit).toHaveBeenCalledTimes(1);
        expect((router.visit as any).mock.calls[0][0]).toContain('12345');
    });
});
