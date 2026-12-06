export interface CountryCount {
    country: string;
    count: number;
}

export type BoundsDTO = {
    north: number;
    south: number;
    east: number;
    west: number;
};

export type VisibleCluster = {
    id: string;
    count: number;
    center: {
        lat: number;
        lng: number;
    };
    bounds: BoundsDTO;
};

export type WorldMapHandle = {
    setProjects: (projects: any[], source?: 'bounds' | 'parameter') => void;
    clearProjects: () => void;
    zoomToWorld: () => void;
    zoomToBounds: (bounds: BoundsDTO) => void;
    zoomToProject: (project: any) => void;
    zoomToCluster: (cluster: VisibleCluster) => void;
};

export type NumericOperator = '=' | '!=' | '>' | '>=' | '<' | '<=';

export type Filter =
    | { type: 'string'; value: string }
    | { type: 'number'; operator: NumericOperator; value: number };
