import { router } from '@inertiajs/react';

declare global {
    interface Window {
        __FCM_TOKEN__?: string;
        SmartCanteenNative?: {
            postMessage: (msg: string) => void;
        };
        firebase?: {
            apps?: unknown[];
            initializeApp: (config: Record<string, string>) => void;
            messaging: () => {
                getToken: (opts: {
                    vapidKey: string;
                    serviceWorkerRegistration: ServiceWorkerRegistration;
                }) => Promise<string>;
                onMessage: (cb: (payload: {
                    notification?: { title?: string; body?: string };
                    data?: Record<string, string>;
                }) => void) => void;
            };
        };
    }
}

export const firebaseWebConfig = {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyClGRHRbhrZq-0ok04g39se5hBgQzBtab8',
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'smart-canteen-61072.firebaseapp.com',
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'smart-canteen-61072',
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'smart-canteen-61072.firebasestorage.app',
    messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '811807938791',
    appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:811807938791:web:79560346e905657a8aaa42',
    measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-R86BL58NV6',
};

const VAPID_KEY =
    import.meta.env.VITE_FIREBASE_VAPID_KEY ||
    'BMFvLZtoGCEVLUtvPTCsky98-DXa5fAHOsfHQE3N_AOS5JxzH5FL685OUSqUtgyf4LlCMM2DZGeJuwqtVkpSSUI';

const SOUND_MAP: Record<string, string> = {
    tenant_order_created: '/storage/notifications/01_tenant_pesanan_baru.mp3',
    tenant_order_paid: '/storage/notifications/06_status_pembayaran_berhasil.wav',
    order_created: '/storage/notifications/02_status_diterima.mp3',
    order_paid: '/storage/notifications/06_status_pembayaran_berhasil.wav',
    order_processing: '/storage/notifications/03_status_dimasak.mp3',
    order_ready: '/storage/notifications/04_status_siap_diambil.mp3',
    order_completed: '/storage/notifications/05_status_selesai.mp3',
};

function playNotificationSound(type?: string): void {
    const src = type ? SOUND_MAP[type] : undefined;
    if (!src) return;
    try {
        const audio = new Audio(src);
        void audio.play().catch(() => {});
    } catch {
        // ignore audio errors
    }
}

let lastSyncedToken: string | null = null;
let lastSyncedUserId: number | null = null;
let routerListenerAttached = false;

function getCookie(name: string): string {
    const match = document.cookie.match(new RegExp('(^|;\s*)' + name + '=([^;]*)'));
    return match ? decodeURIComponent(match[2]) : '';
}

function loadScript(src: string): Promise<void> {
    return new Promise((resolve, reject) => {
        if (document.querySelector(`script[src="${src}"]`)) {
            resolve();
            return;
        }
        const script = document.createElement('script');
        script.src = src;
        script.async = true;
        script.onload = () => resolve();
        script.onerror = () => reject(new Error(`Failed to load ${src}`));
        document.head.appendChild(script);
    });
}

export async function syncFcmTokenToServer(token: string, userId?: number | null): Promise<boolean> {
    if (userId !== undefined && userId !== lastSyncedUserId) {
        lastSyncedToken = null;
    }
    if (lastSyncedToken === token) return true;

    const xsrf = getCookie('XSRF-TOKEN');
    try {
        const res = await fetch('/user/fcm-token', {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'ngrok-skip-browser-warning': 'true',
                ...(xsrf ? { 'X-XSRF-TOKEN': xsrf } : {}),
            },
            body: JSON.stringify({ fcm_token: token }),
        });

        if (res.ok) {
            lastSyncedToken = token;
            if (userId !== undefined) {
                lastSyncedUserId = userId;
            }
            return true;
        }
        return false;
    } catch {
        return false;
    }
}

export async function initWebFcm(): Promise<string | null> {
    if (typeof window === 'undefined') return null;

    // Inside Flutter mobile WebView, native Android FCM handles token registration.
    if (window.SmartCanteenNative || window.__FCM_TOKEN__) {
        return window.__FCM_TOKEN__ || null;
    }

    if (!('serviceWorker' in navigator) || !('Notification' in window)) {
        return null;
    }

    if (Notification.permission === 'denied') {
        return null;
    }

    try {
        const permission =
            Notification.permission === 'granted'
                ? 'granted'
                : await Notification.requestPermission();
        if (permission !== 'granted') return null;

        await loadScript('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
        await loadScript('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');

        const fb = window.firebase;
        if (!fb) return null;

        if (!fb.apps || fb.apps.length === 0) {
            fb.initializeApp(firebaseWebConfig);
        }

        const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
        const messaging = fb.messaging();

        const token = await messaging.getToken({
            vapidKey: VAPID_KEY,
            serviceWorkerRegistration: registration,
        });

        if (token) {
            window.__FCM_TOKEN__ = token;
            await syncFcmTokenToServer(token);

            if (!routerListenerAttached) {
                routerListenerAttached = true;
                router.on('finish', (event) => {
                    const page = event.detail?.page as { url?: string; props?: { auth?: { user?: { id?: number } | null } } } | undefined;
                    const url = page?.url || window.location.pathname;
                    const currentUserId = page?.props?.auth?.user?.id ?? null;

                    if (url.startsWith('/login') || url.startsWith('/register') || currentUserId === null) {
                        lastSyncedToken = null;
                        lastSyncedUserId = null;
                        return;
                    }

                    if (window.__FCM_TOKEN__ && (lastSyncedToken !== window.__FCM_TOKEN__ || lastSyncedUserId !== currentUserId)) {
                        void syncFcmTokenToServer(window.__FCM_TOKEN__, currentUserId);
                    }
                });
            }
        }

        messaging.onMessage((payload) => {
            playNotificationSound(payload.data?.type);
            if (payload.notification?.title && Notification.permission === 'granted') {
                const notif = new Notification(payload.notification.title, {
                    body: payload.notification.body || '',
                    icon: '/apple-touch-icon.png',
                });
                const targetUrl = payload.data?.url || payload.data?.path;
                if (targetUrl) {
                    notif.onclick = () => {
                        window.focus();
                        window.location.href = targetUrl;
                    };
                }
            }
        });

        return token || null;
    } catch (err) {
        console.warn('Web FCM init skipped:', err);
        return null;
    }
}
