import { render, screen } from '@/lib/testUtils';
import { describe, expect, it } from 'vitest';
import LoadingOverlay from './LoadingOverlay';

describe('LoadingOverlay', () => {
    it('does not render overlay when search is not active', () => {
        const { container } = render(<LoadingOverlay isSearching={false} />);

        expect(screen.queryByText('Loading…')).not.toBeInTheDocument();
        expect(container.querySelector('.animate-spin')).not.toBeInTheDocument();
    });

    it('renders loading message and spinner when searching', () => {
        const { container } = render(<LoadingOverlay isSearching />);

        expect(screen.getByText('Loading…')).toBeInTheDocument();
        expect(container.querySelector('.animate-spin')).toBeInTheDocument();
    });
});