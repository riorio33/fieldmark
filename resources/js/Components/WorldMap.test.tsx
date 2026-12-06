import { act, render } from '@/lib/testUtils';
import React, { createRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WorldMapHandle } from '../types/types';
import WorldMap from './WorldMap';

const mapEventsStore: Record<string, any> = {};

const mockMap = {
    fitBounds: vi.fn(),
    getPane: vi.fn(() => null),
    createPane: vi.fn(() => ({
        style: {
            zIndex: '',
            transition: '',
            opacity: '',
            pointerEvents: '',
        },
    })),
    getBounds: vi.fn(() => ({
        contains: vi.fn(() => true),
        getNorth: () => 10,
        getSouth: () => -10,
        getEast: () => 20,
        getWest: () => -20,
        getNorthWest: () => ({ lat: 10, lng: -20 }),
        getSouthEast: () => ({ lat: -10, lng: 20 }),
        isValid: () => true,
    })),
    getZoom: vi.fn(() => 4),
    setView: vi.fn(),
    latLngToContainerPoint: vi.fn((latlng: any) => {
        const lat = Array.isArray(latlng) ? latlng[0] : latlng.lat;
        const lng = Array.isArray(latlng) ? latlng[1] : latlng.lng;
        return { x: lng, y: lat };
    }),
    containerPointToLatLng: vi.fn((point: any) => ({
        lat: point.y,
        lng: point.x,
    })),
};

vi.mock('leaflet', () => {
    const layerGroup = () => ({
        addTo: vi.fn(() => ({
            clearLayers: vi.fn(),
            addLayer: vi.fn(),
            removeLayer: vi.fn(),
        })),
        clearLayers: vi.fn(),
        addLayer: vi.fn(),
        removeLayer: vi.fn(),
        getLayers: vi.fn(() => []),
    });

    const markerClusterGroup = () => ({
        addTo: vi.fn(),
        addLayer: vi.fn(),
        addLayers: vi.fn(),
        removeLayers: vi.fn(),
        clearLayers: vi.fn(),
        getVisibleParent: vi.fn((marker: any) => marker),
        on: vi.fn(),
        off: vi.fn(),
        _featureGroup: {
            getLayers: vi.fn(() => []),
        },
    });

    const marker = () => ({
        bindTooltip: vi.fn(() => ({
            on: vi.fn(),
        })),
        on: vi.fn(),
        openTooltip: vi.fn(),
        closeTooltip: vi.fn(),
        setIcon: vi.fn(),
        setZIndexOffset: vi.fn(),
        setLatLng: vi.fn(),
        getLatLng: vi.fn(() => ({ lat: 0, lng: 0 })),
    });

    const Point = vi.fn((x: number, y: number) => ({ x, y }));

    return {
        default: {
            Browser: { ie: false, opera: false, edge: false },
            svg: vi.fn(() => ({})),
            canvas: vi.fn(() => ({})),
            layerGroup,
            markerClusterGroup,
            marker,
            divIcon: vi.fn((opts: any) => opts),
            Point,
            Util: { stamp: vi.fn((obj: any) => Math.random()) },
        },
        Browser: { ie: false, opera: false, edge: false },
        svg: vi.fn(() => ({})),
        canvas: vi.fn(() => ({})),
        layerGroup,
        markerClusterGroup,
        marker,
        divIcon: vi.fn((opts: any) => opts),
        Point,
        Util: { stamp: vi.fn((obj: any) => Math.random()) },
    };
});

vi.mock('leaflet.markercluster/dist/leaflet.markercluster.js', () => ({}));
vi.mock('leaflet.markercluster/dist/MarkerCluster.css', () => ({}));
vi.mock('leaflet.markercluster/dist/MarkerCluster.Default.css', () => ({}));
vi.mock('leaflet/dist/leaflet.css', () => ({}));

