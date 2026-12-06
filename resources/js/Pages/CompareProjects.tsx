import { Badge } from '@/Components/ui/badge';
import { Button } from '@/Components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/Components/ui/card';
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from '@/Components/ui/command';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/Components/ui/dialog';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/Components/ui/popover';
import { ScrollArea } from '@/Components/ui/scroll-area';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/Components/ui/select';
import { Separator } from '@/Components/ui/separator';
import {
    Tooltip,
    TooltipContent,
    TooltipProvider,
    TooltipTrigger,
} from '@/Components/ui/tooltip';
import { PageProps } from '@/types';
import { Link, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    Check,
    ChevronsUpDown,
    ImageOffIcon,
    Pencil,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import AppFrame from '../Layouts/AppFrame';
import templatesJson from '../data/parameters.json';

interface TemplateParameter {
    parameter_type: {
        id: string;
        name: string;
    };
}

interface ParameterTemplate {
    reference: string;
    name: string;
    items: TemplateParameter[];
}

interface ParameterOption {
    parameterId: string;
    name: string;
}

interface ProjectParameterRecord {
    id: number;
    project_code: string;
    parameter_id: string;
    parameter_name?: string | null;
    parameter_data_type?: string | null;
    value_json?: unknown;
    value_text?: string | null;
    value_number?: number | null;
    value_boolean?: boolean | null;
    unit_symbol?: string | null;
}

interface ParameterSourceForm {
    source: string;
    reference: string;
    document_type: string;
    document_type_other: string;
    location: string;
    revision_date: string;
}

interface ParameterChangeLogRecord {
    id: number;
    project_code: string;
    parameter_id: string;
    operation: string;
    old_value_text: string | null;
    old_value_number: number | null;
    old_value_boolean: boolean | null;
    old_unit_symbol: string | null;
    new_value_text: string | null;
    new_value_number: number | null;
    new_value_boolean: boolean | null;
    new_unit_symbol: string | null;
    source_name: string;
    source_reference: string;
    source_document_type: string;
    source_location: string;
    changed_by_display_name: string | null;
    created_at: string;
}

interface CompareProjectRecord {
    project_code: string;
    directory_project: Record<string, any> | null;
    parameters: ProjectParameterRecord[];
    parameter_count: number;
}

interface CompareProjectsPageProps extends PageProps {
    requestedProjectCodes: string[];
    projects: CompareProjectRecord[];
}

const parameterTemplates = templatesJson as ParameterTemplate[];

const SOURCE_DOCUMENT_TYPE_OPTIONS = [
    '3D Model',
    'Derived Value',
    'Academic Journals',
    'Industry Guidance',
    'Survey',
    'Official Publication',
    'Regulation',
    'Assumption',
    'Project Document',
    'Legislation',
    'Other',
] as const;

const getProjectTitle = (project: CompareProjectRecord) => {
    return (
        project.directory_project?.project_name ?? project.project_code
    );
};

const normaliseUnit = (unit: unknown): string => {
    if (!unit) return '';

    if (typeof unit === 'string') {
        return unit;
    }

    if (typeof unit === 'object') {
        const unitObject = unit as Record<string, unknown>;
        if (typeof unitObject.symbol === 'string') {
            return unitObject.symbol;
        }
        if (typeof unitObject.name === 'string') {
            return unitObject.name;
        }
    }

    return '';
};

const getParameterDisplayValue = (
    project: CompareProjectRecord,
    parameterId: string,
): string => {
    const parameter = project.parameters.find(
        (candidate) => candidate?.parameter_id === parameterId,
    );

    if (!parameter) {
        return '*';
    }

    // Prefer value_json.value when present, then fall back to flattened columns.
    let rawValue: unknown = null;
    let unit = '';

    const valueJson = parameter?.value_json;

    if (valueJson !== null && valueJson !== undefined && valueJson !== '') {
        let parsedValueJson: unknown = valueJson;

        if (typeof valueJson === 'string') {
            try {
                parsedValueJson = JSON.parse(valueJson);
            } catch {
                parsedValueJson = valueJson;
            }
        }

        if (parsedValueJson && typeof parsedValueJson === 'object') {
            const jsonObject = parsedValueJson as Record<string, unknown>;
            rawValue = jsonObject.value ?? null;
            unit = normaliseUnit(jsonObject.unit);
        } else {
            rawValue = parsedValueJson;
        }
    }

    if (rawValue === null || rawValue === undefined || rawValue === '') {
        rawValue =
            parameter?.value_text ??
            parameter?.value_number ??
            parameter?.value_boolean;
    }

    if (rawValue === null || rawValue === undefined || rawValue === '') {
        return '*';
    }

    const value = String(rawValue);

    if (!unit) {
        unit = normaliseUnit(parameter?.unit_symbol);
    }

    return unit ? `${value} ${unit}` : value;
};

const getProjectParameterRecord = (
    project: CompareProjectRecord,
    parameterId: string,
): ProjectParameterRecord | undefined => {
    return project.parameters.find(
        (candidate) => candidate?.parameter_id === parameterId,
    );
};

const getEditableParameterValue = (
    parameter?: ProjectParameterRecord,
): string => {
    if (!parameter) return '';
    if (parameter.value_text !== null && parameter.value_text !== undefined) {
        return String(parameter.value_text);
    }
    if (
        parameter.value_number !== null &&
        parameter.value_number !== undefined &&
        !Number.isNaN(parameter.value_number)
    ) {
        return String(parameter.value_number);
    }
    if (
        parameter.value_boolean !== null &&
        parameter.value_boolean !== undefined
    ) {
        return parameter.value_boolean ? 'true' : 'false';
    }
    return '';
};

const normaliseDataType = (dataType?: string | null): string =>
    String(dataType ?? '')
        .trim()
        .toLowerCase();

const isNumericDataType = (dataType?: string | null): boolean => {
    const normalised = normaliseDataType(dataType);
    return [
        'number',
        'numeric',
        'decimal',
        'float',
        'double',
        'int',
        'integer',
    ].includes(normalised);
};

const isBooleanDataType = (dataType?: string | null): boolean => {
    const normalised = normaliseDataType(dataType);
    return ['bool', 'boolean'].includes(normalised);
};

const isDraftValueValidForDataType = (
    value: string,
    dataType?: string | null,
): boolean => {
    if (value === '') return true;

    if (isNumericDataType(dataType)) {
        return /^-?\d+(\.\d+)?$/.test(value.trim());
    }

    if (isBooleanDataType(dataType)) {
        const normalised = value.trim().toLowerCase();
        return normalised === 'true' || normalised === 'false';
    }

    return true;
};

const getUnitChipLabel = (parameter?: ProjectParameterRecord): string => {
    const symbol = normaliseUnit(parameter?.unit_symbol);
    return symbol || 'No unit';
};

const formatLogValue = (
    valueText: string | null,
    valueNumber: number | null,
    valueBoolean: boolean | null,
    unit: string | null,
) => {
    let baseValue: string;

    if (valueText !== null && valueText !== '') {
        baseValue = valueText;
    } else if (valueNumber !== null && valueNumber !== undefined) {
        baseValue = String(valueNumber);
    } else if (valueBoolean !== null && valueBoolean !== undefined) {
        baseValue = valueBoolean ? 'true' : 'false';
    } else {
        baseValue = '*';
    }

    return unit ? `${baseValue} ${unit}` : baseValue;
};

interface ParameterComboboxProps {
    value: ParameterOption | null;
    options: ParameterOption[];
    onChange: (option: ParameterOption) => void;
}

const ParameterCombobox = ({
    value,
    options,
    onChange,
}: ParameterComboboxProps) => {
    const [open, setOpen] = useState(false);

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button
                    variant="outline"
                    role="combobox"
                    aria-expanded={open}
                    className="h-9 w-full justify-between border-slate-300 bg-white text-left font-normal"
                >
                    <span className="truncate">
                        {value?.name ?? 'Select a parameter'}
                    </span>
                    <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-60" />
                </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[430px] p-0" align="start">
                <Command>
                    <CommandInput placeholder="Type to search parameters..." />
                    <CommandList>
                        <CommandEmpty>No parameter found.</CommandEmpty>
                        <CommandGroup>
                            {options.map((option) => (
                                <CommandItem
                                    key={option.parameterId}
                                    value={`${option.name} ${option.parameterId}`}
                                    onSelect={() => {
                                        onChange(option);
                                        setOpen(false);
                                    }}
                                >
                                    <Check
                                        className={`mr-2 h-4 w-4 ${
                                            value?.parameterId ===
                                            option.parameterId
                                                ? 'opacity-100'
                                                : 'opacity-0'
                                        }`}
                                    />
                                    <span className="truncate">
                                        {option.name}
                                    </span>
                                </CommandItem>
                            ))}
                        </CommandGroup>
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    );
};

