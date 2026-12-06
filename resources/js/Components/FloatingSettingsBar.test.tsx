import { render, screen } from '@/lib/testUtils';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import FloatingSettingsBar from './FloatingSettingsBar';

describe('FloatingSettingsBar', () => {
    it('renders label, switch, and settings button', () => {
        const onShowPopulatedChange = vi.fn();

        render(
            <FloatingSettingsBar
                showPopulated={false}
                onShowPopulatedChange={onShowPopulatedChange}
            />,
        );

        expect(screen.getByText('Show populated only')).toBeInTheDocument();
        expect(
            screen.getByRole('switch', { name: /show populated only/i }),
        ).toBeInTheDocument();
        expect(
            screen.getByRole('button', { name: /settings/i }),
        ).toBeInTheDocument();
    });

    it('reflects checked state from props', () => {
        const onShowPopulatedChange = vi.fn();

        const { rerender } = render(
            <FloatingSettingsBar
                showPopulated={false}
                onShowPopulatedChange={onShowPopulatedChange}
            />,
        );

        expect(
            screen.getByRole('switch', { name: /show populated only/i }),
        ).toHaveAttribute('aria-checked', 'false');

        rerender(
            <FloatingSettingsBar
                showPopulated
                onShowPopulatedChange={onShowPopulatedChange}
            />,
        );

        expect(
            screen.getByRole('switch', { name: /show populated only/i }),
        ).toHaveAttribute('aria-checked', 'true');
    });

    it('calls onShowPopulatedChange when switch is toggled', async () => {
        const user = userEvent.setup();
        const onShowPopulatedChange = vi.fn();

        render(
            <FloatingSettingsBar
                showPopulated={false}
                onShowPopulatedChange={onShowPopulatedChange}
            />,
        );

        await user.click(
            screen.getByRole('switch', { name: /show populated only/i }),
        );

        expect(onShowPopulatedChange).toHaveBeenCalledTimes(1);
        expect(onShowPopulatedChange).toHaveBeenCalledWith(true);
    });
});
