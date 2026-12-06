import { render, screen } from '@/lib/testUtils';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import ProjectResultList from './ProjectResultList';

const visibleProjects = [
    {
        project_code: '100100',
        project_name: 'Project One',
    },
    {
        project_code: '200200',
        project_name: 'Project Two',
    },
    {
        project_code: '300300',
        project_name: 'Project Three',
    },
];

const visibleClusters = [
    {
        id: 'c-small',
        count: 4,
        center: { lat: 1, lng: 1 },
        bounds: { north: 2, south: 0, east: 2, west: 0 },
    },
    {
        id: 'c-large',
        count: 120,
        center: { lat: 10, lng: 10 },
        bounds: { north: 12, south: 8, east: 12, west: 8 },
    },
];

const setup = (overrides?: Partial<React.ComponentProps<typeof ProjectResultList>>) => {
    const props: React.ComponentProps<typeof ProjectResultList> = {
        visibleIndividualProjects: visibleProjects,
        visibleClusters: [],
        selectedProjects: [],
        onProjectSelectionToggle: vi.fn(),
        onZoomToProject: vi.fn(),
        onZoomToCluster: vi.fn(),
        onResetSearch: vi.fn(),
        onZoomToSearchBounds: vi.fn(),
        onCompareProjectsClick: vi.fn(),
        onProjectHover: vi.fn(),
        maxSelections: 2,
        hasPerformedSearch: false,
        isGlobalSearchActive: false,
        ...overrides,
    };

    return {
        ...render(<ProjectResultList {...props} />),
        props,
    };
};

describe('ProjectResultList', () => {
    it('renders empty state guidance for searched bounds when no projects are visible', () => {
        setup({
            visibleIndividualProjects: [],
            visibleClusters: [],
            hasPerformedSearch: true,
        });

        expect(
            screen.getByText(
                /you have scrolled out of view\. return to the searched bounds to see more projects\./i,
            ),
        ).toBeInTheDocument();
    });

    it('renders visible counts and clear bounds action', async () => {
        const user = userEvent.setup();
        const onResetSearch = vi.fn();

        setup({ onResetSearch, visibleClusters });

        expect(
            screen.getByText(/3 projects and 2 clusters visible on map\./i),
        ).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: /clear bounds/i }));

        expect(onResetSearch).toHaveBeenCalledTimes(1);
    });

    it('calls selection toggle when selecting an unselected project', async () => {
        const user = userEvent.setup();
        const onProjectSelectionToggle = vi.fn();

        setup({ onProjectSelectionToggle });

        const checkboxes = screen.getAllByRole('checkbox');
        await user.click(checkboxes[0]);

        expect(onProjectSelectionToggle).toHaveBeenCalledWith(visibleProjects[0]);
    });

    it('calls zoom callback for project row action', async () => {
        const user = userEvent.setup();
        const onZoomToProject = vi.fn();
        const onProjectSelectionToggle = vi.fn();

        setup({ onZoomToProject, onProjectSelectionToggle });

        const zoomButtons = screen.getAllByRole('button', {
            name: /zoom to project/i,
        });
        await user.click(zoomButtons[0]);

        expect(onZoomToProject).toHaveBeenCalledWith(visibleProjects[0]);
        expect(onProjectSelectionToggle).not.toHaveBeenCalled();
    });

    it('renders selected projects section and supports hover callbacks', async () => {
        const user = userEvent.setup();
        const onProjectHover = vi.fn();

        setup({
            selectedProjects: [visibleProjects[0]],
            onProjectHover,
        });

        const selectedName = screen.getByText('Project One');
        await user.hover(selectedName);
        expect(onProjectHover).toHaveBeenCalledWith('100100');

        await user.unhover(selectedName);
        expect(onProjectHover).toHaveBeenCalledWith(null);
    });

    it('disables unselected project checkboxes when max selection limit is reached', () => {
        setup({
            selectedProjects: [visibleProjects[0], visibleProjects[1]],
            maxSelections: 2,
        });

        expect(
            screen.getByText(/maximum of 2 projects selected/i),
        ).toBeInTheDocument();

        const unselectedCheckbox = screen.getByRole('checkbox', {
            name: /project three/i,
        });
        expect(unselectedCheckbox).toBeDisabled();
    });

    it('enables compare action only when projects are selected', async () => {
        const user = userEvent.setup();
        const onCompareProjectsClick = vi.fn();

        const { rerender } = setup({ onCompareProjectsClick });

        const compareButton = screen.getByRole('button', {
            name: /compare projects/i,
        });
        expect(compareButton).toBeDisabled();

        rerender(
            <ProjectResultList
                visibleIndividualProjects={visibleProjects}
                visibleClusters={[]}
                selectedProjects={[visibleProjects[0]]}
                onProjectSelectionToggle={vi.fn()}
                onZoomToProject={vi.fn()}
                onZoomToCluster={vi.fn()}
                onResetSearch={vi.fn()}
                onZoomToSearchBounds={vi.fn()}
                onCompareProjectsClick={onCompareProjectsClick}
                onProjectHover={vi.fn()}
                maxSelections={2}
                hasPerformedSearch={false}
                isGlobalSearchActive={false}
            />,
        );

        const enabledCompareButton = screen.getByRole('button', {
            name: /compare projects/i,
        });
        expect(enabledCompareButton).toBeEnabled();

        await user.click(enabledCompareButton);
        expect(onCompareProjectsClick).toHaveBeenCalledTimes(1);
    });

    it('shows cluster list sorted by cluster size and calls zoom callback', async () => {
        const user = userEvent.setup();
        const onZoomToCluster = vi.fn();

        setup({
            visibleIndividualProjects: [],
            visibleClusters,
            onZoomToCluster,
        });

        const clusterRows = screen.getAllByText(/cluster of .* projects?/i);
        expect(clusterRows[0]).toHaveTextContent('Cluster of 120 projects');
        expect(clusterRows[1]).toHaveTextContent('Cluster of 4 projects');

        const clusterZoomButtons = screen.getAllByRole('button', {
            name: /zoom to cluster/i,
        });
        await user.click(clusterZoomButtons[0]);

        expect(onZoomToCluster).toHaveBeenCalledWith(visibleClusters[1]);
    });

    it('shows global-search return button and handles click', async () => {
        const user = userEvent.setup();
        const onZoomToSearchBounds = vi.fn();

        setup({
            visibleIndividualProjects: [],
            visibleClusters,
            selectedProjects: [],
            hasPerformedSearch: true,
            isGlobalSearchActive: true,
            onZoomToSearchBounds,
        });

        const returnButton = screen.getByRole('button', {
            name: /return to global zoom level/i,
        });
        expect(returnButton).toBeInTheDocument();

        await user.click(returnButton);
        expect(onZoomToSearchBounds).toHaveBeenCalledTimes(1);

        // In global search mode, clusters are still listed.
        expect(screen.getByText(/2 visible clusters/i)).toBeInTheDocument();
    });

    it('hides compare button when no individual projects are visible', () => {
        setup({
            visibleIndividualProjects: [],
            visibleClusters,
        });

        expect(
            screen.queryByRole('button', { name: /compare projects/i }),
        ).not.toBeInTheDocument();
    });
});