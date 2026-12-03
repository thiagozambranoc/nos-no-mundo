/* Nós no Mundo: guarda o app para abrir sem internet. Documentos guardados ficam no cache "nnm-docs". */
const CACHE = 'nnm-20261203054809';
const CASCA = ['./', 'index.html', 'app.js', 'dados.js', 'estilo.css', 'vendor/supabase.js', 'vendor/leaflet.js', 'vendor/leaflet.css', 'manifest.webmanifest', 'icone-180.png', 'icone-192.png', 'logo.svg', 'vendor/fontes/josefin-sans.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(CASCA)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('nnm-') && k !== CACHE && k !== 'nnm-docs').map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (u.origin === location.origin) {
    e.respondWith(fetch(u.href, { cache: 'no-cache', credentials: 'same-origin' }).then(r => { const c = r.clone(); if (r.ok) caches.open(CACHE).then(x => x.put(e.request, c)); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
  } else if ((u.hostname.endsWith('tile.openstreetmap.org') || u.hostname.endsWith('basemaps.cartocdn.com'))) { // mapa visto fica guardado
    e.respondWith(caches.open('nnm-mapa').then(c => c.match(e.request).then(m => m || fetch(e.request).then(r => { c.put(e.request, r.clone()); return r; }))));
  }
});
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (_) { d = { corpo: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.titulo || 'Nós no Mundo', { body: d.corpo || '', icon: 'icone-192.png', data: { url: d.url || './' } }));
});
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.openWindow(new URL(e.notification.data.url, self.registration.scope).href)); });
