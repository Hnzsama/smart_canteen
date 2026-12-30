<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (! Schema::hasTable('user_fcm_tokens')) {
            Schema::create('user_fcm_tokens', function (Blueprint $table) {
                $table->id();
                $table->foreignId('user_id')->constrained()->cascadeOnDelete();
                $table->string('token', 500)->unique();
                $table->string('platform', 32)->nullable();
                $table->timestamp('last_used_at')->nullable();
                $table->timestamps();

                $table->index('user_id');
            });
        }

        // Backfill any existing single users.fcm_token values into user_fcm_tokens
        if (Schema::hasColumn('users', 'fcm_token')) {
            $users = DB::table('users')
                ->whereNotNull('fcm_token')
                ->where('fcm_token', '!=', '')
                ->select(['id', 'fcm_token'])
                ->get();

            foreach ($users as $user) {
                DB::table('user_fcm_tokens')->updateOrInsert(
                    ['token' => $user->fcm_token],
                    [
                        'user_id' => $user->id,
                        'platform' => 'unknown',
                        'last_used_at' => now(),
                        'created_at' => now(),
                        'updated_at' => now(),
                    ],
                );
            }
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('user_fcm_tokens');
    }
};
