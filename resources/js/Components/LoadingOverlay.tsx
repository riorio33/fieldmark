import { AnimatePresence, motion } from 'framer-motion';
import React from 'react';

interface LoadingOverlayProps {
    isSearching: boolean;
}

const LoadingOverlay: React.FC<LoadingOverlayProps> = ({ isSearching }) => {
    return (
        <AnimatePresence>
            {isSearching && (
                <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 0.8 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.25 }}
                    className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50 backdrop-blur-sm"
                >
                    <div className="flex flex-col items-center space-y-4">
                        {/* Spinner */}
                        <div className="h-12 w-12 animate-spin rounded-full border-4 border-white/50 border-t-transparent"></div>

                        <div className="text-lg font-medium text-white">
                            Loading…
                        </div>
                    </div>
                </motion.div>
            )}
        </AnimatePresence>
    );
};

export default LoadingOverlay;
