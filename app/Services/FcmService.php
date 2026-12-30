<?php

namespace App\Services;

use App\Models\User;
use App\Models\UserFcmToken;
use Illuminate\Support\Facades\Log;
use Kreait\Firebase\Exception\Messaging\NotFound;
use Kreait\Firebase\Messaging\AndroidConfig;
use Kreait\Firebase\Messaging\CloudMessage;
use Kreait\Firebase\Messaging\Notification;
use Kreait\Firebase\Messaging\WebPushConfig;
use Throwable;

class FcmService
{
    /**
     * Send a push notification to a specific device token.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>|null
     */
    public function sendNotification(
        string $token,
        string $title,
        string $body,
        array $data = [],
        ?string $channelId = null,
        ?string $sound = null,
        ?int $progress = null,
    ): ?array {
        try {
            $messaging = app('firebase.messaging');

            $payloadData = $data;
            $payloadData['title'] = $title;
            $payloadData['body'] = $body;

            if ($channelId !== null) {
                $payloadData['channel_id'] = $channelId;
            }
            if ($sound !== null) {
                $payloadData['sound'] = $sound;
            }
            if ($progress !== null) {
                $payloadData['progress'] = max(0, min(100, $progress));
            }

            $message = CloudMessage::new()
                ->toToken($token)
                ->withData(array_map('strval', $payloadData))
                ->withWebPushConfig(WebPushConfig::fromArray([
                    'notification' => [
                        'title' => $title,
                        'body' => $body,
                        'icon' => '/apple-touch-icon.png',
                    ],
                ]));

            if ($progress !== null) {
                $message = $message->withAndroidConfig(AndroidConfig::fromArray([
                    'priority' => 'high',
                ]));
            } else {
                $message = $message->withNotification(Notification::create($title, $body));

                if ($channelId !== null || $sound !== null) {
                    $androidNotification = array_filter([
                        'channel_id' => $channelId,
                        'sound' => $sound,
                    ], fn ($v) => $v !== null);

                    $message = $message->withAndroidConfig(AndroidConfig::fromArray([
                        'priority' => 'high',
                        'notification' => $androidNotification,
                    ]));
                }
            }

            $result = $messaging->send($message);
            Log::info('FCM Send Success', [
                'token' => substr($token, 0, 20).'...',
                'channel_id' => $channelId,
                'progress' => $progress,
                'result' => $result,
            ]);

            return is_array($result) ? $result : ['result' => $result];
        } catch (NotFound $e) {
            Log::info('FCM token unregistered, removing from DB', ['token' => substr($token, 0, 20).'...']);
            UserFcmToken::where('token', $token)->delete();
            User::where('fcm_token', $token)->update(['fcm_token' => null]);

            return null;
        } catch (Throwable $e) {
            $msg = $e->getMessage();
            if (
                str_contains($msg, 'Requested entity was not found') ||
                str_contains($msg, 'not a valid FCM registration token')
            ) {
                Log::info('FCM stale token removed', ['token' => substr($token, 0, 20).'...']);
                UserFcmToken::where('token', $token)->delete();
                User::where('fcm_token', $token)->update(['fcm_token' => null]);
            } else {
                Log::error('FCM Send Error: '.$msg, [
                    'token' => substr($token, 0, 20).'...',
                ]);
            }

            return null;
        }
    }

    /**
     * Send a push notification to ALL registered devices of a specific user.
     *
     * @param  array<string, mixed>  $data
     * @return array<int, array<string, mixed>|null>
     */
    public function sendToUser(
        User $user,
        string $title,
        string $body,
        array $data = [],
        ?string $channelId = null,
        ?string $sound = null,
        ?int $progress = null,
    ): array {
        $tokens = $user->fcmTokens()->pluck('token')->all();

        if ($user->fcm_token && ! in_array($user->fcm_token, $tokens, true)) {
            $ownedByOther = UserFcmToken::where('token', $user->fcm_token)
                ->where('user_id', '!=', $user->id)
                ->exists();

            if ($ownedByOther) {
                // Legacy column was stale after another user logged in on this device
                $user->update(['fcm_token' => null]);
            } else {
                $tokens[] = $user->fcm_token;
            }
        }

        if (empty($tokens)) {
            return [];
        }

        $results = [];
        foreach (array_unique($tokens) as $token) {
            $res = $this->sendNotification(
                $token,
                $title,
                $body,
                $data,
                $channelId,
                $sound,
                $progress,
            );
            if ($res !== null) {
                $results[] = $res;
            }
        }

        return $results;
    }

    /**
     * Send a push notification to all users with a specific role (optionally filtered by tenant_id).
     *
     * @param  array<string, mixed>  $data
     * @return array<int, array<int, array<string, mixed>|null>>
     */
    public function sendToRole(
        string $role,
        ?int $tenantId,
        string $title,
        string $body,
        array $data = [],
        ?string $channelId = null,
        ?string $sound = null,
        ?int $progress = null,
    ): array {
        $users = User::role($role)
            ->when($tenantId !== null, fn ($query) => $query->where('tenant_id', $tenantId))
            ->where(function ($query) {
                $query->whereHas('fcmTokens')->orWhereNotNull('fcm_token');
            })
            ->get();

        $results = [];
        foreach ($users as $user) {
            $results[] = $this->sendToUser(
                $user,
                $title,
                $body,
                $data,
                $channelId,
                $sound,
                $progress,
            );
        }

        return $results;
    }
}
