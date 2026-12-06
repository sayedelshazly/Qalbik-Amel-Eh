import { createHash } from 'node:crypto'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Service Worker مكتوب يدوياً وقت البناء (من غير مكتبات خارجية):
// بيجمع كل ملفات البناء (JS/CSS/خطوط/أيقونات/مانيفست) في قائمة precache
// فالتطبيق كله بيشتغل أوفلاين بعد أول تحميل، وتلاوات الـ CDN بتتخزن بحد أقصى.
function swPlugin() {
  return {
    name: 'qalbik-sw',
    apply: 'build',
    generateBundle(_options, bundle) {
      const assets = Object.keys(bundle).filter(f => f !== 'sw.js')
      const extras = [
        'manifest.webmanifest',
        'icons/icon-192.png',
        'icons/icon-512.png',
        'icons/icon-maskable-512.png',
        'icons/apple-touch-icon.png',
        'favicon.svg',
        'icons.svg',
      ]
      const precache = [...new Set(['index.html', ...assets, ...extras])].map(f => './' + f)
      const version = createHash('sha256').update(precache.join('|')).digest('hex').slice(0, 10)
      const source = `// قلبك عامل ايه؟ — Service Worker (بيتولّد وقت البناء، متعدّلش عليه يدوياً)
const VERSION = '${version}';
const SHELL = 'qalbik-shell-' + VERSION;
const AUDIO = 'qalbik-audio-v1';
const AUDIO_MAX = 40;
const PRECACHE = ${JSON.stringify(precache)};

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    // كل ملف لوحده: لو ملف واحد فشل التثبيت بيكمّل بالباقي
    await Promise.all(PRECACHE.map((u) => cache.add(u).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('qalbik-shell-') && k !== SHELL).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // تنقّل الصفحات: الشبكة الأول، والأوفلاين يرجع لصفحة التطبيق
  if (req.mode === 'navigate') {
    e.respondWith((async () => {
      try { return await fetch(req); }
      catch { return (await caches.match('./index.html')) || (await caches.match('index.html')); }
    })());
    return;
  }
  // ملفات التلاوة من الـ CDN: CacheFirst بحد أقصى — اللي اتسمع بيشتغل أوفلاين
  if (url.origin !== self.location.origin && (req.destination === 'audio' || url.pathname.endsWith('.mp3'))) {
    e.respondWith((async () => {
      const cache = await caches.open(AUDIO);
      const hit = await cache.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res && (res.status === 200 || res.type === 'opaque')) {
        cache.put(req, res.clone()).then(async () => {
          const keys = await cache.keys();
          for (let i = 0; i < keys.length - AUDIO_MAX; i++) await cache.delete(keys[i]);
        }).catch(() => {});
      }
      return res;
    })());
    return;
  }
  // باقي طلبات نفس المصدر: الكاش الأول وبعدين الشبكة
  if (url.origin === self.location.origin) {
    e.respondWith((async () => {
      const hit = await caches.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res && res.status === 200) {
        const cache = await caches.open(SHELL);
        cache.put(req, res.clone()).catch(() => {});
      }
      return res;
    })());
  }
});
`
      this.emitFile({ type: 'asset', fileName: 'sw.js', source })
    },
  }
}

export default defineConfig({ base: './', plugins: [react(), tailwindcss(), swPlugin()] })
