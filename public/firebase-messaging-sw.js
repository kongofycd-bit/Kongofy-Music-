/* Kongofy Music — Web Push & Firebase Cloud Messaging Service Worker */

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload = {};
  try {
    payload = event.data.json();
  } catch {
    payload = {
      notification: {
        title: 'Kongofy Music',
        body: event.data.text(),
      },
    };
  }

  const notif = payload.notification || {};
  const data = payload.data || {};
  const title = notif.title || data.title || 'Kongofy Music';
  const body = notif.body || data.body || 'Feel the Kongo Sound';
  const deepLinkScreen = data.deepLinkScreen || 'notifications';
  const deepLinkTargetId = data.deepLinkTargetId || '';
  const notificationId = data.notificationId || '';

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: notif.icon || '/assets/aistudio/logoremove_afde3e39.png',
      badge: '/assets/aistudio/logoremove_afde3e39.png',
      tag: data.tag || notificationId || 'kongofy-push',
      data: {
        deepLinkScreen,
        deepLinkTargetId,
        notificationId,
      },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetData = event.notification.data || {};
  const screen = targetData.deepLinkScreen || 'notifications';
  const targetId = targetData.deepLinkTargetId || '';

  const targetUrl =
    '/?notifScreen=' +
    encodeURIComponent(screen) +
    (targetId ? '&notifTarget=' + encodeURIComponent(targetId) : '');

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          client.postMessage({
            type: 'KONGOfy_NOTIFICATION_CLICK',
            deepLinkScreen: screen,
            deepLinkTargetId: targetId,
          });
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    }),
  );
});
