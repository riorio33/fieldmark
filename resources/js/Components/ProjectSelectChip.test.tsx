import { render, screen, waitFor } from '@/lib/testUtils';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ProjectSelectChip from './ProjectSelectChip';

vi.mock('../utils/useDebounce', () => ({
    useDebounce: (value: string) => value,
}));

describe('ProjectSelectChip', () => {
    const originalRoute = window.route;
    const originalFetch = global.fetch;

    beforeEach(() => {
        window.route = vi.fn((_name: string, params?: { searchTerm?: string }) => {
            return `/fieldmark/project-options?searchTerm=${params?.searchTerm ?? ''}`;
        }) as any;
    });

    afterEach(() => {
        window.route = originalRoute;
        global.fetch = originalFetch;
    });

    it('shows minimum character guidance before searching', async () => {
        const user = userEvent.setup();

        render(<ProjectSelectChip />);

        await user.type(
            screen.getByPlaceholderText(/search by project name or number/i),
            'a',
        );

        expect(screen.getByText('Type at least 2 characters')).toBeInTheDocument();
    });

    it('fetches and displays project options for valid query', async () => {
        const user = userEvent.setup();
        const fetchMock = vi.fn().mockResolvedValue({
            json: async () => ({
                data: [
                    {
                        project_code: '12345',
                        project_name: 'Project Alpha',
                    },
                ],
            }),
        });

        global.fetch = fetchMock as any;

        render(<ProjectSelectChip />);

        await user.type(
            screen.getByPlaceholderText(/search by project name or number/i),
            'ab',
        );

        await waitFor(() => {
            expect(fetchMock).toHaveBeenCalledTimes(1);
        });
        expect(
            screen.getByRole('button', { name: /project alpha/i }),
        ).toBeInTheDocument();
    });

    it('selects and clears a project via callback', async () => {
        const user = userEvent.setup();
        const onProjectSelect = vi.fn();
        const fetchMock = vi.fn().mockResolvedValue({
            json: async () => ({
                data: [
                    {
                        project_code: '12345',
                        project_name: 'Project Alpha',
                    },
                ],
            }),
        });

        global.fetch = fetchMock as any;

        render(<ProjectSelectChip onProjectSelect={onProjectSelect} />);

        await user.type(
            screen.getByPlaceholderText(/search by project name or number/i),
            'ab',
        );

        const projectOption = await screen.findByRole('button', {
            name: /project alpha/i,
        });
        await user.click(projectOption);

        expect(onProjectSelect).toHaveBeenCalledWith({
            project_code: '12345',
            project_name: 'Project Alpha',
        });
        expect(screen.getByText('Project Alpha')).toBeInTheDocument();
        expect(screen.getByText('12345')).toBeInTheDocument();

        const clearButton = screen.getByRole('button');
        await user.click(clearButton);

        expect(onProjectSelect).toHaveBeenCalledWith(null);
        expect(
            screen.getByPlaceholderText(/search by project name or number/i),
        ).toBeInTheDocument();
    });
});