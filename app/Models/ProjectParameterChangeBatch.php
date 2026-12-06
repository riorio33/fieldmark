<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ProjectParameterChangeBatch extends Model
{
    protected $table = 'project_parameter_change_batches';

    protected $fillable = [
        'batch_uuid',
        'project_code',
        'source_name',
        'source_reference',
        'source_document_type',
        'source_location',
        'source_revision_date',
        'changed_by_user_id',
        'changed_by_display_name',
    ];

    protected $casts = [
        'source_revision_date' => 'datetime',
    ];

    public function changedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'changed_by_user_id');
    }

    public function logs(): HasMany
    {
        return $this->hasMany(ProjectParameterChangeLog::class, 'change_batch_id');
    }
}
