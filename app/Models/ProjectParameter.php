<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class ProjectParameter extends Model
{
    protected $table = 'project_parameters';

    protected $fillable = [
        'project_code',
        'parameter_id',
        'value_json',
        'value_text',
        'value_number',
        'value_boolean',
        'unit_symbol',
        'source_updated_at',
        'created_at',
        'updated_at',
    ];

    protected $casts = [
        'value_json' => 'json',
        'value_boolean' => 'boolean',
        'value_number' => 'float',
        'source_updated_at' => 'datetime',
    ];

    public $incrementing = false;

    public function parameter(): BelongsTo
    {
        return $this->belongsTo(Parameter::class, 'parameter_id', 'id');
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class, 'project_code', 'project_code');
    }
}
