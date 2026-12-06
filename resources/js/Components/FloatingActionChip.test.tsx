import { render, screen } from '@/lib/testUtils';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import FloatingActionChip from './FloatingActionChip';

describe('FloatingActionChip', () => {
    it('renders hidden state with disabled action when not visible', () => {
        const onAction = vi.fn();

        render(
            <FloatingActionChip
                visible={false}
                message="Projects found outside view"
                actionLabel="Search globally"
                onAction={onAction}
            />,
        );

        const chipMessage = screen.getByText('Projects found outside view');
        const chipContainer = chipMessage.closest('div');
        const actionButton = screen
            .getByText('Search globally')
            .closest('button');

        expect(chipContainer).toHaveAttribute('aria-hidden', 'true');
        expect(actionButton).toBeDisabled();
    });

    it('renders visible state with enabled action button', () => {
        const onAction = vi.fn();

        render(
            <FloatingActionChip
                visible
                message="Global search is active"
                actionLabel="Switch back to local scope"
                onAction={onAction}
            />,
        );

        const chipMessage = screen.getByText('Global search is active');
        const chipContainer = chipMessage.closest('div');

        expect(chipContainer).toHaveAttribute('aria-hidden', 'false');
        expect(
            screen.getByRole('button', { name: /switch back to local scope/i }),
        ).toBeEnabled();
    });

    it('calls onAction when the visible action button is clicked', async () => {
        const user = userEvent.setup();
        const onAction = vi.fn();

        render(
            <FloatingActionChip
                visible
                message="Projects found outside view"
                actionLabel="Search globally"
                onAction={onAction}
            />,
        );

        await user.click(screen.getByRole('button', { name: /search globally/i }));

        expect(onAction).toHaveBeenCalledTimes(1);
    });
});