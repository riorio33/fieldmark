import { Switch } from '@/Components/ui/switch';
import { Settings } from 'lucide-react';
import React from 'react';

interface FloatingSettingsBarProps {
    showPopulated: boolean;
    onShowPopulatedChange: (value: boolean) => void;
}

const FloatingSettingsBar: React.FC<FloatingSettingsBarProps> = ({
    showPopulated,
    onShowPopulatedChange,
}) => {
    return (
        <div className="absolute right-5 top-5 z-[1100] flex items-center gap-3 rounded-lg bg-gray-400/50 p-2 shadow-lg backdrop-blur-sm">
            <div className="flex items-center gap-2 rounded-lg bg-gray-100 px-3 py-2 text-sm">
                <label
                    htmlFor="populated-filter"
                    className="cursor-pointer select-none text-sm font-medium text-gray-500"
                >
                    Show populated only
                </label>
                <Switch
                    id="populated-filter"
                    checked={showPopulated}
                    onCheckedChange={onShowPopulatedChange}
                />
            </div>

            <button
                type="button"
                className="rounded-md bg-gray-100 p-2 text-white/80 transition-colors hover:bg-white/20 hover:text-white"
                aria-label="Settings"
            >
                <Settings className="h-5 w-5 text-gray-500" />
            </button>
        </div>
    );
};

export default FloatingSettingsBar;
