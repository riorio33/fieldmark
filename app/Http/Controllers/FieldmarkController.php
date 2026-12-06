<?php

namespace App\Http\Controllers;

use App\Contracts\ProjectDirectory;
use App\Models\Parameter;
use App\Models\Project;
use App\Models\ProjectParameter;
use App\Models\ProjectParameterChangeBatch;
use App\Models\ProjectParameterChangeLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Illuminate\Http\Request;

class FieldmarkController extends Controller
{
    private const SOURCE_DOCUMENT_TYPES = [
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
    ];

    private const DEFAULT_BOUNDS = [
        'north' => 42.553080288955826,
        'south' => -3.425691524418062,
        'east'  => 48.60351562500001,
        'west'  => -50.44921875000001,
    ];

    public function __construct(
        private ProjectDirectory $directory,
    ) {}

    public function selectProjectsPage(Request $request)
    {
        $north = $request->float('north');
        $south = $request->float('south');
        $east  = $request->float('east');
        $west  = $request->float('west');
        $shouldFetchInitialProjects = true;

        // Use default bounds when missing/zero/invalid, but do not run initial bounds search.
        if (
            $north === null ||
            $south === null ||
            $east  === null ||
            $west  === null ||
            ($north == 0 && $south == 0 && $east == 0 && $west == 0)
        ) {
            $north = self::DEFAULT_BOUNDS['north'];
            $south = self::DEFAULT_BOUNDS['south'];
            $east  = self::DEFAULT_BOUNDS['east'];
            $west  = self::DEFAULT_BOUNDS['west'];
            $shouldFetchInitialProjects = false;
        } elseif (
            $north < -90 || $north > 90 ||
            $south < -90 || $south > 90 ||
            $east < -180 || $east > 180 ||
            $west < -180 || $west > 180
        ) {
            $north = self::DEFAULT_BOUNDS['north'];
            $south = self::DEFAULT_BOUNDS['south'];
            $east  = self::DEFAULT_BOUNDS['east'];
            $west  = self::DEFAULT_BOUNDS['west'];
            $shouldFetchInitialProjects = false;
        }

        $initialBounds = [
            'north' => $north,
            'south' => $south,
            'east'  => $east,
            'west'  => $west,
        ];

        $initialProjects = $shouldFetchInitialProjects
            ? $this->getProjectsByBoundsData(
                $north,
                $south,
                $east,
                $west,
            )
            : collect();

        $countryCounts = Project::query()
            ->whereNotNull('country')
            ->select('country')
            ->get()
            ->map(fn($row) => $this->normaliseCountry($row->country))
            ->filter()
            ->countBy()
            ->sortKeys()
            ->map(fn($count, $country) => [
                'country' => $country,
                'count'   => $count,
            ])
            ->values();

        return Inertia::render('SelectProjects', [
            'countryCounts'   => $countryCounts,
            'initialProjects' => $initialProjects,
            'initialBounds'   => $initialBounds,
        ]);
    }



    public function compareProjectsPage(string $projectCodes)
    {
        $requestedProjectCodes = collect(explode(',', $projectCodes))
            ->map(fn($code) => trim((string) $code))
            ->filter()
            ->unique()
            ->values();

        if ($requestedProjectCodes->isEmpty()) {
            return Inertia::render('CompareProjects', [
                'requestedProjectCodes' => [],
                'projects' => [],
            ]);
        }

        $directoryProjectsByCode = collect($this->directory->findByNumbers($requestedProjectCodes->all()))
            ->filter(fn($project) => !empty($project['project_code'] ?? null))
            ->keyBy(fn($project) => $project['project_code']);

        // Get all parameters for the requested projects from the database
        $parametersMap = DB::table('project_parameters as pp')
            ->leftJoin('parameters as p', 'p.id', '=', 'pp.parameter_id')
            ->whereIn('pp.project_code', $requestedProjectCodes)
            ->select([
                'pp.*',
                'p.name as parameter_name',
                'p.data_type as parameter_data_type',
            ])
            ->get()
            ->groupBy('project_code');

        $projects = $requestedProjectCodes
            ->map(function (string $projectCode) use ($directoryProjectsByCode, $parametersMap) {
                $directoryProject = $directoryProjectsByCode->get($projectCode);
                $parameters = $parametersMap->get($projectCode, collect())->toArray();

                return [
                    'project_code' => $projectCode,
                    'directory_project' => $directoryProject,
                    'parameters' => $parameters,
                    'parameter_count' => count($parameters),
                ];
            })
            ->values();

        return Inertia::render('CompareProjects', [
            'requestedProjectCodes' => $requestedProjectCodes,
            'projects' => $projects,
        ]);
    }

