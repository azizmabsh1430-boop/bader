// بدر: يخزّن ملفات التطبيق ليفتح بدون إنترنت.
// غيّر رقم الإصدار عند تعديل قائمة الملفات لإجبار تحديث الكاش.
const CACHE = "bader-v3";
const FILES = ["./", "index.html", "manifest.json", "icon-192.png", "icon-512.png", "apple-touch-icon.png"];
const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith("bader-") && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  // ملف تنبيهات الصلاة: تجهّزه الصفحة في الكاش، ونقدّمه كصفحة text/calendar ليعرض الآيفون «إضافة الكل».
  if (url.origin === location.origin && url.pathname.endsWith("/bader-alerts.ics")) {
    e.respondWith(caches.open("ics-bader").then(c => c.match("bader-alerts.ics")).then(r => r || new Response("", { status: 404 })));
    return;
  }

  // الصفحة نفسها: من الشبكة أولاً لتصل التحديثات، ومن الكاش عند انقطاع الإنترنت.
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then(res => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put("index.html", copy)); } return res; })
        .catch(() => caches.match("index.html", { ignoreSearch: true }))
    );
    return;
  }

  // الخطوط والأيقونات وباقي ملفات التطبيق: من الكاش أولاً مع تحديثه في الخلفية.
  if (url.origin === location.origin || FONT_HOSTS.includes(url.hostname)) {
    e.respondWith(
      caches.match(req, { ignoreSearch: url.origin === location.origin }).then(hit => {
        const net = fetch(req).then(res => {
          if (res.ok || res.type === "opaque") { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
          return res;
        }).catch(() => hit);
        return hit || net;
      })
    );
  }
});
