/* ============================================================
   sw.js — service worker BohtanVoice (офлайн-режим)
   • HTML-страницы: сначала сеть, при отсутствии сети — кэш
   • стили, скрипты, картинки: сразу из кэша + фоновое обновление
   • при обновлении сайта поднимайте CACHE_VERSION
   ============================================================ */

const CACHE_VERSION = 'bv-v8';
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
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(PRECACHE_URLS))
            .then(() => self.skipWaiting())
    );
});

/* ---------- активация: чистим старые версии ---------- */
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(
                keys
                    .filter(key => key !== CACHE_NAME)
                    .map(key => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});

/* ---------- запросы ---------- */
self.addEventListener('fetch', (event) => {
    const request = event.request;

    if (request.method !== 'GET') return;

    const url = new URL(request.url);

    /* чужие домены (шрифты, Streamable) не трогаем */
    if (url.origin !== self.location.origin) return;

    /* HTML: сначала сеть, потом кэш */
    const wantsHtml = request.mode === 'navigate'
        || (request.headers.get('accept') || '').includes('text/html');

    if (wantsHtml) {
        event.respondWith(
            fetch(request)
                .then(response => {
                    const copy = response.clone();
                    caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
                    return response;
                })
                .catch(() =>
                    caches.match(request).then(hit => hit || caches.match('index.html'))
                )
        );
        return;
    }

    /* остальное: из кэша сразу, свежее — в фоне */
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
