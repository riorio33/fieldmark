import { ChevronRight, LocateFixed, TextSearch } from 'lucide-react';
import React from 'react';
import { VisibleCluster } from '../types/types';

interface ProjectResultListProps {
    visibleIndividualProjects: any[];
    visibleClusters?: VisibleCluster[];
    selectedProjects: any[];
    onProjectSelectionToggle: (project: any) => void;
    onZoomToProject?: (project: any) => void;
    onZoomToCluster?: (cluster: VisibleCluster) => void;
    onResetSearch: () => void;
    onZoomToSearchBounds?: () => void;
    onCompareProjectsClick: () => void;
    onProjectHover?: (projectKey: string | null) => void;
    maxSelections?: number;
    hasPerformedSearch?: boolean;
    isGlobalSearchActive?: boolean;
}

const ProjectResultList: React.FC<ProjectResultListProps> = ({
    visibleIndividualProjects,
    visibleClusters = [],
    selectedProjects,
    onProjectSelectionToggle,
    onZoomToProject,
    onZoomToCluster,
    onResetSearch,
    onZoomToSearchBounds,
    onCompareProjectsClick,
    onProjectHover,
    maxSelections = 5,
    hasPerformedSearch = false,
    isGlobalSearchActive = false,
}) => {
    const getProjectKey = (project: any): string => {
        return String(project.project_code ?? project.project_id ?? '');
    };

    const isSelected = (project: any): boolean => {
        const projectKey = getProjectKey(project);
        return selectedProjects.some(
            (selectedProject) => getProjectKey(selectedProject) === projectKey,
        );
    };

    const visibleUnselectedProjects = visibleIndividualProjects.filter(
        (project) => !isSelected(project),
    );
    const sortedVisibleClusters = [...visibleClusters].sort(
        (a, b) => b.count - a.count,
    );

    const getClusterDensityStyles = (
        count: number,
    ): { backgroundColor: string; color: string; borderLeftColor: string } => {
        if (count > 100) {
            return {
                backgroundColor: '#fff7ed',
                color: '#9a3412',
                borderLeftColor: '#fb923c',
            };
        }

        if (count > 10) {
            return {
                backgroundColor: '#fefce8',
                color: '#713f12',
                borderLeftColor: '#facc15',
            };
        }

        return {
            backgroundColor: '#f0fdf4',
            color: '#14532d',
            borderLeftColor: '#4ade80',
        };
    };

    const isSelectionLimitReached = selectedProjects.length >= maxSelections;

    return (
        <div className="m-1 max-h-[500px] overflow-y-auto rounded-md border border-gray-200 bg-white/80">
            <div className="sticky top-0 z-20 bg-white">
                {(visibleIndividualProjects.length > 0 ||
                    sortedVisibleClusters.length > 0) && (
                    <div className="flex items-center justify-between gap-2 border-b border-gray-300 bg-white p-1 px-3">
                        <p className="text-xs font-semibold text-gray-600">
                            {visibleIndividualProjects.length} project
                            {visibleIndividualProjects.length > 1
                                ? 's'
                                : ''}{' '}
                            and {sortedVisibleClusters.length} cluster
                            {sortedVisibleClusters.length !== 1 ? 's' : ''}{' '}
                            visible on map.
                        </p>
                        <button
                            className="rounded bg-violet-600 p-0 p-2 text-xs font-semibold text-white transition-colors hover:bg-violet-700"
                            onClick={onResetSearch}
                        >
                            Clear Bounds
                        </button>
                    </div>
                )}
                {selectedProjects.length > 0 && (
                    <ul className="divide-y divide-violet-300/70 border-b border-violet-300/70 bg-violet-600">
                        {selectedProjects.map((project, index) => (
                            <li
                                key={`${getProjectKey(project)}-selected-${index}`}
                                className="flex items-center gap-2 px-2 py-1 text-xs text-white"
                                onMouseEnter={() =>
                                    onProjectHover?.(getProjectKey(project))
                                }
                                onMouseLeave={() => onProjectHover?.(null)}
                            >
                                <input
                                    type="checkbox"
                                    checked={true}
                                    onChange={() =>
                                        onProjectSelectionToggle(project)
                                    }
                                    className="h-3 w-3 cursor-pointer"
                                />
                                <span className="truncate font-semibold">
                                    {project.project_name ??
                                        project.project_code ??
                                        'Unnamed Project'}
                                </span>
                                <button
                                    type="button"
                                    className="ml-auto rounded p-1 text-white/90 transition-colors hover:bg-violet-700 hover:text-white"
                                    onClick={() => onZoomToProject?.(project)}
                                    aria-label="Zoom to project"
                                    title="Zoom to project"
                                >
                                    <LocateFixed className="h-4 w-4" />
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>

            {isSelectionLimitReached && (
                <div className="border-b border-gray-200 bg-gray-100 px-3 py-1 text-xs text-gray-600">
                    Maximum of {maxSelections} projects selected.
                </div>
            )}

            {visibleIndividualProjects.length === 0 ? (
                <div className="flex h-[200px] flex-col items-center justify-center gap-3 text-sm text-gray-500">
                    <TextSearch className="h-10 w-10" />
                    <div className="flex flex-col gap-3 px-10">
                        <span className="text-center">
                            {sortedVisibleClusters.length > 0
                                ? 'Zoom into a cluster to reveal individual projects, then select up to ' +
                                  maxSelections +
                                  ' to compare.'
                                : hasPerformedSearch
                                ? 'You have scrolled out of view. Return to the searched bounds to see more projects.'
                                : 'Conduct a search to see individual projects here and select up to ' +
                                  maxSelections +
                                  ' to compare.'}
                        </span>
                        {(sortedVisibleClusters.length > 0 ||
                            selectedProjects.length > 0 ||
                            hasPerformedSearch) && (
                            <div className="flex flex-col gap-2">
                                {onZoomToSearchBounds && (
                                    <button
                                        type="button"
                                        onClick={onZoomToSearchBounds}
                                        className="rounded bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-violet-700"
                                    >
                                        {isGlobalSearchActive
                                            ? 'Return to global zoom level'
                                            : 'Zoom to Searched Bounds'}
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={onResetSearch}
                                    className="rounded bg-gray-400 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-gray-500"
                                >
                                    Clear Bounds
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            ) : visibleUnselectedProjects.length === 0 ? (
                <div className="px-3 py-3 text-sm text-gray-500">
                    All visible projects are selected.
                </div>
            ) : (
                <ul className="divide-y divide-gray-400/50">
                    {visibleUnselectedProjects.map((project, index) => (
                        <li
                            key={`${getProjectKey(project)}-visible-${index}`}
                            className={`group px-3 py-2 text-sm transition-colors ${
                                isSelectionLimitReached
                                    ? 'cursor-not-allowed bg-gray-100 text-gray-400'
                                    : 'text-gray-700 hover:bg-violet-50'
                            }`}
                            onMouseEnter={() =>
                                onProjectHover?.(getProjectKey(project))
                            }
                            onMouseLeave={() => onProjectHover?.(null)}
                        >
                            <label
                                className={`flex items-start gap-2 ${
                                    isSelectionLimitReached
                                        ? 'cursor-not-allowed'
                                        : 'cursor-pointer'
                                }`}
                            >
                                <input
                                    type="checkbox"
                                    checked={false}
                                    disabled={isSelectionLimitReached}
                                    onChange={() =>
                                        onProjectSelectionToggle(project)
                                    }
                                    className="mt-1 h-4 w-4"
                                />
                                <div>
                                    <div className="font-medium">
                                        {project.project_name ??
                                            project.project_code ??
                                            'Unnamed Project'}
                                    </div>
                                    {(project.project_code ||
                                        project.project_id) && (
                                        <div
                                            className={`text-xs ${
                                                isSelectionLimitReached
                                                    ? 'text-gray-400'
                                                    : 'text-gray-500 group-hover:text-gray-600'
                                            }`}
                                        >
                                            {project.project_code ??
                                                project.project_id}
                                        </div>
                                    )}
                                </div>
                                <button
                                    type="button"
                                    className="ml-auto rounded p-1 text-gray-500 transition-colors hover:bg-violet-100 hover:text-violet-700"
                                    onClick={(e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        onZoomToProject?.(project);
                                    }}
                                    aria-label="Zoom to project"
                                    title="Zoom to project"
                                >
                                    <LocateFixed className="h-4 w-4" />
                                </button>
                            </label>
                        </li>
                    ))}
                </ul>
            )}

            {sortedVisibleClusters.length > 0 && (
                <div className="border-t border-gray-300 bg-slate-50 py-2">
                    <div
                        className={`border-y border-slate-200 bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700 ${visibleIndividualProjects.length > 0 ? 'bottom-[56px]' : 'bottom-0'}`}
                    >
                        {sortedVisibleClusters.length} visible cluster
                        {sortedVisibleClusters.length > 1 ? 's' : ''}
                    </div>
                    <ul className="ml-2 mt-2 divide-y divide-slate-200 rounded-l-md border border-slate-200 bg-white">
                        {sortedVisibleClusters.map((cluster) => {
                            const clusterDensityStyles =
                                getClusterDensityStyles(cluster.count);

                            return (
                                <li
                                    key={cluster.id}
                                    className="flex items-center justify-between gap-2 border-l-4 px-2 py-1.5 text-xs"
                                    style={clusterDensityStyles}
                                >
                                    <span className="ml-1 font-medium">
                                        Cluster of {cluster.count} project
                                        {cluster.count > 1 ? 's' : ''}
                                    </span>
                                    <button
                                        type="button"
                                        className="rounded p-1 text-slate-600 transition-colors hover:bg-slate-100 hover:text-violet-700"
                                        onClick={() =>
                                            onZoomToCluster?.(cluster)
                                        }
                                        aria-label="Zoom to cluster"
                                        title="Zoom to cluster"
                                    >
                                        <LocateFixed className="mr-1 h-4 w-4" />
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            )}

            {visibleIndividualProjects.length > 0 && (
                <div className="sticky bottom-0 z-20 border-t border-gray-300 bg-white/95 p-2 backdrop-blur-sm">
                    <button
                        type="button"
                        disabled={selectedProjects.length === 0}
                        onClick={onCompareProjectsClick}
                        className="w-full rounded-md bg-violet-600 px-3 py-2 text-sm font-semibold text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-500"
                    >
                        <div className="flex items-center justify-center gap-1">
                            Compare Projects
                            <ChevronRight />
                        </div>
                    </button>
                </div>
            )}
        </div>
    );
};

export default ProjectResultList;
