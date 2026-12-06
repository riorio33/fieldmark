import React from 'react';

const LEGEND_ITEMS = [
    { color: '#7c3aed', label: 'Selected' },
    { color: '#f59e0b', label: 'Hovered' },
    { color: '#0d9488', label: 'Populated Project' },
    { color: '#64748b', label: 'Empty Project' },
] as const;

const FloatingLegend: React.FC = () => {
    return (
        <div className="absolute bottom-[60px] right-5 z-[1100] rounded-lg bg-gray-400/50 p-3 shadow-lg backdrop-blur-sm">
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-white/90">
                Legend
            </p>
            <ul className="flex flex-col gap-1.5">
                {LEGEND_ITEMS.map(({ color, label }) => (
                    <li key={label} className="flex items-center gap-2">
                        <span
                            className="inline-block h-3 w-3 shrink-0 rounded-full border-2 border-white shadow-sm"
                            style={{ background: color }}
                        />
                        <span className="text-xs text-white">{label}</span>
                    </li>
                ))}
            </ul>
        </div>
    );
};

export default FloatingLegend;
