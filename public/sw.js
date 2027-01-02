/* Service worker Kuibiert Quiz — fonctionnement hors ligne + réveil des tâches KQ IA */
const CACHE = 'kuibiert-quiz-v62';
const ASSETS = [
  './', './index.html', './manifest.json',
  './css/styles.css', './css/features.css', './css/icons.css', './css/enhance.css', './css/ai.css', './css/dice.css',
  './assets/logo.webp', './assets/voice-homme.mp3', './assets/voice-femme.mp3',
  './data/bank.js', './data/qr.js',
  './js/icons.js', './js/audio.js', './js/state.js', './js/scene3d.js', './js/effects.js',
  './js/features.js', './js/enhance.js', './js/ai.js', './js/banque.js', './js/dice.js', './js/qimg.js', './js/app.js'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.pathname === '/api' || u.pathname.startsWith('/api/')) return; // jamais de cache pour le temps réel et l'IA
  // Réseau d'abord pour toujours recevoir les correctifs en ligne, cache hors ligne
  e.respondWith(fetch(e.request).then(res => {
    if (res && res.ok) {
      const clone = res.clone();
      caches.open(CACHE).then(c => c.put(e.request, clone));
    }
    return res;
  }).catch(() => caches.match(e.request).then(hit => hit || caches.match('./index.html'))));
});
async function wakeTasks() {
  const clients = await self.clients.matchAll({ type: 'window' });
  for (const c of clients) c.postMessage('KQ_AI_RUN');
}
self.addEventListener('periodicsync', e => { if (e.tag === 'kq-ai-tasks') e.waitUntil(wakeTasks()); });
self.addEventListener('sync', e => { if (e.tag === 'kq-ai-tasks') e.waitUntil(wakeTasks()); });
self.addEventListener('message', e => { if (e.data === 'KQ_AI_RUN') e.waitUntil(wakeTasks()); });
