<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\UserFcmToken;
use App\Services\FcmService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FcmTokenController extends Controller
{
    public function __construct(
        protected FcmService $fcmService,
    ) {}

    /**
     * Register or refresh an FCM token for the authenticated user without
     * overwriting tokens from other devices belonging to the same user.
     */
    public function updateToken(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'fcm_token' => ['required', 'string', 'max:500'],
            'platform' => ['nullable', 'string', 'max:32'],
        ]);

        $user = $request->user();
        $token = $validated['fcm_token'];
        $platform = $validated['platform'] ?? 'web';

        // Remove ownership of this device token from any previous account
        User::where('fcm_token', $token)
            ->where('id', '!=', $user->id)
            ->update(['fcm_token' => null]);

        UserFcmToken::where('token', $token)
            ->where('user_id', '!=', $user->id)
            ->delete();

        UserFcmToken::updateOrCreate(
            ['token' => $token],
            [
                'user_id' => $user->id,
                'platform' => $platform,
                'last_used_at' => now(),
            ],
        );

        // Keep legacy single column updated with latest token for backward compatibility
        $user->update(['fcm_token' => $token]);

        return response()->json([
            'success' => true,
            'message' => 'FCM token registered successfully.',
            'active_devices' => $user->fcmTokens()->count(),
        ]);
    }

    /**
     * Remove a specific device token (or all tokens if none specified).
     */
    public function removeToken(Request $request): JsonResponse
    {
        $user = $request->user();
        $token = $request->input('fcm_token');

        if (is_string($token) && $token !== '') {
            UserFcmToken::where('user_id', $user->id)->where('token', $token)->delete();
            if ($user->fcm_token === $token) {
                $user->update(['fcm_token' => $user->fcmTokens()->latest('last_used_at')->value('token')]);
            }
        } else {
            $user->fcmTokens()->delete();
            $user->update(['fcm_token' => null]);
        }

        return response()->json([
            'success' => true,
            'message' => 'FCM token cleared successfully.',
        ]);
    }

    /**
     * Send a test push notification to a provided token or all devices of the user.
     */
    public function testNotification(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'token' => ['nullable', 'string'],
            'title' => ['required', 'string', 'max:255'],
            'body' => ['required', 'string', 'max:1000'],
            'data' => ['nullable', 'array'],
        ]);

        if (! empty($validated['token'])) {
            $result = $this->fcmService->sendNotification(
                $validated['token'],
                $validated['title'],
                $validated['body'],
                $validated['data'] ?? [],
            );

            return response()->json([
                'success' => $result !== null,
                'result' => $result,
            ], $result !== null ? 200 : 500);
        }

        $results = $this->fcmService->sendToUser(
            $request->user(),
            $validated['title'],
            $validated['body'],
            $validated['data'] ?? [],
        );

        return response()->json([
            'success' => ! empty($results),
            'results' => $results,
        ]);
    }
}
