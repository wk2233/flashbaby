/* =========================================================
   闪光宝贝 — cards.js
   Card DOM factory + consistent badges + throttled idle sway + canvas particles
   ========================================================= */

const CardView = (() => {
  const idleSet = new Set();
  let idleRaf = null;
  let lastIdleTick = 0;

  function idleTick(t) {
    if (!idleSet.size) { idleRaf = null; return; }
    idleRaf = requestAnimationFrame(idleTick);
    if (document.hidden) return;
    // Throttle to ~30fps on mobile to avoid frame drops / flicker
    if (t - lastIdleTick < 32) return;
    lastIdleTick = t;

    idleSet.forEach(item => {
      if (!item.el.isConnected) { idleSet.delete(item); return; }
      if (item.hovering) return;
      // Pause idle sway for hidden pages or background carousel cards
      if (item.el.closest('.page:not(.active)')) return;
      const scItem = item.el.closest('.sc-item');
      if (scItem && !scItem.classList.contains('is-center')) return;

      const tt = t / 1000 + item.phase;
      const el = item.el;
      el.style.setProperty('--ry', (Math.sin(tt * 0.22) * 2.2).toFixed(2) + 'deg');
      el.style.setProperty('--rx', (Math.cos(tt * 0.18) * 1.6).toFixed(2) + 'deg');
      el.style.setProperty('--mx', (50 + Math.cos(tt * 0.14) * 12).toFixed(1) + '%');
      el.style.setProperty('--my', (45 + Math.sin(tt * 0.17) * 9).toFixed(1) + '%');
    });
  }

  function registerIdle(el) {
    if (window.matchMedia('(pointer: coarse), (prefers-reduced-motion: reduce)').matches) return;
    idleSet.add({ el, hovering: false, phase: Math.random() * 6.28 });
    if (!idleRaf) idleRaf = requestAnimationFrame(idleTick);
  }

  function attachTilt(el, opt = {}) {
    const max = opt.max != null ? opt.max : 12;
    const idle = !!opt.idle;

    const onMove = (e) => {
      if (e.pointerType === 'touch') return; // let touch swipe smoothly without heavy tilt repaints
      const r = el.getBoundingClientRect();
      if (!r.width) return;
      const px = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      const py = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
      el.classList.add('is-tilting');
      el.style.setProperty('--ry', ((px - 0.5) * 2 * max).toFixed(2) + 'deg');
      el.style.setProperty('--rx', ((0.5 - py) * 2 * max).toFixed(2) + 'deg');
      el.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
      el.style.setProperty('--my', (py * 100).toFixed(1) + '%');
      idleSet.forEach(item => { if (item.el === el) item.hovering = true; });
    };
    const onLeave = () => {
      el.classList.remove('is-tilting');
      idleSet.forEach(item => { if (item.el === el) item.hovering = false; });
      if (!idle) {
        el.style.setProperty('--ry', '0deg');
        el.style.setProperty('--rx', '0deg');
        el.style.setProperty('--mx', '50%');
        el.style.setProperty('--my', '50%');
      }
    };
    el.addEventListener('pointermove', onMove, { passive: true });
    el.addEventListener('pointerleave', onLeave, { passive: true });
    el.addEventListener('pointercancel', onLeave, { passive: true });
    if (idle) registerIdle(el);
  }

  function backMarkup() {
    return '<div class="card-back-art">' +
      '<svg viewBox="0 0 200 300" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
        '<defs>' +
          '<linearGradient id="cbGold" x1="0" y1="0" x2="1" y2="1">' +
            '<stop offset="0%" stop-color="#fff4c8"/>' +
            '<stop offset="45%" stop-color="#ffd166"/>' +
            '<stop offset="100%" stop-color="#b87aff"/>' +
          '</linearGradient>' +
          '<radialGradient id="cbCore" cx="50%" cy="50%" r="50%">' +
            '<stop offset="0%" stop-color="#fff9e6" stop-opacity="0.9"/>' +
            '<stop offset="45%" stop-color="#ffd166" stop-opacity="0.4"/>' +
            '<stop offset="100%" stop-color="#ffd166" stop-opacity="0"/>' +
          '</radialGradient>' +
        '</defs>' +
        '<rect x="8" y="8" width="184" height="284" rx="14" fill="none" stroke="url(#cbGold)" stroke-width="1.6" stroke-opacity="0.72"/>' +
        '<rect x="15" y="15" width="170" height="270" rx="10" fill="none" stroke="#7df9ff" stroke-width="0.9" stroke-opacity="0.32" stroke-dasharray="4 4"/>' +
        '<circle cx="100" cy="150" r="68" fill="url(#cbCore)" opacity="0.55"/>' +
        '<circle cx="100" cy="150" r="62" fill="none" stroke="url(#cbGold)" stroke-width="1.4" stroke-opacity="0.65"/>' +
        '<circle cx="100" cy="150" r="46" fill="none" stroke="#7df9ff" stroke-width="1" stroke-opacity="0.45"/>' +
        '<polygon points="100,92 150,150 100,208 50,150" fill="none" stroke="url(#cbGold)" stroke-width="1.2" stroke-opacity="0.55"/>' +
        '<path d="M100 112 C104 138 112 146 138 150 C112 154 104 162 100 188 C96 162 88 154 62 150 C88 146 96 138 100 112 Z" fill="url(#cbGold)"/>' +
        '<text x="100" y="232" text-anchor="middle" fill="#ffe9a8" fill-opacity="0.78" font-size="8.5" font-weight="800" letter-spacing="3.5">SHINING BABIES</text>' +
      '</svg>' +
    '</div>';
  }

  function el(card, opt = {}) {
    const o = Object.assign({
      size: 'md', locked: false, lite: false, stars: null, level: null, awake: 0,
      interactive: false, idle: false, flippable: false, faceDown: false,
      eager: false, showRole: true, isMain: false,
      style: '', tilt: null,
    }, opt);

    const root = document.createElement('div');
    root.className = 'card' +
      (o.locked ? ' is-locked' : '') +
      (o.interactive ? ' is-interactive' : '') +
      (o.faceDown ? ' is-flipped' : '') +
      (o.isMain ? ' is-main' : '');
    root.dataset.rarity = card.rarity;
    root.dataset.size = o.size;
    root.dataset.cardId = card.id;
    if (card.type) root.dataset.type = card.type;
    if (card.role) root.dataset.role = card.role;
    if (o.lite) root.dataset.fx = 'lite';
    if (o.style) root.setAttribute('style', o.style);

    const starCount = o.stars != null ? o.stars : (o.locked ? 0 : 1);
    const stars = starCount > 0 ? '★'.repeat(Math.min(5, starCount)) : '';
    const name = o.locked ? '？？？' : card.name;
    const title = o.locked ? '' : card.title;
    const lvHtml = (!o.locked && o.level != null) ? '<div class="card-lv">Lv.' + o.level + '</div>' : '';
    const awakeHtml = (!o.locked && o.awake > 0) ? '<div class="card-awake">觉' + o.awake + '</div>' : '';

    const roleObj = (typeof CARD_ROLES !== 'undefined' && card.role) ? CARD_ROLES[card.role] : null;
    const roleHtml = (o.showRole && roleObj && !o.locked)
      ? '<div class="card-role-chip" data-role="' + roleObj.id + '">' + roleObj.short + '</div>'
      : '';

    const loadAttr = o.eager ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"';

    const frontHtml =
      '<div class="card-face card-front">' +
        '<div class="card-art"><img src="' + card.img + '" alt="' + card.name + '" draggable="false" decoding="async" ' + loadAttr + '></div>' +
        '<div class="card-fx fx-prism"></div>' +
        '<div class="card-fx fx-holo"></div>' +
        '<div class="card-fx fx-shine"></div>' +
        '<div class="card-fx fx-shine s2"></div>' +
        '<div class="card-fx fx-glare"></div>' +
        '<div class="card-fx fx-sparkle"></div>' +
        '<div class="card-fx fx-vignette"></div>' +
        '<div class="card-rim"></div>' +
        '<div class="card-top-badges">' +
          '<div class="card-badge">' + card.rarity + '</div>' +
          roleHtml +
        '</div>' +
        '<div class="card-top-right">' +
          lvHtml +
          awakeHtml +
        '</div>' +
        '<div class="card-info">' +
          '<div class="card-name"><span>' + name + '</span><span class="card-title">' + title + '</span><span class="card-stars">' + stars + '</span></div>' +
        '</div>' +
        (o.locked
          ? '<div class="card-lock"><svg><use href="#i-lock"/></svg><span>未获得</span></div>'
          : '') +
      '</div>';

    const backHtml = (o.flippable || o.faceDown)
      ? '<div class="card-face card-back">' + backMarkup() + '</div>'
      : '';

    root.innerHTML = '<div class="card-3d">' + frontHtml + backHtml + '</div>';

    const img = root.querySelector('.card-art img');
    if (img) {
      if (img.complete && img.naturalWidth > 0) {
        img.classList.add('is-loaded');
      } else {
        img.addEventListener('load', () => img.classList.add('is-loaded'), { once: true });
        img.addEventListener('error', () => img.classList.add('is-loaded'), { once: true });
      }
    }

    if (o.interactive || o.idle) {
      attachTilt(root, { idle: o.idle, max: o.tilt || 12 });
    }
    return root;
  }

  return { el, attachTilt, backMarkup };
})();

