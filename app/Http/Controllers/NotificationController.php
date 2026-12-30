<?php

namespace App\Http\Controllers;

use App\Enums\OrderStatus;
use App\Enums\PaymentMethod;
use App\Enums\PaymentStatus;
use App\Enums\UserRole;
use App\Models\Order;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Cache;

class NotificationController extends Controller
{
    /**
     * Lightweight, cache-backed polling endpoint with ETag (304) support.
     * Strictly scoped to the authenticated tenant or student (zero queue required).
     */
    public function poll(Request $request): JsonResponse|Response
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['role' => null, 'orders' => []]);
        }

        if ($user->hasRole(UserRole::Tenant->value)) {
            if (! $user->tenant_id) {
                return response()->json([
                    'role' => 'tenant',
                    'tenant_id' => null,
                    'orders' => [],
                ]);
            }

            $tenantId = (int) $user->tenant_id;
            $payload = Cache::remember("notif:tenant:{$tenantId}", 3, function () use ($tenantId) {
                $orders = Order::query()
                    ->where('tenant_id', $tenantId)
                    ->where(function ($query) {
                        $query->whereIn('status', [
                            OrderStatus::Paid,
                            OrderStatus::Processing,
                            OrderStatus::Ready,
                        ])->orWhere(function ($q) {
                            $q->where('payment_method', PaymentMethod::Cash)
                                ->where('payment_status', PaymentStatus::Unpaid)
                                ->where('status', OrderStatus::Pending);
                        });
                    })
                    ->with(['user:id,name'])
                    ->latest('id')
                    ->take(30)
                    ->get(['id', 'order_number', 'pickup_code', 'user_id', 'tenant_id', 'subtotal_amount', 'total_amount', 'payment_method', 'payment_status', 'status', 'updated_at'])
                    ->map(fn (Order $order) => [
                        'id' => $order->id,
                        'order_number' => $order->order_number,
                        'pickup_code' => $order->pickup_code,
                        'customer_name' => $order->user?->name ?? 'Mahasiswa',
                        'total_amount' => (float) ($order->subtotal_amount > 0 ? $order->subtotal_amount : $order->total_amount),
                        'payment_method' => $order->payment_method->value,
                        'payment_status' => $order->payment_status->value,
                        'status' => $order->status->value,
                        'updated_at' => $order->updated_at?->toIso8601String(),
                    ])
                    ->all();

                return [
                    'role' => 'tenant',
                    'tenant_id' => $tenantId,
                    'orders' => $orders,
                ];
            });

            return $this->respondWithEtag($request, $payload);
        }

        if ($user->hasRole(UserRole::Admin->value)) {
            return response()->json([
                'role' => 'admin',
                'orders' => [],
            ]);
        }

        $userId = (int) $user->id;
        $payload = Cache::remember("notif:student:{$userId}", 4, function () use ($userId) {
            $orders = Order::query()
                ->where('user_id', $userId)
                ->whereIn('status', [
                    OrderStatus::Pending,
                    OrderStatus::Paid,
                    OrderStatus::Processing,
                    OrderStatus::Ready,
                    OrderStatus::Completed,
                ])
                ->where('updated_at', '>=', now()->subHours(6))
                ->with(['tenant:id,name'])
                ->latest('id')
                ->take(20)
                ->get(['id', 'order_number', 'pickup_code', 'tenant_id', 'status', 'payment_status', 'updated_at'])
                ->map(fn (Order $order) => [
                    'id' => $order->id,
                    'order_number' => $order->order_number,
                    'pickup_code' => $order->pickup_code,
                    'tenant_name' => $order->tenant?->name ?? 'Stand Kantin',
                    'status' => $order->status->value,
                    'payment_status' => $order->payment_status->value,
                    'updated_at' => $order->updated_at?->toIso8601String(),
                ])
                ->all();

            return [
                'role' => 'mahasiswa',
                'user_id' => $userId,
                'orders' => $orders,
            ];
        });

        return $this->respondWithEtag($request, $payload);
    }

    /**
     * Return 304 Not Modified when payload has not changed since client's last ETag.
     *
     * @param  array<string, mixed>  $payload
     */
    private function respondWithEtag(Request $request, array $payload): JsonResponse|Response
    {
        $etag = '"'.sha1(json_encode($payload) ?: '').'"';

        if ($request->header('If-None-Match') === $etag) {
            return response('', 304, [
                'ETag' => $etag,
                'Cache-Control' => 'private, max-age=0, must-revalidate',
            ]);
        }

        return response()->json($payload, 200, [
            'ETag' => $etag,
            'Cache-Control' => 'private, max-age=0, must-revalidate',
        ]);
    }
}
