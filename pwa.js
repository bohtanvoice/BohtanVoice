/* ============================================================
   pwa.js — установка BohtanVoice как приложения (PWA)
   • плашка «Установить» — только там, где есть #installBanner (главная)
   • пункт «Приложение» в панели «Настройки» — на всех страницах
   • Android / десктоп → системное окно установки
   • iPhone / iPad → окошко с инструкцией «Поделиться → На экран „Домой“»
   • в установленном приложении ничего не показывается
   ============================================================ */

const PWA = {
    deferredPrompt: null,
    bannerEl: null,
    bannerClosed: false,
    hintEl: null,
    hintOverlayEl: null
};

window.__PWA_LOADED__ = true;

/* ============================================================
   СОСТОЯНИЕ
   ============================================================ */

function isStandaloneMode() {
    const modes = ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay'];
    const byMedia = modes.some(mode => window.matchMedia('(display-mode: ' + mode + ')').matches);
    return byMedia || window.navigator.standalone === true;
}

function isIOSDevice() {
    const ua = navigator.userAgent || '';
    if (/iPad|iPhone|iPod/.test(ua)) return true;
    return navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
}

function isNarrowScreen() {
    return window.matchMedia('(max-width: 760px)').matches;
}

/* Установку предлагаем, если сайт не открыт как приложение
   и либо браузер умеет ставить PWA (есть отложенный prompt), либо это iOS */
function canOfferInstall() {
    if (isStandaloneMode()) return false;
    if (PWA.deferredPrompt) return true;
    return isIOSDevice();
}

/* ============================================================
   ТЕКСТЫ (двуязычные)
   ============================================================ */

function pwaPair(en, ru) {
    return getLang() === 'ru' ? ru : en;
}

function pwaSteps() {
    if (getLang() === 'ru') {
        return [
            'Нажмите «Поделиться» внизу Safari',
            'Выберите «На экран „Домой“»',
            'Нажмите «Добавить»'
        ];
    }
    return [
        'Tap “Share” at the bottom of Safari',
        'Choose “Add to Home Screen”',
        'Tap “Add”'
    ];
}

/* ============================================================
   ОКОШКО С ИНСТРУКЦИЕЙ (iPhone / запасной вариант)
   ============================================================ */

function ensureHintSheet() {
    if (PWA.hintEl) return;

    const overlay = document.createElement('div');
    overlay.className = 'install-hint-overlay';
    overlay.id = 'installHintOverlay';
    overlay.addEventListener('click', closeHintSheet);

    const sheet = document.createElement('div');
    sheet.className = 'install-hint';
    sheet.id = 'installHint';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-modal', 'true');

    document.body.appendChild(overlay);
    document.body.appendChild(sheet);

    PWA.hintOverlayEl = overlay;
    PWA.hintEl = sheet;
}

function renderHintSheet() {
    const sheet = PWA.hintEl;
    if (!sheet) return;

    const steps = pwaSteps()
        .map((text, index) => `
            <li class="install-hint-step">
                <span class="install-hint-num">${index + 1}</span>
                <span class="install-hint-text">${text}</span>
            </li>
        `)
        .join('');

    sheet.innerHTML = `
        <button class="install-hint-close" type="button" aria-label="Close">&times;</button>
        <h2 class="install-hint-title">${pwaPair('Install BohtanVoice', 'Установить BohtanVoice')}</h2>
        <ol class="install-hint-steps">${steps}</ol>
        <p class="install-hint-note">${pwaPair(
            'If these steps do not fit your browser, open its menu and choose “Install app”.',
            'Если шаги не подходят вашему браузеру — откройте его меню и выберите «Установить приложение».'
        )}</p>
        <button class="install-hint-ok" type="button">${pwaPair('Got it', 'Понятно')}</button>
    `;

    sheet.querySelector('.install-hint-close').addEventListener('click', closeHintSheet);
    sheet.querySelector('.install-hint-ok').addEventListener('click', closeHintSheet);
}

function openHintSheet() {
    ensureHintSheet();
    renderHintSheet();
    PWA.hintOverlayEl.classList.add('open');
    PWA.hintEl.classList.add('open');
    document.body.classList.add('hint-open');
}

function closeHintSheet() {
    if (!PWA.hintEl) return;
    PWA.hintOverlayEl.classList.remove('open');
    PWA.hintEl.classList.remove('open');
    document.body.classList.remove('hint-open');
}

/* ============================================================
   ПУНКТ «ПРИЛОЖЕНИЕ» В ПАНЕЛИ НАСТРОЕК
   ============================================================ */

function ensureSettingsRow() {
    const panel = document.getElementById('settingsPanel');
    if (!panel || document.getElementById('installRow')) return;
    if (!canOfferInstall()) return;

    const row = document.createElement('div');
    row.className = 'setting-row';
    row.id = 'installRow';
    row.innerHTML = `
        <span class="setting-label"></span>
        <button class="install-settings-btn" id="installSettingsBtn" type="button"></button>
    `;

    panel.appendChild(row);

    const btn = row.querySelector('.install-settings-btn');
    if (btn) {
        btn.addEventListener('click', () => {
            if (typeof closeAllPanels === 'function') closeAllPanels();
            handleInstallClick();
        });
    }

    updatePwaTexts();
}

function removeSettingsRow() {
    const row = document.getElementById('installRow');
    if (row) row.remove();
}

/* ============================================================
   ПЛАШКА УСТАНОВКИ (главная страница)
   ============================================================ */

