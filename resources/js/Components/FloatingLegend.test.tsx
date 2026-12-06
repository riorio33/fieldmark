import { render, screen } from '@/lib/testUtils';
import { describe, expect, it } from 'vitest';
import FloatingLegend from './FloatingLegend';

describe('FloatingLegend', () => {
    it('renders the legend title', () => {
        render(<FloatingLegend />);

        expect(screen.getByText('Legend')).toBeInTheDocument();
    });

    it('renders all expected legend labels', () => {
        render(<FloatingLegend />);

        expect(screen.getByText('Selected')).toBeInTheDocument();
        expect(screen.getByText('Hovered')).toBeInTheDocument();
        expect(screen.getByText('Populated Project')).toBeInTheDocument();
        expect(
            screen.getByText('Empty Project'),
        ).toBeInTheDocument();
    });

    it('renders one list item per legend entry', () => {
        render(<FloatingLegend />);

        expect(screen.getAllByRole('listitem')).toHaveLength(4);
    });
});