const getTemplateOptions = (template: ParameterTemplate): ParameterOption[] => {
    return template.items
        .map((item) => ({
            parameterId: item.parameter_type.id,
            name: item.parameter_type.name,
        }))
        .filter((option, index, allOptions) => {
            return (
                allOptions.findIndex(
                    (candidate) => candidate.parameterId === option.parameterId,
                ) === index
            );
        });
};

export default function CompareProjects() {
    const page = usePage<CompareProjectsPageProps>();
    const { requestedProjectCodes, projects: initialProjects } = page.props;

    const [projects, setProjects] =
        useState<CompareProjectRecord[]>(initialProjects);
    const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
    const [editingProjectCode, setEditingProjectCode] = useState<string | null>(
        null,
    );
    const [projectSources, setProjectSources] = useState<
        Record<string, ParameterSourceForm>
    >({});
    const [sourceDraft, setSourceDraft] = useState<ParameterSourceForm>({
        source: '',
        reference: '',
        document_type: '',
        document_type_other: '',
        location: '',
        revision_date: '',
    });
    const [draftValues, setDraftValues] = useState<Record<string, string>>({});
    const [isSaving, setIsSaving] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);
    const [changeLogsByProject, setChangeLogsByProject] = useState<
        Record<string, ParameterChangeLogRecord[]>
    >({});
    const [isLoadingLog, setIsLoadingLog] = useState(false);
    const [selectedChangeLog, setSelectedChangeLog] =
        useState<ParameterChangeLogRecord | null>(null);

    const csrfToken = (page.props.csrf_token as string) ?? '';

    const availableParameterOptions = useMemo<ParameterOption[]>(() => {
        const options = new Map<string, ParameterOption>();

        parameterTemplates.forEach((template) => {
            getTemplateOptions(template).forEach((option) => {
                options.set(option.parameterId, option);
            });
        });

        projects.forEach((project) => {
            project.parameters.forEach((parameter) => {
                const parameterId = parameter?.parameter_id;
                const name = parameter?.parameter_name;

                if (parameterId && name) {
                    options.set(parameterId, {
                        parameterId,
                        name,
                    });
                }
            });
        });

        return Array.from(options.values()).sort((a, b) =>
            a.name.localeCompare(b.name),
        );
    }, [projects]);

    const editingProject = useMemo(() => {
        if (!editingProjectCode) return null;
        return (
            projects.find(
                (project) => project.project_code === editingProjectCode,
            ) ?? null
        );
    }, [projects, editingProjectCode]);

    const activeSource = editingProjectCode
        ? (projectSources[editingProjectCode] ?? null)
        : null;
    const isSourceLocked = Boolean(activeSource);

    const canEditParameterValues =
        Boolean(editingProjectCode) && Boolean(activeSource);

    const resetDraftValuesForEditingProject = () => {
        if (!editingProject) {
            setDraftValues({});
            return;
        }

        const nextDraftValues: Record<string, string> = {};
        selectedParameters.forEach((selectedParameter) => {
            const record = getProjectParameterRecord(
                editingProject,
                selectedParameter.parameterId,
            );
            nextDraftValues[selectedParameter.parameterId] =
                getEditableParameterValue(record);
        });

        setDraftValues(nextDraftValues);
    };

    const openProjectEditDialog = (projectCode: string) => {
        setEditingProjectCode(projectCode);
        setSaveError(null);
        setIsEditDialogOpen(true);
    };

    const loadChangeLog = async (projectCode: string) => {
        setIsLoadingLog(true);
        try {
            const url = route('fieldmark.compare.parameter-change-log', {
                projectCode,
            });
            const response = await fetch(url);
            const data = await response.json();
            setChangeLogsByProject((previous) => ({
                ...previous,
                [projectCode]: Array.isArray(data?.data) ? data.data : [],
            }));
        } catch (error) {
            console.error('Failed to load project parameter changelog', error);
        } finally {
            setIsLoadingLog(false);
        }
    };

    const saveSourceForEditingProject = () => {
        if (!editingProjectCode) return;

        const isOtherDocumentType = sourceDraft.document_type === 'Other';

        if (
            !sourceDraft.source.trim() ||
            !sourceDraft.reference.trim() ||
            !sourceDraft.document_type.trim() ||
            !sourceDraft.location.trim() ||
            (isOtherDocumentType && !sourceDraft.document_type_other.trim())
        ) {
            setSaveError(
                'Please complete all required source fields before editing values.',
            );
            return;
        }

        setProjectSources((previous) => ({
            ...previous,
            [editingProjectCode]: {
                source: sourceDraft.source.trim(),
                reference: sourceDraft.reference.trim(),
                document_type: sourceDraft.document_type.trim(),
                document_type_other: sourceDraft.document_type_other.trim(),
                location: sourceDraft.location.trim(),
                revision_date: sourceDraft.revision_date,
            },
        }));
        setSaveError(null);
    };

    const enableSourceEditing = () => {
        if (!editingProjectCode) return;

        resetDraftValuesForEditingProject();

        setProjectSources((previous) => {
            const next = { ...previous };
            delete next[editingProjectCode];
            return next;
        });
        setSaveError(null);
    };

    const saveParameterChanges = async () => {
        if (!editingProjectCode || !editingProject || !activeSource) {
            return;
        }

        const invalidFields = selectedParameters
            .map((selectedParameter) => {
                const existing = getProjectParameterRecord(
                    editingProject,
                    selectedParameter.parameterId,
                );

                const value =
                    draftValues[selectedParameter.parameterId] !== undefined
                        ? draftValues[selectedParameter.parameterId]
                        : getEditableParameterValue(existing);

                if (
                    isDraftValueValidForDataType(
                        value,
                        existing?.parameter_data_type,
                    )
                ) {
                    return null;
                }

                return `${selectedParameter.name} (${existing?.parameter_data_type ?? 'text'})`;
            })
            .filter(Boolean) as string[];

        if (invalidFields.length > 0) {
            setSaveError(
                `Invalid value type for: ${invalidFields.join(', ')}. Please correct before saving.`,
            );
            return;
        }

        setIsSaving(true);
        setSaveError(null);

        try {
            const changes = selectedParameters.map((selectedParameter) => {
                const existing = getProjectParameterRecord(
                    editingProject,
                    selectedParameter.parameterId,
                );

                return {
                    parameter_id: selectedParameter.parameterId,
                    value:
                        draftValues[selectedParameter.parameterId] !== undefined
                            ? draftValues[selectedParameter.parameterId]
                            : getEditableParameterValue(existing),
                    unit_symbol: existing?.unit_symbol ?? null,
                };
            });

            const response = await fetch(
                route('fieldmark.compare.parameters.save'),
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRF-TOKEN': csrfToken,
                        Accept: 'application/json',
                    },
                    body: JSON.stringify({
                        project_code: editingProjectCode,
                        source: activeSource,
                        changes,
                    }),
                },
            );

            const data = await response.json();

            if (!response.ok || !data?.success) {
                setSaveError(
                    data?.message ?? 'Unable to save parameter changes.',
                );
                return;
            }

            const nextParameters = Array.isArray(data?.parameters)
                ? data.parameters
                : [];

            setProjects((previous) =>
                previous.map((project) =>
                    project.project_code === editingProjectCode
                        ? {
                              ...project,
                              parameters: nextParameters,
                              parameter_count: nextParameters.length,
                          }
                        : project,
                ),
            );

            await loadChangeLog(editingProjectCode);
        } catch (error) {
            console.error('Failed to save project parameter changes', error);
            setSaveError('Unexpected error while saving. Please try again.');
        } finally {
            setIsSaving(false);
        }
    };

    const rollbackChange = async (changeLogId: number) => {
        if (!editingProjectCode) return;

        setIsSaving(true);
        setSaveError(null);

        try {
            const response = await fetch(
                route('fieldmark.compare.parameter-change-log.rollback', {
                    changeLogId,
                }),
                {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'X-CSRF-TOKEN': csrfToken,
                        Accept: 'application/json',
                    },
                    body: JSON.stringify({}),
                },
            );

            const data = await response.json();

            if (!response.ok || !data?.success) {
                setSaveError(
                    data?.message ?? 'Unable to rollback this change.',
                );
                return;
            }

            await loadChangeLog(editingProjectCode);
            window.location.reload();
        } catch (error) {
            console.error('Failed to rollback project parameter change', error);
            setSaveError('Unexpected error while rolling back change.');
        } finally {
            setIsSaving(false);
        }
    };

    const initialTemplate = parameterTemplates[0] ?? null;

    const [selectedTemplate, setSelectedTemplate] = useState<string>(
        initialTemplate?.reference ?? '',
    );

    const [selectedParameters, setSelectedParameters] = useState<
        ParameterOption[]
    >(() => {
        if (!initialTemplate) {
            return [];
        }

        return getTemplateOptions(initialTemplate);
    });

    const numberOfParams = selectedParameters.length;

    const applyTemplate = (template: ParameterTemplate) => {
        const templateOptions = getTemplateOptions(template)
            .map((templateOption) => {
                return (
                    availableParameterOptions.find(
                        (option) =>
                            option.parameterId === templateOption.parameterId,
                    ) ?? templateOption
                );
            })
            .filter(Boolean);

        setSelectedTemplate(template.reference);
        setSelectedParameters(templateOptions);
    };

    useEffect(() => {
        const activeTemplate = parameterTemplates.find(
            (template) => template.reference === selectedTemplate,
        );

        if (!activeTemplate) {
            return;
        }

        const refreshedTemplateOptions = getTemplateOptions(activeTemplate).map(
            (templateOption) => {
                return (
                    availableParameterOptions.find(
                        (option) =>
                            option.parameterId === templateOption.parameterId,
                    ) ?? templateOption
                );
            },
        );

        setSelectedParameters(refreshedTemplateOptions);
    }, [availableParameterOptions]);

    useEffect(() => {
        if (!editingProject) {
            setDraftValues({});
            return;
        }

        const nextDraftValues: Record<string, string> = {};
        selectedParameters.forEach((selectedParameter) => {
            const record = getProjectParameterRecord(
                editingProject,
                selectedParameter.parameterId,
            );
            nextDraftValues[selectedParameter.parameterId] =
                getEditableParameterValue(record);
        });

        setDraftValues(nextDraftValues);
    }, [editingProjectCode, selectedParameters, projects]);

    useEffect(() => {
        if (!editingProjectCode || !isEditDialogOpen) {
            return;
        }

        const existingSource = projectSources[editingProjectCode];
        if (existingSource) {
            setSourceDraft(existingSource);
        } else {
            setSourceDraft({
                source: '',
                reference: '',
                document_type: '',
                document_type_other: '',
                location: '',
                revision_date: '',
            });
        }

        if (!changeLogsByProject[editingProjectCode]) {
            loadChangeLog(editingProjectCode);
        }
    }, [editingProjectCode, isEditDialogOpen, projectSources]);

    return (
        <AppFrame>
            <div className="min-h-[calc(100vh-4rem)] bg-slate-50 p-5">
                <div className="mx-auto flex max-w-[1800px] flex-col gap-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <Link href={route('fieldmark.index')}>
                                <Button variant="outline" size="sm">
                                    <ArrowLeft />
                                    Back to map
                                </Button>
                            </Link>
                            <h1 className="text-2xl font-semibold tracking-tight">
                                Compare projects
                            </h1>
                            <Badge variant="outline">
                                {projects.length} project
                                {projects.length === 1 ? '' : 's'}
                            </Badge>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {requestedProjectCodes.map((projectCode) => (
                                <Badge key={projectCode} variant="secondary">
                                    {projectCode}
                                </Badge>
                            ))}
                        </div>
                    </div>

                    <Dialog
                        open={isEditDialogOpen}
                        onOpenChange={setIsEditDialogOpen}
                    >
                        <DialogContent className="h-[92vh] w-[96vw] max-w-[96vw] overflow-hidden p-0">
                            <DialogHeader className="border-b px-6 py-4">
                                <DialogTitle>
                                    Edit project parameters:{' '}
                                    {editingProjectCode}
                                </DialogTitle>
                                <DialogDescription>
                                    Provide a source first, then update
                                    parameter values. All changes are logged and
                                    can be rolled back.
                                </DialogDescription>
                            </DialogHeader>

                            <div className="grid h-[calc(92vh-88px)] grid-cols-1 gap-4 overflow-hidden p-4 lg:grid-cols-[420px_1fr]">
                                <div
                                    className={`space-y-4 overflow-y-auto rounded border border-slate-200 p-3 transition-colors ${
                                        isSourceLocked
                                            ? 'bg-slate-50'
                                            : 'bg-white'
                                    }`}
                                >
                                    <p
                                        className={`text-sm font-semibold ${
                                            isSourceLocked
                                                ? 'text-slate-500'
                                                : 'text-slate-700'
                                        }`}
                                    >
                                        Data source (required)
                                    </p>
                                    <div className="grid grid-cols-1 gap-2">
                                        <input
                                            className={`h-9 rounded border px-2 text-sm ${
                                                isSourceLocked
                                                    ? 'border-slate-200 bg-slate-100 text-slate-500'
                                                    : 'border-slate-300 bg-white text-slate-900'
                                            }`}
                                            placeholder="Source*"
                                            value={sourceDraft.source}
                                            disabled={isSourceLocked}
                                            onChange={(event) =>
                                                setSourceDraft((previous) => ({
                                                    ...previous,
                                                    source: event.target.value,
                                                }))
                                            }
                                        />
                                        <input
                                            className={`h-9 rounded border px-2 text-sm ${
                                                isSourceLocked
                                                    ? 'border-slate-200 bg-slate-100 text-slate-500'
                                                    : 'border-slate-300 bg-white text-slate-900'
                                            }`}
                                            placeholder="Reference*"
                                            value={sourceDraft.reference}
                                            disabled={isSourceLocked}
                                            onChange={(event) =>
                                                setSourceDraft((previous) => ({
                                                    ...previous,
                                                    reference:
                                                        event.target.value,
                                                }))
                                            }
                                        />
                                        <Select
                                            value={sourceDraft.document_type}
                                            disabled={isSourceLocked}
                                            onValueChange={(value) =>
                                                setSourceDraft((previous) => ({
                                                    ...previous,
                                                    document_type: value,
                                                    document_type_other:
                                                        value === 'Other'
                                                            ? previous.document_type_other
                                                            : '',
                                                }))
                                            }
                                        >
                                            <SelectTrigger
                                                className={`h-9 overflow-hidden rounded-sm px-2 text-left text-sm data-[placeholder]:text-slate-500 ${
                                                    isSourceLocked
                                                        ? 'border-slate-300 bg-slate-100 text-slate-900'
                                                        : 'border-slate-300 bg-white text-slate-900'
                                                }`}
                                            >
                                                <SelectValue placeholder="Select Document Type*" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {SOURCE_DOCUMENT_TYPE_OPTIONS.map(
                                                    (option) => (
                                                        <SelectItem
                                                            key={option}
                                                            value={option}
                                                        >
                                                            {option}
                                                        </SelectItem>
                                                    ),
                                                )}
                                            </SelectContent>
                                        </Select>
                                        {sourceDraft.document_type ===
                                            'Other' && (
                                            <input
                                                className={`h-9 rounded border px-2 text-sm ${
                                                    isSourceLocked
                                                        ? 'border-slate-200 bg-slate-100 text-slate-500'
                                                        : 'border-slate-300 bg-white text-slate-900'
                                                }`}
                                                placeholder="Other document type details*"
                                                value={
                                                    sourceDraft.document_type_other
                                                }
                                                disabled={isSourceLocked}
                                                onChange={(event) =>
                                                    setSourceDraft(
                                                        (previous) => ({
                                                            ...previous,
                                                            document_type_other:
                                                                event.target
                                                                    .value,
                                                        }),
                                                    )
                                                }
                                            />
                                        )}
                                        <input
                                            className={`h-9 rounded border px-2 text-sm ${
                                                isSourceLocked
                                                    ? 'border-slate-200 bg-slate-100 text-slate-500'
                                                    : 'border-slate-300 bg-white text-slate-900'
                                            }`}
                                            placeholder="Directory or URL*"
                                            value={sourceDraft.location}
                                            disabled={isSourceLocked}
                                            onChange={(event) =>
                                                setSourceDraft((previous) => ({
                                                    ...previous,
                                                    location:
                                                        event.target.value,
                                                }))
                                            }
                                        />
                                        <input
                                            type="date"
                                            className={`h-9 rounded border px-2 text-sm ${
                                                isSourceLocked
                                                    ? 'border-slate-200 bg-slate-100 text-slate-500'
                                                    : 'border-slate-300 bg-white text-slate-900'
                                            }`}
                                            value={sourceDraft.revision_date}
                                            disabled={isSourceLocked}
                                            onChange={(event) =>
                                                setSourceDraft((previous) => ({
                                                    ...previous,
                                                    revision_date:
                                                        event.target.value,
                                                }))
                                            }
                                        />
                                    </div>

                                    <div className="flex items-center gap-2">
                                        {isSourceLocked ? (
                                            <Button
                                                className="w-full"
                                                variant="outline"
                                                onClick={enableSourceEditing}
                                            >
                                                Edit source
                                            </Button>
                                        ) : (
                                            <Button
                                                variant="outline"
                                                onClick={
                                                    saveSourceForEditingProject
                                                }
                                            >
                                                Save source
                                            </Button>
                                        )}

                                        <Button
                                            className="w-full"
                                            onClick={saveParameterChanges}
                                            disabled={
                                                !canEditParameterValues ||
                                                isSaving
                                            }
                                        >
                                            {isSaving
                                                ? 'Saving...'
                                                : 'Save parameter changes'}
                                        </Button>
                                    </div>

                                    {saveError && (
                                        <p className="text-sm font-medium text-red-600">
                                            {saveError}
                                        </p>
                                    )}

                                    <Separator />

                                    <div className="flex min-h-0 flex-1 flex-col">
                                        <p className="mb-2 text-sm font-semibold text-slate-700">
                                            Changelog
                                        </p>
                                        {isLoadingLog ? (
                                            <p className="text-sm text-slate-500">
                                                Loading changelog...
                                            </p>
                                        ) : (
                                            <ScrollArea className="flex-1 rounded border border-slate-200">
                                                <div className="space-y-2 p-3">
                                                    {(
                                                        changeLogsByProject[
                                                            editingProjectCode ??
                                                                ''
                                                        ] ?? []
                                                    )
                                                        .slice(0, 10)
                                                        .map((log) => (
                                                            <div
                                                                key={log.id}
                                                                className="rounded border border-slate-200 bg-white p-2 text-xs"
                                                            >
                                                                <div className="flex items-center justify-between gap-2">
                                                                    <span className="font-semibold uppercase text-slate-700">
                                                                        {
                                                                            log.operation
                                                                        }
                                                                    </span>
                                                                    <span className="text-slate-500">
                                                                        {new Date(
                                                                            log.created_at,
                                                                        ).toLocaleString()}
                                                                    </span>
                                                                </div>
                                                                <div className="mt-1 text-slate-600">
                                                                    {
                                                                        log.parameter_id
                                                                    }
                                                                    :{' '}
                                                                    {formatLogValue(
                                                                        log.old_value_text,
                                                                        log.old_value_number,
                                                                        log.old_value_boolean,
                                                                        log.old_unit_symbol,
                                                                    )}
                                                                    {' -> '}
                                                                    {formatLogValue(
                                                                        log.new_value_text,
                                                                        log.new_value_number,
                                                                        log.new_value_boolean,
                                                                        log.new_unit_symbol,
                                                                    )}
                                                                </div>
                                                                <div className="mt-1 text-slate-500">
                                                                    Source:{' '}
                                                                    {
                                                                        log.source_name
                                                                    }{' '}
                                                                    |{' '}
                                                                    {
                                                                        log.source_reference
                                                                    }
                                                                </div>
                                                                <div className="mt-2">
                                                                    <Button
                                                                        size="sm"
                                                                        variant="outline"
                                                                        onClick={() =>
                                                                            setSelectedChangeLog(
                                                                                log,
                                                                            )
                                                                        }
                                                                    >
                                                                        View
                                                                    </Button>
                                                                </div>
                                                            </div>
                                                        ))}
                                                </div>
                                            </ScrollArea>
                                        )}
                                    </div>
                                </div>

                                <div
                                    className={`overflow-y-auto rounded border border-slate-200 p-3 transition-colors ${
                                        canEditParameterValues
                                            ? 'bg-white'
                                            : 'bg-slate-50'
                                    }`}
                                >
                                    <div className="mb-4 flex items-center justify-start gap-2">
                                        <p
                                            className={`text-sm font-semibold ${
                                                canEditParameterValues
                                                    ? 'text-slate-700'
                                                    : 'text-slate-500'
                                            }`}
                                        >
                                            Parameter values
                                        </p>
                                        {activeSource && (
                                            <Badge variant="secondary">
                                                Source ready
                                            </Badge>
                                        )}
                                    </div>
                                    <div
                                        className={`space-y-2 transition-opacity ${
                                            canEditParameterValues
                                                ? 'opacity-100'
                                                : 'opacity-70'
                                        }`}
                                    >
                                        {selectedParameters.map((parameter) => {
                                            const existingParameter =
                                                editingProject
                                                    ? getProjectParameterRecord(
                                                          editingProject,
                                                          parameter.parameterId,
                                                      )
                                                    : undefined;

                                            const dataType =
                                                existingParameter?.parameter_data_type;
                                            const currentValue =
                                                draftValues[
                                                    parameter.parameterId
                                                ] ?? '';

                                            const commonInputClasses =
                                                canEditParameterValues
                                                    ? 'border-slate-300 bg-white text-slate-900'
                                                    : 'border-slate-200 bg-slate-100 text-slate-500';

                                            return (
                                                <div
                                                    key={`dialog-${parameter.parameterId}`}
                                                    className="grid grid-cols-1 gap-2 rounded border border-slate-200 p-2 md:grid-cols-[260px_1fr]"
                                                >
                                                    <div
                                                        className={`text-sm font-medium ${
                                                            canEditParameterValues
                                                                ? 'text-slate-700'
                                                                : 'text-slate-500'
                                                        }`}
                                                    >
                                                        {parameter.name}
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        {isBooleanDataType(
                                                            dataType,
                                                        ) ? (
                                                            <select
                                                                className={`h-9 w-full rounded border px-2 text-sm ${commonInputClasses}`}
                                                                value={
                                                                    currentValue
                                                                }
                                                                onChange={(
                                                                    event,
                                                                ) => {
                                                                    const nextValue =
                                                                        event
                                                                            .target
                                                                            .value;
                                                                    setDraftValues(
                                                                        (
                                                                            previous,
                                                                        ) => ({
                                                                            ...previous,
                                                                            [parameter.parameterId]:
                                                                                nextValue,
                                                                        }),
                                                                    );
                                                                }}
                                                                disabled={
                                                                    !canEditParameterValues
                                                                }
                                                            >
                                                                <option value="">
                                                                    Select value
                                                                </option>
                                                                <option value="true">
                                                                    true
                                                                </option>
                                                                <option value="false">
                                                                    false
                                                                </option>
                                                            </select>
                                                        ) : (
                                                            <input
                                                                type={
                                                                    isNumericDataType(
                                                                        dataType,
                                                                    )
                                                                        ? 'number'
                                                                        : 'text'
                                                                }
                                                                step={
                                                                    isNumericDataType(
                                                                        dataType,
                                                                    )
                                                                        ? 'any'
                                                                        : undefined
                                                                }
                                                                inputMode={
                                                                    isNumericDataType(
                                                                        dataType,
                                                                    )
                                                                        ? 'decimal'
                                                                        : undefined
                                                                }
                                                                className={`h-9 w-full rounded border px-2 text-sm ${commonInputClasses}`}
                                                                value={
                                                                    currentValue
                                                                }
                                                                onChange={(
                                                                    event,
                                                                ) => {
                                                                    const nextValue =
                                                                        event
                                                                            .target
                                                                            .value;

                                                                    if (
                                                                        isNumericDataType(
                                                                            dataType,
                                                                        )
                                                                    ) {
                                                                        if (
                                                                            nextValue ===
                                                                                '' ||
                                                                            /^-?\d*(\.\d*)?$/.test(
                                                                                nextValue,
                                                                            )
                                                                        ) {
                                                                            setDraftValues(
                                                                                (
                                                                                    previous,
                                                                                ) => ({
                                                                                    ...previous,
                                                                                    [parameter.parameterId]:
                                                                                        nextValue,
                                                                                }),
                                                                            );
                                                                        }
                                                                        return;
                                                                    }

                                                                    setDraftValues(
                                                                        (
                                                                            previous,
                                                                        ) => ({
                                                                            ...previous,
                                                                            [parameter.parameterId]:
                                                                                nextValue,
                                                                        }),
                                                                    );
                                                                }}
                                                                disabled={
                                                                    !canEditParameterValues
                                                                }
                                                                placeholder={`Enter ${
                                                                    existingParameter?.parameter_data_type ??
                                                                    'value'
                                                                }`}
                                                            />
                                                        )}
                                                        <span className="inline-flex shrink-0 items-center rounded border border-slate-200 bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">
                                                            {
                                                                getUnitChipLabel(
                                                                    existingParameter,
                                                                )
                                                            }
                                                        </span>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        </DialogContent>
                    </Dialog>

                    <Dialog
                        open={Boolean(selectedChangeLog)}
                        onOpenChange={(open) => {
                            if (!open) setSelectedChangeLog(null);
                        }}
                    >
                        <DialogContent className="max-w-md">
                            <DialogHeader>
                                <DialogTitle>Change Details</DialogTitle>
                            </DialogHeader>
                            {selectedChangeLog && (
                                <div className="space-y-3 text-sm">
                                    <div className="grid grid-cols-2 gap-2">
                                        <div className="font-semibold text-slate-700">
                                            Operation:
                                        </div>
                                        <div className="uppercase text-slate-600">
                                            {selectedChangeLog.operation}
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2">
                                        <div className="font-semibold text-slate-700">
                                            Parameter:
                                        </div>
                                        <div className="text-slate-600">
                                            {selectedChangeLog.parameter_id}
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2">
                                        <div className="font-semibold text-slate-700">
                                            Date:
                                        </div>
                                        <div className="text-slate-600">
                                            {new Date(
                                                selectedChangeLog.created_at,
                                            ).toLocaleString()}
                                        </div>
                                    </div>

                                    <div>
                                        <div className="mb-1 font-semibold text-slate-700">
                                            Old Value:
                                        </div>
                                        <div className="rounded bg-slate-50 p-2 font-mono text-xs text-slate-700">
                                            {formatLogValue(
                                                selectedChangeLog.old_value_text,
                                                selectedChangeLog.old_value_number,
                                                selectedChangeLog.old_value_boolean,
                                                selectedChangeLog.old_unit_symbol,
                                            ) || '(empty)'}
                                        </div>
                                    </div>

                                    <div>
                                        <div className="mb-1 font-semibold text-slate-700">
                                            New Value:
                                        </div>
                                        <div className="rounded bg-slate-50 p-2 font-mono text-xs text-slate-700">
                                            {formatLogValue(
                                                selectedChangeLog.new_value_text,
                                                selectedChangeLog.new_value_number,
                                                selectedChangeLog.new_value_boolean,
                                                selectedChangeLog.new_unit_symbol,
                                            ) || '(empty)'}
                                        </div>
                                    </div>

                                    <div className="border-t pt-3">
                                        <div className="mb-2 text-xs font-semibold text-slate-600">
                                            SOURCE INFORMATION
                                        </div>
                                        <div className="space-y-2 text-xs">
                                            <div>
                                                <span className="font-semibold text-slate-700">
                                                    Source:
                                                </span>{' '}
                                                <span className="text-slate-600">
                                                    {selectedChangeLog.source_name}
                                                </span>
                                            </div>
                                            <div>
                                                <span className="font-semibold text-slate-700">
                                                    Reference:
                                                </span>{' '}
                                                <span className="text-slate-600">
                                                    {selectedChangeLog.source_reference}
                                                </span>
                                            </div>
                                            {selectedChangeLog.source_document_type && (
                                                <div>
                                                    <span className="font-semibold text-slate-700">
                                                        Document Type:
                                                    </span>{' '}
                                                    <span className="text-slate-600">
                                                        {selectedChangeLog.source_document_type}
                                                    </span>
                                                </div>
                                            )}
                                            {selectedChangeLog.source_location && (
                                                <div>
                                                    <span className="font-semibold text-slate-700">
                                                        Location:
                                                    </span>{' '}
                                                    <span className="text-slate-600">
                                                        {selectedChangeLog.source_location}
                                                    </span>
                                                </div>
                                            )}
                                            {selectedChangeLog.changed_by_display_name && (
                                                <div>
                                                    <span className="font-semibold text-slate-700">
                                                        Changed By:
                                                    </span>{' '}
                                                    <span className="text-slate-600">
                                                        {selectedChangeLog.changed_by_display_name}
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </DialogContent>
                    </Dialog>

                    <Card className="overflow-hidden">
                        <CardContent className="p-4">
                            <div className="flex gap-4 overflow-x-auto pb-2">
                                <div className="w-[450px] shrink-0">
                                    <Card className="h-full border-slate-300">
                                        <CardHeader className="h-[224px] space-y-3 p-4">
                                            <CardTitle className="text-base">
                                                Parameter template
                                            </CardTitle>
                                            <CardDescription>
                                                Choose a template or edit each
                                                parameter row.
                                            </CardDescription>
                                            <div className="grid grid-cols-3 gap-2">
                                                {parameterTemplates.map(
                                                    (template) => (
                                                        <Button
                                                            key={
                                                                template.reference
                                                            }
                                                            variant={
                                                                selectedTemplate ===
                                                                template.reference
                                                                    ? 'default'
                                                                    : 'outline'
                                                            }
                                                            className="h-8 justify-center px-2 text-xs"
                                                            onClick={() =>
                                                                applyTemplate(
                                                                    template,
                                                                )
                                                            }
                                                        >
                                                            {template.name}
                                                        </Button>
                                                    ),
                                                )}
                                            </div>
                                        </CardHeader>

                                        <Separator />

                                        <div>
                                            {numberOfParams === 0 ? (
                                                <div className="px-4 py-6 text-sm text-slate-500">
                                                    No parameters in this
                                                    template.
                                                </div>
                                            ) : (
                                                selectedParameters.map(
                                                    (parameter, index) => (
                                                        <div
                                                            key={`${parameter.parameterId}-${index}`}
                                                        >
                                                            <div className="flex h-[52px] items-center px-3 py-2">
                                                                <ParameterCombobox
                                                                    value={
                                                                        selectedParameters[
                                                                            index
                                                                        ] ??
                                                                        null
                                                                    }
                                                                    options={
                                                                        availableParameterOptions
                                                                    }
                                                                    onChange={(
                                                                        option,
                                                                    ) => {
                                                                        setSelectedParameters(
                                                                            (
                                                                                previous,
                                                                            ) => {
                                                                                const next =
                                                                                    [
                                                                                        ...previous,
                                                                                    ];
                                                                                next[
                                                                                    index
                                                                                ] =
                                                                                    option;
                                                                                return next;
                                                                            },
                                                                        );
                                                                    }}
                                                                />
                                                            </div>
                                                            {index <
                                                                numberOfParams -
                                                                    1 && (
                                                                <Separator />
                                                            )}
                                                        </div>
                                                    ),
                                                )
                                            )}
                                        </div>
                                    </Card>
                                </div>

                                <div className="flex min-w-0 flex-1 gap-3 overflow-x-auto pb-1">
                                    {projects.map((project) => {
                                        const hasParameters =
                                            project.parameters &&
                                            project.parameters.length > 0;

                                        if (!hasParameters) {
                                            return (
                                                <Card
                                                    key={project.project_code}
                                                    className="w-[320px] min-w-[320px] border-slate-300 bg-slate-100"
                                                >
                                                    <CardHeader className="h-[224px] space-y-2 p-4">
                                                        <div className="flex items-start justify-between gap-2">
                                                            <CardTitle className="line-clamp-2 text-base leading-snug text-slate-500">
                                                                {getProjectTitle(
                                                                    project,
                                                                )}
                                                            </CardTitle>
                                                            <TooltipProvider
                                                                delayDuration={
                                                                    100
                                                                }
                                                            >
                                                                <Tooltip>
                                                                    <TooltipTrigger
                                                                        asChild
                                                                    >
                                                                        <Button
                                                                            size="icon"
                                                                            variant="outline"
                                                                            className="h-8 w-8 shrink-0"
                                                                            onClick={() =>
                                                                                openProjectEditDialog(
                                                                                    project.project_code,
                                                                                )
                                                                            }
                                                                        >
                                                                            <Pencil className="h-4 w-4" />
                                                                        </Button>
                                                                    </TooltipTrigger>
                                                                    <TooltipContent>
                                                                        Edit
                                                                        parameters
                                                                    </TooltipContent>
                                                                </Tooltip>
                                                            </TooltipProvider>
                                                        </div>
                                                        <CardDescription>
                                                            {
                                                                project.project_code
                                                            }
                                                        </CardDescription>
                                                        <div className="flex h-[100px] items-center justify-center rounded border border-slate-300 bg-slate-200">
                                                            <ImageOffIcon className="h-10 w-10 text-slate-400" />
                                                        </div>
                                                    </CardHeader>

                                                    <Separator />

                                                    <div className="flex h-[52px] items-center justify-center px-4 text-center text-sm font-medium text-slate-500">
                                                        No parameters available
                                                    </div>
                                                </Card>
                                            );
                                        }

                                        return (
                                            <Card
                                                key={project.project_code}
                                                className="w-[320px] min-w-[320px] border-slate-300"
                                            >
                                                <CardHeader className="h-[224px] space-y-2 p-4">
                                                    <div className="flex items-start justify-between gap-2">
                                                        <CardTitle className="line-clamp-2 text-base leading-snug">
                                                            {getProjectTitle(
                                                                project,
                                                            )}
                                                        </CardTitle>
                                                        <TooltipProvider
                                                            delayDuration={100}
                                                        >
                                                            <Tooltip>
                                                                <TooltipTrigger
                                                                    asChild
                                                                >
                                                                    <Button
                                                                        size="icon"
                                                                        variant="outline"
                                                                        className="h-8 w-8 shrink-0"
                                                                        onClick={() =>
                                                                            openProjectEditDialog(
                                                                                project.project_code,
                                                                            )
                                                                        }
                                                                    >
                                                                        <Pencil className="h-4 w-4" />
                                                                    </Button>
                                                                </TooltipTrigger>
                                                                <TooltipContent>
                                                                    Edit
                                                                    parameters
                                                                </TooltipContent>
                                                            </Tooltip>
                                                        </TooltipProvider>
                                                    </div>
                                                    <CardDescription>
                                                        {project.project_code}
                                                    </CardDescription>
                                                    <div className="flex h-[100px] items-center justify-center rounded border bg-gray-200">
                                                        <ImageOffIcon className="h-10 w-10 text-gray-400" />
                                                    </div>
                                                </CardHeader>

                                                <Separator />

                                                <div>
                                                    {numberOfParams === 0 ? (
                                                        <div className="px-4 py-6 text-sm text-slate-500">
                                                            No parameters
                                                            selected.
                                                        </div>
                                                    ) : (
                                                        selectedParameters.map(
                                                            (
                                                                selectedParameter,
                                                                index,
                                                            ) => {
                                                                const value =
                                                                    getParameterDisplayValue(
                                                                        project,
                                                                        selectedParameter.parameterId,
                                                                    );

                                                                return (
                                                                    <div
                                                                        key={`${project.project_code}-${selectedParameter.parameterId}-${index}`}
                                                                    >
                                                                        <div className="flex h-[52px] items-center overflow-hidden px-4 py-2 text-sm">
                                                                            {value ===
                                                                            '*' ? (
                                                                                <span className="text-base font-semibold text-red-500">
                                                                                    *
                                                                                </span>
                                                                            ) : (
                                                                                <span className="line-clamp-2 break-words text-slate-900">
                                                                                    {
                                                                                        value
                                                                                    }
                                                                                </span>
                                                                            )}
                                                                        </div>
                                                                        {index <
                                                                            numberOfParams -
                                                                                1 && (
                                                                            <Separator />
                                                                        )}
                                                                    </div>
                                                                );
                                                            },
                                                        )
                                                    )}
                                                </div>
                                            </Card>
                                        );
                                    })}
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </AppFrame>
    );
}
