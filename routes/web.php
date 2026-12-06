<?php

use App\Http\Controllers\FieldmarkController;
use Illuminate\Support\Facades\Route;

Route::redirect('/', '/fieldmark');

Route::prefix('fieldmark')->as('fieldmark.')->middleware(['auth'])->group(function () {

    Route::get('/', [FieldmarkController::class, 'selectProjectsPage'])->name('index');
    Route::get('by-bounds', [FieldmarkController::class, 'getProjectsByBounds'])->name('by-bounds');
    Route::get('by-parameter', [FieldmarkController::class, 'getProjectsByParameter'])->name('by-parameter');
    Route::get('by-project', [FieldmarkController::class, 'getProjectByCode'])->name('by-project');
    Route::get('parameter-options', [FieldmarkController::class, 'getParameterOptions'])->name('parameter-options');
    Route::get('project-options', [FieldmarkController::class, 'getProjectOptions'])->name('project-options');

    Route::get('compare/{projectCodes}', [FieldmarkController::class, 'compareProjectsPage'])->name('compare');
    Route::post('compare/parameters/save', [FieldmarkController::class, 'saveProjectParameters'])->name('compare.parameters.save');
    Route::get('compare/{projectCode}/parameter-change-log', [FieldmarkController::class, 'getProjectParameterChangeLog'])->name('compare.parameter-change-log');
    Route::post('compare/parameter-change-log/{changeLogId}/rollback', [FieldmarkController::class, 'rollbackProjectParameterChange'])->name('compare.parameter-change-log.rollback');
});
