self.addEventListener('install', () => {
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(self.clients.claim());
});

// Menangani Web Push asli (tetap masuk saat tab/browser ditutup total di HP & laptop)
self.addEventListener('push', (event) => {
    let data = {
        title: 'Smart Canteen FEB',
        body: 'Ada pembaruan pesanan baru!',
        tag: 'smart-canteen-push',
        url: '/',
        sound: null,
        requireInteraction: false,
    };

    if (event.data) {
        try {
            data = Object.assign(data, event.data.json());
        } catch {
            data.body = event.data.text();
        }
    }

    const showPromise = self.registration.showNotification(data.title, {
        body: data.body,
        icon: '/web-app-manifest-192x192.png',
        badge: '/favicon-96x96.png',
        tag: data.tag || 'smart-canteen-push',
        renotify: true,
        vibrate: [300, 120, 300, 120, 300],
        requireInteraction: Boolean(data.requireInteraction),
        data: { url: data.url || '/' },
    });

    const soundPromise = data.sound
        ? self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
              for (const client of clients) {
                  client.postMessage({ type: 'PLAY_PUSH_SOUND', sound: data.sound });
              }
          })
        : Promise.resolve();

    event.waitUntil(Promise.all([showPromise, soundPromise]));
});

// Menangani permintaan notifikasi dari halaman aplikasi
self.addEventListener('message', (event) => {
    if (!event.data || event.data.type !== 'SHOW_NOTIF') return;

    const { title, body, tag, url, requireInteraction } = event.data;
    event.waitUntil(
        self.registration.showNotification(title || 'Smart Canteen FEB', {
            body: body || 'Ada pembaruan pesanan.',
            icon: '/web-app-manifest-192x192.png',
            badge: '/favicon-96x96.png',
            tag: tag || `smart-canteen-notif-${Date.now()}`,
            renotify: true,
            vibrate: [300, 120, 300, 120, 300],
            requireInteraction: Boolean(requireInteraction),
            data: { url: url || '/' },
        })
    );
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const targetUrl = event.notification.data?.url || '/';

    event.waitUntil(
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
            for (const client of clients) {
                if ('focus' in client) {
                    if ('navigate' in client && targetUrl) {
                        client.navigate(targetUrl).catch(() => {});
                    }
                    return client.focus();
                }
            }
            if (self.clients.openWindow) {
                return self.clients.openWindow(targetUrl);
            }
        })
    );
});