/* =========================================================
   Fx — throttled ambient background particles + coordinate-aware gacha burst
   ========================================================= */
const Fx = (() => {
  const COLORS = ['255,95,162', '94,231,255', '255,209,102', '167,139,250', '255,255,255'];
  const sprites = {};

  function sprite(rgb) {
    if (sprites[rgb]) return sprites[rgb];
    const c = document.createElement('canvas');
    c.width = c.height = 48;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(24, 24, 0, 24, 24, 24);
    g.addColorStop(0, 'rgba(' + rgb + ',1)');
    g.addColorStop(0.32, 'rgba(' + rgb + ',.52)');
    g.addColorStop(1, 'rgba(' + rgb + ',0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 48, 48);
    sprites[rgb] = c;
    return c;
  }

  /* ---------------- ambient background ---------------- */
  let bg = null, bctx = null, dots = [], bw = 0, bh = 0, bdpr = 1, bgStarted = false;
  let bgFrame = null;
  let lastBgT = 0;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function resizeBg() {
    if (!bg || !bg.parentElement) return;
    const rect = bg.parentElement.getBoundingClientRect();
    const mobile = window.matchMedia('(pointer: coarse)').matches;
    bdpr = Math.min(window.devicePixelRatio || 1, mobile ? 1 : 1.5);
    bw = Math.max(1, rect.width);
    bh = Math.max(1, rect.height);
    bg.width = Math.round(bw * bdpr);
    bg.height = Math.round(bh * bdpr);
    bctx.setTransform(bdpr, 0, 0, bdpr, 0, 0);
  }

  function newDot(init) {
    const big = Math.random() < 0.14;
    return {
      x: Math.random() * bw,
      y: init ? Math.random() * bh : bh + 20,
      r: big ? 2.4 + Math.random() * 3.6 : 0.7 + Math.random() * 1.6,
      vy: -(0.12 + Math.random() * 0.42) * (big ? 0.5 : 1),
      vx: (Math.random() - 0.5) * 0.14,
      a: big ? 0.08 + Math.random() * 0.1 : 0.22 + Math.random() * 0.44,
      tw: Math.random() * 6.283,
      tws: 0.45 + Math.random() * 1.1,
      c: COLORS[(Math.random() * COLORS.length) | 0],
    };
  }

  function shouldAnimateBg() {
    if (!bgStarted || document.hidden || reducedMotion.matches) return false;
    const gStage = document.getElementById('gacha-stage');
    const appEl = document.getElementById('app');
    return !gStage?.classList.contains('active') && !appEl?.classList.contains('in-battle-mode');
  }

  function syncBgAnimation() {
    if (shouldAnimateBg()) {
      if (bgFrame === null) bgFrame = requestAnimationFrame(bgLoop);
      return;
    }
    if (bgFrame !== null) cancelAnimationFrame(bgFrame);
    bgFrame = null;
    if (bctx) bctx.clearRect(0, 0, bw, bh);
  }

  function bgLoop(t) {
    bgFrame = null;
    if (!shouldAnimateBg()) return;
    bgFrame = requestAnimationFrame(bgLoop);
    if (t - lastBgT < 33) return;
    lastBgT = t;

    bctx.clearRect(0, 0, bw, bh);
    bctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < dots.length; i++) {
      const d = dots[i];
      d.y += d.vy; d.x += d.vx;
      if (d.y < -28) { dots[i] = newDot(false); continue; }
      if (d.x < -20) d.x = bw + 20; else if (d.x > bw + 20) d.x = -20;
      const tw = 0.55 + 0.45 * Math.sin(t / 1000 * d.tws + d.tw);
      bctx.globalAlpha = d.a * tw;
      const sp = sprite(d.c);
      const s = d.r * 5.6;
      bctx.drawImage(sp, d.x - s / 2, d.y - s / 2, s, s);
    }
    bctx.globalAlpha = 1;
  }

  function initBg() {
    if (bgStarted) return;
    bg = document.getElementById('bg-canvas');
    if (!bg) return;
    bctx = bg.getContext('2d');
    if (!bctx) return;
    resizeBg();
    const count = window.matchMedia('(pointer: coarse)').matches ? 12 : 22;
    for (let i = 0; i < count; i++) dots.push(newDot(true));
    bgStarted = true;
    window.addEventListener('resize', resizeBg);
    document.addEventListener('visibilitychange', syncBgAnimation);
    reducedMotion.addEventListener('change', syncBgAnimation);
    const observer = new MutationObserver(syncBgAnimation);
    for (const id of ['app', 'gacha-stage']) {
      const node = document.getElementById(id);
      if (node) observer.observe(node, { attributes: true, attributeFilter: ['class'] });
    }
    syncBgAnimation();
  }

  /* ---------------- gacha burst ---------------- */
  let gc = null, gctx = null, gp = [], graf = null, gw = 0, gh = 0;

  function resizeGs() {
    if (!gc) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    gw = window.innerWidth;
    gh = window.innerHeight;
    gc.width = Math.round(gw * dpr);
    gc.height = Math.round(gh * dpr);
    gctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function burst(colors, opt = {}) {
    gc = document.getElementById('gs-canvas');
    if (!gc) return;
    gctx = gc.getContext('2d');
    resizeGs();
    const cx = opt.x != null ? opt.x : (gw / 2);
    const cy = opt.y != null ? opt.y : (gh * 0.46);
    const n = opt.count || 90;
    const power = opt.power || 1;
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = power * (1.5 + Math.random() * 8.6);
      gp.push({
        x: cx + Math.cos(ang) * 8,
        y: cy + Math.sin(ang) * 8,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 1.1,
        r: 1 + Math.random() * 3.0,
        life: 1,
        decay: 0.011 + Math.random() * 0.015,
        c: colors[(Math.random() * colors.length) | 0],
        grav: 0.03 + Math.random() * 0.05,
        star: Math.random() < 0.22,
      });
    }
    if (!graf) graf = requestAnimationFrame(gsLoop);
  }

  function gsLoop() {
    if (!gctx) { graf = null; return; }
    gctx.clearRect(0, 0, gw, gh);
    gctx.globalCompositeOperation = 'lighter';
    for (let i = gp.length - 1; i >= 0; i--) {
      const p = gp[i];
      p.x += p.vx; p.y += p.vy;
      p.vy += p.grav;
      p.vx *= 0.988; p.vy *= 0.988;
      p.life -= p.decay;
      if (p.life <= 0 || p.x < -60 || p.x > gw + 60 || p.y > gh + 80) { gp.splice(i, 1); continue; }
      const a = Math.max(0, Math.min(1, p.life));
      const s = p.r * 7.5 * (0.55 + p.life * 0.6);
      gctx.globalAlpha = a;
      if (p.star) {
        gctx.fillStyle = 'rgba(' + p.c + ',0.95)';
        gctx.save();
        gctx.translate(p.x, p.y);
        gctx.rotate((1 - p.life) * 3);
        const L = s * 1.4;
        gctx.beginPath();
        gctx.moveTo(0, -L); gctx.quadraticCurveTo(0, 0, L, 0);
        gctx.quadraticCurveTo(0, 0, 0, L); gctx.quadraticCurveTo(0, 0, -L, 0);
        gctx.quadraticCurveTo(0, 0, 0, -L);
        gctx.fill();
        gctx.restore();
      } else {
        gctx.drawImage(sprite(p.c), p.x - s / 2, p.y - s / 2, s, s);
      }
    }
    gctx.globalAlpha = 1;
    if (gp.length) {
      graf = requestAnimationFrame(gsLoop);
    } else {
      graf = null;
      gctx.clearRect(0, 0, gw, gh);
    }
  }

  function clearBurst() {
    gp = [];
    if (graf) { cancelAnimationFrame(graf); graf = null; }
    if (gctx) gctx.clearRect(0, 0, gw, gh);
  }

  return { initBg, burst, clearBurst };
})();
