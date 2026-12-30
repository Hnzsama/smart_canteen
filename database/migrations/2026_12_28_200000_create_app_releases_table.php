<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('app_releases', function (Blueprint $table) {
            $table->id();
            $table->string('version_name', 32);
            $table->unsignedInteger('version_code')->unique();
            $table->text('release_notes')->nullable();
            $table->string('apk_path');
            $table->unsignedBigInteger('file_size')->default(0);
            $table->boolean('is_force_update')->default(false);
            $table->boolean('is_active')->default(true);
            $table->unsignedInteger('downloads_count')->default(0);
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('app_releases');
    }
};
