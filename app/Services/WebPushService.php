<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\UserRole;
use App\Models\Order;
use App\Models\PushSubscription;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\Log;
use Minishlink\WebPush\Subscription;
use Minishlink\WebPush\WebPush;
use Throwable;

class WebPushService
{
    public function isConfigured(): bool
    {
        return ! empty(config('webpush.vapid.public_key'))
            && ! empty(config('webpush.vapid.private_key'));
    }

    /**
     * Send push notification to ALL subscribed devices of a specific tenant ONLY.
     */
    public function notifyTenantNewOrder(Order $order): void
    {
        if (! $this->isConfigured() || ! $order->tenant_id) {
            return;
        }

        $order->loadMissing(['user:id,name']);
        $totalFormatted = number_format((float) $order->total_amount, 0, ',', '.');
        $methodLabel = $order->payment_method === PaymentMethod::Cash
            ? 'Tunai (Verifikasi Kasir)'
            : 'Lunas (Cashless)';

        $subscriptions = PushSubscription::query()
            ->where('tenant_id', $order->tenant_id)
            ->where('role', UserRole::Tenant->value)
            ->get();

        $this->sendToSubscriptions($subscriptions, [
            'title' => "Pesanan Masuk #{$order->order_number}",
            'body' => ($order->user?->name ?? 'Mahasiswa')." • Rp{$totalFormatted} • {$methodLabel}",
            'tag' => "tenant-order-{$order->tenant_id}-{$order->id}",
            'url' => '/tenant/orders',
            'sound' => '/storage/notifications/01_tenant_pesanan_baru.mp3',
            'requireInteraction' => false,
        ]);
    }

    /**
     * Send push notification to ALL subscribed devices of the order's student ONLY.
     */
    public function notifyStudentOrderStatus(Order $order, OrderStatus $status): void
    {
        if (! $this->isConfigured() || ! $order->user_id) {
            return;
        }

        $config = match ($status) {
            OrderStatus::Paid => [
                'title' => "Pesanan #{$order->order_number} Diterima",
                'body' => 'Pembayaran terkonfirmasi, menunggu stand mulai menyiapkan pesananmu.',
                'sound' => '/storage/notifications/02_status_diterima.mp3',
                'requireInteraction' => false,
            ],
            OrderStatus::Processing => [
                'title' => "Pesanan #{$order->order_number} Sedang Dimasak",
                'body' => 'Stand kantin sedang menyiapkan hidanganmu.',
                'sound' => '/storage/notifications/03_status_dimasak.mp3',
                'requireInteraction' => false,
            ],
            OrderStatus::Ready => [
                'title' => "Pesanan #{$order->order_number} Siap Diambil!",
                'body' => 'Silakan tunjukkan QR Code atau nomor pesanan ke stand kantin.',
                'sound' => '/storage/notifications/04_status_siap_diambil.mp3',
                'requireInteraction' => false,
            ],
            OrderStatus::Completed => [
                'title' => "Pesanan #{$order->order_number} Selesai",
                'body' => 'Terima kasih telah memesan di Smart Canteen FEB.',
                'sound' => '/storage/notifications/05_status_selesai.mp3',
                'requireInteraction' => false,
            ],
            default => null,
        };

        if (! $config) {
            return;
        }

        $subscriptions = PushSubscription::query()
            ->where('user_id', $order->user_id)
            ->where('role', UserRole::Mahasiswa->value)
            ->get();

        $this->sendToSubscriptions($subscriptions, [
            ...$config,
            'tag' => "student-order-{$order->id}-{$status->value}",
            'url' => "/orders/{$order->id}",
        ]);
    }

    /**
     * @param  Collection<int, PushSubscription>  $subscriptions
     * @param  array<string, mixed>  $payload
     */
    private function sendToSubscriptions(Collection $subscriptions, array $payload): void
    {
        if ($subscriptions->isEmpty()) {
            return;
        }

        try {
            $webPush = new WebPush([
                'VAPID' => [
                    'subject' => (string) config('webpush.vapid.subject'),
                    'publicKey' => (string) config('webpush.vapid.public_key'),
                    'privateKey' => (string) config('webpush.vapid.private_key'),
                ],
            ]);

            $jsonPayload = json_encode($payload, JSON_UNESCAPED_UNICODE) ?: '{}';

            foreach ($subscriptions as $sub) {
                $subscription = Subscription::create([
                    'endpoint' => $sub->endpoint,
                    'publicKey' => $sub->public_key,
                    'authToken' => $sub->auth_token,
                    'contentEncoding' => $sub->content_encoding ?: 'aes128gcm',
                ]);

                $webPush->queueNotification($subscription, $jsonPayload, ['TTL' => 3600]);
            }

            foreach ($webPush->flush() as $report) {
                if ($report->isSuccess()) {
                    continue;
                }

                $endpoint = $report->getRequest()->getUri()->__toString();
                $statusCode = $report->getResponse()?->getStatusCode();

                if ($report->isSubscriptionExpired() || in_array($statusCode, [404, 410], true)) {
                    PushSubscription::query()
                        ->where('endpoint_hash', hash('sha256', $endpoint))
                        ->delete();
                } else {
                    Log::warning('WebPush delivery failed', [
                        'status' => $statusCode,
                        'reason' => $report->getReason(),
                    ]);
                }
            }
        } catch (Throwable $e) {
            Log::warning('WebPush error: '.$e->getMessage());
        }
    }
}