    private function snapshotParameter(?ProjectParameter $parameter): array
    {
        return [
            'value_json' => $parameter?->value_json,
            'value_text' => $parameter?->value_text,
            'value_number' => $parameter?->value_number,
            'value_boolean' => $parameter?->value_boolean,
            'unit_symbol' => $parameter?->unit_symbol,
        ];
    }

    private function buildValuePayload(?string $dataType, mixed $rawValue): array
    {
        $normalisedDataType = strtolower((string) $dataType);

        if ($rawValue === null || $rawValue === '') {
            return [
                'value_json' => null,
                'value_text' => null,
                'value_number' => null,
                'value_boolean' => null,
            ];
        }

        if (in_array($normalisedDataType, ['number', 'numeric', 'decimal', 'float', 'double', 'int', 'integer'], true)) {
            return [
                'value_json' => null,
                'value_text' => null,
                'value_number' => is_numeric($rawValue) ? (float) $rawValue : null,
                'value_boolean' => null,
            ];
        }

        if (in_array($normalisedDataType, ['bool', 'boolean'], true)) {
            $parsedBool = filter_var($rawValue, FILTER_VALIDATE_BOOLEAN, FILTER_NULL_ON_FAILURE);
            return [
                'value_json' => null,
                'value_text' => null,
                'value_number' => null,
                'value_boolean' => $parsedBool,
            ];
        }

        return [
            'value_json' => null,
            'value_text' => (string) $rawValue,
            'value_number' => null,
            'value_boolean' => null,
        ];
    }

    private function isValidValueForDataType(?string $dataType, mixed $rawValue): bool
    {
        if ($rawValue === null || $rawValue === '') {
            return true;
        }

        $normalisedDataType = strtolower(trim((string) $dataType));

        if (in_array($normalisedDataType, ['number', 'numeric', 'decimal', 'float', 'double', 'int', 'integer'], true)) {
            return is_numeric($rawValue);
        }

        if (in_array($normalisedDataType, ['bool', 'boolean'], true)) {
            if (is_bool($rawValue)) {
                return true;
            }

            $normalised = strtolower(trim((string) $rawValue));
            return in_array($normalised, ['true', 'false', '1', '0'], true);
        }

        return true;
    }

    private function isPayloadEmpty(array $payload, ?string $unitSymbol = null): bool
    {
        return
            ($payload['value_json'] === null) &&
            ($payload['value_text'] === null || $payload['value_text'] === '') &&
            ($payload['value_number'] === null) &&
            ($payload['value_boolean'] === null) &&
            ($unitSymbol === null || trim($unitSymbol) === '');
    }

