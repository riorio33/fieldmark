import { Input } from '@/Components/ui/input';
import { cn } from '@/lib/utils';
import { Check, SearchIcon, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { useDebounce } from '../utils/useDebounce';

interface ProjectOption {
    project_code: string;
    project_name?: string | null;
}

interface ProjectSelectChipProps {
    onProjectSelect?: (project: ProjectOption | null) => void;
}

const ProjectSelectChip: React.FC<ProjectSelectChipProps> = ({
    onProjectSelect,
}) => {
    const [query, setQuery] = useState('');
    const [open, setOpen] = useState(false);
    const [loading, setLoading] = useState(false);
    const [results, setResults] = useState<ProjectOption[]>([]);
    const [selectedProject, setSelectedProject] =
        useState<ProjectOption | null>(null);

    const debouncedQuery = useDebounce(query, 400);

    useEffect(() => {
        const searchProjects = async () => {
            if (debouncedQuery.trim().length < 2) {
                setResults([]);
                setLoading(false);
                return;
            }

            setLoading(true);

            try {
                const url = route('fieldmark.project-options', {
                    searchTerm: debouncedQuery,
                });
                const response = await fetch(url);
                const data = await response.json();
                setResults(data.data ?? []);
            } catch (error) {
                console.error('Error fetching projects:', error);
                setResults([]);
            } finally {
                setLoading(false);
            }
        };

        searchProjects();
    }, [debouncedQuery]);

    return (
        <div className="relative p-3">
            {selectedProject ? (
                <div className="flex items-center justify-between gap-2 rounded-md border border-violet-200 bg-violet-50 px-3 py-2">
                    <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-violet-900">
                            {selectedProject.project_name ??
                                selectedProject.project_code}
                        </div>
                        <div className="text-xs text-violet-700">
                            {selectedProject.project_code}
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => {
                            setSelectedProject(null);
                            setQuery('');
                            setResults([]);
                            onProjectSelect?.(null); 
                        }}
                        className="rounded p-1 text-violet-700 hover:bg-violet-100"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>
            ) : (
                <>
                    <div className="relative">
                        <SearchIcon className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                        <Input
                            value={query}
                            onChange={(e) => {
                                setQuery(e.target.value);
                                setOpen(true);
                            }}
                            placeholder="Search by project name or number"
                            className="pl-9"
                        />
                    </div>

                    {open && (
                        <div className="mt-2 max-h-56 overflow-y-auto rounded-md border border-gray-200 bg-white shadow-md">
                            {loading ? (
                                <div className="px-3 py-2 text-sm text-gray-500">
                                    Searching...
                                </div>
                            ) : query.trim().length < 2 ? (
                                <div className="px-3 py-2 text-sm text-gray-500">
                                    Type at least 2 characters
                                </div>
                            ) : results.length === 0 ? (
                                <div className="px-3 py-2 text-sm text-gray-500">
                                    No projects found
                                </div>
                            ) : (
                                <ul className="divide-y divide-gray-200">
                                    {results.map((project) => (
                                        <li key={project.project_code}>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setSelectedProject(project);
                                                    setQuery('');
                                                    setOpen(false);
                                                    onProjectSelect?.(project);
                                                }}
                                                className={cn(
                                                    'flex w-full items-center justify-between px-3 py-2 text-left hover:bg-violet-50',
                                                )}
                                            >
                                                <div className="min-w-0">
                                                    <div className="truncate text-sm font-medium text-gray-800">
                                                        {project.project_name ??
                                                            project.project_code}
                                                    </div>
                                                    <div className="text-xs text-gray-500">
                                                        {project.project_code}
                                                    </div>
                                                </div>
                                                <Check className="h-4 w-4 text-gray-300" />
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    )}
                </>
            )}
        </div>
    );
};

export default ProjectSelectChip;
