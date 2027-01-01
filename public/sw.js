// 휴대폰 알림을 받아 띄우는 일만 한다. 화면이나 자료를 저장해 두지 않으므로 앱은 늘 새 버전으로 열린다
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let m = {}; try { m = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(m.title || '러버덕스', { body: m.body || '', icon: '/icon-192.png', badge: '/badge.png', tag: m.tag || 'rd', renotify: true, lang: 'ko', data: { url: m.url || '/' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const url = new URL(e.notification.data?.url || '/', self.location.origin); if (url.origin !== self.location.origin) return;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async a => { const c = a[0]; if (!c) return self.clients.openWindow(url.href); try { await c.focus(); return await c.navigate(url.href); } catch { return self.clients.openWindow(url.href); } }));
});
