<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('projects', function (Blueprint $table) {
            $table->string('project_code')->primary();
            $table->string('project_name')->nullable();
            $table->string('country')->nullable();
            $table->decimal('longitude', 10, 7)->nullable();
            $table->decimal('latitude', 10, 7)->nullable();

            $table->index(['latitude', 'longitude']);
        });

        Schema::create('parameters', function (Blueprint $table) {
            $table->string('id')->primary();
            $table->string('name')->index();
            $table->string('data_type');
            $table->timestamps();
        });

        Schema::create('project_parameters', function (Blueprint $table) {
            $table->id();
            $table->string('project_code');
            $table->string('parameter_id')->index();
            $table->json('value_json')->nullable();
            $table->text('value_text')->nullable();
            $table->decimal('value_number', 20, 6)->nullable();
            $table->boolean('value_boolean')->nullable();
            $table->string('unit_symbol')->nullable();
            $table->timestamp('source_updated_at')->nullable();
            $table->timestamps();

            $table->foreign('project_code')->references('project_code')->on('projects')->cascadeOnUpdate()->cascadeOnDelete();
            $table->foreign('parameter_id')->references('id')->on('parameters')->cascadeOnUpdate()->cascadeOnDelete();
            $table->unique(['project_code', 'parameter_id']);
        });

        Schema::create('project_parameter_change_batches', function (Blueprint $table) {
            $table->id();
            $table->uuid('batch_uuid')->unique();
            $table->string('project_code');
            $table->string('source_name');
            $table->string('source_reference');
            $table->string('source_document_type');
            $table->string('source_location', 1000);
            $table->timestamp('source_revision_date')->nullable();
            $table->foreignId('changed_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('changed_by_display_name')->nullable();
            $table->timestamps();

            $table->foreign('project_code')->references('project_code')->on('projects')->cascadeOnUpdate()->cascadeOnDelete();
            $table->index(['project_code', 'created_at']);
        });

        Schema::create('project_parameter_change_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('change_batch_id')->nullable()->constrained('project_parameter_change_batches')->nullOnDelete();
            $table->string('project_code');
            $table->string('parameter_id');
            $table->string('operation', 40);

            $table->json('old_value_json')->nullable();
            $table->text('old_value_text')->nullable();
            $table->decimal('old_value_number', 20, 6)->nullable();
            $table->boolean('old_value_boolean')->nullable();
            $table->string('old_unit_symbol')->nullable();

            $table->json('new_value_json')->nullable();
            $table->text('new_value_text')->nullable();
            $table->decimal('new_value_number', 20, 6)->nullable();
            $table->boolean('new_value_boolean')->nullable();
            $table->string('new_unit_symbol')->nullable();

            $table->string('source_name');
            $table->string('source_reference');
            $table->string('source_document_type');
            $table->string('source_location', 1000);
            $table->timestamp('source_revision_date')->nullable();
            $table->foreignId('changed_by_user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('changed_by_display_name')->nullable();
            $table->foreignId('rolled_back_change_log_id')->nullable()->constrained('project_parameter_change_logs')->nullOnDelete();
            $table->timestamps();

            $table->foreign('project_code')->references('project_code')->on('projects')->cascadeOnUpdate()->cascadeOnDelete();
            $table->foreign('parameter_id')->references('id')->on('parameters')->cascadeOnUpdate()->cascadeOnDelete();
            $table->index(['project_code', 'parameter_id', 'created_at'], 'change_logs_project_parameter_created_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('project_parameter_change_logs');
        Schema::dropIfExists('project_parameter_change_batches');
        Schema::dropIfExists('project_parameters');
        Schema::dropIfExists('parameters');
        Schema::dropIfExists('projects');
    }
};
