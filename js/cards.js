/* =========================================================
   闪光宝贝 — cards.js
   Card DOM factory + 3D tilt + idle sway + canvas particles
   ========================================================= */

const CardView = (() => {
  const idleSet = new Set();
  let idleRaf = null;

  function idleTick(t) {
    if (!idleSet.size) { idleRaf = null; return; }
    idleSet.forEach(item => {
      if (!item.el.isConnected) { idleSet.delete(item); return; }
      if (item.hovering) return;
      const tt = t / 1000 + item.phase;
      const el = item.el;
      el.style.setProperty('--ry', (Math.sin(tt * 0.42) * 2.8).toFixed(2) + 'deg');
      el.style.setProperty('--rx', (Math.cos(tt * 0.35) * 2.1).toFixed(2) + 'deg');
      el.style.setProperty('--mx', (50 + Math.cos(tt * 0.28) * 14).toFixed(1) + '%');
      el.style.setProperty('--my', (45 + Math.sin(tt * 0.34) * 11).toFixed(1) + '%');
    });
    idleRaf = requestAnimationFrame(idleTick);
  }

  function registerIdle(el) {
    idleSet.add({ el, hovering: false, phase: Math.random() * 6.28 });
    if (!idleRaf) idleRaf = requestAnimationFrame(idleTick);
  }

  function attachTilt(el, opt = {}) {
    const max = opt.max != null ? opt.max : 13;
    const idle = !!opt.idle;
    let hovering = false;

    const onMove = (e) => {
      const r = el.getBoundingClientRect();
      if (!r.width) return;
      const px = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      const py = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
      hovering = true;
      el.classList.add('is-tilting');
      el.style.setProperty('--ry', ((px - 0.5) * 2 * max).toFixed(2) + 'deg');
      el.style.setProperty('--rx', ((0.5 - py) * 2 * max).toFixed(2) + 'deg');
      el.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
      el.style.setProperty('--my', (py * 100).toFixed(1) + '%');
      // sync idle registry hovering flag
      idleSet.forEach(item => { if (item.el === el) item.hovering = true; });
    };
    const onLeave = () => {
      hovering = false;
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
            '<stop offset="0%" stop-color="#fff9e6" stop-opacity="0.95"/>' +
            '<stop offset="42%" stop-color="#ffd166" stop-opacity="0.45"/>' +
            '<stop offset="100%" stop-color="#ffd166" stop-opacity="0"/>' +
          '</radialGradient>' +
        '</defs>' +
        '<rect x="8" y="8" width="184" height="284" rx="14" fill="none" stroke="url(#cbGold)" stroke-width="1.6" stroke-opacity="0.72"/>' +
        '<rect x="15" y="15" width="170" height="270" rx="10" fill="none" stroke="#7df9ff" stroke-width="0.9" stroke-opacity="0.32" stroke-dasharray="4 4"/>' +
        '<circle cx="100" cy="150" r="68" fill="url(#cbCore)" opacity="0.55"/>' +
        '<circle cx="100" cy="150" r="62" fill="none" stroke="url(#cbGold)" stroke-width="1.4" stroke-opacity="0.65"/>' +
        '<circle cx="100" cy="150" r="46" fill="none" stroke="#7df9ff" stroke-width="1" stroke-opacity="0.45"/>' +
        '<polygon points="100,92 150,150 100,208 50,150" fill="none" stroke="url(#cbGold)" stroke-width="1.2" stroke-opacity="0.55"/>' +
        '<polygon points="100,104 139,150 100,196 61,150" fill="none" stroke="#ffffff" stroke-width="0.8" stroke-opacity="0.3"/>' +
        '<path d="M100 112 C104 138 112 146 138 150 C112 154 104 162 100 188 C96 162 88 154 62 150 C88 146 96 138 100 112 Z" fill="url(#cbGold)"/>' +
        '<circle cx="100" cy="48" r="10" fill="none" stroke="url(#cbGold)" stroke-width="1.1" stroke-opacity="0.65"/>' +
        '<circle cx="100" cy="252" r="10" fill="none" stroke="url(#cbGold)" stroke-width="1.1" stroke-opacity="0.65"/>' +
        '<path d="M26 32 L38 24 L30 36 Z M174 32 L162 24 L170 36 Z M26 268 L38 276 L30 264 Z M174 268 L162 276 L170 264 Z" fill="url(#cbGold)" opacity="0.72"/>' +
        '<text x="100" y="232" text-anchor="middle" fill="#ffe9a8" fill-opacity="0.78" font-size="8.5" font-weight="800" letter-spacing="3.5">SHINING BABIES</text>' +
      '</svg>' +
    '</div>';
  }

  function el(card, opt = {}) {
    const o = Object.assign({
      size: 'md', locked: false, lite: false, stars: null, level: null,
      interactive: false, idle: false, flippable: false, faceDown: false,
      style: '', tilt: null,
    }, opt);
    const root = document.createElement('div');
    root.className = 'card' +
      (o.locked ? ' is-locked' : '') +
      (o.interactive ? ' is-interactive' : '') +
      (o.faceDown ? ' is-flipped' : '');
    root.dataset.rarity = card.rarity;
    root.dataset.size = o.size;
    root.dataset.cardId = card.id;
    if (o.lite) root.dataset.fx = 'lite';
    if (o.style) root.setAttribute('style', o.style);

    const starCount = o.stars != null ? o.stars : (o.locked ? 0 : 1);
    const stars = starCount > 0 ? '★'.repeat(Math.min(5, starCount)) : '';
    const name = o.locked ? '？？？' : card.name;
    const title = o.locked ? '' : card.title;
    const lvHtml = (!o.locked && o.level != null) ? '<div class="card-lv">Lv.' + o.level + '</div>' : '';

    const frontHtml =
      '<div class="card-face card-front">' +
        '<div class="card-art"><img src="' + card.img + '" alt="' + card.name + '" draggable="false" loading="lazy"></div>' +
        '<div class="card-fx fx-prism"></div>' +
        '<div class="card-fx fx-holo"></div>' +
        '<div class="card-fx fx-shine"></div>' +
        '<div class="card-fx fx-shine s2"></div>' +
        '<div class="card-fx fx-glare"></div>' +
        '<div class="card-fx fx-sparkle"></div>' +
        '<div class="card-fx fx-vignette"></div>' +
        '<div class="card-rim"></div>' +
        '<div class="card-badge">' + card.rarity + '</div>' +
        lvHtml +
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

    if (o.interactive || o.idle) {
      attachTilt(root, Object.assign({ idle: o.idle, max: o.tilt || 13 }, {}));
    }
    return root;
  }

  return { el, attachTilt, backMarkup };
})();

/* =========================================================
   Fx — ambient background particles + gacha burst particles
   ========================================================= */
const Fx = (() => {
  const COLORS = ['255,95,162', '94,231,255', '255,209,102', '167,139,250', '255,255,255'];
  const sprites = {};

  function sprite(rgb) {
    if (sprites[rgb]) return sprites[rgb];
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(' + rgb + ',1)');
    g.addColorStop(0.3, 'rgba(' + rgb + ',.55)');
    g.addColorStop(1, 'rgba(' + rgb + ',0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    sprites[rgb] = c;
    return c;
  }

  /* ---------------- ambient background ---------------- */
  let bg = null, bctx = null, dots = [], bw = 0, bh = 0, bdpr = 1, bgStarted = false;

  function resizeBg() {
    if (!bg) return;
    const rect = bg.parentElement.getBoundingClientRect();
    bdpr = Math.min(window.devicePixelRatio || 1, 2);
    bw = Math.max(1, rect.width);
    bh = Math.max(1, rect.height);
    bg.width = Math.round(bw * bdpr);
    bg.height = Math.round(bh * bdpr);
    bctx.setTransform(bdpr, 0, 0, bdpr, 0, 0);
  }

  function newDot(init) {
    const big = Math.random() < 0.13;
    return {
      x: Math.random() * bw,
      y: init ? Math.random() * bh : bh + 24,
      r: big ? 2.6 + Math.random() * 4.2 : 0.6 + Math.random() * 1.9,
      vy: -(0.07 + Math.random() * 0.34) * (big ? 0.5 : 1),
      vx: (Math.random() - 0.5) * 0.12,
      a: big ? 0.07 + Math.random() * 0.11 : 0.22 + Math.random() * 0.5,
      tw: Math.random() * 6.283,
      tws: 0.5 + Math.random() * 1.5,
      c: COLORS[(Math.random() * COLORS.length) | 0],
    };
  }

  function bgLoop(t) {
    if (!bgStarted) return;
    bctx.clearRect(0, 0, bw, bh);
    bctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < dots.length; i++) {
      const d = dots[i];
      d.y += d.vy; d.x += d.vx;
      if (d.y < -30) { dots[i] = newDot(false); continue; }
      if (d.x < -24) d.x = bw + 24; else if (d.x > bw + 24) d.x = -24;
      const tw = 0.55 + 0.45 * Math.sin(t / 1000 * d.tws + d.tw);
      bctx.globalAlpha = d.a * tw;
      const sp = sprite(d.c);
      const s = d.r * 6;
      bctx.drawImage(sp, d.x - s / 2, d.y - s / 2, s, s);
    }
    bctx.globalAlpha = 1;
    requestAnimationFrame(bgLoop);
  }

  function initBg() {
    if (bgStarted) return;
    bg = document.getElementById('bg-canvas');
    if (!bg) return;
    bctx = bg.getContext('2d');
    resizeBg();
    for (let i = 0; i < 38; i++) dots.push(newDot(true));
    bgStarted = true;
    requestAnimationFrame(bgLoop);
    window.addEventListener('resize', resizeBg);
    if (window.ResizeObserver && bg.parentElement) {
      try { new ResizeObserver(resizeBg).observe(bg.parentElement); } catch (e) {}
    }
  }

  /* ---------------- gacha burst ---------------- */
  let gc = null, gctx = null, gp = [], graf = null, gw = 0, gh = 0;

  function resizeGs() {
    if (!gc) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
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
    const cx = gw / 2;
    const cy = gh * 0.46;
    const n = opt.count || 120;
    const power = opt.power || 1;
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = power * (1.4 + Math.random() * 9.5);
      gp.push({
        x: cx + Math.cos(ang) * 12,
        y: cy + Math.sin(ang) * 12,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 1.4,
        r: 1 + Math.random() * 3.4,
        life: 1,
        decay: 0.007 + Math.random() * 0.013,
        c: colors[(Math.random() * colors.length) | 0],
        grav: 0.03 + Math.random() * 0.055,
        star: Math.random() < 0.16,
      });
    }
    if (!graf) graf = requestAnimationFrame(gsLoop);
  }

  function gsLoop() {
    if (!gctx) { graff = null; return; }
    gctx.clearRect(0, 0, gw, gh);
    gctx.globalCompositeOperation = 'lighter';
    for (let i = gp.length - 1; i >= 0; i--) {
      const p = gp[i];
      p.x += p.vx; p.y += p.vy;
      p.vy += p.grav;
      p.vx *= 0.991; p.vy *= 0.991;
      p.life -= p.decay;
      if (p.life <= 0 || p.x < -60 || p.x > gw + 60 || p.y > gh + 80) { gp.splice(i, 1); continue; }
      const a = Math.max(0, Math.min(1, p.life));
      const s = p.r * 8 * (0.55 + p.life * 0.65);
      gctx.globalAlpha = a;
      if (p.star) {
        gctx.fillStyle = 'rgba(' + p.c + ',0.95)';
        gctx.save();
        gctx.translate(p.x, p.y);
        gctx.rotate((1 - p.life) * 3);
        const L = s * 1.5;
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
