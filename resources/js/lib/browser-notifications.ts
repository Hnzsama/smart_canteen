export type BrowserNotificationPayload = {
    title: string;
    body: string;
    tag?: string;
    url?: string;
    requireInteraction?: boolean;
};

export type NotificationSoundVariant =
    | 'tenant_new'
    | 'student_paid'
    | 'student_processing'
    | 'student_ready'
    | 'student_completed';

const SOUND_URLS: Record<NotificationSoundVariant, string> = {
    tenant_new: '/storage/notifications/01_tenant_pesanan_baru.mp3',
    student_paid: '/storage/notifications/02_status_diterima.mp3',
    student_processing: '/storage/notifications/03_status_dimasak.mp3',
    student_ready: '/storage/notifications/04_status_siap_diambil.mp3',
    student_completed: '/storage/notifications/05_status_selesai.mp3',
};

let swRegistrationPromise: Promise<ServiceWorkerRegistration | null> | null = null;
const audioCache = new Map<string, HTMLAudioElement>();
let pushSoundListenerBound = false;

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
    const rawData = window.atob(base64);
    const buffer = new ArrayBuffer(rawData.length);
    const outputArray = new Uint8Array(buffer);
    for (let i = 0; i < rawData.length; ++i) {
        outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
}

function getXsrfToken(): string | null {
    if (typeof document === 'undefined') return null;
    const match = document.cookie.match(/XSRF-TOKEN=([^;]+)/);
    return match ? decodeURIComponent(match[1]) : null;
}

export function isNotificationSupported(): boolean {
    return typeof window !== 'undefined' && 'Notification' in window;
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
    if (!isNotificationSupported()) return 'unsupported';
    return Notification.permission;
}

export function registerNotificationServiceWorker(): Promise<ServiceWorkerRegistration | null> {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
        return Promise.resolve(null);
    }

    if (!pushSoundListenerBound) {
        pushSoundListenerBound = true;
        navigator.serviceWorker.addEventListener('message', (event) => {
            if (event.data?.type === 'PLAY_PUSH_SOUND' && event.data?.sound) {
                void playSoundUrl(event.data.sound);
            }
        });
    }

    if (!swRegistrationPromise) {
        swRegistrationPromise = navigator.serviceWorker
            .register('/sw.js', { scope: '/' })
            .then((reg) => {
                reg.update().catch(() => {});
                return reg;
            })
            .catch((err) => {
                console.warn('Service worker registration failed:', err);
                return null;
            });
    }

    return swRegistrationPromise;
}

export async function subscribeToWebPush(): Promise<boolean> {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window)) {
        return false;
    }

    if (!isNotificationSupported() || Notification.permission !== 'granted') {
        return false;
    }

    try {
        await registerNotificationServiceWorker();
        const registration = await navigator.serviceWorker.ready;

        const keyRes = await fetch('/push/public-key', {
            headers: { Accept: 'application/json' },
            credentials: 'same-origin',
        });
        if (!keyRes.ok) return false;
        const { public_key: publicKey } = (await keyRes.json()) as { public_key?: string };
        if (!publicKey) return false;

        let subscription = await registration.pushManager.getSubscription();
        if (!subscription) {
            subscription = await registration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: urlBase64ToUint8Array(publicKey),
            });
        }

        const subJson = subscription.toJSON();
        const headers: Record<string, string> = {
            'Content-Type': 'application/json',
            Accept: 'application/json',
        };
        const xsrf = getXsrfToken();
        if (xsrf) {
            headers['X-XSRF-TOKEN'] = xsrf;
        }

        const res = await fetch('/push/subscribe', {
            method: 'POST',
            headers,
            credentials: 'same-origin',
            body: JSON.stringify({
                endpoint: subJson.endpoint,
                keys: subJson.keys,
                contentEncoding: PushManager.supportedContentEncodings?.[0] ?? 'aes128gcm',
            }),
        });

        return res.ok;
    } catch (err) {
        console.warn('WebPush subscription error:', err);
        return false;
    }
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
    if (!isNotificationSupported()) return 'unsupported';

    await registerNotificationServiceWorker();

    let permission: NotificationPermission = Notification.permission;
    if (permission === 'default') {
        try {
            permission = await Notification.requestPermission();
        } catch {
            permission = Notification.permission;
        }
    }

    if (permission === 'granted') {
        void subscribeToWebPush();
    }

    return permission;
}

export async function showBrowserNotification(payload: BrowserNotificationPayload): Promise<boolean> {
    if (!isNotificationSupported() || Notification.permission !== 'granted') {
        return false;
    }

    const { title, body, tag, url = '/', requireInteraction = false } = payload;

    try {
        const reg = await registerNotificationServiceWorker();
        if (reg?.active) {
            reg.active.postMessage({
                type: 'SHOW_NOTIF',
                title,
                body,
                tag: tag || `smart-canteen-${Date.now()}`,
                url,
                requireInteraction,
            });
            return true;
        }

        if (reg && 'showNotification' in reg) {
            await reg.showNotification(title, {
                body,
                icon: '/web-app-manifest-192x192.png',
                badge: '/favicon-96x96.png',
                tag: tag || `smart-canteen-${Date.now()}`,
                renotify: true,
                vibrate: [300, 120, 300, 120, 300],
                requireInteraction,
                data: { url },
            } as NotificationOptions);
            return true;
        }

        const notif = new Notification(title, {
            body,
            icon: '/web-app-manifest-192x192.png',
            tag: tag || `smart-canteen-${Date.now()}`,
            requireInteraction,
        });
        notif.onclick = () => {
            window.focus();
            if (url) window.location.href = url;
            notif.close();
        };
        return true;
    } catch (err) {
        console.warn('Browser notification error:', err);
        return false;
    }
}

function playFallbackLongChime(repeats: number): void {
    try {
        const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioContextClass) return;
        const ctx = new AudioContextClass();
        const notes = [523.25, 659.25, 783.99, 1046.5];

        for (let r = 0; r < repeats; r++) {
            const offset = r * 1.65;
            notes.forEach((freq, idx) => {
                const start = ctx.currentTime + offset + idx * 0.22;
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, start);
                gain.gain.setValueAtTime(0.001, start);
                gain.gain.exponentialRampToValueAtTime(0.35, start + 0.03);
                gain.gain.exponentialRampToValueAtTime(0.001, start + 0.85);
                osc.connect(gain);
                gain.connect(ctx.destination);
                osc.start(start);
                osc.stop(start + 0.9);
            });
        }
    } catch (err) {
        console.warn('Fallback audio error:', err);
    }
}

async function playSoundUrl(url: string, fallbackRepeats = 2): Promise<void> {
    if (typeof window === 'undefined') return;

    try {
        let audio = audioCache.get(url);
        if (!audio) {
            audio = new Audio(url);
            audio.preload = 'auto';
            audioCache.set(url, audio);
        }

        audio.currentTime = 0;
        audio.volume = 1;
        await audio.play();
    } catch {
        playFallbackLongChime(fallbackRepeats);
    }
}

export async function playExtendedOrderSound(
    variant: NotificationSoundVariant = 'tenant_new'
): Promise<void> {
    const url = SOUND_URLS[variant] ?? SOUND_URLS.tenant_new;
    await playSoundUrl(url, variant === 'tenant_new' ? 3 : 2);
}
