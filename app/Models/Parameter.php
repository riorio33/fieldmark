<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Parameter extends Model
{
    protected $table = 'parameters';

    protected $fillable = [
        'id',
        'name',
        'data_type',
        'created_at',
        'updated_at',
    ];

    public $incrementing = false;

    protected $keyType = 'string';

    public function projectParameters(): HasMany
    {
        return $this->hasMany(ProjectParameter::class, 'parameter_id', 'id');
    }
}
