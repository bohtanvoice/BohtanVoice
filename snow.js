/* ============================================================
   snow.js — зимний снег: падает, копится на иконках навбара
   и в шапке, стряхивается по касанию.
   Выключатель — «Снег» в панели настроек (bv_snow)
   ============================================================ */

(function () {
    'use strict';

    const STORAGE_KEY = 'bv_snow';
    const MAX_FLAKES = 170;
    const TARGET_SELECTOR = '.site-logo, .icon-btn, .menu-toggle';

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    let enabled = false;
    let rafId = null;
    let lastTime = 0;
    let canvas = null;
    let ctx = null;
    let capsLayer = null;
    let flakes = [];
    let puffs = [];
    let targets = [];
    let width = 0;
    let height = 0;
    let dpr = 1;
    let sizeScale = 1;

    function rand(min, max) {
        return min + Math.random() * (max - min);
    }

    function isLightTheme() {
        return document.documentElement.classList.contains('light-theme');
    }

    /* ============================================================
       ЧАСТИЦЫ
       ============================================================ */

    function newFlake(fromTop) {
        return {
            x: rand(-20, width + 20),
            y: fromTop ? rand(-60, -10) : rand(0, height),
            r: rand(1.1, 3.3) * sizeScale,
            vy: rand(26, 70),
            ay: 0,
            drift: rand(-16, 24),
            sway: rand(6, 22),
            phase: rand(0, Math.PI * 2),
            alpha: rand(0.45, 0.95)
        };
    }

    function buildFlakes() {
        const count = Math.round(Math.min(MAX_FLAKES, Math.max(85, width / 9)));
        flakes = [];
        for (let i = 0; i < count; i++) flakes.push(newFlake(false));
    }

    /* при изменении размера окна подгоняем количество,
       не перемешивая уже летящие снежинки */
    function syncFlakes() {
        const target = Math.round(Math.min(MAX_FLAKES, Math.max(85, width / 9)));

        while (flakes.length > target) flakes.pop();
        while (flakes.length < target) flakes.push(newFlake(true));
    }

    /* ============================================================
       ЦЕЛИ: на чём копится снег
       ============================================================ */

    function collectTargets() {
        if (!capsLayer) return;

        targets.forEach(t => t.cap.remove());
        targets = [];

        document.querySelectorAll(TARGET_SELECTOR).forEach(el => {
            const cap = document.createElement('div');
            cap.className = 'snow-cap';
            cap.setAttribute('aria-hidden', 'true');

            const target = {
                el: el,
                cap: cap,
                amount: 0,
                step: -1,
                visible: false,
                rect: { left: 0, top: 0, width: 0, right: 0 }
            };

            cap.addEventListener('pointerdown', event => {
                event.preventDefault();
                shakeOff(target);
            });

            capsLayer.appendChild(cap);
            targets.push(target);
        });

        measureTargets();
    }

    function measureTargets() {
        for (const t of targets) {
            const r = t.el.getBoundingClientRect();
            t.rect = { left: r.left, top: r.top, width: r.width, right: r.right };
            t.visible = r.width > 0 && r.bottom > 0 && r.top < height;
            drawCap(t, true);
        }
    }

    function drawCap(t, force) {
        const step = Math.round(t.amount * 20);
        if (!force && step === t.step) return;
        t.step = step;

        if (!t.visible || t.amount < 0.05) {
            t.cap.classList.remove('visible');
            return;
        }

        const w = Math.max(9, t.rect.width * (0.4 + 0.55 * t.amount));
        const h = 3 + 6 * t.amount;

        t.cap.style.width = w + 'px';
        t.cap.style.height = h + 'px';
        t.cap.style.left = (t.rect.left + (t.rect.width - w) / 2) + 'px';
        t.cap.style.top = (t.rect.top - h + 2) + 'px';
        t.cap.classList.add('visible');
    }

    function tryCatch(f) {
        for (const t of targets) {
            if (!t.visible) continue;

            const r = t.rect;
            if (f.x >= r.left && f.x <= r.right && f.y >= r.top - 3 && f.y <= r.top + 8) {
                t.amount = Math.min(1, t.amount + 0.06);
                drawCap(t, false);
                return true;
            }
        }
        return false;
    }

    function addBurst(left, top, w, h, power) {
        const count = Math.round(7 + power * 17);

        for (let i = 0; i < count && flakes.length < MAX_FLAKES + 150; i++) {
            const fromCentre = Math.random() - 0.5;

            flakes.push({
                x: left + w / 2 + fromCentre * w,
                y: top + Math.random() * h,
                r: rand(1.1, 2.6) + Math.random() * 1.3,
                vy: rand(10, 80),
                ay: rand(420, 950),
                drift: rand(-95, 95),
                sway: rand(4, 18),
                phase: rand(0, Math.PI * 2),
                alpha: rand(0.55, 1)
            });
        }

        puffs.push({
            x: left + w / 2,
            y: top + h / 2,
            r: Math.max(8, w * 0.28),
            grow: rand(90, 150),
            alpha: 0.55
        });
    }

    function shakeOff(t) {
        if (t.amount < 0.05) return;

        const w = parseFloat(t.cap.style.width) || t.rect.width;
        const h = parseFloat(t.cap.style.height) || 6;
        const left = parseFloat(t.cap.style.left) || t.rect.left;
        const top = parseFloat(t.cap.style.top) || t.rect.top;
        const power = Math.max(0.25, t.amount);

        t.amount = 0;
        t.step = -1;

        /* дрожь шапки, потом срыв вниз */
        t.cap.classList.remove('visible');
        t.cap.classList.add('shaking');

        setTimeout(() => {
            if (!capsLayer) return;

            t.cap.classList.remove('shaking');
            t.cap.classList.add('falling');
            addBurst(left, top, w, h, power);
        }, 150);

        /* второй «залп» снежинок чуть позже — эффект осыпающегося снега */
        setTimeout(() => {
            if (!capsLayer) return;
            addBurst(left, top, w, h, power * 0.55);
        }, 300);

        setTimeout(() => t.cap.classList.remove('falling'), 950);
    }

    /* ============================================================
       ОТРИСОВКА И ЦИКЛ
       ============================================================ */

    function drawFlakes() {
        ctx.clearRect(0, 0, width, height);

        const base = isLightTheme() ? '118, 158, 182' : '255, 255, 255';

        for (const f of flakes) {
            ctx.beginPath();
            ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(' + base + ', ' + f.alpha + ')';
            ctx.fill();
        }

        for (const p of puffs) {
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
            ctx.strokeStyle = 'rgba(' + base + ', ' + p.alpha + ')';
            ctx.lineWidth = 2;
            ctx.stroke();
        }
    }

    function frame(time) {
        if (!enabled) return;

        const dt = Math.min(0.05, (time - lastTime) / 1000 || 0.016);
        lastTime = time;

        for (const f of flakes) {
            f.phase += dt * 1.7;
            f.x += (f.drift + Math.sin(f.phase) * f.sway) * dt;
            f.vy += f.ay * dt;
            f.y += f.vy * dt;

            if (f.y > height + 12 || f.x < -45 || f.x > width + 45) {
                Object.assign(f, newFlake(true));
                continue;
            }

            if (tryCatch(f)) Object.assign(f, newFlake(true));
        }

        for (const p of puffs) {
            p.r += p.grow * dt;
            p.alpha -= dt * 1.4;
        }
        puffs = puffs.filter(p => p.alpha > 0.02);

        for (const t of targets) {
            if (t.amount > 0) {
                t.amount = Math.max(0, t.amount - dt * 0.008);
                drawCap(t, false);
            }
        }

        drawFlakes();
        rafId = requestAnimationFrame(frame);
    }

    /* ============================================================
       РАЗМЕРЫ И ПЕРЕСЧЁТ ПОЗИЦИЙ
       ============================================================ */

    function resize() {
        const newWidth = window.innerWidth;
        const newHeight = window.innerHeight;

        /* мобильный браузер прячет/показывает адресную строку при прокрутке —
           высота меняется на ~50-60px, из-за этого нельзя перестраивать снежинки */
        const heightDelta = Math.abs(newHeight - height);
        const addressBarOnly = newWidth === width && heightDelta > 0 && heightDelta < 90;

        width = newWidth;
        height = newHeight;
        dpr = Math.min(1.5, window.devicePixelRatio || 1);
        sizeScale = width < 600 ? 1.2 : 1;

        if (!canvas) return;

        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
        canvas.style.width = width + 'px';
        canvas.style.height = height + 'px';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        if (!addressBarOnly && flakes.length) syncFlakes();
        measureTargets();
    }

    let resizeTimer = null;

    function handleResize() {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            if (!enabled) return;
            resize();
        }, 140);
    }

    let measureQueued = false;

    function queueMeasure() {
        if (measureQueued) return;
        measureQueued = true;

        requestAnimationFrame(() => {
            measureQueued = false;
            if (!enabled) return;
            measureTargets();
        });
    }

    /* ============================================================
       ЗАПУСК И ОСТАНОВКА
       ============================================================ */

    function start() {
        if (enabled || reduceMotion.matches) return;

        canvas = document.createElement('canvas');
        canvas.className = 'snow-canvas';
        canvas.setAttribute('aria-hidden', 'true');
        document.body.appendChild(canvas);
        ctx = canvas.getContext('2d');

        capsLayer = document.createElement('div');
        capsLayer.className = 'snow-caps';
        capsLayer.setAttribute('aria-hidden', 'true');
        document.body.appendChild(capsLayer);

        resize();
        buildFlakes();
        collectTargets();

        window.addEventListener('resize', handleResize);
        window.addEventListener('scroll', queueMeasure, { passive: true });

        enabled = true;
        lastTime = performance.now();
        rafId = requestAnimationFrame(frame);
    }

    function stop() {
        enabled = false;

        if (rafId) cancelAnimationFrame(rafId);
        rafId = null;

        window.removeEventListener('resize', handleResize);
        window.removeEventListener('scroll', queueMeasure);
        clearTimeout(resizeTimer);

        if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
        if (capsLayer && capsLayer.parentNode) capsLayer.parentNode.removeChild(capsLayer);

        canvas = null;
        ctx = null;
        capsLayer = null;
        flakes = [];
        puffs = [];
        targets = [];
    }

    /* ============================================================
       ИНИЦИАЛИЗАЦИЯ
       ============================================================ */

    function init() {
        const sw = document.getElementById('snowSwitch');
        const stored = localStorage.getItem(STORAGE_KEY);
        const isOn = stored !== 'off';

        if (sw) {
            sw.checked = isOn;

            if (reduceMotion.matches) {
                sw.checked = false;
                sw.disabled = true;
            }

            sw.addEventListener('change', () => {
                localStorage.setItem(STORAGE_KEY, sw.checked ? 'on' : 'off');
                if (sw.checked) start();
                else stop();
            });
        }

        if (isOn && !reduceMotion.matches) {
            if (document.readyState === 'loading') {
                document.addEventListener('DOMContentLoaded', start);
            } else {
                start();
            }
        }
    }

    init();
})();
