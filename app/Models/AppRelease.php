<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable([
    'version_name',
    'version_code',
    'release_notes',
    'apk_path',
    'file_size',
    'is_force_update',
    'is_active',
    'downloads_count',
])]
class AppRelease extends Model
{
    protected function casts(): array
    {
        return [
            'version_code' => 'integer',
            'file_size' => 'integer',
            'is_force_update' => 'boolean',
            'is_active' => 'boolean',
            'downloads_count' => 'integer',
        ];
    }

    public static function latestActive(): ?self
    {
        return self::query()
            ->where('is_active', true)
            ->orderByDesc('version_code')
            ->first();
    }
}
