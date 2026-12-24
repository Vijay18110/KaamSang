self.addEventListener('push', event => {
  event.waitUntil(self.registration.showNotification('KaamSang', {
    body: 'You have a new update in Activity.',
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow('/dashboard/activity'));
});
