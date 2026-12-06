import React from 'react';

interface FloatingActionChipProps {
    visible: boolean;
    message: string;
    actionLabel: string;
    onAction: () => void;
}

const FloatingActionChip: React.FC<FloatingActionChipProps> = ({
    visible,
    message,
    actionLabel,
    onAction,
}) => {
    return (
        <div className="pointer-events-none absolute inset-x-0 top-5 z-[1200] flex justify-center px-4">
            <div
                aria-hidden={!visible}
                className={`pointer-events-auto flex items-center gap-2 rounded-full border border-white/70 bg-white/95 px-4 py-2 text-sm shadow-lg transition-all duration-300 motion-reduce:transform-none motion-reduce:transition-none ${
                    visible
                        ? 'translate-y-0 opacity-100'
                        : '-translate-y-4 opacity-0'
                }`}
            >
                <span className="text-gray-700">{message}</span>
                <button
                    type="button"
                    disabled={!visible}
                    className="rounded-full bg-violet-600 px-3 py-1 text-xs font-semibold text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
                    onClick={onAction}
                >
                    {actionLabel}
                </button>
            </div>
        </div>
    );
};

export default FloatingActionChip;
