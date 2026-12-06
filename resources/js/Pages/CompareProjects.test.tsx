import { render, screen, waitFor, within } from '@/lib/testUtils';
import { mockUsePageReturnValue } from '@/setupTests';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../data/parameters.json', () => ({
    default: [
        {
            reference: 'template-1',
            name: 'Default',
            items: [
                {
                    parameter_type: {
                        id: 'param-1',
                        name: 'Building use',
                    },
                },
            ],
        },
    ],
}));

import CompareProjects from './CompareProjects';

describe('CompareProjects Page', () => {
    const originalRoute = window.route;
    const originalFetch = global.fetch;
    const originalHasPointerCapture =
        HTMLElement.prototype.hasPointerCapture;
    const originalSetPointerCapture = HTMLElement.prototype.setPointerCapture;
    const originalReleasePointerCapture =
        HTMLElement.prototype.releasePointerCapture;

    beforeEach(() => {
        if (!HTMLElement.prototype.hasPointerCapture) {
            HTMLElement.prototype.hasPointerCapture = vi.fn(() => false);
        }
        if (!HTMLElement.prototype.setPointerCapture) {
            HTMLElement.prototype.setPointerCapture = vi.fn();
        }
        if (!HTMLElement.prototype.releasePointerCapture) {
            HTMLElement.prototype.releasePointerCapture = vi.fn();
        }

        window.route = vi.fn((name: string, params?: Record<string, unknown>) => {
            if (name === 'fieldmark.index') return '/fieldmark';
            if (name === 'fieldmark.compare.parameters.save') {
                return '/fieldmark/compare/parameters/save';
            }
            if (name === 'fieldmark.compare.parameter-change-log') {
                return `/fieldmark/compare/changelog/${params?.projectCode}`;
            }
            if (name === 'fieldmark.compare.parameter-change-log.rollback') {
                return `/fieldmark/compare/changelog/${params?.changeLogId}/rollback`;
            }

            return `/${name}`;
        }) as any;

        Object.assign(mockUsePageReturnValue.props, {
            auth: { user: { is_admin: false, tutorial_disabled: false, id: 1 } },
            csrf_token: 'csrf-token-123',
            requestedProjectCodes: ['A100100', 'B200200'],
            projects: [
                {
                    project_code: 'A100100',
                    directory_project: {
                        project_name: 'Alpha Project',
                    },
                    parameters: [
                        {
                            id: 1,
                            project_code: 'A100100',
                            parameter_id: 'param-1',
                            parameter_name: 'Building use',
                            parameter_data_type: 'number',
                            value_number: 500,
                            unit_symbol: 'm2',
                        },
                    ],
                    parameter_count: 1,
                },
                {
                    project_code: 'B200200',
                    directory_project: {
                        project_name: 'Beta Project',
                    },
                    parameters: [],
                    parameter_count: 0,
                },
            ],
        });

        global.fetch = vi.fn(async () => ({
            ok: true,
            json: async () => ({ data: [] }),
        })) as any;
    });

    afterEach(() => {
        window.route = originalRoute;
        global.fetch = originalFetch;

        if (originalHasPointerCapture) {
            HTMLElement.prototype.hasPointerCapture = originalHasPointerCapture;
        } else {
            delete (HTMLElement.prototype as any).hasPointerCapture;
        }

        if (originalSetPointerCapture) {
            HTMLElement.prototype.setPointerCapture = originalSetPointerCapture;
        } else {
            delete (HTMLElement.prototype as any).setPointerCapture;
        }

        if (originalReleasePointerCapture) {
            HTMLElement.prototype.releasePointerCapture =
                originalReleasePointerCapture;
        } else {
            delete (HTMLElement.prototype as any).releasePointerCapture;
        }
    });

    it('renders compare header, requested codes, and back link', () => {
        render(<CompareProjects />);

        expect(
            screen.getByRole('heading', { name: /compare projects/i }),
        ).toBeInTheDocument();
        expect(screen.getByText('2 projects')).toBeInTheDocument();
        expect(screen.getAllByText('A100100').length).toBeGreaterThan(0);
        expect(screen.getAllByText('B200200').length).toBeGreaterThan(0);

        const backLink = screen.getByRole('link', { name: /back to map/i });
        expect(backLink).toHaveAttribute('href', '/fieldmark');
    });

    it('renders parameter values and empty-state project card', () => {
        render(<CompareProjects />);

        expect(screen.getByText('Alpha Project')).toBeInTheDocument();
        expect(screen.getByText('Beta Project')).toBeInTheDocument();
        expect(screen.getByText('No parameters available')).toBeInTheDocument();
        expect(screen.getByText('500 m2')).toBeInTheDocument();
    });

    it('opens edit dialog and validates required source fields', async () => {
        const user = userEvent.setup();
        const { container } = render(<CompareProjects />);

        const editButtons = container.querySelectorAll('button.h-8.w-8');
        expect(editButtons.length).toBeGreaterThan(0);

        await user.click(editButtons[0] as HTMLButtonElement);

        expect(
            await screen.findByText(/edit project parameters: a100100/i),
        ).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: /save source/i }));

        expect(
            await screen.findByText(
                /please complete all required source fields before editing values/i,
            ),
        ).toBeInTheDocument();
    });

    it('saves source metadata and enables parameter save flow', async () => {
        const user = userEvent.setup();
        const { container } = render(<CompareProjects />);

        const editButtons = container.querySelectorAll('button.h-8.w-8');
        await user.click(editButtons[0] as HTMLButtonElement);

        const dialog = await screen.findByRole('dialog');
        const inputs = within(dialog).getAllByRole('textbox');

        // source, reference, location, and one parameter value input
        await user.type(inputs[0], 'Survey Team');
        await user.type(inputs[1], 'DOC-001');

        const trigger = within(dialog).getByRole('combobox');
        await user.click(trigger);
        await user.click(await screen.findByText('Survey'));

        await user.type(inputs[2], 'https://example.test/source');

        await user.click(within(dialog).getByRole('button', { name: /save source/i }));

        expect(
            within(dialog).getByRole('button', { name: /save parameter changes/i }),
        ).toBeEnabled();
        expect(within(dialog).getByText(/source ready/i)).toBeInTheDocument();
    });

    it('submits parameter changes and refreshes changelog', async () => {
        const user = userEvent.setup();

        const fetchMock = vi
            .fn()
            .mockResolvedValueOnce({
                ok: true,
                json: async () => ({ data: [] }),
            })
            .mockResolvedValueOnce({
                ok: true,
                json: async () => ({
                    success: true,
                    parameters: [
                        {
                            id: 1,
                            project_code: 'A100100',
                            parameter_id: 'param-1',
                            parameter_name: 'Building use',
                            parameter_data_type: 'number',
                            value_number: 650,
                            unit_symbol: 'm2',
                        },
                    ],
                }),
            })
            .mockResolvedValueOnce({
                ok: true,
                json: async () => ({
                    data: [
                        {
                            id: 99,
                            project_code: 'A100100',
                            parameter_id: 'param-1',
                            operation: 'update',
                            old_value_text: null,
                            old_value_number: 500,
                            old_value_boolean: null,
                            old_unit_symbol: 'm2',
                            new_value_text: null,
                            new_value_number: 650,
                            new_value_boolean: null,
                            new_unit_symbol: 'm2',
                            source_name: 'Survey Team',
                            source_reference: 'DOC-001',
                            source_document_type: 'Survey',
                            source_location: 'https://example.test/source',
                            changed_by_display_name: 'Test User',
                            created_at: '2026-06-15T10:00:00.000Z',
                        },
                    ],
                }),
            });

        global.fetch = fetchMock as any;

        const { container } = render(<CompareProjects />);

        const editButtons = container.querySelectorAll('button.h-8.w-8');
        await user.click(editButtons[0] as HTMLButtonElement);

        const dialog = await screen.findByRole('dialog');
        const inputs = within(dialog).getAllByRole('textbox');

        await user.type(inputs[0], 'Survey Team');
        await user.type(inputs[1], 'DOC-001');

        const trigger = within(dialog).getByRole('combobox');
        await user.click(trigger);
        await user.click(await screen.findByText('Survey'));

        await user.type(inputs[2], 'https://example.test/source');
        await user.click(within(dialog).getByRole('button', { name: /save source/i }));

        const parameterValueInput = within(dialog).getByPlaceholderText(
            /enter number/i,
        );
        await user.clear(parameterValueInput);
        await user.type(parameterValueInput, '650');

        await user.click(
            within(dialog).getByRole('button', { name: /save parameter changes/i }),
        );

        await waitFor(() => {
            expect(fetchMock).toHaveBeenCalledWith(
                '/fieldmark/compare/parameters/save',
                expect.objectContaining({
                    method: 'POST',
                }),
            );
        });

        const saveCall = fetchMock.mock.calls[1];
        expect(saveCall).toBeTruthy();
        const [, saveInit] = saveCall;
        expect(saveInit.method).toBe('POST');

        const body = JSON.parse(saveInit.body as string);
        expect(body.project_code).toBe('A100100');
        expect(body.source.source).toBe('Survey Team');
        expect(body.changes[0].parameter_id).toBe('param-1');

        await waitFor(() => {
            expect(
                fetchMock.mock.calls.some(
                    (call) => call[0] === '/fieldmark/compare/changelog/A100100',
                ),
            ).toBe(true);
        });
    });
});