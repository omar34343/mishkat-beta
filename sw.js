// عامل الخدمة: يجعل النواة والبيانات المحلية متاحة دون اتصال
const CORE = 'mishkat-core-v3';
const ASSETS = [
  './', 'index.html', 'css/main.css', 'manifest.webmanifest', 'assets/icon.svg',
  'js/app.js', 'js/config.js', 'js/core/i18n.js', 'js/core/util.js', 'js/core/player.js', 'js/core/guide.js',
  'js/data/cities.js', 'js/data/salah.js', 'js/data/hajj.js',
  'js/modules/mushaf.js', 'js/modules/test.js', 'js/modules/khatma.js', 'js/modules/mutun.js', 'js/modules/salah.js',
  'js/modules/hajj.js', 'js/modules/sim3d.js', 'js/modules/times.js', 'js/modules/qibla.js', 'js/modules/azkar.js',
  'js/modules/hadith.js', 'js/modules/search.js', 'js/modules/tasbih.js', 'js/modules/mirath.js', 'js/modules/qmap.js', 'js/modules/atlas.js', 'js/core/faraid.js', 'js/data/duas.js', 'js/data/quranmap.js', 'js/data/atlas.js', 'js/modules/fatwa.js', 'js/modules/zakat.js',
  'vendor/adhan.esm.min.js', 'vendor/three/three.module.js', 'vendor/three/three.core.js', 'vendor/three/addons/OrbitControls.js',
  'data/quran/meta.json', 'data/quran/uthmani.json', 'data/quran/simple.json', 'data/quran/pagejuz.json',
  'data/quran/mushaf-pages.json', 'data/quran/tafsir-muyassar.json', 'data/quran/translations.json',
  'data/azkar.json', 'data/hadith/nawawi.json', 'data/mutun/index.json',
];
self.addEventListener('install', e => e.waitUntil(caches.open(CORE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('mishkat-core') && k !== CORE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // الملفات المحلية: الشبكة أولاً ثم الذاكرة (لتصل التحديثات)، والخطوط والمكتبات الخارجية: الذاكرة أولاً
  if (url.origin === location.origin) {
    e.respondWith(fetch(e.request).then(r => { const cp = r.clone(); caches.open(CORE).then(c => c.put(e.request, cp)); return r; }).catch(() => caches.match(e.request)));
  } else if (/fonts\.(googleapis|gstatic)\.com|cdn\.jsdelivr\.net/.test(url.host) && !/\.mp3$/.test(url.pathname)) {
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => { const cp = r.clone(); caches.open('mishkat-ext-v1').then(c => c.put(e.request, cp)); return r; })));
  }
});
