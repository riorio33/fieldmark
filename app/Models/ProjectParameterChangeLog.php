<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProjectParameterChangeLog extends Model
{
    protected $table = 'project_parameter_change_logs';

    protected $fillable = [
        'change_batch_id',
        'project_code',
        'parameter_id',
        'operation',
        'old_value_json',
        'old_value_text',
        'old_value_number',
        'old_value_boolean',
        'old_unit_symbol',
        'new_value_json',
        'new_value_text',
        'new_value_number',
        'new_value_boolean',
        'new_unit_symbol',
        'source_name',
        'source_reference',
        'source_document_type',
        'source_location',
        'source_revision_date',
        'changed_by_user_id',
        'changed_by_display_name',
        'rolled_back_change_log_id',
    ];

    protected $casts = [
        'old_value_json' => 'array',
        'new_value_json' => 'array',
        'old_value_boolean' => 'boolean',
        'new_value_boolean' => 'boolean',
        'old_value_number' => 'float',
        'new_value_number' => 'float',
        'source_revision_date' => 'datetime',
    ];

    public function changedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'changed_by_user_id');
    }

    public function batch(): BelongsTo
    {
        return $this->belongsTo(ProjectParameterChangeBatch::class, 'change_batch_id');
    }
}