    public function saveProjectParameters(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'project_code' => ['required', 'string', 'exists:projects,project_code'],
            'source.source' => ['required', 'string', 'max:255'],
            'source.reference' => ['required', 'string', 'max:255'],
            'source.document_type' => ['required', 'string', 'in:' . implode(',', self::SOURCE_DOCUMENT_TYPES)],
            'source.document_type_other' => ['nullable', 'string', 'max:255', 'required_if:source.document_type,Other'],
            'source.location' => ['required', 'string', 'max:1000'],
            'source.revision_date' => ['nullable', 'date'],
            'changes' => ['required', 'array', 'min:1'],
            'changes.*.parameter_id' => ['required', 'string', 'exists:parameters,id'],
            'changes.*.value' => ['nullable'],
            'changes.*.unit_symbol' => ['nullable', 'string', 'max:255'],
        ]);

        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors' => $validator->errors(),
            ], 422);
        }

        $validated = $validator->validated();
        $projectCode = $validated['project_code'];
        $changes = $validated['changes'];
        $parameterIds = collect($changes)->pluck('parameter_id')->unique()->values();
        $parameterTypes = Parameter::query()
            ->whereIn('id', $parameterIds)
            ->pluck('data_type', 'id');

        $invalidTypeErrors = [];

        foreach ($changes as $change) {
            $parameterId = (string) ($change['parameter_id'] ?? '');
            $dataType = $parameterTypes->get($parameterId);
            $value = $change['value'] ?? null;

            if (!$this->isValidValueForDataType($dataType, $value)) {
                $invalidTypeErrors["changes.{$parameterId}.value"] = [
                    sprintf(
                        'Invalid value for data type "%s".',
                        $dataType ?: 'unknown',
                    ),
                ];
            }
        }

        if (!empty($invalidTypeErrors)) {
            return response()->json([
                'success' => false,
                'message' => 'Validation failed.',
                'errors' => $invalidTypeErrors,
            ], 422);
        }

        $existingParameters = ProjectParameter::query()
            ->where('project_code', $projectCode)
            ->whereIn('parameter_id', $parameterIds)
            ->get()
            ->keyBy('parameter_id');

        $authUser = $request->user();
        $source = $validated['source'];
        $documentTypeForStorage = $source['document_type'] === 'Other'
            ? 'Other: ' . trim((string) ($source['document_type_other'] ?? ''))
            : $source['document_type'];
        $changeCount = 0;

        DB::transaction(function () use (
            $changes,
            $projectCode,
            $parameterTypes,
            $existingParameters,
            $authUser,
            $source,
            $documentTypeForStorage,
            &$changeCount,
        ) {
            $changeBatch = ProjectParameterChangeBatch::query()->create([
                'batch_uuid' => (string) Str::uuid(),
                'project_code' => $projectCode,
                'source_name' => $source['source'],
                'source_reference' => $source['reference'],
                'source_document_type' => $documentTypeForStorage,
                'source_location' => $source['location'],
                'source_revision_date' => $source['revision_date'] ?? null,
                'changed_by_user_id' => $authUser?->id,
                'changed_by_display_name' => $authUser?->name,
            ]);

            foreach ($changes as $change) {
                $parameterId = $change['parameter_id'];
                $dataType = $parameterTypes->get($parameterId);
                $unitSymbol = isset($change['unit_symbol']) ? trim((string) $change['unit_symbol']) : null;

                $payload = $this->buildValuePayload($dataType, $change['value'] ?? null);
                $existing = $existingParameters->get($parameterId);
                $oldSnapshot = $this->snapshotParameter($existing);

                if ($existing) {
                    $newSnapshot = [
                        ...$payload,
                        'unit_symbol' => $unitSymbol,
                    ];

                    $hasChanged = $oldSnapshot['value_json'] !== $newSnapshot['value_json'] ||
                        $oldSnapshot['value_text'] !== $newSnapshot['value_text'] ||
                        (float) ($oldSnapshot['value_number'] ?? 0) !== (float) ($newSnapshot['value_number'] ?? 0) ||
                        $oldSnapshot['value_boolean'] !== $newSnapshot['value_boolean'] ||
                        ($oldSnapshot['unit_symbol'] ?? null) !== ($newSnapshot['unit_symbol'] ?? null);

                    if (!$hasChanged) {
                        continue;
                    }
                }

                $operation = 'update';

                if ($existing && $this->isPayloadEmpty($payload, $unitSymbol)) {
                    $existing->delete();
                    $existingParameters->forget($parameterId);
                    $operation = 'delete';
                    $newSnapshot = [
                        'value_json' => null,
                        'value_text' => null,
                        'value_number' => null,
                        'value_boolean' => null,
                        'unit_symbol' => null,
                    ];
                } elseif (!$existing && !$this->isPayloadEmpty($payload, $unitSymbol)) {
                    $created = ProjectParameter::query()->create([
                        'project_code' => $projectCode,
                        'parameter_id' => $parameterId,
                        ...$payload,
                        'unit_symbol' => $unitSymbol,
                    ]);

                    $existingParameters->put($parameterId, $created);
                    $operation = 'create';
                    $newSnapshot = $this->snapshotParameter($created);
                } elseif ($existing) {
                    $existing->update([
                        ...$payload,
                        'unit_symbol' => $unitSymbol,
                    ]);

                    $existing->refresh();
                    $newSnapshot = $this->snapshotParameter($existing);
                } else {
                    continue;
                }

                ProjectParameterChangeLog::query()->create([
                    'change_batch_id' => $changeBatch->id,
                    'project_code' => $projectCode,
                    'parameter_id' => $parameterId,
                    'operation' => $operation,
                    'old_value_json' => $oldSnapshot['value_json'],
                    'old_value_text' => $oldSnapshot['value_text'],
                    'old_value_number' => $oldSnapshot['value_number'],
                    'old_value_boolean' => $oldSnapshot['value_boolean'],
                    'old_unit_symbol' => $oldSnapshot['unit_symbol'],
                    'new_value_json' => $newSnapshot['value_json'],
                    'new_value_text' => $newSnapshot['value_text'],
                    'new_value_number' => $newSnapshot['value_number'],
                    'new_value_boolean' => $newSnapshot['value_boolean'],
                    'new_unit_symbol' => $newSnapshot['unit_symbol'],
                    'source_name' => $source['source'],
                    'source_reference' => $source['reference'],
                    'source_document_type' => $documentTypeForStorage,
                    'source_location' => $source['location'],
                    'source_revision_date' => $source['revision_date'] ?? null,
                    'changed_by_user_id' => $authUser?->id,
                    'changed_by_display_name' => $authUser?->name,
                ]);

                $changeCount++;
            }

            if ($changeCount === 0) {
                $changeBatch->delete();
            }
        });

        $updatedParameters = DB::table('project_parameters as pp')
            ->leftJoin('parameters as p', 'p.id', '=', 'pp.parameter_id')
            ->where('pp.project_code', $projectCode)
            ->select([
                'pp.*',
                'p.name as parameter_name',
                'p.data_type as parameter_data_type',
            ])
            ->get();

        return response()->json([
            'success' => true,
            'message' => 'Project parameters updated successfully.',
            'changes_count' => $changeCount,
            'parameters' => $updatedParameters,
        ]);
    }

    public function getProjectParameterChangeLog(Request $request, string $projectCode): JsonResponse
    {
        $limit = max(1, min((int) $request->query('limit', 100), 500));

        $logs = ProjectParameterChangeLog::query()
            ->where('project_code', $projectCode)
            ->with('batch')
            ->orderByDesc('id')
            ->limit($limit)
            ->get();

        return response()->json([
            'success' => true,
            'data' => $logs,
        ]);
    }

    public function rollbackProjectParameterChange(Request $request, int $changeLogId): JsonResponse
    {
        $originalLog = ProjectParameterChangeLog::query()->find($changeLogId);

        if (!$originalLog) {
            return response()->json([
                'success' => false,
                'message' => 'Change log entry not found.',
            ], 404);
        }

        $authUser = $request->user();

        DB::transaction(function () use ($originalLog, $authUser) {
            $rollbackBatch = ProjectParameterChangeBatch::query()->create([
                'batch_uuid' => (string) Str::uuid(),
                'project_code' => $originalLog->project_code,
                'source_name' => 'System rollback',
                'source_reference' => 'Rollback of change #' . $originalLog->id,
                'source_document_type' => 'Rollback',
                'source_location' => 'Compare projects page',
                'source_revision_date' => now(),
                'changed_by_user_id' => $authUser?->id,
                'changed_by_display_name' => $authUser?->name,
            ]);

            $current = ProjectParameter::query()
                ->where('project_code', $originalLog->project_code)
                ->where('parameter_id', $originalLog->parameter_id)
                ->first();

            $beforeRollback = $this->snapshotParameter($current);

            if ($originalLog->operation === 'create') {
                $current?->delete();
            } else {
                $targetPayload = [
                    'value_json' => $originalLog->old_value_json,
                    'value_text' => $originalLog->old_value_text,
                    'value_number' => $originalLog->old_value_number,
                    'value_boolean' => $originalLog->old_value_boolean,
                    'unit_symbol' => $originalLog->old_unit_symbol,
                ];

                if ($current) {
                    $current->update($targetPayload);
                    $current->refresh();
                } else {
                    $current = ProjectParameter::query()->create([
                        'project_code' => $originalLog->project_code,
                        'parameter_id' => $originalLog->parameter_id,
                        ...$targetPayload,
                    ]);
                }
            }

            $afterRollbackModel = ProjectParameter::query()
                ->where('project_code', $originalLog->project_code)
                ->where('parameter_id', $originalLog->parameter_id)
                ->first();

            $afterRollback = $this->snapshotParameter($afterRollbackModel);

            ProjectParameterChangeLog::query()->create([
                'change_batch_id' => $rollbackBatch->id,
                'project_code' => $originalLog->project_code,
                'parameter_id' => $originalLog->parameter_id,
                'operation' => 'rollback',
                'old_value_json' => $beforeRollback['value_json'],
                'old_value_text' => $beforeRollback['value_text'],
                'old_value_number' => $beforeRollback['value_number'],
                'old_value_boolean' => $beforeRollback['value_boolean'],
                'old_unit_symbol' => $beforeRollback['unit_symbol'],
                'new_value_json' => $afterRollback['value_json'],
                'new_value_text' => $afterRollback['value_text'],
                'new_value_number' => $afterRollback['value_number'],
                'new_value_boolean' => $afterRollback['value_boolean'],
                'new_unit_symbol' => $afterRollback['unit_symbol'],
                'source_name' => 'System rollback',
                'source_reference' => 'Rollback of change #' . $originalLog->id,
                'source_document_type' => 'Rollback',
                'source_location' => 'Compare projects page',
                'source_revision_date' => now(),
                'changed_by_user_id' => $authUser?->id,
                'changed_by_display_name' => $authUser?->name,
                'rolled_back_change_log_id' => $originalLog->id,
            ]);
        });

        return response()->json([
            'success' => true,
            'message' => 'Rollback completed successfully.',
        ]);
    }

    public function getProjectsByBounds(Request $request): JsonResponse
    {
        $north = $request->float('north');
        $south = $request->float('south');
        $east  = $request->float('east');
        $west  = $request->float('west');

        if (
            !$north === null ||
            $south === null ||
            $east  === null ||
            $west  === null
        ) {
            return response()->json([
                'success' => false,
                'message' => 'Invalid bounds provided.',
            ], 400);
        }

        $projects = $this->getProjectsByBoundsData(
            $north,
            $south,
            $east,
            $west,
        );

        return response()->json([
            'success'        => true,
            'total_projects' => $projects->count(),
            'data'           => $projects,
        ]);
    }

    public function getProjectsByParameter(Request $request): JsonResponse
    {
        $parameterTypeId = $request->query('parameter_type_id');
        $value = $request->query('value'); // optional
        $operator = $request->query('operator'); // optional

        if (!$parameterTypeId) {
            return response()->json([
                'success' => false,
                'message' => 'Parameter type ID is required.',
            ], 400);
        }

        // gets all parameter instances
        $parameters = DB::table('project_parameters')
            ->where('parameter_id', $parameterTypeId)
            ->get()
            ->toArray();

        if ($value !== null) {
            $parameters = array_filter($parameters, function ($parameter) use ($value, $operator) {
                if ($parameter->value_text !== null) {
                    // STRING: substring match
                    return stripos((string) $parameter->value_text, (string) $value) !== false;
                }

                if ($parameter->value_number !== null) {
                    // NUMERIC: operator comparison
                    if (!$operator) return false;
                    $actual = (float) $parameter->value_number;
                    $target = (float) $value;
                    return match ($operator) {
                        '=' => $actual == $target,
                        '>' => $actual > $target,
                        '<' => $actual < $target,
                        '>=' => $actual >= $target,
                        '<=' => $actual <= $target,
                        default => false,
                    };
                }

                if ($parameter->value_boolean !== null) {
                    // BOOLEAN: cast and compare
                    $actualBool = (bool) $parameter->value_boolean;
                    $targetBool = filter_var($value, FILTER_VALIDATE_BOOLEAN);
                    return $actualBool === $targetBool;
                }

                return false;
            });
        }

        $projectCodes = array_values(array_unique(
            array_filter(array_map(
                fn($parameter) => $parameter->project_code ?? null,
                $parameters
            ))
        ));

        if (empty($projectCodes)) {
            return response()->json(['success' => true, 'data' => []]);
        }

        $matchingProjects = Project::query()
            ->whereIn('project_code', $projectCodes)
            ->get();

        return response()->json(['success' => true, 'data' => $this->attachPopulatedFlag($matchingProjects)]);
    }

    private function getProjectsByBoundsData(
        float $north,
        float $south,
        float $east,
        float $west,
    ): Collection {
        $projects = Project::query()
            ->select([
                'project_code',
                'project_name',
                'longitude',
                'latitude',
            ])
            ->whereBetween('latitude', [$south, $north])
            ->whereBetween('longitude', [$west, $east])
            ->where(function ($query) {
                $query
                    ->where('latitude', '!=', 0)
                    ->orWhere('longitude', '!=', 0);
            })
            ->get();
        return $this->attachPopulatedFlag($projects);
    }

    /**
     * A project counts as populated once it has at least one parameter value recorded.
     */
    private function attachPopulatedFlag(Collection $projects): Collection
    {
        $projectCodes = $projects->pluck('project_code')->filter()->unique()->values();

        if ($projectCodes->isEmpty()) {
            return $projects->map(fn($project) => tap($project, fn($p) => $p->is_populated = false));
        }

        $populatedProjectCodes = ProjectParameter::query()
            ->whereIn('project_code', $projectCodes)
            ->distinct()
            ->pluck('project_code')
            ->flip();

        return $projects->map(function ($project) use ($populatedProjectCodes) {
            $project->is_populated = $populatedProjectCodes->has($project->project_code);
            return $project;
        });
    }

    private function normaliseCountry(?string $country): ?string
    {
        if (!$country) {
            return null;
        }

        $country = trim($country);
        return self::COUNTRY_NORMALISATION[$country] ?? $country;
    }

    public function getParameterOptions(Request $request): JsonResponse
    {
        $search = $request->query('searchTerms');

        $query = DB::table('parameters');

        if ($search) {
            $search = '%' . $search . '%';
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', $search)
                    ->orWhere('id', 'like', $search);
            });
        }

        $data = $query->get()->toArray();

        return response()->json([
            'success' => true,
            'data'    => $data,
        ]);
    }

    public function getProjectOptions(Request $request): JsonResponse
    {
        $searchTerm = trim((string) $request->query('searchTerm', ''));

        if (mb_strlen($searchTerm) < 2) {
            return response()->json([
                'success' => true,
                'data' => [],
            ]);
        }

        $projects = $this->directory->search($searchTerm, 15);

        $mappedProjects = collect($projects)
            ->map(fn($project) => [
                'project_code' => $project['project_code'] ?? null,
                'project_name' => $project['project_name'] ?? null,
            ])
            ->filter(fn($project) => !empty($project['project_code']))
            ->values();

        return response()->json([
            'success' => true,
            'data' => $mappedProjects,
        ]);
    }

    public function getProjectByCode(Request $request): JsonResponse
    {
        $projectCode = trim((string) $request->query('project_code', ''));

        if ($projectCode === '') {
            return response()->json([
                'success' => false,
                'message' => 'Project code is required.',
            ], 400);
        }

        $projects = $this->directory->findByNumbers([$projectCode]);

        if (empty($projects)) {
            return response()->json([
                'success' => true,
                'data' => [],
            ]);
        }

        $project = $projects[0];

        $latitude = $project['latitude'] ?? null;
        $longitude = $project['longitude'] ?? null;

        $resolvedProjectCode = $project['project_code'] ?? $projectCode;

        return response()->json([
            'success' => true,
            'data' => [[
                'project_code' => $resolvedProjectCode,
                'project_name' => $project['project_name'] ?? null,
                'latitude' => $latitude,
                'longitude' => $longitude,
                'is_populated' => ProjectParameter::query()->where('project_code', $resolvedProjectCode)->exists(),
            ]],
        ]);
    }

    private const COUNTRY_NORMALISATION = [
        'England'           => 'United Kingdom',
        'Scotland'          => 'United Kingdom',
        'Wales'             => 'United Kingdom',
        'Northern Ireland'  => 'United Kingdom',
        'Democratic Republic Of Congo'             => 'Dem. Rep. Congo',
        'Republic Of North Sudan' => 'Sudan',
        'Republic Of South Sudan' => 'S. Sudan',
        'Central African Republic' => 'Central African Rep.',
        'Turkiye'          => 'Turkey',
        'Czech Republic'   => 'Czechia',
        'Slovak Republic' => 'Slovakia',
        'Ivory Coast'     => "Côte d'Ivoire",
    ];
}
