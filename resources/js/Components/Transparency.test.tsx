import { render, screen } from '@/lib/testUtils';
import { describe, expect, it } from 'vitest';
import Transparency from './Transparency';

describe('Transparency', () => {
    it('keeps content interactive when map is idle and not loading', () => {
        render(
            <Transparency isMapMoving={false} isLoading={false}>
                <div>Overlay content</div>
            </Transparency>,
        );

        const wrapper = screen.getByText('Overlay content').parentElement;

        expect(wrapper).toHaveStyle({ opacity: '1', pointerEvents: 'auto' });
    });

    it('applies transparent non-interactive state when map is moving', () => {
        render(
            <Transparency isMapMoving isLoading={false}>
                <div>Overlay content</div>
            </Transparency>,
        );

        const wrapper = screen.getByText('Overlay content').parentElement;

        expect(wrapper).toHaveStyle({ opacity: '0', pointerEvents: 'none' });
    });

    it('applies transparent non-interactive state when loading', () => {
        render(
            <Transparency isMapMoving={false} isLoading>
                <div>Overlay content</div>
            </Transparency>,
        );

        const wrapper = screen.getByText('Overlay content').parentElement;

        expect(wrapper).toHaveStyle({ opacity: '0', pointerEvents: 'none' });
    });
});