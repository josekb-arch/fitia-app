const CACHE = 'fitia-v2.0.31';
const VERSION = '2.0.31';
const IMAGE_CACHE = 'fitia-images-v1';
const ASSETS = ['./food-search.js', './features-prep.js', './features-recover-train.js', './features-export.js', './features-expiry.js', './features-gymcalc.js', './features-water.js', './features-muscles.js', './features-quickfood.js', './features-supplements.js', './features-deload.js', './features-sleep.js', './features-report.js', './features-rest.js', './features-boxing.js', './features-coach-chat.js', './features-reminders.js', './features-strength.js', './restaurant-chains.js', './features-nearby.js', './features-menu.js', './features-menu-gen.js', './features-menu-rest.js', './features-menu-ui.js', './menu.css', './recetas/manifest.json', './recetas/index.json', './recetas/rec-0.json', './recetas/rec-1.json', './recetas/rec-2.json', './recetas/rec-3.json', './recetas/rec-4.json', './recetas/rec-5.json', './recetas/rec-6.json', './recetas/rec-7.json', './recetas/rec-8.json', './recetas/rec-9.json', './recetas/rec-10.json', './recetas/rec-11.json', './recetas/rec-12.json', './recetas/rec-13.json', './recetas/rec-14.json', './recetas/rec-15.json', './recetas/rec-16.json', './recetas/rec-17.json', './recetas/rec-18.json', './recetas/rec-19.json', './recetas/rec-20.json', './recetas/rec-21.json', './recetas/rec-22.json', './recetas/rec-23.json', './recetas/rec-24.json', './recetas/rec-25.json', './recetas/rec-26.json', './recetas/rec-27.json', './recetas/rec-28.json', './', './index.html', './styles.css', './app.js', './limits.js', './describe.js', './coach.js', './data.js', './body-parts.js', './foods.js', './cloud.js', './features-train.js', './recipes-data.js', './features-food.js', './features-prog.js', './features-social.js', './features-extras.js', './features-custom.js', './features-lib.js', './features-recipes.js', './exercise-images.js', './features-media.js', './features-fridge.js', './features-videos.js', './ejercicios/manifest.json', './ejercicios/ej-0.json', './ejercicios/ej-1.json', './ejercicios/ej-2.json', './ejercicios/ej-3.json', './ejercicios/ej-4.json', './ejercicios/ej-5.json', './ejercicios/ej-6.json', './ejercicios/ej-7.json', './ejercicios/ej-8.json', './ejercicios/ej-9.json', './ejercicios/ej-10.json', './ejercicios/ej-11.json', './ejercicios/ej-12.json', './ejercicios/ej-13.json', './barcode.js', './foods/codigos-0.json', './foods/codigos-1.json', './foods/codigos-2.json', './foods/codigos-3.json', './foods/codigos-4.json', './foods/codigos-5.json', './foods/codigos-6.json', './foods/codigos-nombres.json',  './vendor/zxing-0.21.3.min.js', './foods/manifest.json', './foods/usda-ampliado-0.json', './foods/caseros-0.json', './foods/equivalentes-0.json', './foods/supermercado-latam-0.json', './foods/supermercado-latam-1.json', './foods/supermercado-latam-2.json', './foods/supermercado-latam-3.json', './foods/detalles.json', './foods/db-0.json', './foods/db-1.json', './foods/db-2.json', './foods/db-3.json', './foods/db-4.json', './foods/db-5.json', './foods/db-6.json', './foods/db-7.json', './foods/db-8.json', './foods/restaurantes.json', './foods/mexicanos-1.json', './foods/supermercado-0.json', './foods/supermercado-1.json', './foods/supermercado-2.json', './foods/supermercado-3.json', './version.json', './manifest.json', './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

function refreshClient(client) {
  return new Promise(resolve => {
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    const channel = new MessageChannel();
    const timer = setTimeout(() => {
      // Las versiones anteriores no responden: se recargan directamente.
      try { Promise.resolve(client.navigate(client.url)).catch(() => {}); } catch (_) {}
      finish();
    }, 1200);
    channel.port1.onmessage = () => {
      clearTimeout(timer);
      client.postMessage({ type: 'FITIA_UPDATED', version: VERSION });
      finish();
    };
    try { client.postMessage({ type: 'FITIA_PING' }, [channel.port2]); }
    catch (_) { clearTimeout(timer); finish(); }
  });
}

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const ks = await caches.keys();
    const old = ks.filter(k => k !== CACHE && k !== IMAGE_CACHE && k.startsWith('fitia-'));
    await Promise.all(old.map(k => caches.delete(k)));
    await self.clients.claim();
    if (old.length) {
      const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      await Promise.all(cs.map(refreshClient));
    }
  })());
});

self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting();
});

function cleanKey(req) {
  const u = new URL(req.url);
  u.search = ''; u.hash = '';
  return u.href;
}
async function cached(req) {
  const key = cleanKey(req);
  const c = await caches.open(CACHE);
  const hit = await c.match(key, { ignoreSearch: true });
  if (hit) return hit;
  if (req.mode === 'navigate') return (await c.match('./')) || (await c.match('./index.html'));
  return undefined;
}
async function networkFirst(req) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(req.url, { cache: 'no-cache', credentials: 'same-origin', signal: controller.signal });
    if (res && res.ok) {
      const copy = res.clone();
      try { const c = await caches.open(CACHE); await c.put(cleanKey(req), copy); } catch (_) {}
      return res;
    }
    const hit = await cached(req);
    return hit || res;
  } catch (_) {
    const hit = await cached(req);
    return hit || Response.error();
  } finally { clearTimeout(timer); }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (req.destination === 'video' || /\.(mp4|webm)$/i.test(url.pathname) || url.pathname.includes('/video/')) return; // Videos sin precarga ni caché del service worker. // IA y Open Food Facts siempre van a la red
  if ((url.pathname.includes('/img/ejercicios/') || url.pathname.includes('/img/recetas/')) && url.pathname.endsWith('.webp')) {
    e.respondWith(caches.open(IMAGE_CACHE).then(c => c.match(url.origin + url.pathname).then(hit => hit || fetch(req).then(res => {
      if (res && res.ok) {
        const copy = res.clone();
        c.put(url.origin + url.pathname, copy).then(() => c.keys()).then(keys => Promise.all(keys.slice(0, Math.max(0, keys.length - 500)).map(k => c.delete(k)))).catch(() => {});
      }
      return res;
    }))));
    return;
  }
  e.respondWith(networkFirst(req));
});
self.addEventListener('notificationclick', (e) => { e.notification.close(); e.waitUntil(self.clients.matchAll({ type: 'window' }).then(cs => cs.length ? cs[0].focus() : self.clients.openWindow('./'))); });

self.addEventListener('push', (e) => {
  let d = { title: 'FitIA', body: 'Tienes un recordatorio en FitIA 💪', url: './' };
  try { if (e.data) d = Object.assign(d, e.data.json()); } catch (_) { try { d.body = e.data.text(); } catch (__) {} }
  e.waitUntil(self.registration.showNotification(d.title, { body: d.body, icon: './icons/icon-192.png', badge: './icons/icon-192.png', data: { url: d.url || './' } }));
});
