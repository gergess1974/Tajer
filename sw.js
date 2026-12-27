/* تاجر — عامل الخدمة (يعمل بلا إنترنت بعد أول فتحة)
   كل كاشات تطبيق تاجر تبدأ بـ tajer-v… فقط،
   ولا يُمس أي كاش يخص تطبيقاً آخر على نفس النطاق (نيو هاوس أو غيره). */
var CACHE = 'tajer-v1';
var MINE = new RegExp('^tajer-v\\d+$');
var FILES = ['./', './index.html'];
var NET_TIMEOUT = 3500;

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return c.addAll(FILES).catch(function () { /* يكفي أن يُخزَّن ما أمكن */ });
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (MINE.test(k) && k !== CACHE) return caches.delete(k);
        return null;
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

function timeout(ms, promise) {
  return new Promise(function (resolve, reject) {
    var t = setTimeout(function () { reject(new Error('timeout')); }, ms);
    promise.then(function (v) { clearTimeout(t); resolve(v); },
                 function (e) { clearTimeout(t); reject(e); });
  });
}

function putCopy(req, resp) {
  try {
    var copy = resp.clone();
    caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () {});
  } catch (e) { /* ignore */ }
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  if (req.url.indexOf('http') !== 0) return;

  // فتح التطبيق: نجيب أحدث نسخة من الشبكة، ولو الشبكة بطيئة أو مقطوعة نفتح المخزّنة
  if (req.mode === 'navigate') {
    e.respondWith(
      timeout(NET_TIMEOUT, fetch(req)).then(function (resp) {
        putCopy(req, resp);
        return resp;
      }).catch(function () {
        return caches.match(req).then(function (hit) {
          return hit || caches.match('./index.html');
        }).then(function (hit) {
          return hit || caches.match('./');
        });
      })
    );
    return;
  }

  // بقية الملفات: المخزّن أولاً، وإلا الشبكة
  e.respondWith(
    caches.match(req).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (resp) {
        putCopy(req, resp);
        return resp;
      }).catch(function () {
        return caches.match('./index.html');
      });
    })
  );
});
