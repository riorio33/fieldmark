import React from 'react';

type TransparencyProps = {
    children: React.ReactNode;
    isMapMoving: boolean;
    isLoading: boolean;
};

const Transparency: React.FC<TransparencyProps> = ({
    children,
    isMapMoving,
    isLoading,
}) => {
    const isTransparent = isMapMoving || isLoading;

    return (
        <div
            style={{
                opacity: isTransparent ? 0 : 1,
                pointerEvents: isTransparent ? 'none' : 'auto',
                transition: 'opacity 200ms ease-in-out',
                position: 'relative',
                zIndex: 999, // IMPORTANT
            }}
        >
            {children}
        </div>
    );
};

export default Transparency;
