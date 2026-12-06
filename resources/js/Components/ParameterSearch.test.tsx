import { render, screen } from '@/lib/testUtils';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import ParameterSearch from './ParameterSearch';

vi.mock('../utils/useDebounce', () => ({
    useDebounce: (value: string) => value,
}));

vi.mock('./ProjectSelectChip', () => ({
    default: ({ onProjectSelect }: { onProjectSelect?: (project: any) => void }) => (
        <button
            type="button"
            onClick={() =>
                onProjectSelect?.({
                    project_code: '900900',
                    project_name: 'Picked Project',
                })
            }
        >
            Pick project
        </button>
    ),
}));

const parameterOptions = [
    {
        id: 'string-param-id',
        name: 'Client',
        data_type: 'string',
    },
];

const setup = (overrides?: Partial<React.ComponentProps<typeof ParameterSearch>>) => {
    const props: React.ComponentProps<typeof ParameterSearch> = {
        parameterOptions,
        onUserInput: vi.fn().mockResolvedValue(undefined),
        onResetSearch: vi.fn(),
        onSearchButtonPressed: vi.fn(),
        onProjectSearch: vi.fn(),
        onSelectedParameterChange: vi.fn(),
        hasLoadedProjects: false,
        ...overrides,
    };

    return {
        ...render(<ParameterSearch {...props} />),
        props,
    };
};

describe('ParameterSearch', () => {
    it('renders suggested parameter buttons when nothing is selected', () => {
        setup();

        expect(
            screen.getByRole('button', { name: /project/i }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole('button', { name: /building use/i }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole('button', { name: /^client$/i }),
        ).toBeInTheDocument();
    });

    it('applies a string filter via suggested parameter flow', async () => {
        const user = userEvent.setup();
        const onSearchButtonPressed = vi.fn();
        const onSelectedParameterChange = vi.fn();

        setup({ onSearchButtonPressed, onSelectedParameterChange });

        await user.click(screen.getByRole('button', { name: /^client$/i }));

        expect(onSelectedParameterChange).toHaveBeenCalledWith(
            '799a57f7-bf3f-483d-9964-df098f3473e5',
        );

        const applyButton = screen.getByRole('button', { name: /apply filter/i });
        expect(applyButton).toBeDisabled();

        await user.type(
            screen.getByPlaceholderText(/type a word, substring or phrase/i),
            'acme',
        );

        expect(applyButton).toBeEnabled();
        await user.click(applyButton);

        expect(onSearchButtonPressed).toHaveBeenCalledTimes(1);
        expect(onSearchButtonPressed).toHaveBeenCalledWith(
            '799a57f7-bf3f-483d-9964-df098f3473e5',
            'acme',
            '=',
        );
    });

    it('searches by selected project when project mode is active', async () => {
        const user = userEvent.setup();
        const onProjectSearch = vi.fn();

        setup({ onProjectSearch });

        await user.click(screen.getByRole('button', { name: /^project$/i }));

        const projectSearchButton = screen.getByRole('button', {
            name: /search for this project/i,
        });
        expect(projectSearchButton).toBeDisabled();

        await user.click(screen.getByRole('button', { name: /pick project/i }));
        expect(projectSearchButton).toBeEnabled();

        await user.click(projectSearchButton);

        expect(onProjectSearch).toHaveBeenCalledTimes(1);
        expect(onProjectSearch).toHaveBeenCalledWith('900900');
    });
});