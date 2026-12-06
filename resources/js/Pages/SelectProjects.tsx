import { PageProps } from '@/types';
import { router, usePage } from '@inertiajs/react';
import React, { useEffect, useRef, useState } from 'react';
import FloatingActionChip from '../Components/FloatingActionChip';
import FloatingLegend from '../Components/FloatingLegend';
import FloatingSettingsBar from '../Components/FloatingSettingsBar';
import LoadingOverlay from '../Components/LoadingOverlay';
import ParameterSearch from '../Components/ParameterSearch';
import ProjectResultList from '../Components/ProjectResultList';
import Transparency from '../Components/Transparency';
import WorldMap from '../Components/WorldMap';
import AppFrame from '../Layouts/AppFrame';
import {
    BoundsDTO,
    NumericOperator,
    VisibleCluster,
    WorldMapHandle,
} from '../types/types';

interface SelectProjectsPageProps extends PageProps {
    initialProjects: any[];
    initialBounds: BoundsDTO;
    countryCounts: {
        country: string;
        count: number;
    }[];
}

const GLOBAL_SEARCH_BOUNDS: BoundsDTO = {
    north: 85,
    south: -85,
    east: 200,
    west: -240,
};
const SelectProjects: React.FC = () => {
    const { props } = usePage<SelectProjectsPageProps>();
    const { initialProjects, initialBounds, countryCounts } = props;
    const [projects, setProjects] = useState<any[]>(initialProjects || []);
    const [currentMapBounds, setCurrentMapBounds] =
        useState<BoundsDTO>(initialBounds);
    const [lastSearchBounds, setLastSearchBounds] =
        useState<BoundsDTO>(initialBounds);
    const [currentZoom, setCurrentZoom] = useState<number>(4);
    const [isSearching, setIsSearching] = useState(false);
    const [isMapMoving, setIsMapMoving] = useState(false);
    const [parameterOptions, setParameterOptions] = useState<any[]>([]);
    const [selectedParameterTypeId, setSelectedParameterTypeId] = useState<
        string | null
    >(null);
    const [parameterProjects, setParameterProjects] = useState<any[]>([]);
    const [outsideBoundsCount, setOutsideBoundsCount] = useState(0);
    const [isGlobalParameterScope, setIsGlobalParameterScope] = useState(false);
    const [lastLocalSearchBounds, setLastLocalSearchBounds] =
        useState<BoundsDTO | null>(null);
    const [visibleIndividualProjects, setVisibleIndividualProjects] = useState<
        any[]
    >([]);
    const [visibleClusters, setVisibleClusters] = useState<VisibleCluster[]>(
        [],
    );
    const [selectedProjects, setSelectedProjects] = useState<any[]>([]);
    const [hoveredProjectKey, setHoveredProjectKey] = useState<string | null>(
        null,
    );
    const [showPopulated, setShowPopulated] = useState(true);
    const [activeSearchType, setActiveSearchType] = useState<
        'bounds' | 'parameter' | 'project' | null
    >(null);
    const [hasPerformedBoundsSearch, setHasPerformedBoundsSearch] =
        useState(false);
    const [parameterSearchKey, setParameterSearchKey] = useState(0);

    const mapRef = useRef<WorldMapHandle | null>(null);

    const isProjectInBounds = (project: any, bounds: BoundsDTO): boolean => {
        const lat = Number(project.latitude);
        const lng = Number(project.longitude);

        if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
            return false;
        }

        return (
            lat <= bounds.north &&
            lat >= bounds.south &&
            lng <= bounds.east &&
            lng >= bounds.west
        );
    };

    const getProjectKey = (project: any): string => {
        return String(project.project_code ?? project.project_id ?? '');
    };

    const toggleProjectSelection = (project: any) => {
        const projectKey = getProjectKey(project);

        if (!projectKey) return;

        setSelectedProjects((previous) => {
            const isAlreadySelected = previous.some(
                (selectedProject) =>
                    getProjectKey(selectedProject) === projectKey,
            );

            if (isAlreadySelected) {
                return previous.filter(
                    (selectedProject) =>
                        getProjectKey(selectedProject) !== projectKey,
                );
            }

            if (previous.length >= 5) {
                return previous;
            }

            return [...previous, project];
        });
    };

    const goToCompareProjects = () => {
        if (selectedProjects.length === 0) {
            return;
        }

        const projectCodes = selectedProjects
            .map((project) => project.project_code ?? project.project_id)
            .filter(Boolean)
            .join(',');

        if (!projectCodes) {
            return;
        }

        router.visit(
            route('fieldmark.compare', {
                projectCodes,
            }),
        );
    };

    const zoomToProjectFromList = (project: any) => {
        mapRef.current?.zoomToProject(project);
    };

    const zoomToClusterFromList = (cluster: VisibleCluster) => {
        mapRef.current?.zoomToCluster(cluster);
    };

    const zoomToSearchBoundsFromList = () => {
        mapRef.current?.zoomToBounds(lastSearchBounds);
    };

    const resetSearch = () => {
        setSelectedParameterTypeId(null);
        setHasPerformedBoundsSearch(false);
        setActiveSearchType(null);
        setParameterProjects([]);
        setOutsideBoundsCount(0);
        setSelectedProjects([]);
        setHoveredProjectKey(null);
        setVisibleClusters([]);
        setParameterSearchKey((previous) => previous + 1);

        if (isGlobalParameterScope) {
            const localBounds = lastLocalSearchBounds ?? currentMapBounds;

            setIsGlobalParameterScope(false);
            setLastSearchBounds(localBounds);
            mapRef.current?.zoomToBounds(localBounds);
            setProjects([]);
            mapRef.current?.clearProjects();
            return;
        }

        setLastSearchBounds(initialBounds);
        setProjects([]);
        mapRef.current?.clearProjects();
    };

    const searchGlobally = () => {
        if (!selectedParameterTypeId) return;
        setHasPerformedBoundsSearch(true);
        setLastLocalSearchBounds(lastSearchBounds);
        setIsGlobalParameterScope(true);
        setLastSearchBounds(GLOBAL_SEARCH_BOUNDS);
        if (parameterProjects.length > 0) {
            setProjects(parameterProjects);
            mapRef.current?.setProjects(parameterProjects, 'parameter');
        }
        mapRef.current?.zoomToWorld();
    };

    const returnToLocalScope = () => {
        if (!selectedParameterTypeId) return;

        const localBounds = lastLocalSearchBounds ?? currentMapBounds;
        const locallyScopedProjects = parameterProjects.filter((project) =>
            isProjectInBounds(project, localBounds),
        );

        setIsGlobalParameterScope(false);
        setLastSearchBounds(localBounds);
        setProjects(locallyScopedProjects);
        mapRef.current?.setProjects(locallyScopedProjects, 'parameter');
        mapRef.current?.zoomToBounds(localBounds);
    };

    const searchByBounds = async () => {
        if (isSearching) return;
        if (activeSearchType === 'project') return; // Skip bounds search if project search is active

        if (selectedParameterTypeId) {
            setIsGlobalParameterScope(false);
            setLastSearchBounds(currentMapBounds);
            setHasPerformedBoundsSearch(true);
            return;
        }

        setActiveSearchType('bounds');
        setIsSearching(true);

        try {
            const url = route('fieldmark.by-bounds', {
                north: currentMapBounds.north,
                south: currentMapBounds.south,
                east: currentMapBounds.east,
                west: currentMapBounds.west,
            });

            const response = await fetch(url);
            const data = await response.json();
            const rawProjects = data.data;

            setLastSearchBounds(currentMapBounds);
            setProjects(rawProjects);
            mapRef.current?.setProjects(rawProjects, 'bounds');

        } catch (error) {
            console.error('Error fetching projects by bounds:', error);
        } finally {
            setIsSearching(false);
            setHasPerformedBoundsSearch(true);
            setActiveSearchType(null);
        }
    };

    const getParameterOptions = async (terms: string) => {
        try {
            const url = route('fieldmark.parameter-options', {
                searchTerms: terms,
            });

            const response = await fetch(url);
            const data = await response.json();
            setParameterOptions(Array.isArray(data?.data) ? data.data : []);
        } catch (error) {
            console.error('Error fetching parameter options:', error);
            setParameterOptions([]);
        }
    };

    const searchByParameter = async (
        parameterTypeId: string,
        inputValue?: string | number,
        operator?: NumericOperator,
    ) => {
        if (isSearching) return;

        const shouldFilterDownCurrentProjects =
            hasPerformedBoundsSearch && !isGlobalParameterScope;
        const currentProjectKeys = new Set(
            projects.map((project) => getProjectKey(project)).filter(Boolean),
        );

        setSelectedParameterTypeId(parameterTypeId);
        setActiveSearchType('parameter');

        if (!hasPerformedBoundsSearch) {
            setHasPerformedBoundsSearch(true);
            setIsGlobalParameterScope(true);
            setLastLocalSearchBounds(null);
            setLastSearchBounds(GLOBAL_SEARCH_BOUNDS);
            mapRef.current?.zoomToWorld();
        }

        setIsSearching(true);

        try {
            let url;

            if (typeof inputValue === 'number') {
                if (!operator) {
                    throw new Error('Numeric search requires an operator');
                }

                url = route('fieldmark.by-parameter', {
                    parameter_type_id: parameterTypeId,
                    value: inputValue,
                    operator,
                });
            } else if (typeof inputValue === 'string') {
                url = route('fieldmark.by-parameter', {
                    parameter_type_id: parameterTypeId,
                    value: inputValue,
                });
            } else {
                url = route('fieldmark.by-parameter', {
                    parameter_type_id: parameterTypeId,
                });
            }

            const response = await fetch(url);
            const data = await response.json();
            const parameterResults = data.data ?? [];
            const scopedResults = shouldFilterDownCurrentProjects
                ? parameterResults.filter((project: any) =>
                      currentProjectKeys.has(getProjectKey(project)),
                  )
                : parameterResults;

            setProjects(scopedResults);
            setParameterProjects(parameterResults);
            mapRef.current?.setProjects(scopedResults, 'parameter');

            if (shouldFilterDownCurrentProjects) {
                setLastLocalSearchBounds(lastSearchBounds);
                setIsGlobalParameterScope(false);
            }
        } catch (error) {
            console.error('Error fetching projects by parameter:', error);
        } finally {
            setIsSearching(false);
        }
    };

    const searchByProject = async (projectCode: string) => {
        if (isSearching || !projectCode?.trim()) return;

        setSelectedParameterTypeId(null);
        setActiveSearchType('project');
        setIsGlobalParameterScope(true);
        setLastLocalSearchBounds(null);

        setIsSearching(true);

        try {
            const url = route('fieldmark.by-project', {
                project_code: projectCode,
            });

            const response = await fetch(url);
            const data = await response.json();
            const projectResults = data.data ?? [];

            setProjects(projectResults);
            setParameterProjects([]);
            setOutsideBoundsCount(0);
            mapRef.current?.setProjects(projectResults, 'parameter');

            const selectedProject = projectResults[0];
            const lat = Number(selectedProject?.latitude);
            const lng = Number(selectedProject?.longitude);

            if (Number.isFinite(lat) && Number.isFinite(lng)) {
                const pointBounds: BoundsDTO = {
                    north: lat + 0.3,
                    south: lat - 0.3,
                    east: lng + 0.3,
                    west: lng - 0.3,
                };

                setLastSearchBounds(pointBounds);
                mapRef.current?.zoomToBounds(pointBounds);
            }
        } catch (error) {
            console.error('Error fetching project by code:', error);
        } finally {
            setIsSearching(false);
        }
    };

    useEffect(() => {
        if (!selectedParameterTypeId) {
            setOutsideBoundsCount(0);
            return;
        }

        const outsideCount = parameterProjects.filter(
            (project) => !isProjectInBounds(project, lastSearchBounds),
        ).length;

        setOutsideBoundsCount(outsideCount);
    }, [selectedParameterTypeId, parameterProjects, lastSearchBounds]);

    const hasAnySearchTakenPlace =
        hasPerformedBoundsSearch || projects.length > 0 || activeSearchType === 'project';

    return (
        <AppFrame>
            <LoadingOverlay isSearching={isSearching} />
            <Transparency isMapMoving={isMapMoving} isLoading={isSearching}>
                <FloatingActionChip
                    visible={Boolean(
                        selectedParameterTypeId &&
                            outsideBoundsCount > 0 &&
                            !isGlobalParameterScope,
                    )}
                    message={`${outsideBoundsCount} projects that meet your criteria have been found outside this view.`}
                    actionLabel="Search globally"
                    onAction={searchGlobally}
                />
                <FloatingSettingsBar
                    showPopulated={showPopulated}
                    onShowPopulatedChange={setShowPopulated}
                />

                <div className="absolute left-5 top-5 z-[1100] flex w-[420px] flex-col gap-2 rounded-lg bg-gray-400/50 p-2 shadow-lg backdrop-blur-sm">
                    <ParameterSearch
                        key={parameterSearchKey}
                        parameterOptions={parameterOptions}
                        onUserInput={getParameterOptions}
                        onSearchButtonPressed={searchByParameter}
                        onResetSearch={resetSearch}
                        onProjectSearch={searchByProject}
                        hasLoadedProjects={projects.length > 0}
                        onSelectedParameterChange={(parameterId) => {
                            setSelectedParameterTypeId(parameterId);

                            if (!parameterId) {
                                setParameterProjects([]);
                                setOutsideBoundsCount(0);
                                setIsGlobalParameterScope(false);
                                setLastLocalSearchBounds(null);
                                setActiveSearchType(null);
                            }
                        }}
                    />

                    {!hasAnySearchTakenPlace && (
                        <div className="flex items-center gap-3 py-1">
                            <span className="h-px flex-1 bg-gray-500/40" />
                            <span className="text-xs font-medium uppercase tracking-wide text-gray-800">
                                or
                            </span>
                            <span className="h-px flex-1 bg-gray-500/40" />
                        </div>
                    )}

                    {!selectedParameterTypeId && !hasPerformedBoundsSearch && (
                        <button
                            onClick={searchByBounds}
                            disabled={isSearching}
                            className="w-full rounded bg-violet-600 px-2 py-2 font-semibold text-white hover:bg-violet-700 disabled:opacity-50"
                        >
                            Search by bounds
                        </button>
                    )}

                    <ProjectResultList
                        visibleIndividualProjects={visibleIndividualProjects}
                        visibleClusters={visibleClusters}
                        selectedProjects={selectedProjects}
                        onProjectSelectionToggle={toggleProjectSelection}
                        onZoomToProject={zoomToProjectFromList}
                        onZoomToCluster={zoomToClusterFromList}
                        onResetSearch={resetSearch}
                        onZoomToSearchBounds={zoomToSearchBoundsFromList}
                        onCompareProjectsClick={goToCompareProjects}
                        onProjectHover={setHoveredProjectKey}
                        maxSelections={5}
                        hasPerformedSearch={projects.length > 0}
                        isGlobalSearchActive={isGlobalParameterScope}
                    />
                </div>
            </Transparency>

            <div className="relative h-full w-full">
                <WorldMap
                    ref={mapRef}
                    mapCenter={{ lat: 20, lng: 0 }}
                    countryCounts={countryCounts}
                    selectedParameterTypeId={selectedParameterTypeId}
                    currentMapBounds={currentMapBounds}
                    showPopulated={showPopulated}
                    setCurrentMapBounds={setCurrentMapBounds}
                    setCurrentZoom={setCurrentZoom}
                    lastSearchBounds={lastSearchBounds}
                    hasPerformedBoundsSearch={hasPerformedBoundsSearch}
                    isGlobalParameterScope={isGlobalParameterScope}
                    selectedProjects={selectedProjects}
                    hoveredProjectKey={hoveredProjectKey}
                    onProjectMarkerClick={toggleProjectSelection}
                    isMapMoving={isMapMoving}
                    setIsMapMoving={setIsMapMoving}
                    onVisibleIndividualProjectsChange={
                        setVisibleIndividualProjects
                    }
                    onVisibleClustersChange={setVisibleClusters}
                />
                <FloatingLegend />
            </div>
        </AppFrame>
    );
};

export default SelectProjects;
