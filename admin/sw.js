// TEMVÉRA Store Manager: keeps the app installable, and shows alerts when the app is closed.
// Never caches the API or store data.
const C = 'tv-admin-v3', SHELL = ['/admin/', '/admin/app.js', '/admin/app.css', '/admin/wordmark.webp', '/admin/app-192.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith('/admin/')) return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(C).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
const LINK = { order: 'orders', status: 'orders', enquiry: 'enquiries', subscriber: 'subscribers', campaign: 'campaigns', stock: 'products', staff: 'staff' };
// The alert carries no message; the app reads the latest activity itself (signed-in session needed).
self.addEventListener('push', e => {
  e.waitUntil((async () => {
    let title = 'TEMVÉRA', body = 'Something new in the store. Open the admin to see it.', tag = 'tv', url = '/admin/#activity';
    try {
      const r = await fetch('/api/feed?limit=1', { credentials: 'include', headers: { 'x-tv': '1' } });
      if (r.ok) { const j = await r.json(), a = j.items && j.items[0]; if (a) { title = a.title; body = a.detail || body; tag = 'tv-' + a.id; url = '/admin/#' + (LINK[a.kind] || 'activity'); } }
    } catch (_) { }
    await self.registration.showNotification(title, { body, tag, icon: '/admin/app-192.png', badge: '/admin/app-192.png', data: { url }, vibrate: [120, 60, 120] });
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/admin/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) if (c.url.includes('/admin/')) { c.navigate(url).catch(() => { }); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
