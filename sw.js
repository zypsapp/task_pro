// Zyps Task Pro — Service Worker
// Handles push notifications on Android Chrome (PWA)

self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

// Show notification triggered from the app via postMessage
self.addEventListener('message', e => {
  if (e.data && e.data.type === 'SHOW_NOTIFICATION') {
    const { title, body, tag } = e.data;
    e.waitUntil(
      self.registration.showNotification(title || 'Zyps Task Pro', {
        body: body || '',
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        tag: tag || 'zyps-notif',
        renotify: true,
        requireInteraction: false,
        vibrate: [200, 100, 200]
      })
    );
  }
});

// Notification click — focus or open the app
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clients => {
      const existing = clients.find(c => c.url.includes('task.zypsapp.com') || c.url.includes('zypsapp'));
      if (existing) return existing.focus();
      return self.clients.openWindow('/');
    })
  );
});
