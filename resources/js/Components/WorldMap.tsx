import { GeoJsonObject } from 'geojson';
import L, { LatLngBoundsExpression, LatLngExpression } from 'leaflet';
import 'leaflet.markercluster/dist/leaflet.markercluster.js';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import 'leaflet/dist/leaflet.css';
import {
    forwardRef,
    useEffect,
    useImperativeHandle,
    useMemo,
    useRef,
    useState,
} from 'react';
import {
    CircleMarker,
    GeoJSON,
    MapContainer,
    Rectangle,
    TileLayer,
    useMapEvents,
} from 'react-leaflet';
import CountryGeoJSON from '../data/geojsonglobe.json';
import {
    BoundsDTO,
    CountryCount,
    VisibleCluster,
    WorldMapHandle,
} from '../types/types';

const HEADER_OFFSET = 60;

const MAX_BOUNDS: LatLngBoundsExpression = [
    [85, -240],
    [-85, 200],
];

const GEOJSON_OVERLAY_PANE = 'fieldmark-geojson-overlay';

// OpenStreetMap's standard tiles need no key, only attribution, and are fine for light demo use.
// The country shading and markers still work if the tile server cannot be reached.
const MAP_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const MAP_TILE_ATTRIBUTION =
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

interface WorldMapProps {
    mapCenter: LatLngExpression;
    countryCounts: CountryCount[];
    selectedParameterTypeId?: string | null;
    currentMapBounds?: {
        north: number;
        south: number;
        east: number;
        west: number;
    };
    lastSearchBounds?: {
        north: number;
        south: number;
        east: number;
        west: number;
    };
    hasPerformedBoundsSearch?: boolean;
    setCurrentMapBounds: (bounds: {
        north: number;
        south: number;
        east: number;
        west: number;
    }) => void;
    setCurrentZoom?: (zoom: number) => void;
    showPopulated?: boolean;
    selectedProjects?: any[];
    hoveredProjectKey?: string | null;
    onProjectMarkerClick?: (project: any) => void;
    isMapMoving?: boolean;
    isGlobalParameterScope: boolean;
    setIsMapMoving?: (moving: boolean) => void;
    onVisibleIndividualProjectsChange?: (projects: any[]) => void;
    onVisibleClustersChange?: (clusters: VisibleCluster[]) => void;
}

