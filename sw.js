/**
 * 股析 - Service Worker (PWA 离线支持)
 * 缓存核心文件，离线时也能基本使用
 */

const CACHE_NAME = 'guxi-v1.0.0';
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/css/style.css',
  '/js/config.js',
  '/js/api.js',
  '/js/ai.js',
  '/js/storage.js',
  '/js/app.js',
  '/icon.svg',
  '/manifest.json',
];

// 安装：预缓存核心文件
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[SW] 预缓存核心文件');
      return cache.addAll(STATIC_ASSETS).catch((err) => {
        console.warn('[SW] 部分文件缓存失败（可能正常）:', err.message);
      });
    })
  );
  // 立即激活，不等待旧 SW
  self.skipWaiting();
});

// 激活：清理旧缓存
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => {
          console.log('[SW] 清理旧缓存:', key);
          return caches.delete(key);
        })
      );
    })
  );
  // 立即接管所有页面
  self.clients.claim();
});

// 请求拦截：缓存优先策略
self.addEventListener('fetch', (event) => {
  // 只处理 GET 请求
  if (event.request.method !== 'GET') return;

  // 跳过 API 请求（东方财富 + DeepSeek），这些需要实时数据
  const url = event.request.url;
  if (
    url.includes('eastmoney.com') ||
    url.includes('deepseek.com') ||
    url.includes('sinajs.cn')
  ) {
    return; // 不缓存 API 请求，直接走网络
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      // 缓存命中 → 返回缓存
      if (cached) {
        // 后台更新缓存（Stale-While-Revalidate）
        fetch(event.request)
          .then((response) => {
            if (response.ok) {
              caches.open(CACHE_NAME).then((cache) => {
                cache.put(event.request, response);
              });
            }
          })
          .catch(() => {});
        return cached;
      }

      // 缓存未命中 → 请求网络
      return fetch(event.request)
        .then((response) => {
          if (!response.ok) return response;
          // 缓存成功的响应
          const cloned = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, cloned);
          });
          return response;
        })
        .catch(() => {
          // 网络失败 → 尝试返回缓存
          return caches.match(event.request).then((fallback) => {
            return (
              fallback ||
              new Response('网络不可用', {
                status: 503,
                statusText: 'Service Unavailable',
              })
            );
          });
        });
    })
  );
});
