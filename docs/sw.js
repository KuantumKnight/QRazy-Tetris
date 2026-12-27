const cacheName = 'qrazy-tetris-v6'
const root = self.registration.scope
const shell = ['./','style.css','block.svg','launcher.js','cabinet.css','sky.js','qr.png','offline.png','jsQR.min.js']

self.oninstall = event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(shell)))
}
self.onactivate = event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key !== cacheName && (key.startsWith('qrazy-tetris-') || key.startsWith('qrazy-drop-'))) await caches.delete(key)
    }
    await clients.claim()
  })())
}
self.onfetch = event => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(root)) return
  event.respondWith(caches.match(event.request, { cacheName }).then(hit => hit || fetch(event.request)))
}