const WorldMap = forwardRef<WorldMapHandle, WorldMapProps>(
    (
        {
            mapCenter,
            currentMapBounds,
            lastSearchBounds,
            hasPerformedBoundsSearch = false,
            setCurrentMapBounds,
            setCurrentZoom,
            countryCounts,
            selectedParameterTypeId,
            showPopulated = false,
            selectedProjects = [],
            hoveredProjectKey,
            isGlobalParameterScope,
            onProjectMarkerClick,
            isMapMoving,
            setIsMapMoving,
            onVisibleIndividualProjectsChange,
            onVisibleClustersChange,
        },
        ref,
    ) => {
        const mapRef = useRef<L.Map | null>(null);
        const markerLayerRef = useRef<L.LayerGroup | null>(null);
        const selectedOverlayLayerRef = useRef<L.LayerGroup | null>(null);
        const canvasRendererRef = useRef<L.Renderer | null>(null);
        const clusterGroupRef = useRef<any>(null);
        const allProjectsRef = useRef<any[]>([]);
        const lastProjectsSourceRef = useRef<'bounds' | 'parameter'>('bounds');
        const markerProjectPairsRef = useRef<
            { project: any; marker: L.Marker }[]
        >([]);
        const baseMarkerMapRef = useRef<Map<string, L.Marker>>(new Map());
        const selectedOverlayMarkerMapRef = useRef<Map<string, L.Marker>>(
            new Map(),
        );
        const selectedProjectMapRef = useRef<Map<string, any>>(new Map());
        const iconCacheRef = useRef<Map<string, L.DivIcon>>(new Map());
        const previousHoveredProjectKeyRef = useRef<string | null>(null);
        const previousSelectedProjectKeysRef = useRef<Set<string>>(new Set());
        const hiddenMarkerKeysRef = useRef<Set<string>>(new Set());
        const projectDataMapRef = useRef<Map<string, any>>(new Map());
        const showPopulatedRef = useRef(showPopulated);
        const isGlobalParameterScopeRef = useRef(isGlobalParameterScope);
        const isOverlayInteractiveRef = useRef(true);

        const getProjectKey = (project: any): string => {
            return String(project.project_code ?? project.project_id ?? '');
        };

        // Keep ref in sync so closures always see latest value
        useEffect(() => {
            showPopulatedRef.current = showPopulated;
        }, [showPopulated]);

        useEffect(() => {
            isGlobalParameterScopeRef.current = isGlobalParameterScope;
        }, [isGlobalParameterScope]);

        const getProjectLabel = (project: any): string => {
            const name =
                project.project_name ?? 'Unnamed Project';
            const code = project.project_code ?? project.project_id;

            if (code) {
                return `${name} (${code})`;
            }

            return name;
        };

        const bindMarkerInteractions = (marker: L.Marker, project: any) => {
            marker.bindTooltip(getProjectLabel(project), {
                direction: 'top',
                offset: [0, -8],
                opacity: 0.95,
            });

            marker.on('mouseover', () => {
                marker.openTooltip();
            });

            marker.on('mouseout', () => {
                marker.closeTooltip();
            });

            marker.on('click', () => {
                onProjectMarkerClick?.(project);
            });
        };

        const getCachedMarkerIcon = (color: string) => {
            const iconKey = `icon-${color}`;

            if (!iconCacheRef.current.has(iconKey)) {
                iconCacheRef.current.set(
                    iconKey,
                    L.divIcon({
                        className: 'fieldmark-project-marker-icon',
                        html: `<span style="display:block;width:15px;height:15px;border-radius:9999px;background:${color};border:2px solid #fff;box-shadow:0 0 0 1px rgba(0,0,0,0.2);"></span>`,
                        iconSize: [15, 15],
                        iconAnchor: [7, 7],
                    }),
                );
            }

            return iconCacheRef.current.get(iconKey)!;
        };

        const getCurrentSelectedProjectKeys = () =>
            new Set(
                (selectedProjects ?? []).map((project) =>
                    getProjectKey(project),
                ),
            );

        const getBaseMarkerColor = (projectKey: string) => {
            const selectedKeys = getCurrentSelectedProjectKeys();
            const isHovered = hoveredProjectKey === projectKey;
            const isSelected = selectedKeys.has(projectKey);

            if (isHovered) return '#f59e0b'; // amber
            if (isSelected) return '#7c3aed'; // violet

            const projectData = projectDataMapRef.current.get(projectKey);
            if (projectData?.is_populated) return '#0d9488'; // teal – has parameter values
            return '#64748b'; // slate – nothing recorded yet
        };

        const applyBaseMarkerVisualForProjectKey = (projectKey: string) => {
            const marker = baseMarkerMapRef.current.get(projectKey);
            if (!marker) return;

            const selectedKeys = getCurrentSelectedProjectKeys();
            const isHovered = hoveredProjectKey === projectKey;
            const isSelected = selectedKeys.has(projectKey);

            marker.setIcon(getCachedMarkerIcon(getBaseMarkerColor(projectKey)));
            marker.setZIndexOffset(isHovered ? 1000 : isSelected ? 500 : 0);
        };

        const applyAllBaseMarkerVisuals = () => {
            baseMarkerMapRef.current.forEach((_, projectKey) => {
                applyBaseMarkerVisualForProjectKey(projectKey);
            });
        };

        const ensureMapLayers = (map: L.Map) => {
            if (!canvasRendererRef.current) {
                canvasRendererRef.current = L.canvas();
            }

            if (!markerLayerRef.current) {
                markerLayerRef.current = L.layerGroup().addTo(map);
            }

            if (!selectedOverlayLayerRef.current) {
                selectedOverlayLayerRef.current = L.layerGroup().addTo(map);
            }

            if (!clusterGroupRef.current) {
                clusterGroupRef.current = (L as any).markerClusterGroup({
                    chunkedLoading: true,
                    disableClusteringAtZoom: 15,
                    maxClusterRadius: 50,
                });

                clusterGroupRef.current.addTo(map);
            }
        };

        const applyOverlayMarkerVisualForProjectKey = (projectKey: string) => {
            const marker = selectedOverlayMarkerMapRef.current.get(projectKey);
            if (!marker) return;

            const isHovered = hoveredProjectKey === projectKey;
            const color = isHovered ? '#f59e0b' : '#7c3aed';

            marker.setIcon(getCachedMarkerIcon(color));
            marker.setZIndexOffset(isHovered ? 2000 : 1500);
        };

        const syncSelectedOverlayMarkers = () => {
            const map = mapRef.current;
            if (!map) return;

            ensureMapLayers(map);

            const overlayLayer = selectedOverlayLayerRef.current;
            if (!overlayLayer) return;

            const selectedProjectEntries = (selectedProjects ?? [])
                .map((project) => [getProjectKey(project), project] as const)
                .filter(([projectKey]) => Boolean(projectKey));

            const selectedKeySet = new Set(
                selectedProjectEntries.map(([projectKey]) => projectKey),
            );

            for (const [
                projectKey,
                marker,
            ] of selectedOverlayMarkerMapRef.current) {
                if (!selectedKeySet.has(projectKey)) {
                    overlayLayer.removeLayer(marker);
                    selectedOverlayMarkerMapRef.current.delete(projectKey);
                }
            }

            selectedProjectMapRef.current.clear();

            selectedProjectEntries.forEach(([projectKey, project]) => {
                selectedProjectMapRef.current.set(projectKey, project);

                const lat = Number(project.latitude);
                const lng = Number(project.longitude);

                if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
                    return;
                }

                const existingMarker =
                    selectedOverlayMarkerMapRef.current.get(projectKey);

                if (existingMarker) {
                    existingMarker.setLatLng([lat, lng]);
                    applyOverlayMarkerVisualForProjectKey(projectKey);
                    return;
                }

                const marker = L.marker([lat, lng], {
                    interactive: true,
                });

                bindMarkerInteractions(marker, project);

                selectedOverlayMarkerMapRef.current.set(projectKey, marker);
                overlayLayer.addLayer(marker);
                applyOverlayMarkerVisualForProjectKey(projectKey);
            });
        };

        const [zoomSetting] = useState<number>(4);
        const [currentMapZoom, setCurrentMapZoom] = useState<number>(4);
        const [geoJsonKey] = useState<number>(Date.now());
        const [mapReady, setMapReady] = useState(false);
        const overlayOpacity = currentMapZoom >= 8 ? 0 : 1;
        const isOverlayInteractive = overlayOpacity > 0;
        const overlayRenderer = useMemo(() => L.svg({ padding: 1.1 }), []);

        useEffect(() => {
            isOverlayInteractiveRef.current = isOverlayInteractive;
        }, [isOverlayInteractive]);

        useEffect(() => {
            if (!mapReady) return;

            const map = mapRef.current;
            if (!map) return;

            const pane =
                map.getPane(GEOJSON_OVERLAY_PANE) ??
                map.createPane(GEOJSON_OVERLAY_PANE);

            pane.style.zIndex = '420';
            pane.style.transition = 'opacity 180ms ease';
            pane.style.opacity = String(overlayOpacity);
            pane.style.pointerEvents = isOverlayInteractive ? 'auto' : 'none';
        }, [mapReady, overlayOpacity, isOverlayInteractive]);

        const getCountryShade = (count: number) => {
            if (count > 50) return '#4c1d95';
            if (count > 30) return '#5b21b6';
            if (count > 15) return '#7c3aed';
            if (count > 5) return '#a78bfa';
            if (count > 0) return '#ddd6fe';
            return '#f5f3ff';
        };

        const isProjectInsideBounds = (project: any) => {
            if (!hasPerformedBoundsSearch || !lastSearchBounds) return true;

            const lat = Number(project.latitude);
            const lng = Number(project.longitude);

            if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
                return false;
            }

            return (
                lat <= lastSearchBounds.north &&
                lat >= lastSearchBounds.south &&
                lng <= lastSearchBounds.east &&
                lng >= lastSearchBounds.west
            );
        };

        const getRenderableProjects = (
            projects: any[],
            source: 'bounds' | 'parameter',
        ) => {
            let filtered = projects;

            if (
                source === 'parameter' &&
                selectedParameterTypeId &&
                hasPerformedBoundsSearch
            ) {
                filtered = filtered.filter(isProjectInsideBounds);
            }

            return filtered;
        };

        const boundsToDto = (bounds: L.LatLngBounds): BoundsDTO => ({
            north: bounds.getNorth(),
            south: bounds.getSouth(),
            east: bounds.getEast(),
            west: bounds.getWest(),
        });

        const emitVisibleMapItems = () => {
            const clusterGroup = clusterGroupRef.current as any;
            const mapInstance = mapRef.current;

            if (!clusterGroup || !mapInstance) {
                onVisibleIndividualProjectsChange?.([]);
                onVisibleClustersChange?.([]);
                return;
            }

            const isGlobal = isGlobalParameterScopeRef.current;
            const visibleProjects: any[] = [];
            const clustersById = new Map<string, VisibleCluster>();

            if (isGlobal) {
                // In global mode, read from _featureGroup which holds all
                // rendered cluster/marker layers regardless of viewport position
                const allLayers: any[] =
                    clusterGroup._featureGroup?.getLayers?.() ?? [];

                // Build a reverse map from marker -> project for quick lookup
                const markerToProject = new Map<any, any>();
                markerProjectPairsRef.current.forEach(({ project, marker }) => {
                    markerToProject.set(marker, project);
                });

                allLayers.forEach((layer: any) => {
                    if (typeof layer.getChildCount === 'function') {
                        // It's a MarkerCluster
                        const clusterId = `cluster-${L.Util.stamp(layer)}`;
                        if (clustersById.has(clusterId)) return;

                        const clusterBounds = layer.getBounds?.();
                        if (!clusterBounds || !clusterBounds.isValid()) return;

                        clustersById.set(clusterId, {
                            id: clusterId,
                            count: layer.getChildCount(),
                            center: {
                                lat: layer.getLatLng().lat,
                                lng: layer.getLatLng().lng,
                            },
                            bounds: boundsToDto(clusterBounds),
                        });
                    } else {
                        // It's an individual marker
                        const project = markerToProject.get(layer);
                        if (project) visibleProjects.push(project);
                    }
                });
            } else {
                markerProjectPairsRef.current.forEach(({ project, marker }) => {
                    if (
                        hiddenMarkerKeysRef.current.has(getProjectKey(project))
                    ) {
                        return;
                    }

                    const visibleParent = clusterGroup.getVisibleParent
                        ? clusterGroup.getVisibleParent(marker)
                        : marker;

                    if (!visibleParent) {
                        return;
                    }

                    if (
                        !mapInstance
                            .getBounds()
                            .contains(visibleParent.getLatLng())
                    ) {
                        return;
                    }

                    if (visibleParent === marker) {
                        visibleProjects.push(project);
                        return;
                    }

                    const clusterId = `cluster-${L.Util.stamp(visibleParent)}`;
                    if (clustersById.has(clusterId)) return;

                    const clusterBounds = visibleParent.getBounds
                        ? visibleParent.getBounds()
                        : null;

                    if (!clusterBounds || !clusterBounds.isValid()) return;

                    clustersById.set(clusterId, {
                        id: clusterId,
                        count: visibleParent.getChildCount
                            ? visibleParent.getChildCount()
                            : 0,
                        center: {
                            lat: visibleParent.getLatLng().lat,
                            lng: visibleParent.getLatLng().lng,
                        },
                        bounds: boundsToDto(clusterBounds),
                    });
                });
            }

            onVisibleIndividualProjectsChange?.(visibleProjects);
            onVisibleClustersChange?.(Array.from(clustersById.values()));
        };

        const renderProjects = (projects: any[]) => {
            const map = mapRef.current;
            if (!map) return;

            ensureMapLayers(map);

            const markerLayer = markerLayerRef.current;
            const clusterGroup = clusterGroupRef.current;

            if (!markerLayer || !clusterGroup) {
                return;
            }

            markerLayer.clearLayers();
            clusterGroup.clearLayers();
            markerProjectPairsRef.current = [];
            baseMarkerMapRef.current.clear();
            projectDataMapRef.current.clear();

            for (const p of projects) {
                const lat = Number(p.latitude);
                const lng = Number(p.longitude);

                if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
                    continue;
                }

                const marker = L.marker([lat, lng], {
                    interactive: true,
                });

                bindMarkerInteractions(marker, p);

                const key = getProjectKey(p);
                clusterGroup.addLayer(marker);
                markerProjectPairsRef.current.push({ project: p, marker });
                baseMarkerMapRef.current.set(key, marker);
                projectDataMapRef.current.set(key, p);
            }

            applyAllBaseMarkerVisuals();
            syncSelectedOverlayMarkers();
            applyPopulatedFilter();

            window.requestAnimationFrame(() => {
                emitVisibleMapItems();
            });
        };

        useImperativeHandle(
            ref,
            () => ({
                setProjects(projects, source = 'bounds') {
                    allProjectsRef.current = projects ?? [];
                    lastProjectsSourceRef.current = source;

                    if (selectedParameterTypeId && source === 'bounds') {
                        return;
                    }

                    renderProjects(
                        getRenderableProjects(allProjectsRef.current, source),
                    );
                },

                clearProjects() {
                    markerLayerRef.current?.clearLayers();
                    clusterGroupRef.current?.clearLayers();
                    selectedOverlayLayerRef.current?.clearLayers();
                    allProjectsRef.current = [];
                    markerProjectPairsRef.current = [];
                    baseMarkerMapRef.current.clear();
                    selectedOverlayMarkerMapRef.current.clear();
                    selectedProjectMapRef.current.clear();
                    onVisibleIndividualProjectsChange?.([]);
                    onVisibleClustersChange?.([]);
                },

                zoomToWorld() {
                    const map = mapRef.current;
                    if (!map) return;

                    map.fitBounds(MAX_BOUNDS, {
                        padding: [20, 20],
                    });
                },

                zoomToBounds(bounds) {
                    const map = mapRef.current;
                    if (!map) return;

                    map.fitBounds(
                        [
                            [bounds.south, bounds.west],
                            [bounds.north, bounds.east],
                        ],
                        {
                            padding: [20, 20],
                        },
                    );
                },

                zoomToProject(project) {
                    const map = mapRef.current;
                    if (!map) return;

                    const lat = Number(project?.latitude);
                    const lng = Number(project?.longitude);

                    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
                        return;
                    }

                    map.setView([lat, lng], Math.max(map.getZoom(), 10), {
                        animate: true,
                    });
                },

                zoomToCluster(cluster) {
                    const map = mapRef.current;
                    if (!map) return;

                    map.fitBounds(
                        [
                            [cluster.bounds.south, cluster.bounds.west],
                            [cluster.bounds.north, cluster.bounds.east],
                        ],
                        {
                            padding: [30, 30],
                        },
                    );
                },
            }),
            [selectedParameterTypeId],
        );

        const applyPopulatedFilter = () => {
            const clusterGroup = clusterGroupRef.current;
            if (!clusterGroup) return;
            if (lastProjectsSourceRef.current !== 'bounds') return;

            const isPopulatedOnly = showPopulatedRef.current;
            const hiddenKeys = hiddenMarkerKeysRef.current;

            if (isPopulatedOnly) {
                const toRemove: L.Marker[] = [];
                for (const {
                    project,
                    marker,
                } of markerProjectPairsRef.current) {
                    if (!project.is_populated) {
                        toRemove.push(marker);
                        hiddenKeys.add(getProjectKey(project));
                    }
                }
                if (toRemove.length > 0) {
                    clusterGroup.removeLayers(toRemove);
                }
            } else {
                if (hiddenKeys.size === 0) return;
                const toAdd: L.Marker[] = [];
                for (const {
                    project,
                    marker,
                } of markerProjectPairsRef.current) {
                    const key = getProjectKey(project);
                    if (hiddenKeys.has(key)) {
                        toAdd.push(marker);
                    }
                }
                hiddenKeys.clear();
                if (toAdd.length > 0) {
                    clusterGroup.addLayers(toAdd);
                }
            }
        };

        useEffect(() => {
            if (!selectedParameterTypeId) {
                return;
            }

            if (lastProjectsSourceRef.current !== 'parameter') {
                return;
            }

            renderProjects(
                getRenderableProjects(allProjectsRef.current, 'parameter'),
            );
        }, [lastSearchBounds, selectedParameterTypeId]);

        useEffect(() => {
            if (lastProjectsSourceRef.current !== 'bounds') {
                return;
            }

            applyPopulatedFilter();
        }, [showPopulated]);

        useEffect(() => {
            syncSelectedOverlayMarkers();

            const nextSelectedKeys = getCurrentSelectedProjectKeys();
            const changedKeys = new Set<string>();

            previousSelectedProjectKeysRef.current.forEach((projectKey) => {
                if (!nextSelectedKeys.has(projectKey)) {
                    changedKeys.add(projectKey);
                }
            });

            nextSelectedKeys.forEach((projectKey) => {
                if (!previousSelectedProjectKeysRef.current.has(projectKey)) {
                    changedKeys.add(projectKey);
                }
            });

            changedKeys.forEach((projectKey) => {
                applyBaseMarkerVisualForProjectKey(projectKey);
            });

            previousSelectedProjectKeysRef.current = nextSelectedKeys;
        }, [selectedProjects]);

        useEffect(() => {
            const previousHoveredProjectKey =
                previousHoveredProjectKeyRef.current;

            if (previousHoveredProjectKey) {
                applyBaseMarkerVisualForProjectKey(previousHoveredProjectKey);
                applyOverlayMarkerVisualForProjectKey(
                    previousHoveredProjectKey,
                );
            }

            if (hoveredProjectKey) {
                applyBaseMarkerVisualForProjectKey(hoveredProjectKey);
                applyOverlayMarkerVisualForProjectKey(hoveredProjectKey);
            }

            previousHoveredProjectKeyRef.current = hoveredProjectKey ?? null;
        }, [hoveredProjectKey]);

        useEffect(() => {
            const clusterGroup = clusterGroupRef.current as any;
            if (!clusterGroup) {
                return;
            }

            const refreshVisibleProjects = () => {
                emitVisibleMapItems();
            };

            clusterGroup.on('animationend', refreshVisibleProjects);
            clusterGroup.on('spiderfied', refreshVisibleProjects);
            clusterGroup.on('unspiderfied', refreshVisibleProjects);

            return () => {
                clusterGroup.off('animationend', refreshVisibleProjects);
                clusterGroup.off('spiderfied', refreshVisibleProjects);
                clusterGroup.off('unspiderfied', refreshVisibleProjects);
            };
        }, [onVisibleIndividualProjectsChange, onVisibleClustersChange]);

        const countryCountMap = useMemo(() => {
            if (!countryCounts) return {};
            return countryCounts.reduce<Record<string, number>>(
                (acc, { country, count }) => {
                    acc[country.toLowerCase()] = count;
                    return acc;
                },
                {},
            );
        }, [countryCounts]);

        const searchIndicatorGeometry = useMemo(() => {
            if (!currentMapBounds) {
                return null;
            }

            const latSpan = currentMapBounds.north - currentMapBounds.south;
            const lngSpan = currentMapBounds.east - currentMapBounds.west;

            if (latSpan <= 0 || lngSpan <= 0) {
                return null;
            }

            const centerLat =
                (currentMapBounds.north + currentMapBounds.south) / 2;
            const centerLng =
                (currentMapBounds.east + currentMapBounds.west) / 2;

            return {
                center: [centerLat, centerLng] as [number, number],
            };
        }, [currentMapBounds]);

        const MapBoundsWatcher = ({
            onBoundsChanged,
            onZoomChanged,
            onMapMoveState,
        }: any) => {
            const boundsInsetPadding = 120;
            const lastUpdateTimeRef = useRef<number>(0);
            const throttleDelayMs = 16; // ~60fps

            const updateBoundsFromMap = (map: L.Map) => {
                const b = map.getBounds();

                // Calculate inset bounds based on padding
                const nwPoint = map.latLngToContainerPoint(b.getNorthWest());
                const sePoint = map.latLngToContainerPoint(b.getSouthEast());

                // Apply inset
                const insetNWPoint = new L.Point(
                    nwPoint.x + boundsInsetPadding,
                    nwPoint.y + boundsInsetPadding,
                );
                const insetSEPoint = new L.Point(
                    sePoint.x - boundsInsetPadding,
                    sePoint.y - boundsInsetPadding,
                );

                // Convert back to lat/lng
                const insetNW = map.containerPointToLatLng(insetNWPoint);
                const insetSE = map.containerPointToLatLng(insetSEPoint);

                onBoundsChanged({
                    north: insetNW.lat,
                    south: insetSE.lat,
                    east: insetSE.lng,
                    west: insetNW.lng,
                });
            };

            useMapEvents({
                movestart() {
                    onMapMoveState(true);
                },
                move: (e) => {
                    // Throttle move events to ~60fps
                    const now = Date.now();
                    if (now - lastUpdateTimeRef.current >= throttleDelayMs) {
                        lastUpdateTimeRef.current = now;
                        updateBoundsFromMap(e.target);
                    }
                },
                moveend: (e) => {
                    const map = e.target;
                    onMapMoveState(false);

                    // Final update after move ends
                    updateBoundsFromMap(map);

                    window.requestAnimationFrame(() => {
                        emitVisibleMapItems();
                    });
                },
                zoomend: (e) => {
                    const zoom = e.target.getZoom();
                    onZoomChanged(zoom);
                    window.requestAnimationFrame(() => {
                        emitVisibleMapItems();
                    });
                },
            });

            return null;
        };

        const highlightFeature = (e: L.LeafletMouseEvent) => {
            if (!isOverlayInteractiveRef.current) {
                return;
            }

            const layer = e.target as L.Path;

            layer.setStyle({
                weight: 2,
                color: '#4c1d95',
                fillOpacity: 0.85,
            });

            // Bring to front for nicer hover effect (except in IE)
            if (!L.Browser.ie && !L.Browser.opera && !L.Browser.edge) {
                layer.bringToFront();
            }
        };

        const resetHighlight = (e: L.LeafletMouseEvent) => {
            if (!isOverlayInteractiveRef.current) {
                return;
            }

            const layer = e.target as L.Path;

            layer.setStyle({
                weight: 1,
                color: '#8b5cf6',
                fillOpacity: 0.7,
            });
        };

        const zoomToFeature = (e: L.LeafletMouseEvent) => {
            if (!isOverlayInteractiveRef.current) {
                return;
            }

            const layer = e.target as L.Path;

            const map = (layer as any)._map as L.Map | undefined;
            if (!map) return;

            map.fitBounds((layer as any).getBounds(), {
                padding: [20, 20],
                maxZoom: 6,
            });
        };

        return (
            <div
                className="inset-x-0"
                style={{
                    top: HEADER_OFFSET,
                    height: `calc(100vh - ${HEADER_OFFSET}px)`,
                }}
            >
                <MapContainer
                    ref={mapRef}
                    key={geoJsonKey}
                    whenReady={() => setMapReady(true)}
                    center={mapCenter}
                    preferCanvas={true}
                    zoom={zoomSetting}
                    minZoom={3}
                    zoomControl={false}
                    maxBounds={MAX_BOUNDS}
                    maxBoundsViscosity={0.8}
                    className="h-full w-full bg-white"
                >
                    <TileLayer
                        url={MAP_TILE_URL}
                        attribution={MAP_TILE_ATTRIBUTION}
                    />

                    <MapBoundsWatcher
                        onBoundsChanged={setCurrentMapBounds}
                        onZoomChanged={(zoom: number) => {
                            setCurrentZoom?.(zoom);
                            setCurrentMapZoom(zoom);
                        }}
                        onMapMoveState={setIsMapMoving}
                    />

                    {/* Show search indicator geometry when NOT searched */}
                    {!hasPerformedBoundsSearch &&
                        !isGlobalParameterScope &&
                        searchIndicatorGeometry?.center && (
                            <CircleMarker
                                center={searchIndicatorGeometry.center}
                                radius={4}
                                pathOptions={{
                                    renderer: overlayRenderer,
                                    color: '#6d28d9',
                                    fillColor: '#6d28d9',
                                    fillOpacity: overlayOpacity,
                                    opacity: overlayOpacity,
                                    weight: 1,
                                    interactive: false,
                                    pane: GEOJSON_OVERLAY_PANE,
                                }}
                            />
                        )}

                    {/* Show last searched bounds rectangle when searched */}
                    {lastSearchBounds && hasPerformedBoundsSearch && (
                        <Rectangle
                            bounds={[
                                [lastSearchBounds.south, lastSearchBounds.west],
                                [lastSearchBounds.north, lastSearchBounds.east],
                            ]}
                            pathOptions={{
                                renderer: overlayRenderer,
                                color: '#6d28d9',
                                weight: 2,
                                dashArray: '6 6',
                                fillColor: '#f59e0b',
                                fillOpacity: 0.3,
                                interactive: false,
                                pane: GEOJSON_OVERLAY_PANE,
                            }}
                        />
                    )}

                    <GeoJSON
                        data={CountryGeoJSON as GeoJsonObject}
                        style={(feature) => {
                            const countryName =
                                feature?.properties?.ADMIN ||
                                feature?.properties?.NAME ||
                                feature?.properties?.name;

                            const count = countryName
                                ? (countryCountMap[countryName.toLowerCase()] ??
                                  0)
                                : 0;

                            return {
                                renderer: overlayRenderer,
                                fillColor: getCountryShade(count),
                                fillOpacity: 0.7 * overlayOpacity,
                                color: '#8b5cf6',
                                opacity: overlayOpacity,
                                weight: 1,
                                interactive: isOverlayInteractive,
                                pane: GEOJSON_OVERLAY_PANE,
                            };
                        }}
                        onEachFeature={(feature, layer) => {
                            layer.on({
                                click: zoomToFeature,
                                mouseover: highlightFeature,
                                mouseout: resetHighlight,
                            });
                        }}
                    />
                </MapContainer>
            </div>
        );
    },
);

export default WorldMap;
