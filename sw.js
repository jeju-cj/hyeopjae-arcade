// 협재오락실 오프라인 캐시 (혼자·한 폰 둘이서 모드는 인터넷 없이도 돼요)
var C = 'hyeopjae-v1.5.7';
var FILES = ['./', 'index.html', 'css/style.css', 'js/util.js', 'js/pix.js', 'js/music.js', 'js/input.js', 'js/net.js', 'js/app.js',
  'js/games/volley.js', 'js/games/snow.js', 'js/games/bubble.js', 'js/games/hockey.js', 'js/games/bomb.js', 'js/games/blocks.js', 'js/games/bread.js', 'js/games/sky.js', 'js/games/flick.js', 'js/games/race.js', 'js/games/spin.js', 'js/games/land.js', 'js/games/mole.js', 'js/games/pong.js', 'js/games/tug.js', 'js/games/golf.js', 'js/games/fart.js', 'js/games/bell.js', 'js/games/duel.js', 'js/games/fort.js',
  'icon.svg', 'icon-192.png', 'manifest.webmanifest'];
self.addEventListener('install', function (e) { self.skipWaiting(); e.waitUntil(caches.open(C).then(function (c) { return c.addAll(FILES.map(function (f) { return new Request(f, { cache: 'reload' }); })); })); });
self.addEventListener('activate', function (e) { e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== C; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); })); });
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (u.origin !== location.origin) return;
  // 새 버전을 먼저 받고, 안 되면 저장본
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(function (r) { var cp = r.clone(); caches.open(C).then(function (c) { c.put(e.request, cp); }); return r; }).catch(function () { return caches.match(e.request); }));
});
