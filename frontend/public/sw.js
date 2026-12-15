const CACHE_NAME = 'misspravs-shell-v2';
const APP_SHELL = ['/', '/index.html', '/manifest.webmanifest', '/icons/icon-192.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {}),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
    ),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/api/')
  ) {
    return;
  }
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request).then((r) => r || caches.match('/'))),
  );
});

self.addEventListener('push', (event) => {
  let payload = {
    title: 'MissPravs Doraemon Reminder',
    body: 'Doraemon says: Time to check your schedule! 💙',
    tag: 'misspravs-reminder',
    url: '/weekly',
    kind: 'scheduled',
    personalTaskId: undefined,
    actions: undefined,
  };

  if (event.data) {
    try {
      payload = { ...payload, ...event.data.json() };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  const notifOptions = {
    body: payload.body,
    icon: '/characters/doraemon.jpg',
    badge: '/icons/icon-192.png',
    tag: payload.tag,
    renotify: false,
    data: {
      url: payload.url || '/weekly',
      kind: payload.kind || 'scheduled',
      personalTaskId: payload.personalTaskId || null,
    },
    ...(Array.isArray(payload.actions) ? { actions: payload.actions } : {}),
  };

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        client.postMessage({
          type: 'MISSPRAVS_PUSH_RECEIVED',
          payload,
        });
      }

      return self.registration.showNotification(payload.title, notifOptions);
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  let targetUrl = data.url || '/';

  if (data.kind === 'personal' && data.personalTaskId) {
    if (event.action === 'complete') {
      targetUrl = `/personal?action=complete&taskId=${encodeURIComponent(data.personalTaskId)}`;
    } else if (event.action === 'snooze') {
      targetUrl = `/personal?action=snooze&taskId=${encodeURIComponent(data.personalTaskId)}`;
    } else {
      targetUrl = `/personal?taskId=${encodeURIComponent(data.personalTaskId)}`;
    }
  }

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          client.navigate(targetUrl).catch(() => {});
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    }),
  );
});
