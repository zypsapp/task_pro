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
        vibrate: [200, 100, 200],
        data: { openPage: 'today' }  // tells the app what to show on tap
      })
    );
  }
});

// Notification click — open app directly on Today's Tasks page
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const targetUrl = '/?notif=today';   // hash tells app to show today page
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clients => {
      // If app is already open — focus it and send a message to navigate
      const existing = clients.find(c => c.url.includes('task.zypsapp.com') || c.url.includes('zypsapp'));
      if (existing) {
        existing.postMessage({ type: 'NOTIF_OPEN_TODAY' });
        return existing.focus();
      }
      // App is closed — open it with query param so it boots to Today
      return self.clients.openWindow(targetUrl);
    })
  );
});

// Server push (sent by the reminder timer even when the app is closed)
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) {}
  e.waitUntil(self.registration.showNotification(d.title || 'Zyps Task Pro', {
    body: d.body || '', icon: '/icon-192.png', badge: '/icon-192.png',
    tag: d.tag || 'zyps-push', renotify: true, vibrate: [200, 100, 200],
    data: { openPage: 'today' }
  }));
});