function updateBannerOffset() {
    const banner = PWA.bannerEl;
    const visible = banner && !banner.hidden && banner.classList.contains('visible');

    if (!visible) {
        document.documentElement.style.removeProperty('--install-banner-height');
        document.body.classList.remove('has-install-banner');
        return;
    }

    const height = banner.offsetHeight + 20;
    document.documentElement.style.setProperty('--install-banner-height', height + 'px');
    document.body.classList.add('has-install-banner');
}

function showBanner() {
    const banner = PWA.bannerEl;
    if (!banner || PWA.bannerClosed) return;
    if (banner.classList.contains('visible')) return;
    if (!canOfferInstall()) return;

    updatePwaTexts();
    banner.hidden = false;

    /* форсируем пересчёт стилей, чтобы сработала анимация появления */
    void banner.offsetHeight;

    banner.classList.add('visible');
    updateBannerOffset();
}

function hideBanner() {
    const banner = PWA.bannerEl;
    if (!banner) return;

    banner.classList.remove('visible');
    updateBannerOffset();

    setTimeout(() => {
        if (!banner.classList.contains('visible')) banner.hidden = true;
    }, 400);
}

function updatePwaTexts() {
    const subtitle = document.getElementById('installBannerSubtitle');
    const installBtn = document.getElementById('installBannerBtn');
    const settingsLabel = document.querySelector('#installRow .setting-label');
    const settingsBtn = document.getElementById('installSettingsBtn');

    if (subtitle) subtitle.textContent = pwaPair('Quick access app', 'Приложение для быстрого доступа');
    if (installBtn) installBtn.textContent = pwaPair('Install', 'Установить');
    if (settingsLabel) settingsLabel.textContent = pwaPair('App', 'Приложение');
    if (settingsBtn) settingsBtn.textContent = pwaPair('Install', 'Установить');

    if (PWA.hintEl && PWA.hintEl.classList.contains('open')) renderHintSheet();
}

/* ============================================================
   КЛИК ПО УСТАНОВКЕ
   ============================================================ */

function handleInstallClick() {
    if (PWA.deferredPrompt) {
        const promptEvent = PWA.deferredPrompt;
        PWA.deferredPrompt = null;

        promptEvent.prompt();

        if (promptEvent.userChoice) {
            promptEvent.userChoice
                .then(() => updatePwaTexts())
                .catch(() => {});
        }
        return;
    }

    /* Нет отложенного события: iOS, либо повторный клик после отмены */
    openHintSheet();
}

/* ============================================================
   SERVICE WORKER
   ============================================================ */

function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;

    const isHttps = location.protocol === 'https:';
    const isLocal = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if (!isHttps && !isLocal) return;

    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js')
            .then(registration => {
                /* сразу проверяем, не вышла ли новая версия на сервере */
                registration.update().catch(() => {});

                /* приложение вернулось из фона (его не перезапускали) —
                   тоже проверяем обновление */
                document.addEventListener('visibilitychange', () => {
                    if (document.visibilityState === 'visible') {
                        registration.update().catch(() => {});
                    }
                });
            })
            .catch(() => {});
    });
}

/* ============================================================
   СОБЫТИЯ
   ============================================================ */

function bindInstallEvents() {
    window.addEventListener('beforeinstallprompt', (event) => {
        event.preventDefault();
        PWA.deferredPrompt = event;

        ensureSettingsRow();

        if (isNarrowScreen()) {
            setTimeout(showBanner, 3000);
        } else {
            showBanner();
        }
    });

    window.addEventListener('appinstalled', () => {
        PWA.deferredPrompt = null;
        hideBanner();
        removeSettingsRow();
    });

    const installBtn = document.getElementById('installBannerBtn');
    if (installBtn) installBtn.addEventListener('click', handleInstallClick);

    const closeBtn = document.getElementById('installBannerClose');
    if (closeBtn) {
        closeBtn.addEventListener('click', () => {
            PWA.bannerClosed = true;
            hideBanner();
        });
    }

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && PWA.hintEl && PWA.hintEl.classList.contains('open')) {
            closeHintSheet();
        }
    });

    const standaloneMedia = window.matchMedia('(display-mode: standalone)');
    if (standaloneMedia.addEventListener) {
        standaloneMedia.addEventListener('change', (event) => {
            if (event.matches) {
                hideBanner();
                removeSettingsRow();
            }
        });
    }
}

/* ============================================================
   ИНИЦИАЛИЗАЦИЯ
   ============================================================ */

function initServiceWorkerMessages() {
    if (!('serviceWorker' in navigator)) return;

    /* Если service worker не смог сам перезагрузить окно,
       страница перезагрузится по его сообщению */
    navigator.serviceWorker.addEventListener('message', (event) => {
        if (!event.data || event.data.type !== 'BV_SW_UPDATED') return;

        if (performance.now() < 20000) {
            setTimeout(() => location.reload(), 600);
        }
    });
}

function initPwa() {
    PWA.bannerEl = document.getElementById('installBanner');

    registerServiceWorker();
    initServiceWorkerMessages();
    bindInstallEvents();

    /* iOS: системного окна установки нет — показываем свой путь */
    if (isIOSDevice() && !isStandaloneMode()) {
        ensureSettingsRow();
        setTimeout(showBanner, isNarrowScreen() ? 3000 : 1200);
    }

    updateBannerOffset();
    window.addEventListener('resize', updateBannerOffset);
    document.addEventListener('languagechange', updatePwaTexts);
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initPwa);
} else {
    initPwa();
}
