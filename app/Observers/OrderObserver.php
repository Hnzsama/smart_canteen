<?php

namespace App\Observers;

use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Models\Order;
use App\Services\FcmService;
use Illuminate\Support\Facades\Log;
use Throwable;

class OrderObserver
{
    public function __construct(
        protected FcmService $fcmService,
    ) {}

    /**
     * Handle the Order "created" event.
     */
    public function created(Order $order): void
    {
        try {
            $order->loadMissing('user');
            $customerName = $order->user?->name ?? 'Mahasiswa';
            $tenantAmount = (float) ($order->subtotal_amount > 0 ? $order->subtotal_amount : $order->total_amount);
            $formattedTenantAmount = 'Rp '.number_format($tenantAmount, 0, ',', '.');
            $isCash = $order->payment_method === PaymentMethod::Cash;

            // Notifikasi untuk Tenant: pesanan baru masuk (nominal sebelum biaya admin)
            $this->fcmService->sendToRole(
                UserRole::Tenant->value,
                $order->tenant_id,
                "Pesanan Baru Masuk! (#{$order->pickup_code})",
                "Pesanan dari {$customerName} ({$formattedTenantAmount}). Segera periksa antrean dapur.",
                [
                    'type' => 'tenant_order_created',
                    'order_id' => $order->id,
                    'order_number' => $order->order_number,
                    'pickup_code' => $order->pickup_code,
                    'amount' => (int) round((float) $order->total_amount),
                    'pickup_code' => (string) $order->pickup_code,
                    'total_amount' => (string) ((int) round($tenantAmount)),
                    'customer_name' => $customerName,
                    'url' => '/tenant/orders',
                ],
                'ch_tenant_pesanan_baru',
                'notif_tenant_pesanan_baru',
            );

            // Notifikasi untuk Mahasiswa: pesanan berhasil dibuat (progress 20%)
            if ($order->user) {
                $paymentHint = $isCash
                    ? 'Silakan lakukan pembayaran tunai di stand.'
                    : 'Silakan selesaikan pembayaran Anda.';

                $this->fcmService->sendToUser(
                    $order->user,
                    "Pesanan Dibuat (#{$order->pickup_code})",
                    "Pesanan #{$order->order_number} berhasil dibuat. {$paymentHint}",
                    [
                        'type' => 'order_created',
                        'order_id' => $order->id,
                        'order_number' => $order->order_number,
                    'pickup_code' => $order->pickup_code,
                    'amount' => (int) round((float) $order->total_amount),
                        'pickup_code' => $order->pickup_code,
                        'amount' => (int) round((float) $order->total_amount),
                        'url' => "/orders/{$order->id}",
                    ],
                    'ch_status_diterima',
                    'notif_status_diterima',
                    20,
                );
            }
        } catch (Throwable $e) {
            Log::error('OrderObserver created FCM error: '.$e->getMessage(), [
                'order_id' => $order->id,
            ]);
        }
    }

