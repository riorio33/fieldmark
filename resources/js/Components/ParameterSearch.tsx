import { Button } from '@/Components/ui/button';
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from '@/Components/ui/command';
import { Input } from '@/Components/ui/input';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/Components/ui/popover';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/Components/ui/select';
import { cn } from '@/lib/utils';
import { ArrowLeft, ListFilterIcon, SearchIcon, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { NumericOperator } from '../types/types';
import { useDebounce } from '../utils/useDebounce';
import ProjectSelectChip from './ProjectSelectChip';

interface ParameterSearchProps {
    parameterOptions: any[];
    onUserInput: (inputValue: string) => Promise<void>;
    onResetSearch: () => void;
    onSearchButtonPressed: (
        parameterTypeId: string,
        inputValue: string | number,
        operator?: NumericOperator,
    ) => void;
    onProjectSearch?: (projectCode: string) => Promise<void> | void;
    onSelectedParameterChange?: (parameterTypeId: string | null) => void;
    hasLoadedProjects?: boolean;
}

const ParameterSearch: React.FC<ParameterSearchProps> = ({
    parameterOptions = [],
    onUserInput,
    onResetSearch,
    onSearchButtonPressed,
    onProjectSearch,
    onSelectedParameterChange,
    hasLoadedProjects = false,
}) => {
    const [open, setOpen] = useState(false);
    const [inputValue, setInputValue] = useState('');
    const [loading, setLoading] = useState(false);
    const [selectedParameter, setSelectedParameter] = useState<any>(null);
    const debouncedInputValue = useDebounce(inputValue, 500);

    const [stringValue, setStringValue] = useState('');
    const [numberValue, setNumberValue] = useState('');
    const [operator, setOperator] = useState<NumericOperator>('=');
    const [popoverPane, setPopoverPane] = useState<'search' | 'filter'>(
        'search',
    );
    const [selectedProject, setSelectedProject] = useState<any>(null);

    const suggestedParameters = [
        {
            name: 'Project',
        },
        {
            id: '92f6e3b5-71cf-4ad5-9190-d607da1b0de5',
            data_type: 'string',
            name: 'Building use',
        },
        {
            id: '799a57f7-bf3f-483d-9964-df098f3473e5',
            name: 'Client',
            data_type: 'string',
        },
        {
            id: 'c52830fe-f6b8-4698-812a-d1fdfaad778b',
            name: 'Architect',
            data_type: 'string',
        },
    ];

    const isInputValid = (parameter: any) => {
        if (!parameter) return false;

        if (parameter.name === 'Project') {
            return !selectedProject;
        }

        if (parameter.data_type === 'string') {
            return stringValue.trim().length === 0;
        }

        if (parameter.data_type === 'float') {
            return numberValue.trim().length === 0;
        }

        if (parameter.data_type === 'number') {
            return numberValue.trim().length === 0;
        }

        return true;
    };

    useEffect(() => {
        if (debouncedInputValue.length > 2) {
            setLoading(true);

            onUserInput(debouncedInputValue).finally(() => {
                setLoading(false);
            });
        }
    }, [debouncedInputValue]);

    return (
        <div className="flex w-full min-w-0 max-w-none flex-col">
            <div className="flex w-full flex-row gap-1">
                <Popover
                    open={open}
                    onOpenChange={(isOpen) => {
                        setOpen(isOpen);

                        if (!isOpen) {
                            setPopoverPane('search');
                            setInputValue('');
                            setSelectedParameter(null);
                            setSelectedProject(null);
                            setStringValue('');
                            setNumberValue('');
                            setOperator('=');
                            onSelectedParameterChange?.(null);
                        }
                    }}
                >
                    <PopoverTrigger asChild>
                        <Button
                            variant="outline"
                            role="combobox"
                            aria-expanded={open}
                            className={cn(
                                'flex w-full items-center rounded-md border-0 px-3 py-2 text-sm shadow-md transition-colors',
                                selectedParameter
                                    ? 'pointer-events-none bg-violet-600 text-white'
                                    : 'bg-gray-100 text-gray-500 hover:bg-gray-200',
                            )}
                        >
                            <div className="flex items-center gap-2">
                                {hasLoadedProjects ? (
                                    <ListFilterIcon />
                                ) : (
                                    <SearchIcon />
                                )}
                                <span>
                                    {selectedParameter?.name === 'Project'
                                        ? 'Search for projects'
                                        : selectedParameter
                                          ? hasLoadedProjects
                                              ? `Filtering projects by '${selectedParameter.name}'`
                                              : `Search for projects with '${selectedParameter.name}'`
                                          : hasLoadedProjects
                                            ? 'Filter down these projects by...'
                                            : 'Search globally for projects with the parameter...'}
                                </span>
                            </div>

                            {selectedParameter && (
                                <span
                                    role="button"
                                    tabIndex={0}
                                    aria-label="Clear selected parameter"
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        setSelectedParameter(null);
                                        setStringValue('');
                                        setNumberValue('');
                                        setOperator('=');
                                        setPopoverPane('search');
                                        onSelectedParameterChange?.(null);
                                        onResetSearch();
                                    }}
                                    onKeyDown={(e) => {
                                        if (
                                            e.key === 'Enter' ||
                                            e.key === ' '
                                        ) {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            setSelectedParameter(null);
                                            setStringValue('');
                                            setNumberValue('');
                                            setOperator('=');
                                            setPopoverPane('search');
                                            onSelectedParameterChange?.(null);
                                            onResetSearch();
                                        }
                                    }}
                                    className="pointer-events-auto ml-2 rounded-full bg-violet-800 p-1"
                                >
                                    <X className="h-4 w-4 text-white" />
                                </span>
                            )}
                        </Button>
                    </PopoverTrigger>
                    <PopoverContent className="z-[1000] w-[420px] p-0">
                        <div className="overflow-hidden">
                            <div
                                className={cn(
                                    'flex w-[840px] transition-transform duration-200 ease-out',
                                    popoverPane === 'filter' &&
                                        '-translate-x-[420px]',
                                )}
                            >
                                <div className="w-[420px] shrink-0">
                                    <Command>
                                        <CommandInput
                                            placeholder="Type to search..."
                                            value={inputValue}
                                            onValueChange={(text) => {
                                                setInputValue(text);
                                                setOpen(true);
                                            }}
                                        />
                                        <CommandList>
                                            {loading && (
                                                <div className="text-md flex w-full items-center justify-center p-2 text-gray-500">
                                                    Loading...
                                                </div>
                                            )}

                                            {!loading &&
                                                parameterOptions.length ===
                                                    0 && (
                                                    <CommandEmpty>
                                                        {inputValue === ''
                                                            ? 'Start typing to load results'
                                                            : 'No results found.'}
                                                    </CommandEmpty>
                                                )}

                                            {!loading &&
                                                parameterOptions.length > 0 && (
                                                    <CommandGroup>
                                                        {parameterOptions.map(
                                                            (option, i) => (
                                                                <CommandItem
                                                                    key={i}
                                                                    value={
                                                                        option.value
                                                                    }
                                                                    onSelect={() => {
                                                                        setSelectedParameter(
                                                                            option,
                                                                        );
                                                                        onSelectedParameterChange?.(
                                                                            option.id ??
                                                                                option.parameter_type_id ??
                                                                                null,
                                                                        );
                                                                        setStringValue(
                                                                            '',
                                                                        );
                                                                        setNumberValue(
                                                                            '',
                                                                        );
                                                                        setOperator(
                                                                            '=',
                                                                        );
                                                                        setPopoverPane(
                                                                            'filter',
                                                                        );
                                                                        setInputValue(
                                                                            '',
                                                                        );
                                                                    }}
                                                                >
                                                                    {
                                                                        option.name
                                                                    }
                                                                </CommandItem>
                                                            ),
                                                        )}
                                                    </CommandGroup>
                                                )}
                                        </CommandList>
                                    </Command>
                                </div>

                                <div className="flex h-auto w-[420px] shrink-0 flex-col border-l bg-white">
                                    {popoverPane === 'filter' && (
                                        <div className="flex items-center justify-start gap-3 p-3">
                                            <Button
                                                variant="ghost"
                                                className="h-5 p-1 [&_svg]:!h-5 [&_svg]:!w-5"
                                                onClick={() => {
                                                    setPopoverPane('search');
                                                    setSelectedParameter(null);
                                                }}
                                            >
                                                <ArrowLeft className="text-gray-500 transition-colors duration-300 hover:text-violet-700" />
                                            </Button>
                                            <span className="text-sm text-gray-500">
                                                Where '{selectedParameter?.name}
                                                '
                                                {selectedParameter?.data_type ===
                                                'string'
                                                    ? ' is'
                                                    : ''}
                                                ...
                                            </span>
                                        </div>
                                    )}

                                    <div className="min-h-0 flex-1 border-t border-gray-200">
                                        {selectedParameter?.name ===
                                            'Project' && (
                                            <ProjectSelectChip
                                                onProjectSelect={
                                                    setSelectedProject
                                                }
                                            />
                                        )}

                                        {selectedParameter?.data_type ===
                                            'string' && (
                                            <div className="relative p-3">
                                                <Input
                                                    value={stringValue}
                                                    onChange={(e) =>
                                                        setStringValue(
                                                            e.target.value,
                                                        )
                                                    }
                                                    placeholder="Type a word, substring or phrase"
                                                    className="border-gray-200 bg-white shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
                                                />
                                            </div>
                                        )}

                                        {(selectedParameter?.data_type ===
                                            'number' ||
                                            selectedParameter?.data_type ===
                                                'float') && (
                                            <div className="flex flex-col gap-2 p-3">
                                                <Select
                                                    value={operator}
                                                    onValueChange={(v) =>
                                                        setOperator(
                                                            v as NumericOperator,
                                                        )
                                                    }
                                                >
                                                    <SelectTrigger className="h-10 border-gray-200 bg-white shadow-none focus-visible:ring-0 focus-visible:ring-offset-0">
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent className="z-[1000] break-normal">
                                                        <SelectItem value="=">
                                                            Is equal to
                                                        </SelectItem>
                                                        <SelectItem value="!=">
                                                            Does not equal
                                                        </SelectItem>
                                                        <SelectItem value=">">
                                                            Is greater than
                                                        </SelectItem>
                                                        <SelectItem value=">=">
                                                            Is greater than or
                                                            equal to
                                                        </SelectItem>
                                                        <SelectItem value="<">
                                                            Is less than
                                                        </SelectItem>
                                                        <SelectItem value="<=">
                                                            Is less than or
                                                            equal to
                                                        </SelectItem>
                                                    </SelectContent>
                                                </Select>

                                                <div className="flex items-center gap-2">
                                                    <Input
                                                        type="number"
                                                        step="any"
                                                        value={numberValue}
                                                        onChange={(e) =>
                                                            setNumberValue(
                                                                e.target.value,
                                                            )
                                                        }
                                                        placeholder="Type in a numerical value"
                                                        className="no-spinner h-10 border-gray-200 bg-white shadow-none [-moz-appearance:textfield] [appearance:textfield] placeholder:italic focus-visible:ring-0 focus-visible:ring-offset-0 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                                                    />
                                                    {selectedParameter
                                                        ?.default_unit
                                                        ?.symbol && (
                                                        <div className="rounded-md bg-gray-100 px-3 py-2 text-sm font-semibold text-gray-700">
                                                            {
                                                                selectedParameter
                                                                    .default_unit
                                                                    .symbol
                                                            }
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    <div className="sticky bottom-0 border-t border-gray-200 bg-white p-2">
                                        <Button
                                            disabled={isInputValid(
                                                selectedParameter,
                                            )}
                                            className={cn(
                                                isInputValid(selectedParameter)
                                                    ? 'bg-gray-300 text-gray-500 hover:bg-gray-300'
                                                    : 'bg-violet-600 text-white',
                                                'w-full',
                                            )}
                                            onClick={() => {
                                                if (
                                                    selectedParameter?.name ===
                                                    'Project'
                                                ) {
                                                    const projectCode =
                                                        selectedProject?.project_code;

                                                    if (projectCode) {
                                                        onProjectSearch?.(
                                                            projectCode,
                                                        );
                                                        setSelectedProject(
                                                            null,
                                                        );
                                                    }
                                                } else {
                                                    const inputValue =
                                                        selectedParameter?.data_type ===
                                                        'string'
                                                            ? stringValue
                                                            : numberValue;

                                                    onSearchButtonPressed(
                                                        selectedParameter.id ??
                                                            selectedParameter.parameter_type_id,
                                                        inputValue,
                                                        operator,
                                                    );
                                                }

                                                setOpen(false);
                                                setPopoverPane('search');
                                            }}
                                        >
                                            {selectedParameter?.name ===
                                            'Project'
                                                ? 'Search for this project'
                                                : 'Apply filter'}
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </PopoverContent>
                </Popover>
            </div>

            {/* Suggested parameters */}

            {!selectedParameter && (
                <div className="my-2 flex w-full flex-row justify-between gap-1">
                    {suggestedParameters.map((param, index) => (
                        <Button
                            key={`${param.name}-${param.id ?? index}`}
                            variant="outline"
                            className="h-8 text-xs text-gray-500"
                            onClick={() => {
                                setSelectedParameter(param);
                                onSelectedParameterChange?.(param.id ?? null);
                                setStringValue('');
                                setNumberValue('');
                                setOperator('=');
                                setPopoverPane('filter');
                                setOpen(true);
                            }}
                        >
                            {param.name}
                        </Button>
                    ))}
                </div>
            )}
        </div>
    );
};

export default ParameterSearch;
