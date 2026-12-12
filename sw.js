const CACHE_NAME = "wantit-pos-offline-v1";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json"
];

// 安裝階段：預先快取核心網頁與設定檔
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS))
  );
  self.skipWaiting();
});

// 啟動階段：清除舊版快取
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

// 攔截請求：有網路時優先抓最新版並更新快取；斷網時自動回傳本機快取
self.addEventListener("fetch", (event) => {
  const req = event.request;

  // 僅快取 GET 請求，且略過 Firebase Realtime Database 的即時連線
  if (req.method !== "GET" || req.url.includes("firebasedatabase.app") || req.url.includes("firebaseio.com")) {
    return;
  }

  event.respondWith(
    fetch(req)
      .then((networkRes) => {
        // 成功取得回應時，順便存入快取（包含外部字型與 SDK 腳本）
        if (networkRes && (networkRes.status === 200 || networkRes.type === "opaque")) {
          const resClone = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, resClone));
        }
        return networkRes;
      })
      .catch(() => {
        // 離線狀態：從快取尋找對應檔案，若為頁面導航則回傳快取的 index.html
        return caches.match(req).then((cachedRes) => {
          if (cachedRes) return cachedRes;
          if (req.mode === "navigate") {
            return caches.match("./index.html");
          }
        });
      })
  );
});