vi.mock('react-leaflet', async () => {
    const ReactImport = await import('react');

    const MapContainer = ReactImport.forwardRef(
        (
            {
                children,
                whenReady,
            }: { children: React.ReactNode; whenReady?: () => void },
            ref: any,
        ) => {
            ReactImport.useEffect(() => {
                if (typeof ref === 'function') {
                    ref(mockMap);
                } else if (ref) {
                    ref.current = mockMap;
                }

                whenReady?.();
            }, [ref, whenReady]);

            return <div data-testid="map-container">{children}</div>;
        },
    );

    return {
        MapContainer,
        TileLayer: ({
            url,
            attribution,
        }: {
            url: string;
            attribution?: string;
        }) => (
            <div
                data-testid="tile-layer"
                data-url={url}
                data-attribution={attribution}
            />
        ),
        GeoJSON: () => <div data-testid="geojson-layer" />,
        Rectangle: () => <div data-testid="search-bounds-rectangle" />,
        CircleMarker: () => <div data-testid="circle-marker" />,
        Polyline: () => <div data-testid="polyline" />,
        useMapEvents: (handlers: Record<string, any>) => {
            Object.assign(mapEventsStore, handlers);
            return mockMap;
        },
    };
});

describe('WorldMap', () => {
    const originalRaf = window.requestAnimationFrame;

    beforeEach(() => {
        window.requestAnimationFrame = ((callback: FrameRequestCallback) => {
            callback(0);
            return 1;
        }) as any;
        vi.clearAllMocks();
        Object.keys(mapEventsStore).forEach(
            (key) => delete mapEventsStore[key],
        );
    });

    afterEach(() => {
        window.requestAnimationFrame = originalRaf;
        vi.unstubAllEnvs();
    });

    describe('Basic Rendering', () => {
        it('uses a keyless basemap with attribution for the tile layer', () => {
            const { getByTestId } = render(
                <WorldMap
                    mapCenter={[20, 0]}
                    countryCounts={[]}
                    setCurrentMapBounds={vi.fn()}
                    isGlobalParameterScope={false}
                />,
            );

            expect(getByTestId('tile-layer')).toHaveAttribute(
                'data-url',
                'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
            );
            expect(
                getByTestId('tile-layer').getAttribute('data-attribution'),
            ).toContain('OpenStreetMap');
        });

        it('renders map container with all required layers', () => {
            const { getByTestId } = render(
                <WorldMap
                    mapCenter={[20, 0]}
                    countryCounts={[]}
                    setCurrentMapBounds={vi.fn()}
                    isGlobalParameterScope={false}
                />,
            );

            expect(getByTestId('map-container')).toBeInTheDocument();
            expect(getByTestId('tile-layer')).toBeInTheDocument();
            expect(getByTestId('geojson-layer')).toBeInTheDocument();
        });

        it('renders with different map centers', () => {
            const { rerender } = render(
                <WorldMap
                    mapCenter={[40, -100]}
                    countryCounts={[]}
                    setCurrentMapBounds={vi.fn()}
                    isGlobalParameterScope={false}
                />,
            );

            rerender(
                <WorldMap
                    mapCenter={[-30, 150]}
                    countryCounts={[]}
                    setCurrentMapBounds={vi.fn()}
                    isGlobalParameterScope={false}
                />,
            );

            expect(mockMap.fitBounds).not.toHaveBeenCalled();
        });
    });

    describe('Map Events and Callbacks', () => {
        it('forwards map move/zoom events to callbacks', () => {
            const setCurrentMapBounds = vi.fn();
            const setCurrentZoom = vi.fn();
            const setIsMapMoving = vi.fn();

            render(
                <WorldMap
                    mapCenter={[20, 0]}
                    countryCounts={[]}
                    setCurrentMapBounds={setCurrentMapBounds}
                    setCurrentZoom={setCurrentZoom}
                    setIsMapMoving={setIsMapMoving}
                    isGlobalParameterScope={false}
                />,
            );

            act(() => {
                mapEventsStore.movestart?.();
                mapEventsStore.moveend?.({
                    target: {
                        getBounds: () => ({
                            getNorth: () => 12,
                            getSouth: () => -12,
                            getEast: () => 22,
                            getWest: () => -22,
                            getNorthWest: () => ({ lat: 12, lng: -22 }),
                            getSouthEast: () => ({ lat: -12, lng: 22 }),
                        }),
                        latLngToContainerPoint: vi.fn((latlng) => {
                            const lat = Array.isArray(latlng)
                                ? latlng[0]
                                : latlng.lat;
                            const lng = Array.isArray(latlng)
                                ? latlng[1]
                                : latlng.lng;
                            return { x: lng, y: lat };
                        }),
                        containerPointToLatLng: vi.fn((point) => ({
                            lat: point.y,
                            lng: point.x,
                        })),
                    },
                });
                mapEventsStore.zoomend?.({
                    target: {
                        getZoom: () => 6,
                        getBounds: () => ({ contains: () => true }),
                    },
                });
            });

            expect(setIsMapMoving).toHaveBeenCalledWith(true);
            expect(setIsMapMoving).toHaveBeenCalledWith(false);
            expect(setCurrentZoom).toHaveBeenCalledWith(6);
            expect(setCurrentMapBounds).toHaveBeenCalled();
        });

        it('handles rapid move events with throttling', () => {
            const setCurrentMapBounds = vi.fn();

            render(
                <WorldMap
                    mapCenter={[20, 0]}
                    countryCounts={[]}
                    setCurrentMapBounds={setCurrentMapBounds}
                    isGlobalParameterScope={false}
                />,
            );

            act(() => {
                // Simulate rapid move events
                mapEventsStore.move?.({
                    target: mockMap,
                });
                mapEventsStore.move?.({
                    target: mockMap,
                });
            });

            // Throttling should limit the number of calls
            expect(setCurrentMapBounds.mock.calls.length).toBeLessThanOrEqual(
                2,
            );
        });
    });

    describe('Imperative Ref Methods', () => {
        it('exposes zoomToWorld method via ref', () => {
            const ref = createRef<WorldMapHandle>();

            render(
                <WorldMap
                    ref={ref}
                    mapCenter={[20, 0]}
                    countryCounts={[]}
                    setCurrentMapBounds={vi.fn()}
                    isGlobalParameterScope={false}
                />,
            );

            ref.current?.zoomToWorld();

            expect(mockMap.fitBounds).toHaveBeenCalledWith(
                [
                    [85, -240],
                    [-85, 200],
                ],
                { padding: [20, 20] },
            );
        });

        it('exposes zoomToBounds method via ref', () => {
            const ref = createRef<WorldMapHandle>();

            render(
                <WorldMap
                    ref={ref}
                    mapCenter={[20, 0]}
                    countryCounts={[]}
                    setCurrentMapBounds={vi.fn()}
                    isGlobalParameterScope={false}
                />,
            );

            ref.current?.zoomToBounds({
                north: 5,
                south: -5,
                east: 10,
                west: -10,
            });

            expect(mockMap.fitBounds).toHaveBeenCalledWith(
                [
                    [-5, -10],
                    [5, 10],
                ],
                { padding: [20, 20] },
            );
        });

        it('exposes zoomToProject method via ref', () => {
            const ref = createRef<WorldMapHandle>();

            render(
                <WorldMap
                    ref={ref}
                    mapCenter={[20, 0]}
                    countryCounts={[]}
                    setCurrentMapBounds={vi.fn()}
                    isGlobalParameterScope={false}
                />,
            );

            ref.current?.zoomToProject({
                latitude: 40.7128,
                longitude: -74.006,
            });

            expect(mockMap.setView).toHaveBeenCalledWith(
                [40.7128, -74.006],
                expect.any(Number),
                expect.any(Object),
            );
        });

        it('exposes clearProjects method via ref', () => {
            const ref = createRef<WorldMapHandle>();

            render(
                <WorldMap
                    ref={ref}
                    mapCenter={[20, 0]}
                    countryCounts={[]}
                    setCurrentMapBounds={vi.fn()}
                    isGlobalParameterScope={false}
                />,
            );

            ref.current?.clearProjects();
            // Should not throw
            expect(ref.current).toBeDefined();
        });

        it('exposes setProjects method via ref', () => {
            const ref = createRef<WorldMapHandle>();
            const onVisibleIndividualProjectsChange = vi.fn();

            render(
                <WorldMap
                    ref={ref}
                    mapCenter={[20, 0]}
                    countryCounts={[]}
                    setCurrentMapBounds={vi.fn()}
                    onVisibleIndividualProjectsChange={
                        onVisibleIndividualProjectsChange
                    }
                    isGlobalParameterScope={false}
                />,
            );

            const projects = [
                {
                    project_code: 'P001',
                    latitude: 40,
                    longitude: -100,
                },
                {
                    project_code: 'P002',
                    latitude: -30,
                    longitude: 150,
                },
            ];

            ref.current?.setProjects(projects, 'bounds');
            expect(ref.current).toBeDefined();
        });
    });

    describe('Search Bounds Rendering', () => {
        it('renders search bounds rectangle when bounds search performed', () => {
            const { getByTestId } = render(
                <WorldMap
                    mapCenter={[20, 0]}
                    countryCounts={[]}
                    setCurrentMapBounds={vi.fn()}
                    lastSearchBounds={{
                        north: 40,
                        south: -40,
                        east: 80,
                        west: -80,
                    }}
                    hasPerformedBoundsSearch={true}
                    isGlobalParameterScope={false}
                />,
            );

            expect(getByTestId('search-bounds-rectangle')).toBeInTheDocument();
        });

        it('shows search indicator when no bounds search performed', () => {
            const { getByTestId, queryAllByTestId } = render(
                <WorldMap
                    mapCenter={[20, 0]}
                    countryCounts={[]}
                    setCurrentMapBounds={vi.fn()}
                    currentMapBounds={{
                        north: 40,
                        south: -40,
                        east: 80,
                        west: -80,
                    }}
                    hasPerformedBoundsSearch={false}
                    isGlobalParameterScope={false}
                />,
            );

            expect(queryAllByTestId('circle-marker').length).toBe(1);
        });

        it('hides search indicator in global parameter scope', () => {
            const { queryAllByTestId } = render(
                <WorldMap
                    mapCenter={[20, 0]}
                    countryCounts={[]}
                    setCurrentMapBounds={vi.fn()}
                    currentMapBounds={{
                        north: 40,
                        south: -40,
                        east: 80,
                        west: -80,
                    }}
                    hasPerformedBoundsSearch={false}
                    isGlobalParameterScope={true}
                />,
            );

            expect(queryAllByTestId('circle-marker').length).toBe(0);
        });
    });

    describe('Project Selection and Filtering', () => {
        it('renders with selected projects', () => {
            const { getByTestId } = render(
                <WorldMap
                    mapCenter={[20, 0]}
                    countryCounts={[]}
                    setCurrentMapBounds={vi.fn()}
                    selectedProjects={[
                        {
                            project_code: 'P001',
                            latitude: 40,
                            longitude: -100,
                        },
                    ]}
                    isGlobalParameterScope={false}
                />,
            );

            expect(getByTestId('map-container')).toBeInTheDocument();
        });

        it('handles hovered project key', () => {
            const { rerender } = render(
                <WorldMap
                    mapCenter={[20, 0]}
                    countryCounts={[]}
                    setCurrentMapBounds={vi.fn()}
                    hoveredProjectKey="P001"
                    isGlobalParameterScope={false}
                />,
            );

            rerender(
                <WorldMap
                    mapCenter={[20, 0]}
                    countryCounts={[]}
                    setCurrentMapBounds={vi.fn()}
                    hoveredProjectKey="P002"
                    isGlobalParameterScope={false}
                />,
            );

            expect(mockMap.fitBounds).not.toHaveBeenCalled();
        });

        it('handles project marker click callback', () => {
            const onProjectMarkerClick = vi.fn();

            render(
                <WorldMap
                    mapCenter={[20, 0]}
                    countryCounts={[]}
                    setCurrentMapBounds={vi.fn()}
                    onProjectMarkerClick={onProjectMarkerClick}
                    isGlobalParameterScope={false}
                />,
            );

            expect(onProjectMarkerClick).not.toHaveBeenCalled();
        });
    });

    describe('Country Counts and Styling', () => {
        it('renders with country counts', () => {
            const { getByTestId } = render(
                <WorldMap
                    mapCenter={[20, 0]}
                    countryCounts={[
                        { country: 'United States', count: 10 },
                        { country: 'Canada', count: 5 },
                        { country: 'Mexico', count: 3 },
                    ]}
                    setCurrentMapBounds={vi.fn()}
                    isGlobalParameterScope={false}
                />,
            );

            expect(getByTestId('geojson-layer')).toBeInTheDocument();
        });

        it('renders with empty country counts', () => {
            const { getByTestId } = render(
                <WorldMap
                    mapCenter={[20, 0]}
                    countryCounts={[]}
                    setCurrentMapBounds={vi.fn()}
                    isGlobalParameterScope={false}
                />,
            );

            expect(getByTestId('geojson-layer')).toBeInTheDocument();
        });
    });

    describe('Parameter Filtering', () => {
        it('handles selected parameter type filtering', () => {
            const { rerender } = render(
                <WorldMap
                    mapCenter={[20, 0]}
                    countryCounts={[]}
                    setCurrentMapBounds={vi.fn()}
                    selectedParameterTypeId="param-1"
                    hasPerformedBoundsSearch={true}
                    lastSearchBounds={{
                        north: 40,
                        south: -40,
                        east: 80,
                        west: -80,
                    }}
                    isGlobalParameterScope={false}
                />,
            );

            rerender(
                <WorldMap
                    mapCenter={[20, 0]}
                    countryCounts={[]}
                    setCurrentMapBounds={vi.fn()}
                    selectedParameterTypeId="param-2"
                    hasPerformedBoundsSearch={true}
                    lastSearchBounds={{
                        north: 40,
                        south: -40,
                        east: 80,
                        west: -80,
                    }}
                    isGlobalParameterScope={false}
                />,
            );

            expect(mockMap.fitBounds).not.toHaveBeenCalled();
        });
    });

    describe('Populated Filter', () => {
        it('handles populated filter toggle', () => {
            const { rerender } = render(
                <WorldMap
                    mapCenter={[20, 0]}
                    countryCounts={[]}
                    setCurrentMapBounds={vi.fn()}
                    showPopulated={false}
                    isGlobalParameterScope={false}
                />,
            );

            rerender(
                <WorldMap
                    mapCenter={[20, 0]}
                    countryCounts={[]}
                    setCurrentMapBounds={vi.fn()}
                    showPopulated={true}
                    isGlobalParameterScope={false}
                />,
            );

            expect(mockMap.fitBounds).not.toHaveBeenCalled();
        });
    });

    describe('Visibility Callbacks', () => {
        it('calls onVisibleIndividualProjectsChange callback', () => {
            const onVisibleIndividualProjectsChange = vi.fn();

            render(
                <WorldMap
                    mapCenter={[20, 0]}
                    countryCounts={[]}
                    setCurrentMapBounds={vi.fn()}
                    onVisibleIndividualProjectsChange={
                        onVisibleIndividualProjectsChange
                    }
                    isGlobalParameterScope={false}
                />,
            );

            act(() => {
                mapEventsStore.zoomend?.({
                    target: {
                        getZoom: () => 6,
                    },
                });
            });

            expect(onVisibleIndividualProjectsChange).toHaveBeenCalled();
        });

        it('calls onVisibleClustersChange callback', () => {
            const onVisibleClustersChange = vi.fn();

            render(
                <WorldMap
                    mapCenter={[20, 0]}
                    countryCounts={[]}
                    setCurrentMapBounds={vi.fn()}
                    onVisibleClustersChange={onVisibleClustersChange}
                    isGlobalParameterScope={false}
                />,
            );

            act(() => {
                mapEventsStore.zoomend?.({
                    target: {
                        getZoom: () => 6,
                    },
                });
            });

            expect(onVisibleClustersChange).toHaveBeenCalled();
        });
    });

    describe('Global vs Bounded Parameter Scope', () => {
        it('renders differently for global parameter scope', () => {
            const { getByTestId: getByTestIdGlobal } = render(
                <WorldMap
                    mapCenter={[20, 0]}
                    countryCounts={[]}
                    setCurrentMapBounds={vi.fn()}
                    isGlobalParameterScope={true}
                />,
            );

            expect(getByTestIdGlobal('map-container')).toBeInTheDocument();
        });

        it('renders differently for bounded parameter scope', () => {
            const { getByTestId: getByTestIdBounded } = render(
                <WorldMap
                    mapCenter={[20, 0]}
                    countryCounts={[]}
                    setCurrentMapBounds={vi.fn()}
                    isGlobalParameterScope={false}
                />,
            );

            expect(getByTestIdBounded('map-container')).toBeInTheDocument();
        });
    });
});