    /**
     * Handle the Order "updated" event.
     */
    public function updated(Order $order): void
    {
        try {
            $order->loadMissing('user');
            $customerName = $order->user?->name ?? 'Mahasiswa';
            $tenantAmount = (float) ($order->subtotal_amount > 0 ? $order->subtotal_amount : $order->total_amount);
            $formattedTenantAmount = 'Rp '.number_format($tenantAmount, 0, ',', '.');
            $formattedTotal = 'Rp '.number_format((float) $order->total_amount, 0, ',', '.');

            // 1. Pembayaran berhasil diverifikasi / lunas
            if ($order->wasChanged('payment_status') && $order->payment_status === PaymentStatus::Paid) {
                // Notifikasi untuk Tenant: pesanan berhasil dibayar (nominal sebelum biaya admin)
                $this->fcmService->sendToRole(
                    UserRole::Tenant->value,
                    $order->tenant_id,
                    "Pesanan Berhasil Dibayar! (#{$order->pickup_code})",
                    "Pembayaran {$formattedTenantAmount} dari {$customerName} telah lunas. Pesanan siap diproses.",
                    [
                        'type' => 'tenant_order_paid',
                        'order_id' => $order->id,
                        'order_number' => $order->order_number,
                    'pickup_code' => $order->pickup_code,
                    'amount' => (int) round((float) $order->total_amount),
                        'pickup_code' => $order->pickup_code,
                        'amount' => (int) round((float) $order->total_amount),
                        'pickup_code' => (string) $order->pickup_code,
                        'total_amount' => (string) ((int) round($tenantAmount)),
                        'customer_name' => $customerName,
                        'url' => '/tenant/orders',
                    ],
                    'ch_status_pembayaran_berhasil_v2',
                    'notif_status_pembayaran_berhasil',
                );

                // Notifikasi untuk Mahasiswa: pembayaran berhasil (progress 40%)
                if ($order->user) {
                    $this->fcmService->sendToUser(
                        $order->user,
                        "Pembayaran Berhasil! (#{$order->pickup_code})",
                        "Pembayaran {$formattedTotal} untuk pesanan #{$order->order_number} telah diterima.",
                        [
                            'type' => 'order_paid',
                            'order_id' => $order->id,
                            'order_number' => $order->order_number,
                    'pickup_code' => $order->pickup_code,
                    'amount' => (int) round((float) $order->total_amount),
                        'pickup_code' => $order->pickup_code,
                        'amount' => (int) round((float) $order->total_amount),
                            'pickup_code' => (string) $order->pickup_code,
                            'total_amount' => (string) ((int) round((float) $order->total_amount)),
                            'url' => "/orders/{$order->id}",
                        ],
                        'ch_status_pembayaran_berhasil_v2',
                        'notif_status_pembayaran_berhasil',
                        40,
                    );
                }
            }

            // 2. Perubahan status pesanan untuk Mahasiswa (progress bar 65% -> 90% -> 100%)
            if ($order->wasChanged('status') && $order->user) {
                if ($order->status === OrderStatus::Processing) {
                    $this->fcmService->sendToUser(
                        $order->user,
                        "Sedang Dimasak (#{$order->pickup_code})",
                        "Pesanan #{$order->order_number} sedang disiapkan oleh stand kantin.",
                        [
                            'type' => 'order_processing',
                            'order_id' => $order->id,
                            'order_number' => $order->order_number,
                    'pickup_code' => $order->pickup_code,
                    'amount' => (int) round((float) $order->total_amount),
                        'pickup_code' => $order->pickup_code,
                        'amount' => (int) round((float) $order->total_amount),
                            'url' => "/orders/{$order->id}",
                        ],
                        'ch_status_dimasak',
                        'notif_status_dimasak',
                        65,
                    );
                } elseif ($order->status === OrderStatus::Ready) {
                    $this->fcmService->sendToUser(
                        $order->user,
                        "Siap Diambil! (#{$order->pickup_code})",
                        "Pesanan #{$order->order_number} sudah siap! Silakan ambil di stand dengan kode #{$order->pickup_code}.",
                        [
                            'type' => 'order_ready',
                            'order_id' => $order->id,
                            'order_number' => $order->order_number,
                    'pickup_code' => $order->pickup_code,
                    'amount' => (int) round((float) $order->total_amount),
                        'pickup_code' => $order->pickup_code,
                        'amount' => (int) round((float) $order->total_amount),
                            'url' => "/orders/{$order->id}",
                        ],
                        'ch_status_siap_diambil',
                        'notif_status_siap_diambil',
                        90,
                    );
                } elseif ($order->status === OrderStatus::Completed) {
                    $this->fcmService->sendToUser(
                        $order->user,
                        "Pesanan Selesai (#{$order->pickup_code})",
                        "Terima kasih telah memesan di Smart Canteen! Pesanan #{$order->order_number} telah selesai.",
                        [
                            'type' => 'order_completed',
                            'order_id' => $order->id,
                            'order_number' => $order->order_number,
                    'pickup_code' => $order->pickup_code,
                    'amount' => (int) round((float) $order->total_amount),
                        'pickup_code' => $order->pickup_code,
                        'amount' => (int) round((float) $order->total_amount),
                            'url' => "/orders/{$order->id}",
                        ],
                        'ch_status_selesai',
                        'notif_status_selesai',
                        100,
                    );
                }
            }
        } catch (Throwable $e) {
            Log::error('OrderObserver updated FCM error: '.$e->getMessage(), [
                'order_id' => $order->id,
            ]);
        }
    }
}
