/* ============================================================
   sw.js — service worker BohtanVoice (офлайн-режим)
   • HTML-страницы: сначала сеть, при отсутствии сети — кэш
   • стили, скрипты, картинки: сразу из кэша + фоновое обновление
   • при обновлении сайта поднимайте CACHE_VERSION
   ============================================================ */

const CACHE_VERSION = 'bv-v12';
const CACHE_NAME = CACHE_VERSION + '-static';

const PRECACHE_URLS = [
    './',
    'index.html',
    'samples.html',
    'video1.html',
    'style.css',
    'app.js',
    'videos.js',
    'pwa.js',
    'snow.js',
    'manifest.json',
    'favicon.png',
    'icon-192.png',
    'icon-512.png',
    'icon-512-maskable.png',
    'apple-touch-icon.png',
    'logo-night.png',
    'logo-dark.png',
    'poster1.jpg'
];

/* ---------- установка: складываем основу в кэш ---------- */
self.addEventListener('install', (event) => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE_NAME);

        /* каждый файл кладём отдельно: если один не докачался или отдал ошибку,
           установка всё равно завершится и новая версия встанет */
        await Promise.all(PRECACHE_URLS.map(url => cache.add(url).catch(() => {})));

        await self.skipWaiting();
    })());
});

/* ---------- активация: чистим старые версии и обновляем открытые окна ---------- */
self.addEventListener('activate', (event) => {
    event.waitUntil((async () => {
        const keys = await caches.keys();
        const oldKeys = keys.filter(key => key !== CACHE_NAME);
        const isFirstInstall = keys.length === 0;

        await Promise.all(oldKeys.map(key => caches.delete(key)));
        await self.clients.claim();

        /* при первой установке перезагружать нечего */
        if (isFirstInstall) return;

        /* новая версия встала: сообщаем страницам и перезагружаем их,
           чтобы обновление применилось сразу, а не со следующего запуска */
        const clients = await self.clients.matchAll({ type: 'window' });

        clients.forEach(client => {
            client.postMessage({ type: 'BV_SW_UPDATED', version: CACHE_VERSION });

            if (typeof client.navigate === 'function') {
                client.navigate(client.url).catch(() => {});
            }
        });
    })());
});

/* ---------- запросы ---------- */
self.addEventListener('fetch', (event) => {
    const request = event.request;

    if (request.method !== 'GET') return;

    const url = new URL(request.url);

    /* чужие домены (шрифты, Streamable) не трогаем */
    if (url.origin !== self.location.origin) return;

    /* Код и разметка — сначала из сети: тогда обновления доезжают сразу,
       без ожидания новой версии service worker.
       При отсутствии сети отдаём из кэша. */
    const destination = request.destination || '';

    const wantsFresh = request.mode === 'navigate'
        || destination === 'document'
        || destination === 'style'
        || destination === 'script'
        || destination === 'worker'
        || destination === 'manifest'
        || (request.headers.get('accept') || '').includes('text/html');

    if (wantsFresh) {
        event.respondWith(
            fetch(request)
                .then(response => {
                    if (response && response.status === 200 && response.type === 'basic') {
                        const copy = response.clone();
                        caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
                    }
                    return response;
                })
                .catch(() =>
                    caches.match(request)
                        .then(hit => hit || (request.mode === 'navigate' ? caches.match('index.html') : undefined))
                )
        );
        return;
    }

    /* картинки, шрифты: сразу из кэша, свежее — в фоне */
    event.respondWith(
        caches.match(request).then(hit => {
            const network = fetch(request)
                .then(response => {
                    if (response && response.status === 200 && response.type === 'basic') {
                        const copy = response.clone();
                        caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
                    }
                    return response;
                })
                .catch(() => hit);

            return hit || network;
        })
    );
});
