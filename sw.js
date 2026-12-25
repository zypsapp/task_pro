// Zyps Task Pro — Service Worker
// Handles push notifications on Android Chrome (PWA)

const SHELL = 'zyps-shell-v1';
// Keep a copy of the app so it still opens with no signal (online, the newest copy is always fetched first)
self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => Promise.all(['/index.html', '/manifest.json', '/icon-192.png', '/icon-512.png'].map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(res => {
      if (res && res.ok && url.pathname === '/' ) { const cp = res.clone(); caches.open(SHELL).then(c => c.put('/index.html', cp)).catch(() => {}); }
      return res;
    }).catch(() => (url.pathname === '/' || url.pathname === '/index.html') ? caches.match('/index.html').then(r => r || caches.match('/')) : Response.error()));
    return;
  }
  if (/\.(png|json|ico|webmanifest)$/.test(url.pathname)) {
    e.respondWith(caches.match(url.pathname).then(hit => {
      const net = fetch(req).then(res => { if (res && res.ok) { const cp = res.clone(); caches.open(SHELL).then(c => c.put(url.pathname, cp)).catch(() => {}); } return res; }).catch(() => hit);
      return hit || net;
    }));
  }
});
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

// Notification click: Snooze buttons, or open the right page
self.addEventListener('notificationclick', e => {
  const n = e.notification, d = n.data || {};
  n.close();
  const mins = /^s(15|30|60)$/.test(e.action || '') ? +e.action.slice(1) : 0;
  if (mins) {
    // Server reminder (app may be closed): signed link, no login needed
    if (d.snooze && d.snooze[mins]) {
      e.waitUntil(fetch(d.snooze[mins], { mode: 'no-cors' }).catch(() => {}));
      return;
    }
    // Reminder raised by the open app: hand it back to the app
    e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
      if (cs.length) { cs[0].postMessage({ type: 'SNOOZE', taskId: d.taskId, minutes: mins }); return; }
      return self.clients.openWindow('/?snoozeLocal=' + encodeURIComponent(d.taskId || '') + '&m=' + mins);
    }));
    return;
  }
  let targetUrl = d.url || '/?notif=today';
  try { if (new URL(targetUrl, self.location.origin).origin !== self.location.origin) targetUrl = '/?notif=today'; } catch (x) { targetUrl = '/?notif=today'; }
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clients => {
      const existing = clients.find(c => c.url.includes('task.zypsapp.com') || c.url.includes('zypsapp'));
      if (existing && !/[?&](snooze|notif=(team|billing))/.test(targetUrl)) {
        existing.postMessage({ type: 'NOTIF_OPEN_TODAY' });
        return existing.focus();
      }
      if (existing) { existing.postMessage({ type: 'OPEN_URL', url: targetUrl }); return existing.focus(); }
      return self.clients.openWindow(targetUrl);
    })
  );
});

// Server push (sent by the reminder timer / team events even when the app is closed)
self.addEventListener('push', e => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) {}
  const opts = {
    body: d.body || '', icon: '/icon-192.png', badge: '/icon-192.png',
    tag: d.tag || 'zyps-push', renotify: true, vibrate: [200, 100, 200],
    data: { url: d.url, snooze: d.snooze || null }
  };
  if (d.snooze) opts.actions = [{ action: 's15', title: '⏰ 15 min' }, { action: 's60', title: '⏰ 1 hour' }];
  e.waitUntil(self.registration.showNotification(d.title || 'Zyps Task Pro', opts));
});
