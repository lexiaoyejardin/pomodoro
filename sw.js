// 番茄钟 PWA 缓存
// 策略：每次打开都向服务器取最新版本并更新缓存，所以改了代码不需要改版本号；
// 网络太慢或断网时改用缓存，保证打得开、离线也能用。
const CACHE = 'pomodoro';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
const TIMEOUT = 3000; // 等服务器最多 3 秒，超时就先用缓存

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', e => {
  const req = e.request;
  // 只管本站的 GET 请求
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  // 页面本身：在地址上加一个时间戳。这个地址在任何缓存里都不存在，所以拿到的一定是服务器上的最新版本。
  // 其他文件（图标、manifest）：让浏览器向服务器确认有没有更新，没更新时只传回一个很小的应答。
  const isPage = req.mode === 'navigate';
  let target = req, options;
  if (isPage) {
    const u = new URL(req.url);
    u.searchParams.set('_', Date.now());
    target = u.href;
    options = { cache: 'no-store' };
  } else {
    options = { cache: 'no-cache' };
  }

  const cache = caches.open(CACHE);
  let saving = Promise.resolve();
  const network = fetch(target, options)
    .then(res => {
      if (res.ok) saving = cache.then(c => c.put(req, res.clone())).catch(() => {}); // 把最新版本存进缓存
      return res;
    })
    .catch(() => null); // 断网或服务器连不上
  // 即使已经先用缓存应答，这次网络请求也要跑完，缓存才会更新
  e.waitUntil(network.then(() => saving));

  e.respondWith((async () => {
    const c = await cache;
    const cached = (await c.match(req)) || (isPage ? await c.match('./index.html') : undefined);
    if (!cached) return (await network) || Response.error();
    const timeout = new Promise(resolve => setTimeout(() => resolve(null), TIMEOUT));
    const res = await Promise.race([network, timeout]);
    return res && res.ok ? res : cached; // 拿到最新就用最新；超时、断网或服务器出错就用缓存
  })());
});
