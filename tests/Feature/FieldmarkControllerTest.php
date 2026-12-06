<?php

use App\Contracts\ProjectDirectory;
use App\Models\Parameter;
use App\Models\Project;
use App\Models\ProjectParameter;
use App\Models\ProjectParameterChangeBatch;
use App\Models\ProjectParameterChangeLog;
use Inertia\Testing\AssertableInertia as Assert;

describe('FieldmarkController', function () {
    // -------------------------------------------------------------------------
    // selectProjectsPage
    // -------------------------------------------------------------------------

    test('select projects page returns normalised country counts', function () {
        Project::factory()->create(['project_code' => 'P1', 'country' => 'England']);
        Project::factory()->create(['project_code' => 'P2', 'country' => 'Wales']);
        Project::factory()->create(['project_code' => 'P3', 'country' => 'Turkiye']);
        Project::factory()->create(['project_code' => 'P4', 'country' => null]);

        $response = $this->get(route('fieldmark.index'));

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('SelectProjects')
            ->where('countryCounts', [
                ['country' => 'Turkey', 'count' => 1],
                ['country' => 'United Kingdom', 'count' => 2],
            ])
        );
    });

    test('select projects page uses default bounds and returns no initial projects when bounds are missing', function () {
        $response = $this->get(route('fieldmark.index'));

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('SelectProjects')
            ->has('initialBounds.north')
            ->has('initialBounds.south')
            ->has('initialBounds.east')
            ->has('initialBounds.west')
            ->where('initialProjects', [])
        );
    });

    test('select projects page includes initial bounds and projects when valid bounds are provided', function () {
        Project::factory()->create([
            'project_code' => 'P100',
            'project_name' => 'Inside Bounds',
            'latitude' => 10,
            'longitude' => 20,
        ]);

        ProjectParameter::create([
            'project_code' => 'P100',
            'parameter_id' => Parameter::create(['id' => 'param-use', 'name' => 'Building use', 'data_type' => 'string'])->id,
            'value_text' => 'Office',
        ]);

        Project::factory()->create([
            'project_code' => 'P200',
            'project_name' => 'Outside Bounds',
            'latitude' => 60,
            'longitude' => 60,
        ]);

        $response = $this->get(route('fieldmark.index', [
            'north' => 30,
            'south' => 0,
            'east' => 30,
            'west' => 0,
        ]));

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('SelectProjects')
            ->where('initialBounds.north', 30)
            ->where('initialBounds.south', 0)
            ->where('initialBounds.east', 30)
            ->where('initialBounds.west', 0)
            ->has('initialProjects', 1)
            ->where('initialProjects.0.project_code', 'P100')
            ->where('initialProjects.0.is_populated', true)
        );
    });

    test('select projects page uses default bounds when out-of-range coordinates are provided', function () {
        $response = $this->get(route('fieldmark.index', [
            'north' => 999,
            'south' => -999,
            'east' => 999,
            'west' => -999,
        ]));

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('SelectProjects')
            ->where('initialProjects', [])
        );
    });

    // -------------------------------------------------------------------------
    // compareProjectsPage
    // -------------------------------------------------------------------------

    test('compare projects page returns empty payload for empty project code input', function () {
        $response = $this->get(route('fieldmark.compare', ['projectCodes' => ',,,']));

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('CompareProjects')
            ->where('requestedProjectCodes', [])
            ->where('projects', [])
        );
    });

    test('compare projects page returns directory project data and db parameters for requested codes', function () {
        $this->mock(ProjectDirectory::class, function ($mock) {
            $mock->shouldReceive('findByNumbers')
                ->once()
                ->with(['P100', 'P200'])
                ->andReturn([
                    ['project_code' => 'P100', 'project_name' => 'Project 100'],
                    ['project_code' => 'P200', 'project_name' => 'Project 200'],
                ]);
        });

        Project::factory()->create(['project_code' => 'P100']);

        $parameter = Parameter::create([
            'id' => 'param-floor-area',
            'name' => 'Floor Area',
            'data_type' => 'number',
        ]);

        ProjectParameter::create([
            'project_code' => 'P100',
            'parameter_id' => $parameter->id,
            'value_number' => 1500.0,
            'unit_symbol' => 'm²',
        ]);

        $response = $this->get(route('fieldmark.compare', ['projectCodes' => 'P100,P200']));

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('CompareProjects')
            ->where('requestedProjectCodes', ['P100', 'P200'])
            ->has('projects', 2)
            ->where('projects.0.project_code', 'P100')
            ->where('projects.0.directory_project.project_code', 'P100')
            ->where('projects.0.parameter_count', 1)
            ->where('projects.1.project_code', 'P200')
            ->where('projects.1.directory_project.project_code', 'P200')
            ->where('projects.1.parameter_count', 0)
        );
    });

    test('compare projects page deduplicates and trims project codes', function () {
        $this->mock(ProjectDirectory::class, function ($mock) {
            $mock->shouldReceive('findByNumbers')
                ->once()
                ->with(['P100'])
                ->andReturn([]);
        });

        $response = $this->get(route('fieldmark.compare', ['projectCodes' => 'P100, P100 , P100']));

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('CompareProjects')
            ->where('requestedProjectCodes', ['P100'])
            ->has('projects', 1)
        );
    });

    // -------------------------------------------------------------------------
    // saveProjectParameters
    // -------------------------------------------------------------------------

    test('save project parameters returns 422 when required fields are missing', function () {
        $response = $this->postJson(route('fieldmark.compare.parameters.save'), []);

        $response->assertStatus(422);
        $response->assertJsonPath('success', false);
        $response->assertJsonStructure(['errors' => ['project_code', 'source.source', 'source.reference', 'source.document_type', 'source.location', 'changes']]);
    });

    test('save project parameters returns 422 for invalid project code', function () {
        $response = $this->postJson(route('fieldmark.compare.parameters.save'), [
            'project_code' => 'NONEXISTENT',
            'source' => [
                'source' => 'Test Source',
                'reference' => 'Ref-001',
                'document_type' => 'Survey',
                'location' => 'Page 1',
            ],
            'changes' => [
                ['parameter_id' => 'some-id', 'value' => 'test'],
            ],
        ]);

        $response->assertStatus(422);
        $response->assertJsonPath('success', false);
    });

    test('save project parameters creates new parameter record', function () {
        $project = Project::factory()->create(['project_code' => 'PROJ001']);
        $parameter = Parameter::create([
            'id' => 'param-height',
            'name' => 'Building Height',
            'data_type' => 'number',
        ]);

        $response = $this->postJson(route('fieldmark.compare.parameters.save'), [
            'project_code' => 'PROJ001',
            'source' => [
                'source' => 'Test Source',
                'reference' => 'Ref-001',
                'document_type' => 'Survey',
                'location' => 'Page 5',
                'revision_date' => '2024-01-01',
            ],
            'changes' => [
                [
                    'parameter_id' => $parameter->id,
                    'value' => 42.5,
                    'unit_symbol' => 'm',
                ],
            ],
        ]);

        $response->assertOk();
        $response->assertJsonPath('success', true);
        $response->assertJsonPath('changes_count', 1);

        $this->assertDatabaseHas('project_parameters', [
            'project_code' => 'PROJ001',
            'parameter_id' => $parameter->id,
            'value_number' => 42.5,
            'unit_symbol' => 'm',
        ]);
    });

    test('save project parameters creates change log with batch', function () {
        $project = Project::factory()->create(['project_code' => 'PROJ002']);
        $parameter = Parameter::create([
            'id' => 'param-area',
            'name' => 'Floor Area',
            'data_type' => 'text',
        ]);

        $this->postJson(route('fieldmark.compare.parameters.save'), [
            'project_code' => 'PROJ002',
            'source' => [
                'source' => 'Design Report',
                'reference' => 'DR-2024-01',
                'document_type' => 'Project Document',
                'location' => 'Section 3',
            ],
            'changes' => [
                [
                    'parameter_id' => $parameter->id,
                    'value' => 'Large',
                ],
            ],
        ]);

        $this->assertDatabaseHas('project_parameter_change_batches', [
            'project_code' => 'PROJ002',
            'source_name' => 'Design Report',
            'source_reference' => 'DR-2024-01',
            'source_document_type' => 'Project Document',
        ]);

        $this->assertDatabaseHas('project_parameter_change_logs', [
            'project_code' => 'PROJ002',
            'parameter_id' => $parameter->id,
            'operation' => 'create',
            'new_value_text' => 'Large',
        ]);
    });

    test('save project parameters updates existing parameter', function () {
        $project = Project::factory()->create(['project_code' => 'PROJ003']);
        $parameter = Parameter::create([
            'id' => 'param-floors',
            'name' => 'Number of Floors',
            'data_type' => 'number',
        ]);
        ProjectParameter::create([
            'project_code' => 'PROJ003',
            'parameter_id' => $parameter->id,
            'value_number' => 5.0,
        ]);

        $response = $this->postJson(route('fieldmark.compare.parameters.save'), [
            'project_code' => 'PROJ003',
            'source' => [
                'source' => 'Architect',
                'reference' => 'Drawing A1',
                'document_type' => 'Project Document',
                'location' => 'Sheet 1',
            ],
            'changes' => [
                [
                    'parameter_id' => $parameter->id,
                    'value' => 10,
                ],
            ],
        ]);

        $response->assertOk();
        $response->assertJsonPath('changes_count', 1);

        $this->assertDatabaseHas('project_parameters', [
            'project_code' => 'PROJ003',
            'parameter_id' => $parameter->id,
            'value_number' => 10.0,
        ]);

        $this->assertDatabaseHas('project_parameter_change_logs', [
            'project_code' => 'PROJ003',
            'parameter_id' => $parameter->id,
            'operation' => 'update',
            'old_value_number' => 5.0,
            'new_value_number' => 10.0,
        ]);
    });

    test('save project parameters deletes parameter when value is cleared', function () {
        $project = Project::factory()->create(['project_code' => 'PROJ004']);
        $parameter = Parameter::create([
            'id' => 'param-desc',
            'name' => 'Description',
            'data_type' => 'text',
        ]);
        ProjectParameter::create([
            'project_code' => 'PROJ004',
            'parameter_id' => $parameter->id,
            'value_text' => 'Old value',
        ]);

        $response = $this->postJson(route('fieldmark.compare.parameters.save'), [
            'project_code' => 'PROJ004',
            'source' => [
                'source' => 'Review',
                'reference' => 'Rev-01',
                'document_type' => 'Assumption',
                'location' => 'Notes',
            ],
            'changes' => [
                [
                    'parameter_id' => $parameter->id,
                    'value' => null,
                    'unit_symbol' => null,
                ],
            ],
        ]);

        $response->assertOk();
        $response->assertJsonPath('changes_count', 1);

        $this->assertDatabaseMissing('project_parameters', [
            'project_code' => 'PROJ004',
            'parameter_id' => $parameter->id,
        ]);
    });

    test('save project parameters does not log when value is unchanged', function () {
        $project = Project::factory()->create(['project_code' => 'PROJ005']);
        $parameter = Parameter::create([
            'id' => 'param-no-change',
            'name' => 'Unchanged Param',
            'data_type' => 'text',
        ]);
        ProjectParameter::create([
            'project_code' => 'PROJ005',
            'parameter_id' => $parameter->id,
            'value_text' => 'Same',
        ]);

        $response = $this->postJson(route('fieldmark.compare.parameters.save'), [
            'project_code' => 'PROJ005',
            'source' => [
                'source' => 'Review',
                'reference' => 'Rev-01',
                'document_type' => 'Assumption',
                'location' => 'Notes',
            ],
            'changes' => [
                [
                    'parameter_id' => $parameter->id,
                    'value' => 'Same',
                    'unit_symbol' => null,
                ],
            ],
        ]);

        $response->assertOk();
        $response->assertJsonPath('changes_count', 0);

        $this->assertDatabaseCount('project_parameter_change_batches', 0);
    });

    test('save project parameters returns 422 for document type Other without detail', function () {
        $project = Project::factory()->create(['project_code' => 'PROJ006']);
        $parameter = Parameter::create([
            'id' => 'param-other',
            'name' => 'Other Param',
            'data_type' => 'text',
        ]);

        $response = $this->postJson(route('fieldmark.compare.parameters.save'), [
            'project_code' => 'PROJ006',
            'source' => [
                'source' => 'Review',
                'reference' => 'Rev-01',
                'document_type' => 'Other',
                'location' => 'Notes',
            ],
            'changes' => [
                ['parameter_id' => $parameter->id, 'value' => 'test'],
            ],
        ]);

        $response->assertStatus(422);
        $response->assertJsonPath('success', false);
    });

    test('save project parameters stores Other document type with detail text', function () {
        $project = Project::factory()->create(['project_code' => 'PROJ007']);
        $parameter = Parameter::create([
            'id' => 'param-other2',
            'name' => 'Another Param',
            'data_type' => 'text',
        ]);

        $response = $this->postJson(route('fieldmark.compare.parameters.save'), [
            'project_code' => 'PROJ007',
            'source' => [
                'source' => 'Custom',
                'reference' => 'Custom-01',
                'document_type' => 'Other',
                'document_type_other' => 'Internal Memo',
                'location' => 'Email chain',
            ],
            'changes' => [
                ['parameter_id' => $parameter->id, 'value' => 'memo value'],
            ],
        ]);

        $response->assertOk();
        $response->assertJsonPath('changes_count', 1);

        $this->assertDatabaseHas('project_parameter_change_batches', [
            'project_code' => 'PROJ007',
            'source_document_type' => 'Other: Internal Memo',
        ]);
    });

    test('save project parameters returns 422 when value does not match numeric data type', function () {
        $project = Project::factory()->create(['project_code' => 'PROJ008']);
        $parameter = Parameter::create([
            'id' => 'param-num',
            'name' => 'Numeric Param',
            'data_type' => 'number',
        ]);

        $response = $this->postJson(route('fieldmark.compare.parameters.save'), [
            'project_code' => 'PROJ008',
            'source' => [
                'source' => 'Test',
                'reference' => 'Ref',
                'document_type' => 'Survey',
                'location' => 'Loc',
            ],
            'changes' => [
                ['parameter_id' => $parameter->id, 'value' => 'not-a-number'],
            ],
        ]);

        $response->assertStatus(422);
        $response->assertJsonPath('success', false);
    });

    // -------------------------------------------------------------------------
    // getProjectParameterChangeLog
    // -------------------------------------------------------------------------

    test('get project parameter change log returns logs for a project', function () {
        $project = Project::factory()->create(['project_code' => 'LOG001']);
        $parameter = Parameter::create([
            'id' => 'param-log',
            'name' => 'Log Param',
            'data_type' => 'text',
        ]);

        $batch = ProjectParameterChangeBatch::create([
            'batch_uuid' => (string) \Illuminate\Support\Str::uuid(),
            'project_code' => 'LOG001',
            'source_name' => 'Test',
            'source_reference' => 'Ref',
            'source_document_type' => 'Survey',
            'source_location' => 'Page 1',
        ]);

        ProjectParameterChangeLog::create([
            'change_batch_id' => $batch->id,
            'project_code' => 'LOG001',
            'parameter_id' => $parameter->id,
            'operation' => 'create',
            'new_value_text' => 'Hello',
            'source_name' => 'Test',
            'source_reference' => 'Ref',
            'source_document_type' => 'Survey',
            'source_location' => 'Page 1',
        ]);

        $response = $this->getJson(route('fieldmark.compare.parameter-change-log', ['projectCode' => 'LOG001']));

        $response->assertOk();
        $response->assertJsonPath('success', true);
        $response->assertJsonCount(1, 'data');
        $response->assertJsonPath('data.0.project_code', 'LOG001');
        $response->assertJsonPath('data.0.operation', 'create');
    });

    // -------------------------------------------------------------------------
    // rollbackProjectParameterChange
    // -------------------------------------------------------------------------

    test('rollback returns 404 for non-existent change log id', function () {
        $response = $this->postJson(route('fieldmark.compare.parameter-change-log.rollback', ['changeLogId' => 99999]));

        $response->assertStatus(404);
        $response->assertJsonPath('success', false);
    });

    test('rollback of a create operation deletes the parameter', function () {
        $project = Project::factory()->create(['project_code' => 'ROLLBACK001']);
        $parameter = Parameter::create([
            'id' => 'param-rb1',
            'name' => 'Rollback Param 1',
            'data_type' => 'text',
        ]);
        ProjectParameter::create([
            'project_code' => 'ROLLBACK001',
            'parameter_id' => $parameter->id,
            'value_text' => 'Created value',
        ]);

        $batch = ProjectParameterChangeBatch::create([
            'batch_uuid' => (string) \Illuminate\Support\Str::uuid(),
            'project_code' => 'ROLLBACK001',
            'source_name' => 'Test',
            'source_reference' => 'Ref',
            'source_document_type' => 'Survey',
            'source_location' => 'Loc',
        ]);

        $log = ProjectParameterChangeLog::create([
            'change_batch_id' => $batch->id,
            'project_code' => 'ROLLBACK001',
            'parameter_id' => $parameter->id,
            'operation' => 'create',
            'new_value_text' => 'Created value',
            'source_name' => 'Test',
            'source_reference' => 'Ref',
            'source_document_type' => 'Survey',
            'source_location' => 'Loc',
        ]);

        $response = $this->postJson(route('fieldmark.compare.parameter-change-log.rollback', ['changeLogId' => $log->id]));

        $response->assertOk();
        $response->assertJsonPath('success', true);

        $this->assertDatabaseMissing('project_parameters', [
            'project_code' => 'ROLLBACK001',
            'parameter_id' => $parameter->id,
        ]);

        $this->assertDatabaseHas('project_parameter_change_logs', [
            'project_code' => 'ROLLBACK001',
            'parameter_id' => $parameter->id,
            'operation' => 'rollback',
            'rolled_back_change_log_id' => $log->id,
        ]);
    });

    test('rollback of an update operation restores the old value', function () {
        $project = Project::factory()->create(['project_code' => 'ROLLBACK002']);
        $parameter = Parameter::create([
            'id' => 'param-rb2',
            'name' => 'Rollback Param 2',
            'data_type' => 'number',
        ]);
        ProjectParameter::create([
            'project_code' => 'ROLLBACK002',
            'parameter_id' => $parameter->id,
            'value_number' => 99.0,
        ]);

        $batch = ProjectParameterChangeBatch::create([
            'batch_uuid' => (string) \Illuminate\Support\Str::uuid(),
            'project_code' => 'ROLLBACK002',
            'source_name' => 'Test',
            'source_reference' => 'Ref',
            'source_document_type' => 'Survey',
            'source_location' => 'Loc',
        ]);

        $log = ProjectParameterChangeLog::create([
            'change_batch_id' => $batch->id,
            'project_code' => 'ROLLBACK002',
            'parameter_id' => $parameter->id,
            'operation' => 'update',
            'old_value_number' => 42.0,
            'new_value_number' => 99.0,
            'source_name' => 'Test',
            'source_reference' => 'Ref',
            'source_document_type' => 'Survey',
            'source_location' => 'Loc',
        ]);

        $response = $this->postJson(route('fieldmark.compare.parameter-change-log.rollback', ['changeLogId' => $log->id]));

        $response->assertOk();
        $response->assertJsonPath('success', true);

        $this->assertDatabaseHas('project_parameters', [
            'project_code' => 'ROLLBACK002',
            'parameter_id' => $parameter->id,
            'value_number' => 42.0,
        ]);
    });

    // -------------------------------------------------------------------------
    // getProjectsByBounds
    // -------------------------------------------------------------------------

    test('get projects by bounds returns projects in range with populated flags', function () {
        Project::factory()->create([
            'project_code' => 'P100',
            'project_name' => 'Inside Bounds',
            'latitude' => 10,
            'longitude' => 20,
        ]);

        Project::factory()->create([
            'project_code' => 'P200',
            'project_name' => 'Outside Bounds',
            'latitude' => 60,
            'longitude' => 20,
        ]);

        ProjectParameter::create([
            'project_code' => 'P100',
            'parameter_id' => Parameter::create(['id' => 'param-use', 'name' => 'Building use', 'data_type' => 'string'])->id,
            'value_text' => 'Office',
        ]);

        $response = $this->get(route('fieldmark.by-bounds', [
            'north' => 30,
            'south' => 0,
            'east' => 30,
            'west' => 0,
        ]));

        $response->assertOk();
        $response->assertJsonPath('success', true);
        $response->assertJsonPath('total_projects', 1);
        $response->assertJsonPath('data.0.project_code', 'P100');
        $response->assertJsonPath('data.0.is_populated', true);
    });

    test('get projects by bounds excludes projects at exactly zero coordinates', function () {
        Project::factory()->create([
            'project_code' => 'PZERO',
            'latitude' => 0,
            'longitude' => 0,
        ]);

        $response = $this->get(route('fieldmark.by-bounds', [
            'north' => 10,
            'south' => -10,
            'east' => 10,
            'west' => -10,
        ]));

        $response->assertOk();

        $codes = collect($response->json('data'))->pluck('project_code');
        expect($codes->contains('PZERO'))->toBeFalse();
    });

    // -------------------------------------------------------------------------
    // getProjectsByParameter
    // -------------------------------------------------------------------------

    test('get projects by parameter returns 400 when parameter type id is missing', function () {
        $response = $this->get(route('fieldmark.by-parameter'));

        $response->assertStatus(400);
        $response->assertJson([
            'success' => false,
            'message' => 'Parameter type ID is required.',
        ]);
    });

    test('get projects by parameter returns matching projects for text value', function () {
        $parameter = Parameter::create([
            'id' => 'param-material',
            'name' => 'Primary Material',
            'data_type' => 'text',
        ]);

        Project::factory()->create(['project_code' => 'MAT001']);
        Project::factory()->create(['project_code' => 'MAT002']);

        ProjectParameter::create([
            'project_code' => 'MAT001',
            'parameter_id' => $parameter->id,
            'value_text' => 'Concrete',
        ]);

        ProjectParameter::create([
            'project_code' => 'MAT002',
            'parameter_id' => $parameter->id,
            'value_text' => 'Steel',
        ]);

        $response = $this->get(route('fieldmark.by-parameter', [
            'parameter_type_id' => $parameter->id,
            'value' => 'Concrete',
        ]));

        $response->assertOk();
        $response->assertJsonPath('success', true);

        $codes = collect($response->json('data'))->pluck('project_code');
        expect($codes->contains('MAT001'))->toBeTrue();
        expect($codes->contains('MAT002'))->toBeFalse();
        expect($response->json('data.0.is_populated'))->toBeTrue();
    });

    test('get projects by parameter returns matching projects for numeric value with operator', function () {
        $parameter = Parameter::create([
            'id' => 'param-stories',
            'name' => 'Stories',
            'data_type' => 'number',
        ]);

        Project::factory()->create(['project_code' => 'NUM001']);
        Project::factory()->create(['project_code' => 'NUM002']);

        ProjectParameter::create([
            'project_code' => 'NUM001',
            'parameter_id' => $parameter->id,
            'value_number' => 10.0,
        ]);

        ProjectParameter::create([
            'project_code' => 'NUM002',
            'parameter_id' => $parameter->id,
            'value_number' => 3.0,
        ]);

        $response = $this->get(route('fieldmark.by-parameter', [
            'parameter_type_id' => $parameter->id,
            'value' => 5,
            'operator' => '>',
        ]));

        $response->assertOk();

        $codes = collect($response->json('data'))->pluck('project_code');
        expect($codes->contains('NUM001'))->toBeTrue();
        expect($codes->contains('NUM002'))->toBeFalse();
    });

    // -------------------------------------------------------------------------
    // getParameterOptions
    // -------------------------------------------------------------------------

    test('get parameter options returns all parameters when no search term provided', function () {
        Parameter::create(['id' => 'p-opt-1', 'name' => 'Alpha', 'data_type' => 'text']);
        Parameter::create(['id' => 'p-opt-2', 'name' => 'Beta', 'data_type' => 'number']);

        $response = $this->get(route('fieldmark.parameter-options'));

        $response->assertOk();
        $response->assertJsonPath('success', true);

        $ids = collect($response->json('data'))->pluck('id');
        expect($ids->contains('p-opt-1'))->toBeTrue();
        expect($ids->contains('p-opt-2'))->toBeTrue();
    });

    test('get parameter options filters by search term', function () {
        Parameter::create(['id' => 'p-search-1', 'name' => 'Building Height', 'data_type' => 'number']);
        Parameter::create(['id' => 'p-search-2', 'name' => 'Floor Area', 'data_type' => 'number']);

        $response = $this->get(route('fieldmark.parameter-options', ['searchTerms' => 'Height']));

        $response->assertOk();

        $ids = collect($response->json('data'))->pluck('id');
        expect($ids->contains('p-search-1'))->toBeTrue();
        expect($ids->contains('p-search-2'))->toBeFalse();
    });

    // -------------------------------------------------------------------------
    // getProjectOptions
    // -------------------------------------------------------------------------

    test('get project options returns empty list when search term is less than 2 characters', function () {
        $this->mock(ProjectDirectory::class, function ($mock) {
            $mock->shouldNotReceive('search');
        });

        $response = $this->get(route('fieldmark.project-options', ['searchTerm' => 'a']));

        $response->assertOk();
        $response->assertJson(['success' => true, 'data' => []]);
    });

    test('get project options searches the directory and returns mapped projects for valid search term', function () {
        $this->mock(ProjectDirectory::class, function ($mock) {
            $mock->shouldReceive('search')
                ->once()
                ->with('Test', 15)
                ->andReturn([
                    ['project_code' => 'P999', 'project_name' => 'Test Project'],
                ]);
        });

        $response = $this->get(route('fieldmark.project-options', ['searchTerm' => 'Test']));

        $response->assertOk();
        $response->assertJsonPath('success', true);
        $response->assertJsonPath('data.0.project_code', 'P999');
        $response->assertJsonPath('data.0.project_name', 'Test Project');
    });

    // -------------------------------------------------------------------------
    // getProjectByCode
    // -------------------------------------------------------------------------

    test('get project by code returns 400 when no project code provided', function () {
        $response = $this->get(route('fieldmark.by-project'));

        $response->assertStatus(400);
        $response->assertJson([
            'success' => false,
            'message' => 'Project code is required.',
        ]);
    });

    test('get project by code returns empty data when the directory has no match', function () {
        $this->mock(ProjectDirectory::class, function ($mock) {
            $mock->shouldReceive('findByNumbers')->once()->with(['P404'])->andReturn([]);
        });

        $response = $this->get(route('fieldmark.by-project', ['project_code' => 'P404']));

        $response->assertOk();
        $response->assertJson(['success' => true, 'data' => []]);
    });

    test('get project by code returns mapped project data with coordinates', function () {
        $this->mock(ProjectDirectory::class, function ($mock) {
            $mock->shouldReceive('findByNumbers')
                ->once()
                ->with(['P123'])
                ->andReturn([[
                    'project_code' => 'P123',
                    'project_name' => 'My Project',
                    'latitude' => 51.5,
                    'longitude' => -0.1,
                ]]);
        });

        $response = $this->get(route('fieldmark.by-project', ['project_code' => 'P123']));

        $response->assertOk();
        $response->assertJsonPath('success', true);
        $response->assertJsonPath('data.0.project_code', 'P123');
        $response->assertJsonPath('data.0.project_name', 'My Project');
        $response->assertJsonPath('data.0.latitude', 51.5);
        $response->assertJsonPath('data.0.longitude', -0.1);
        $response->assertJsonPath('data.0.is_populated', false);
    });

    test('demo directory finds fictional projects by number or title', function () {
        $project = Project::factory()->create(['project_code' => '10200']);
        ProjectParameter::create([
            'project_code' => $project->project_code,
            'parameter_id' => Parameter::create(['id' => 'param-use', 'name' => 'Building use', 'data_type' => 'string'])->id,
            'value_text' => 'Office',
        ]);

        $this->get(route('fieldmark.project-options', ['searchTerm' => 'harbourside tow']))
            ->assertJsonPath('data.0.project_code', '10200')
            ->assertJsonPath('data.0.project_name', 'Harbourside Tower');

        $this->get(route('fieldmark.by-project', ['project_code' => '10200']))
            ->assertJsonPath('data.0.project_name', 'Harbourside Tower')
            ->assertJsonPath('data.0.is_populated', true);

        expect($this->get(route('fieldmark.by-project', ['project_code' => '10200']))->json('data.0.latitude'))
            ->toBeGreaterThan(51)->toBeLessThan(52);
    });
});
