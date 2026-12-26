import { useEffect, useRef } from 'react';
import { toast } from 'sonner';
import {
    getNotificationPermission,
    playExtendedOrderSound,
    registerNotificationServiceWorker,
    requestBrowserNotificationPermission,
    showBrowserNotification,
    subscribeToWebPush,
} from '@/lib/browser-notifications';

type PolledTenantOrder = {
    id: number;
    order_number: string;
    pickup_code: string;
    customer_name: string;
    total_amount: number;
    payment_method: string;
    payment_status: string;
    status: string;
};

type PollResponse = {
    role: 'tenant' | 'mahasiswa' | 'admin' | null;
    tenant_id?: number | null;
    orders: PolledTenantOrder[];
};

const STORAGE_KEY_SOUND = 'smart_canteen_tenant_sound_enabled';
const POLL_VISIBLE_MS = 6000;
const POLL_HIDDEN_MS = 20000;

export function isTenantSoundEnabled(): boolean {
    if (typeof window === 'undefined') return true;
    return window.localStorage.getItem(STORAGE_KEY_SOUND) !== '0';
}

export function setTenantSoundEnabled(enabled: boolean): void {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(STORAGE_KEY_SOUND, enabled ? '1' : '0');
}

export function useTenantOrderNotifications(isTenant: boolean, tenantId?: number | null) {
    const seenOrdersRef = useRef<Set<number> | null>(null);
    const activeTenantIdRef = useRef<number | null | undefined>(null);
    const etagRef = useRef<string | null>(null);

    useEffect(() => {
        if (!isTenant || !tenantId) return;

        registerNotificationServiceWorker();

        // Auto-request izin notifikasi browser (fallback pada klik pertama jika browser menahan prompt)
        let gestureCleanup: (() => void) | null = null;
        if (getNotificationPermission() === 'granted') {
            void subscribeToWebPush();
        } else if (getNotificationPermission() === 'default') {
            void requestBrowserNotificationPermission().then((perm) => {
                if (perm !== 'default' && gestureCleanup) {
                    gestureCleanup();
                    gestureCleanup = null;
                }
            });

            const onFirstGesture = () => {
                if (getNotificationPermission() === 'granted') {
            void subscribeToWebPush();
        } else if (getNotificationPermission() === 'default') {
                    void requestBrowserNotificationPermission();
                }
                if (gestureCleanup) {
                    gestureCleanup();
                    gestureCleanup = null;
                }
            };
            window.addEventListener('pointerdown', onFirstGesture, { once: true });
            gestureCleanup = () => window.removeEventListener('pointerdown', onFirstGesture);
        }

        if (activeTenantIdRef.current !== tenantId) {
            activeTenantIdRef.current = tenantId;
            seenOrdersRef.current = null;
            etagRef.current = null;
        }

        let cancelled = false;
        let timerId: number | null = null;

        const scheduleNext = () => {
            if (cancelled) return;
            const delay = document.visibilityState === 'hidden' ? POLL_HIDDEN_MS : POLL_VISIBLE_MS;
            timerId = window.setTimeout(() => {
                void poll();
            }, delay);
        };

        const poll = async () => {
            try {
                const headers: Record<string, string> = { Accept: 'application/json' };
                if (etagRef.current) {
                    headers['If-None-Match'] = etagRef.current;
                }

                const res = await fetch('/notifications/poll', {
                    headers,
                    credentials: 'same-origin',
                });

                if (res.status === 304 || !res.ok || cancelled) return;

                const newEtag = res.headers.get('ETag');
                if (newEtag) {
                    etagRef.current = newEtag;
                }

                const data = (await res.json()) as PollResponse;
                if (data.role !== 'tenant' || data.tenant_id !== tenantId || cancelled) return;

                const orders = Array.isArray(data.orders) ? data.orders : [];
                const currentIds = new Set(orders.map((o) => o.id));

                if (seenOrdersRef.current === null) {
                    seenOrdersRef.current = currentIds;
                    return;
                }

                const newIncoming = orders.filter((o) => !seenOrdersRef.current?.has(o.id));
                seenOrdersRef.current = currentIds;

                if (newIncoming.length === 0) return;

                if (isTenantSoundEnabled()) {
                    void playExtendedOrderSound('tenant_new');
                }

                for (const order of newIncoming) {
                    const totalFormatted = new Intl.NumberFormat('id-ID').format(order.total_amount);
                    const methodLabel = order.payment_method === 'cash' ? 'Tunai (Verifikasi Kasir)' : 'Lunas (Cashless)';
                    const title = `Pesanan Masuk #${order.order_number}`;
                    const body = `${order.customer_name} • Rp${totalFormatted} • ${methodLabel}`;

                    toast.success(title, {
                        description: body,
                        duration: 8000,
                    });

                    void showBrowserNotification({
                        title,
                        body,
                        tag: `tenant-order-${tenantId}-${order.id}`,
                        url: '/tenant/orders',
                        requireInteraction: true,
                    });
                }
            } catch (err) {
                console.warn('Tenant notification poll error:', err);
            } finally {
                scheduleNext();
            }
        };

        const onVisibilityChange = () => {
            if (document.visibilityState === 'visible' && !cancelled) {
                if (timerId !== null) window.clearTimeout(timerId);
                void poll();
            }
        };

        document.addEventListener('visibilitychange', onVisibilityChange);
        void poll();

        return () => {
            cancelled = true;
            if (timerId !== null) window.clearTimeout(timerId);
            document.removeEventListener('visibilitychange', onVisibilityChange);
            if (gestureCleanup) {
                gestureCleanup();
            }
        };
    }, [isTenant, tenantId]);
}
