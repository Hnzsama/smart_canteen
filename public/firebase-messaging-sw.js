/* eslint-disable no-undef */
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js');

firebase.initializeApp({
    apiKey: 'AIzaSyClGRHRbhrZq-0ok04g39se5hBgQzBtab8',
    authDomain: 'smart-canteen-61072.firebaseapp.com',
    projectId: 'smart-canteen-61072',
    storageBucket: 'smart-canteen-61072.firebasestorage.app',
    messagingSenderId: '811807938791',
    appId: '1:811807938791:web:79560346e905657a8aaa42',
    measurementId: 'G-R86BL58NV6',
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
    const title = payload.notification?.title || 'Smart Canteen';
    const options = {
        body: payload.notification?.body || '',
        icon: '/apple-touch-icon.png',
        data: payload.data || {},
    };
    self.registration.showNotification(title, options);
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const targetUrl = event.notification.data?.url || event.notification.data?.path || '/';
    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
            for (const client of windowClients) {
                if ('focus' in client) {
                    client.navigate(targetUrl);
                    return client.focus();
                }
            }
            if (clients.openWindow) {
                return clients.openWindow(targetUrl);
            }
        }),
    );
});
