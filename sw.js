const CACHE_NAME = "wantit-pos-offline-v2";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json"
];

// 安裝階段：立即接管並預先快取核心檔案
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS))
  );
  self.skipWaiting();
});

// 啟動階段：清除所有舊版快取並立即控制所有分頁
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

// 攔截請求：連網時強制向伺服器抓取最新檔案（略過 HTTP 快取）並同步更新離線快取；斷網時自動使用本機快取
self.addEventListener("fetch", (event) => {
  const req = event.request;

  // 僅處理 GET 請求，略過 Firebase Realtime Database 的即時連線
  if (req.method !== "GET" || req.url.includes("firebasedatabase.app") || req.url.includes("firebaseio.com")) {
    return;
  }

  event.respondWith(
    fetch(req, { cache: "no-store" })
      .then((networkRes) => {
        if (networkRes && (networkRes.status === 200 || networkRes.type === "opaque")) {
          const resClone = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, resClone));
        }
        return networkRes;
      })
      .catch(() => {
        return caches.match(req).then((cachedRes) => {
          if (cachedRes) return cachedRes;
          if (req.mode === "navigate") {
            return caches.match("./index.html");
          }
        });
      })
  );
});
