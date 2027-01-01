const CACHE = 'fitia-v2.0.0';
const IMAGE_CACHE = 'fitia-images-v1';
const ASSETS = ['./', './index.html', './styles.css', './app.js', './limits.js', './describe.js', './coach.js', './data.js', './body-parts.js', './foods.js', './cloud.js', './features-train.js', './recipes-data.js', './features-food.js', './features-prog.js', './features-social.js', './features-extras.js', './features-custom.js', './features-lib.js', './exercise-images.js', './features-media.js', './ejercicios/manifest.json', './ejercicios/ej-0.json', './ejercicios/ej-1.json', './ejercicios/ej-2.json', './ejercicios/ej-3.json', './ejercicios/ej-4.json', './ejercicios/ej-5.json', './ejercicios/ej-6.json', './ejercicios/ej-7.json', './ejercicios/ej-8.json', './ejercicios/ej-9.json', './ejercicios/ej-10.json', './ejercicios/ej-11.json', './ejercicios/ej-12.json', './ejercicios/ej-13.json', './barcode.js', './foods/codigos-0.json', './foods/codigos-1.json', './foods/codigos-2.json', './foods/codigos-3.json', './foods/codigos-4.json', './foods/codigos-5.json', './foods/codigos-6.json', './foods/codigos-nombres.json',  './vendor/zxing-0.21.3.min.js', './foods/manifest.json', './foods/db-0.json', './foods/db-1.json', './foods/db-2.json', './foods/db-3.json', './foods/db-4.json', './foods/db-5.json', './foods/db-6.json', './foods/db-7.json', './foods/db-8.json', './foods/restaurantes.json', './foods/mexicanos-1.json', './foods/supermercado-0.json', './foods/supermercado-1.json', './foods/supermercado-2.json', './foods/supermercado-3.json', './manifest.json', './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== IMAGE_CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // IA y Open Food Facts siempre van a la red
  if (url.pathname.includes('/img/ejercicios/') && url.pathname.endsWith('.webp')) {
    e.respondWith(caches.open(IMAGE_CACHE).then(c => c.match(url.origin + url.pathname).then(hit => hit || fetch(req).then(res => {
      if (res && res.ok) {
        const copy = res.clone();
        c.put(url.origin + url.pathname, copy).then(() => c.keys()).then(keys => Promise.all(keys.slice(0, Math.max(0, keys.length - 500)).map(k => c.delete(k)))).catch(() => {});
      }
      return res;
    }))));
    return;
  }
  if (req.mode === 'navigate' && (url.searchParams.has('pasos') || url.searchParams.has('fecha'))) {
    const clean = new URL(req.url); clean.search = '';
    e.respondWith(caches.match(clean.href).then(hit => hit || fetch(req)).catch(() => caches.match('./index.html')));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req).then(res => {
    if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => req.mode === 'navigate' ? caches.match('./index.html') : Response.error())));
});
self.addEventListener('notificationclick', (e) => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow('./'))); });

self.addEventListener('push', (e) => {
  let d = { title: 'FitIA', body: 'Tienes un recordatorio en FitIA 💪', url: './' };
  try { if (e.data) d = Object.assign(d, e.data.json()); } catch (_) { try { d.body = e.data.text(); } catch (__) {} }
  e.waitUntil(self.registration.showNotification(d.title, { body: d.body, icon: './icons/icon-192.png', badge: './icons/icon-192.png', data: { url: d.url || './' } }));
});
