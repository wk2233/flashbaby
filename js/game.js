/* =========================================================
   闪光宝贝 · SHINING BABIES — game.js
   State, economy, 50-pull pity gacha, seamless jelly-deal & burst reveal,
   touch swipe showcase, dupe star-up & SR/SSR awakening, UI rendering.
   ========================================================= */

/* ---------------- 1. utils ---------------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const pad2 = (n) => String(n).padStart(2, '0');

function todayStr(d = new Date()) {
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
}
function yesterdayStr() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return todayStr(d);
}
function fmtNum(n) { return Number(n || 0).toLocaleString('en-US'); }
function fmtLeft(ms) {
  if (ms <= 0) return '已结束';
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (d > 0) return d + '天 ' + pad2(h) + ':' + pad2(m) + ':' + pad2(sec);
  return pad2(h) + ':' + pad2(m) + ':' + pad2(sec);
}

/* ---------------- 2. state ---------------- */
const SAVE_KEY = 'flashbaby_save_v1';
let state = null;
let hadSave = false;

function defaultState() {
  return {
    v: 3,
    createdAt: Date.now(),
    gems: 1200,
    tickets: 5,
    starlight: 120,
    owned: {},
    shards: {},
    mainDeck: [],
    pity: { ssr: 0 },
    totalPulls: 0,
    history: [],
    daily: null,
    signin: { last: '', day: 0 },
    achievements: {},
    seriesClaimed: {},
    newbieTenPullUsed: false,
    firstBuyUsed: false,
    newbiePackBought: false,
    limitedPackBought: false,
    monthly: { expireAt: 0, lastClaim: '' },
    limitedEndsAt: 0,
    settings: { sound: true, bgm: true },
    totalSpent: 0,
    battle: (typeof defaultBattleSave === 'function' ? defaultBattleSave() : { cleared: {}, claimed: {}, current: null, wins: 0, losses: 0, history: [] }),
  };
}

function migrateState(s) {
  if (!s.pity || typeof s.pity.ssr !== 'number') s.pity = { ssr: 0 };
  if (!Array.isArray(s.mainDeck)) s.mainDeck = [];
  if (!s.settings) s.settings = { sound: true, bgm: true };
  if (typeof s.settings.bgm !== 'boolean') s.settings.bgm = true;
  if (s.owned) {
    for (const id in s.owned) {
      const o = s.owned[id];
      if (o && typeof o === 'object') {
        if (!o.level || o.level < 1) o.level = 1;
        if (!o.star || o.star < 1) o.star = 1;
        if (typeof o.awake !== 'number') o.awake = 0;
        if (typeof o.dupes !== 'number') {
          const legacyShards = (s.shards && s.shards[id]) ? s.shards[id] : 0;
          const extraFromCount = Math.max(0, (o.count || 1) - 1);
          o.dupes = Math.max(legacyShards, extraFromCount);
        }
      }
    }
  }
  if (Array.isArray(s.history)) {
    s.history.forEach((h) => {
      if (h.rarity === 'N') h.rarity = 'R';
      else if (h.rarity === 'UR') h.rarity = 'SSR';
      else if (CARD_MAP[h.id]) h.rarity = CARD_MAP[h.id].rarity;
    });
  }
  if (s.achievements && s.achievements.firstUR) s.achievements.firstSSR = true;
  s.mainDeck = s.mainDeck.filter((id) => s.owned && s.owned[id] && CARD_MAP[id]).slice(0, (typeof BATTLE !== 'undefined' ? BATTLE.maxTeamSize : 5));
  return s;
}

function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || typeof s !== 'object') return null;
    return migrateState(Object.assign(defaultState(), s));
  } catch (e) { return null; }
}

function save() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); } catch (e) {}
}

function ensureDaily() {
  const t = todayStr();
  if (!state.daily || state.daily.date !== t) {
    state.daily = { date: t, tasks: { login: 1 }, claimed: {}, chest: false, adGems: 0, adPull: 0 };
    save();
  }
}

function bumpTask(id, n = 1) {
  if (!state.daily) ensureDaily();
  const task = DAILY_TASKS.find((t) => t.id === id);
  if (!task) return;
  const target = task.target || 1;
  const cur = state.daily.tasks[id] || 0;
  if (cur >= target) return;
  state.daily.tasks[id] = Math.min(target, cur + n);
}

/* ---------------- 3. derived ---------------- */
function cardPower(card, star, level = 1, awake = 0) {
  const sIdx = Math.max(0, Math.min(4, (star || 1) - 1));
  const lvMul = typeof levelMultiplier === 'function' ? levelMultiplier(level || 1) : 1;
  const awMul = typeof awakeMultiplier === 'function' ? awakeMultiplier(awake || 0) : 1;
  return Math.round(card.charm * STAR_MUL[sIdx] * lvMul * awMul);
}
function seriesCards(sid) { return CARDS.filter((c) => c.series === sid); }
function seriesOwned(sid) { return seriesCards(sid).filter((c) => state.owned[c.id]).length; }
function seriesComplete(sid) { return seriesOwned(sid) === seriesCards(sid).length; }
function ownedCount() { return Object.keys(state.owned).length; }

function totalDupes() {
  let sum = 0;
  for (const id in state.owned) {
    sum += (state.owned[id].dupes || 0);
  }
  return sum;
}

function totalPower() {
  let p = 0;
  for (const id in state.owned) {
    const c = CARD_MAP[id];
    const o = state.owned[id];
    if (c && o) p += cardPower(c, o.star, o.level || 1, o.awake || 0);
  }
  for (const sid in SERIES) {
    if (seriesComplete(sid)) p += 100;
  }
  return p;
}

function currentTitle() {
  const p = totalPower();
  let cur = TITLES[0], next = null;
  for (const t of TITLES) {
    if (p >= t.min) cur = t;
    else { next = t; break; }
  }
  return { cur, next, power: p };
}

function signinState() {
  const today = todayStr();
  const y = yesterdayStr();
  const last = state.signin.last;
  if (last === today) return { todayDay: state.signin.day, claimedUpTo: state.signin.day, can: false };
  if (last === y) {
    const d = (state.signin.day % 7) + 1;
    return { todayDay: d, claimedUpTo: d - 1, can: true };
  }
  return { todayDay: 1, claimedUpTo: 0, can: true };
}

function activityPoints() {
  let pts = 0;
  for (const t of DAILY_TASKS) {
    const target = t.target || 1;
    if (((state.daily && state.daily.tasks[t.id]) || 0) >= target) pts += t.points;
  }
  return pts;
}

function achProgress(a) {
  let cur = 0;
  switch (a.metric) {
    case 'owned': cur = ownedCount(); break;
    case 'ssr':
    case 'ur':
      cur = Object.keys(state.owned).filter((id) => CARD_MAP[id] && CARD_MAP[id].rarity === 'SSR').length;
      break;
    case 'maxstar': cur = Math.max(0, ...Object.values(state.owned).map((o) => o.star)); break;
    case 'power': cur = totalPower(); break;
    case 'pulls': cur = state.totalPulls; break;
    case 'fivestar': cur = Object.values(state.owned).filter((o) => o.star >= 5).length; break;
  }
  return [Math.min(cur, a.target), a.target];
}

function hasClaimable() {
  if (signinState().can) return true;
  if (state.daily) {
    if (activityPoints() >= 100 && !state.daily.chest) return true;
    for (const t of DAILY_TASKS) {
      const target = t.target || 1;
      if ((state.daily.tasks[t.id] || 0) >= target && !state.daily.claimed[t.id]) return true;
    }
  }
  for (const a of ACHIEVEMENTS) {
    if (!state.achievements[a.id]) {
      const pr = achProgress(a);
      if (pr[0] >= pr[1]) return true;
    }
  }
  return false;
}

/* ---------------- 4. rewards ---------------- */
function rewardText(r) {
  const parts = [];
  if (r.gems) parts.push('钻石 ×' + r.gems);
  if (r.tickets) parts.push('星券 ×' + r.tickets);
  if (r.starlight) parts.push('星辉 ×' + r.starlight);
  if (r.sr) parts.push('随机 SR ×' + r.sr);
  return parts.join(' · ');
}

function addCard(id) {
  const card = CARD_MAP[id];
  const r = RARITY[card.rarity];
  const res = { card, isNew: false, dupe: 0, starlight: r.dust };
  if (state.owned[id]) {
    state.owned[id].count = (state.owned[id].count || 1) + 1;
    state.owned[id].dupes = (state.owned[id].dupes || 0) + 1;
    state.shards[id] = state.owned[id].dupes;
    res.dupe = 1;
  } else {
    state.owned[id] = { star: 1, level: 1, count: 1, dupes: 0, awake: 0 };
    if (Array.isArray(state.mainDeck) && state.mainDeck.length < BATTLE.maxTeamSize) {
      state.mainDeck.push(id);
    }
    res.isNew = true;
  }
  state.starlight += r.dust;
  return res;
}

function grantRandomSR() {
  const list = CARDS.filter((c) => c.rarity === 'SR');
  const unowned = list.filter((c) => !state.owned[c.id]);
  const src = unowned.length ? unowned : list;
  const pick = src[Math.floor(Math.random() * src.length)];
  return addCard(pick.id);
}

function grantReward(r) {
  const parts = [];
  if (r.gems) { state.gems += r.gems; parts.push('钻石 +' + r.gems); }
  if (r.tickets) { state.tickets += r.tickets; parts.push('星券 +' + r.tickets); }
  if (r.starlight) { state.starlight += r.starlight; parts.push('星辉 +' + r.starlight); }
  if (r.sr) {
    const got = grantRandomSR();
    parts.push(got.isNew ? '获得 SR「' + got.card.name + '」' : 'SR「' + got.card.name + '」重复卡 +1');
  }
  return parts;
}

/* ---------------- 5. toast & res bar ---------------- */
function toast(msg, type = 'info', icon = 'star4') {
  const root = document.getElementById('toast-root');
  if (!root) return;
  while (root.children.length >= 3) root.firstChild.remove();
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  el.innerHTML = '<svg><use href="#i-' + icon + '"/></svg><span>' + msg + '</span>';
  root.appendChild(el);
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 300);
  }, 2000);
}

const lastRes = { gems: null, tickets: null, starlight: null };
function updateResBar() {
  const set = (id, key, val) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = fmtNum(val);
    if (lastRes[key] !== null && lastRes[key] !== val) {
      const pill = el.closest('.res-pill');
      if (pill) {
        pill.classList.remove('bump');
        void pill.offsetWidth;
        pill.classList.add('bump');
      }
    }
    lastRes[key] = val;
  };
  set('res-gems', 'gems', state.gems);
  set('res-tickets', 'tickets', state.tickets);
  set('res-starlight', 'starlight', state.starlight);
}

function updateDots() {
  const d1 = document.getElementById('dot-signin');
  if (d1) d1.classList.toggle('show', signinState().can);
  const d2 = document.getElementById('dot-freepull');
  if (d2) d2.classList.toggle('show', (FREE_WELFARE.adPull.daily - (state.daily ? state.daily.adPull : 0)) > 0);
  const d3 = document.getElementById('tab-dot-task');
  if (d3) d3.classList.toggle('show', hasClaimable());
  const d4 = document.getElementById('tab-dot-battle');
  if (d4) d4.classList.toggle('show', !!(typeof Battle !== 'undefined' && Battle.hasPendingReward && Battle.hasPendingReward()));
}

function updateTopAudioBtn() {
  const btn = document.getElementById('btn-bgm-toggle');
  if (!btn) return;
  const on = state.settings.bgm !== false && state.settings.sound !== false;
  btn.classList.toggle('is-muted', !on);
  btn.innerHTML = '<svg><use href="#' + (on ? 'i-music' : 'i-music-off') + '"/></svg>';
}

/* ---------------- 6. navigation ---------------- */
let currentPage = 'home';
let currentPool = 'standard';

function renderPage(page) {
  switch (page) {
    case 'home': renderHome(); break;
    case 'gacha': renderGacha(); break;
    case 'book': renderBook(); break;
    case 'task': renderTask(); break;
    case 'shop': renderShop(); break;
    case 'battle': if (typeof Battle !== 'undefined') Battle.render(); break;
  }
}

function refreshAll() {
  updateResBar();
  updateDots();
  updateTopAudioBtn();
  renderPage(currentPage);
  updateTimers();
}

function go(page, opts = {}) {
  if (currentPage === 'battle' && page !== 'battle' && typeof Battle !== 'undefined' && Battle.abort) {
    Battle.abort();
  }
  currentPage = page;
  $$('.page').forEach((p) => p.classList.toggle('active', p.id === 'page-' + page));
  $$('.tab').forEach((t) => t.classList.toggle('active', t.dataset.page === page));
  const appEl = document.getElementById('app');
  if (appEl && page !== 'battle') appEl.classList.remove('in-battle-mode');
  const pages = document.getElementById('pages');
  if (pages) pages.scrollTop = 0;
  renderPage(page);
  if (!opts.silent) SFX.tab();
}

/* ---------------- 7. HOME (Touch Swipe Showcase + One-Screen Fit) ---------------- */
const SHOWCASE_IDS = ['ur_guanghui', 'beauty_feitian', 'male_xinghang', 'pet_qinglin', 'boss_ronghe'];
let scIndex = 0;
let scTimer = null;

function buildShowcase() {
  const stage = document.getElementById('showcase-stage');
  const dotsEl = document.getElementById('showcase-dots');
  if (!stage) return;
  stage.innerHTML = '';
  if (dotsEl) dotsEl.innerHTML = '';

  SHOWCASE_IDS.forEach((id, i) => {
    const item = document.createElement('div');
    item.className = 'sc-item';
    item.dataset.idx = i;
    const card = CardView.el(CARD_MAP[id], {
      size: 'md', stars: 5, level: 50, interactive: true, idle: true, eager: true,
    });
    item.appendChild(card);
    item.addEventListener('click', () => {
      if (scDragged) return;
      if (i === scIndex) {
        openDetail(id, { preview: true });
      } else {
        scIndex = i;
        SFX.swipe();
        updateShowcase();
        restartShowcaseTimer();
      }
    });
    stage.appendChild(item);

    if (dotsEl) {
      const dot = document.createElement('i');
      dot.dataset.idx = i;
      dot.addEventListener('click', () => {
        scIndex = i;
        SFX.swipe();
        updateShowcase();
        restartShowcaseTimer();
      });
      dotsEl.appendChild(dot);
    }
  });
  bindShowcaseSwipe();
  updateShowcase();
}

function showcaseOffset(i, cur, len) {
  let off = i - cur;
  const half = Math.floor(len / 2);
  if (off > half) off -= len;
  if (off < -half) off += len;
  return off;
}

function updateShowcase(dragPx = 0) {
  const len = SHOWCASE_IDS.length;
  const dragRatio = Math.max(-1, Math.min(1, dragPx / 160));
  const items = $$('#showcase-stage .sc-item');

  items.forEach((item, i) => {
    const off = showcaseOffset(i, scIndex, len) + dragRatio;
    const abs = Math.abs(off);
    const isCenter = Math.abs(off) < 0.35;
    item.classList.toggle('is-center', isCenter);
    item.classList.toggle('is-dragging', dragPx !== 0);

    if (abs > 1.65) {
      item.style.opacity = '0';
      item.style.pointerEvents = 'none';
      item.style.zIndex = '1';
      item.style.transform = 'translate(-50%,-50%) translateX(' + (off * 80).toFixed(1) + '%) scale(0.56)';
      return;
    }

    item.style.pointerEvents = 'auto';
    const tx = off * 72;
    const rotY = -off * 24;
    const sc = Math.max(0.68, 1 - abs * 0.26);
    const op = Math.max(0.28, 1 - abs * 0.45);
    item.style.transform = 'translate(-50%,-50%) translateX(' + tx.toFixed(1) + '%) rotateY(' + rotY.toFixed(1) + 'deg) scale(' + sc.toFixed(3) + ')';
    item.style.opacity = op.toFixed(2);
    item.style.zIndex = abs < 0.4 ? '4' : (abs < 1.1 ? '3' : '2');
    item.style.filter = abs < 0.25 ? 'none' : 'brightness(' + Math.max(0.55, 1 - abs * 0.35).toFixed(2) + ')';
  });

  $$('#showcase-dots i').forEach((d, i) => {
    d.classList.toggle('on', i === scIndex);
  });
}

let scSwipeBound = false;
let scDragged = false;
function bindShowcaseSwipe() {
  if (scSwipeBound) return;
  const host = document.getElementById('home-showcase');
  if (!host) return;
  scSwipeBound = true;

  let startX = 0, startY = 0, startT = 0, dx = 0, mode = null; // 'h' | 'v' | null

  const onStart = (x, y) => {
    startX = x; startY = y; startT = performance.now();
    dx = 0; mode = null; scDragged = false;
    if (scTimer) { clearInterval(scTimer); scTimer = null; }
  };

  const onMove = (x, y, ev) => {
    if (startT === 0) return;
    const diffX = x - startX;
    const diffY = y - startY;
    if (!mode) {
      if (Math.abs(diffX) > 7 || Math.abs(diffY) > 7) {
        mode = Math.abs(diffX) >= Math.abs(diffY) ? 'h' : 'v';
      }
    }
    if (mode === 'h') {
      if (ev && ev.cancelable) ev.preventDefault();
      dx = diffX;
      if (Math.abs(dx) > 10) scDragged = true;
      updateShowcase(dx);
    }
  };

  const onEnd = () => {
    if (startT === 0) return;
    const elapsed = Math.max(1, performance.now() - startT);
    const vel = Math.abs(dx) / elapsed;
    if (mode === 'h' && (Math.abs(dx) > 36 || (vel > 0.35 && Math.abs(dx) > 16))) {
      const len = SHOWCASE_IDS.length;
      if (dx < 0) scIndex = (scIndex + 1) % len;
      else scIndex = (scIndex + len - 1) % len;
      SFX.swipe();
    }
    startT = 0; dx = 0; mode = null;
    updateShowcase(0);
    restartShowcaseTimer();
    setTimeout(() => { scDragged = false; }, 60);
  };

  host.addEventListener('touchstart', (e) => {
    if (e.touches.length === 1) onStart(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });
  host.addEventListener('touchmove', (e) => {
    if (e.touches.length === 1) onMove(e.touches[0].clientX, e.touches[0].clientY, e);
  }, { passive: false });
  host.addEventListener('touchend', onEnd, { passive: true });
  host.addEventListener('touchcancel', onEnd, { passive: true });

  // Desktop mouse drag support
  let mouseDown = false;
  host.addEventListener('mousedown', (e) => {
    if (e.button !== 0 || e.target.closest('.showcase-nav, .showcase-dots')) return;
    mouseDown = true;
    onStart(e.clientX, e.clientY);
  });
  window.addEventListener('mousemove', (e) => { if (mouseDown) onMove(e.clientX, e.clientY, e); });
  window.addEventListener('mouseup', () => { if (mouseDown) { mouseDown = false; onEnd(); } });
}

function restartShowcaseTimer() {
  if (scTimer) clearInterval(scTimer);
  scTimer = setInterval(() => {
    if (currentPage !== 'home') return;
    if (document.hidden) return;
    scIndex = (scIndex + 1) % SHOWCASE_IDS.length;
    updateShowcase();
  }, 5200);
}

function renderHome() {
  const t = currentTitle();
  const elTitle = document.getElementById('home-title');
  if (elTitle) elTitle.textContent = t.cur.name;
  const elPower = document.getElementById('home-power');
  if (elPower) elPower.textContent = fmtNum(t.power);
  const bar = document.getElementById('home-power-bar');
  const nextTxt = document.getElementById('home-power-next');
  if (bar && nextTxt) {
    if (t.next) {
      const span = t.next.min - t.cur.min;
      const pct = Math.max(0, Math.min(100, ((t.power - t.cur.min) / span) * 100));
      bar.style.width = pct + '%';
      nextTxt.textContent = '距「' + t.next.name + '」还差 ' + fmtNum(t.next.min - t.power);
    } else {
      bar.style.width = '100%';
      nextTxt.textContent = '已达最高称号 · 万华之主';
    }
  }
  const st = signinState();
  const qs = document.getElementById('quick-signin-sub');
  if (qs) qs.textContent = st.can ? '第' + st.todayDay + '天可领' : '今日已签';
  const remPull = FREE_WELFARE.adPull.daily - state.daily.adPull;
  const qf = document.getElementById('quick-freepull-sub');
  if (qf) qf.textContent = remPull > 0 ? '剩余 ' + remPull + ' 次' : '今日已领';
  const ql = document.getElementById('quick-limited-sub');
  if (ql) ql.textContent = Date.now() < state.limitedEndsAt ? '极光 UP 中' : '已结束';
}

function buildNotice() {
  const track = document.getElementById('notice-track');
  if (!track) return;
  const text = NOTICES.map((n) => '<span>' + n + '</span>').join('');
  track.innerHTML = text + text;
}

/* ---------------- 8. GACHA (50-Pull Pity + Realistic R/SR/SSR Rates) ---------------- */
function isNewbieFree() { return !state.newbieTenPullUsed; }

function pickRarity() {
  const p = state.pity;
  if (p.ssr >= PITY.ssr - 1) return 'SSR';
  let ssr = RARITY.SSR.rate / 100; // 2%
  if (p.ssr >= PITY.ssrSoftStart) {
    const k = (p.ssr - PITY.ssrSoftStart + 1) / (PITY.ssr - PITY.ssrSoftStart);
    ssr = ssr + (1 - ssr) * Math.pow(k, 1.8);
  }
  const r = Math.random();
  if (r < ssr) return 'SSR';
  if (r < ssr + RARITY.SR.rate / 100) return 'SR';
  return 'R';
}

function pickCard(rarity, poolId) {
  const list = CARDS.filter((c) => c.rarity === rarity);
  const pool = POOLS[poolId];
  if (rarity === 'SSR' && pool && pool.up) {
    if (Math.random() < 0.5) return CARD_MAP[pool.up];
    const others = list.filter((c) => c.id !== pool.up);
    return others[Math.floor(Math.random() * others.length)];
  }
  return list[Math.floor(Math.random() * list.length)];
}

function rollPlan(poolId) {
  const rarity = pickRarity();
  const card = pickCard(rarity, poolId);
  state.pity.ssr++;
  if (rarity === 'SSR') state.pity.ssr = 0;
  state.totalPulls++;
  return { card, rarity, pool: poolId };
}

function applyPlan(plan) {
  const res = addCard(plan.card.id);
  res.rarity = plan.rarity;
  res.pool = plan.pool;
  state.history.unshift({ id: plan.card.id, rarity: plan.rarity, isNew: res.isNew, pool: plan.pool, t: Date.now() });
  if (state.history.length > 40) state.history.length = 40;
  return res;
}

function canAffordSingle() { return state.tickets >= 1 || state.gems >= PULL_COST.single; }
function canAffordTen() {
  return isNewbieFree() || state.tickets >= PULL_COST.tenTickets || state.gems >= PULL_COST.ten;
}

function doPull(kind) {
  if (currentPool === 'limited' && Date.now() > state.limitedEndsAt) {
    currentPool = 'standard';
    toast('限定卡池已结束，已切换至星辉常驻', 'warn', 'spark');
    renderGacha();
    return;
  }
  if (kind === 'single') {
    if (!canAffordSingle()) { needCurrency('单抽需要 1 张星券或 60 钻石'); return; }
    if (state.tickets >= 1) state.tickets--; else state.gems -= PULL_COST.single;
  } else {
    if (!canAffordTen()) { needCurrency('十连需要 540 钻石或 10 张星券'); return; }
    if (isNewbieFree()) state.newbieTenPullUsed = true;
    else if (state.tickets >= PULL_COST.tenTickets) state.tickets -= PULL_COST.tenTickets;
    else state.gems -= PULL_COST.ten;
  }

  let results;
  if (kind === 'single') {
    results = [applyPlan(rollPlan(currentPool))];
  } else {
    const plans = [];
    for (let i = 0; i < 10; i++) plans.push(rollPlan(currentPool));

    // 十连保底至少 1 张 SR 或以上（不强行赠送 SSR，严格执行 50 抽 SSR 保底）
    const hasHigh = plans.some((p) => p.rarity === 'SR' || p.rarity === 'SSR');
    if (!hasHigh) {
      const k = Math.floor(Math.random() * plans.length);
      plans[k] = { card: pickCard('SR', currentPool), rarity: 'SR', pool: currentPool };
    }
    results = plans.map(applyPlan);
  }
  bumpTask('pull', 1);
  save();
  updateResBar();
  updateDots();
  playGacha(kind, results, currentPool);
}

function needCurrency(msg) {
  SFX.error();
  toast(msg, 'warn', 'diamond');
  openModal(
    '<div class="modal-title">余额不足</div>' +
    '<div class="modal-sub">' + msg + '</div>' +
    '<div class="modal-body" style="text-align:center">前往商城充值，或观看免费激励视频领取钻石与免费单抽。</div>' +
    '<div class="modal-actions"><button class="btn btn-ghost" data-action="close-modal">再想想</button>' +
    '<button class="btn btn-primary" data-action="go-shop-from-modal">去商城</button></div>'
  );
}

function renderGacha() {
  const pool = POOLS[currentPool];
  const sw = document.getElementById('pool-switch');
  if (sw) {
    sw.dataset.active = currentPool;
    $$('.pool-tab', sw).forEach((b) => b.classList.toggle('active', b.dataset.pool === currentPool));
  }

  const banner = document.getElementById('pool-banner');
  if (banner) {
    banner.classList.toggle('limited', currentPool === 'limited');
    banner.style.setProperty('--pb-glow', pool.glow);
    banner.style.setProperty('--pb-accent', pool.accent);
    const upCard = pool.up ? CARD_MAP[pool.up] : CARD_MAP['ssr_boy_xuanyang'];
    banner.innerHTML =
      '<div class="pb-inner">' +
        '<div class="pb-text">' +
          '<div class="pb-kicker">' + pool.en + '</div>' +
          '<div class="pb-name">' + pool.name + '</div>' +
          '<div class="pb-up">' + (pool.up ? 'UP <b>' + upCard.name + ' · 攻击SSR</b>' : '全 ' + CARDS.length + ' 卡 · <b>少女/男角/宠物/妖怪/Boss</b>') + '</div>' +
          '<p class="pb-desc">' + pool.desc + '</p>' +
          '<div class="pb-timer"><i></i><span class="js-limited-timer">' + (currentPool === 'limited' ? '剩余 ' + fmtLeft(state.limitedEndsAt - Date.now()) : '常驻开放 · 50抽必出SSR') + '</span></div>' +
        '</div>' +
        '<div class="pb-card"></div>' +
      '</div>';
    const pbCard = banner.querySelector('.pb-card');
    if (pbCard) {
      pbCard.appendChild(CardView.el(upCard, { size: 'md', stars: 5, level: 50, lite: true, eager: true, style: '--cw:122px;--fs:11px' }));
    }
  }

  const p = state.pity;
  const pity = document.getElementById('pity-panel');
  if (pity) {
    pity.innerHTML =
      '<div class="pity-row">' +
        '<div class="pity-label"><span class="pity-tag ssr">SSR</span>50抽保底</div>' +
        '<div class="pity-bar ssr"><i style="width:' + Math.min(100, (p.ssr / PITY.ssr) * 100) + '%"></i></div>' +
        '<div class="pity-val">还差 <b>' + Math.max(0, PITY.ssr - p.ssr) + '</b> 抽</div>' +
      '</div>';
  }

  const c1 = document.getElementById('cost1');
  if (c1) c1.innerHTML = state.tickets >= 1 ? '<svg><use href="#i-ticket"/></svg>1' : '<svg><use href="#i-diamond"/></svg>' + PULL_COST.single;
  const c10 = document.getElementById('cost10');
  const tag = document.getElementById('ten-tag');
  if (c10 && tag) {
    if (isNewbieFree()) { c10.innerHTML = '<span class="free">首次免费</span>'; tag.textContent = '新手'; }
    else if (state.tickets >= PULL_COST.tenTickets) { c10.innerHTML = '<svg><use href="#i-ticket"/></svg>10'; tag.textContent = '九折'; }
    else { c10.innerHTML = '<svg><use href="#i-diamond"/></svg>' + PULL_COST.ten; tag.textContent = '九折'; }
  }

  const strip = document.getElementById('pool-cards');
  if (strip) {
    strip.innerHTML = '';
    let list = CARDS.slice().sort((a, b) => RARITY[b.rarity].order - RARITY[a.rarity].order);
    if (pool.up) {
      const up = CARD_MAP[pool.up];
      list = [up].concat(list.filter((c) => c.id !== pool.up));
    }
    list.forEach((card) => {
      const own = state.owned[card.id];
      const item = document.createElement('div');
      item.className = 'pc-item';
      item.dataset.action = 'open-detail';
      item.dataset.card = card.id;
      item.appendChild(CardView.el(card, {
        size: 'sm', lite: true, stars: own ? own.star : 0, level: own ? own.level : null, awake: own ? own.awake : 0,
        style: '--cw:84px;--fs:9.5px',
      }));
      strip.appendChild(item);
    });
  }
}

/* ---------------- 9. SEAMLESS GACHA STAGE (Fly-in Jelly -> Specific Burst Flip -> Stay In Place) ---------------- */
let stageTimers = [];
let gachaToken = 0;
let stageState = { active: false, phase: 'idle', kind: null, results: null, nodes: [], onSpotlightTap: null };

let stageDelayWaiters = [];

function clearStageTimers() {
  stageTimers.forEach((t) => clearTimeout(t));
  stageTimers = [];
  const pending = stageDelayWaiters;
  stageDelayWaiters = [];
  pending.forEach((w) => {
    if (!w.done) {
      w.done = true;
      w.resolve(false);
    }
  });
}

function stageDelay(ms, token) {
  return new Promise((resolve) => {
    const waiter = { done: false, resolve };
    const t = setTimeout(() => {
      if (waiter.done) return;
      waiter.done = true;
      resolve(gachaToken === token && stageState.active);
    }, ms);
    waiter.t = t;
    stageTimers.push(t);
    stageDelayWaiters.push(waiter);
  });
}

function setGachaHint(text) {
  const hint = document.getElementById('gs-hint');
  if (hint) hint.textContent = text;
}

function buildMeteorStars() {
  const host = document.getElementById('gs-flight-stars');
  if (!host) return;
  host.innerHTML = '';
  for (let i = 0; i < 42; i++) {
    const star = document.createElement('i');
    const angle = Math.random() * Math.PI * 2;
    const dist = 18 + Math.random() * 90;
    star.style.setProperty('--sx', Math.cos(angle) * dist + 'px');
    star.style.setProperty('--sy', Math.sin(angle) * dist + 'px');
    star.style.animationDelay = (-Math.random() * 1.5) + 's';
    star.style.animationDuration = (0.85 + Math.random() * 0.9) + 's';
    host.appendChild(star);
  }
}

function showMeteorFlight() {
  const flight = document.getElementById('gs-flight');
  const content = document.getElementById('gs-content');
  buildMeteorStars();
  if (flight) flight.hidden = false;
  if (content) content.classList.add('is-meteor');
}

function hideMeteorFlight() {
  const flight = document.getElementById('gs-flight');
  const content = document.getElementById('gs-content');
  if (flight) flight.hidden = true;
  if (content) content.classList.remove('is-meteor');
}

function hideSpotlight() {
  const spot = document.getElementById('gs-spotlight');
  const host = document.getElementById('gs-spot-card');
  if (spot) spot.hidden = true;
  if (host) host.innerHTML = '';
  stageState.onSpotlightTap = null;
}

function showSpotlight(node, token) {
  return new Promise((resolve) => {
    if (gachaToken !== token) { resolve(false); return; }
    const spot = document.getElementById('gs-spotlight');
    const host = document.getElementById('gs-spot-card');
    const rarityEl = document.getElementById('gs-spot-rarity');
    const nameEl = document.getElementById('gs-spot-name');
    const stage = document.getElementById('gacha-stage');
    const res = node.res;
    const own = state.owned[res.card.id];
    if (host) {
      host.innerHTML = '';
      host.appendChild(CardView.el(res.card, {
        size: 'lg', idle: true, eager: true,
        stars: own ? own.star : 1,
        level: own ? own.level : 1,
        awake: own ? own.awake : 0,
        style: '--cw:min(250px, 68vw);--fs:16px',
      }));
    }
    if (rarityEl) rarityEl.textContent = res.rarity + ' · ' + (RARITY[res.rarity] ? RARITY[res.rarity].name : '');
    if (nameEl) nameEl.textContent = res.card.name + ' · ' + res.card.title;
    if (spot) {
      spot.hidden = false;
      spot.dataset.rarity = res.rarity;
    }
    if (stage) {
      stage.dataset.phase = 'spotlight';
      stage.dataset.rarity = res.rarity;
    }
    stageState.phase = 'spotlight';
    setGachaHint('轻触屏幕，继续翻开');
    stageState.onSpotlightTap = () => {
      stageState.onSpotlightTap = null;
      hideSpotlight();
      if (stage && gachaToken === token) {
        stage.dataset.phase = 'flipping';
        stageState.phase = 'flipping';
        setGachaHint('一张张翻开');
      }
      resolve(gachaToken === token && stageState.active);
    };
  });
}

function rarityColors(r) {
  switch (r) {
    case 'SSR': return ['255,209,102', '255,110,199', '94,231,255', '255,255,255'];
    case 'SR':  return ['255,209,102', '245,158,11', '255,244,194', '255,255,255'];
    default:    return ['216,226,240', '255,255,255'];
  }
}

function topRarity(results) {
  return results.reduce((a, b) => (RARITY[a.rarity].order >= RARITY[b.rarity].order ? a : b)).rarity;
}

function revealOneCard(node, isTen) {
  if (!node || node.revealed) return;
  node.revealed = true;
  const r = node.res.rarity;
  const el = node.el;
  el.dataset.rarity = r;
  el.classList.remove('is-ordinary');
  const cell = node.cell;
  if (cell) cell.dataset.rarity = r;

  // Center coordinates of this exact card for localized SR/SSR gold burst
  const rect = el.getBoundingClientRect();
  const cx = rect.width ? (rect.left + rect.width / 2) : window.innerWidth / 2;
  const cy = rect.height ? (rect.top + rect.height / 2) : window.innerHeight * 0.45;

  el.classList.add('is-flipping');
  requestAnimationFrame(() => el.classList.remove('is-flipped'));

  if (r === 'SSR') {
    el.classList.add('is-burst-ssr');
    const stage = document.getElementById('gacha-stage');
    if (stage) {
      stage.dataset.phase = 'explode';
      const flash = stage.querySelector('.gs-flash');
      if (flash) {
        flash.classList.remove('is-go');
        void flash.offsetWidth;
        flash.classList.add('is-go');
      }
    }
    SFX.ssrBurst();
    Fx.burst(rarityColors('SSR'), { x: cx, y: cy, count: isTen ? 115 : 150, power: 1.32 });
  } else if (r === 'SR') {
    el.classList.add('is-burst-sr');
    SFX.srBurst();
    Fx.burst(rarityColors('SR'), { x: cx, y: cy, count: isTen ? 58 : 85, power: 0.92 });
  } else {
    el.classList.add('is-burst-r');
    SFX.flip();
    Fx.burst(rarityColors('R'), { x: cx, y: cy, count: isTen ? 12 : 24, power: 0.5 });
  }

  cell.classList.add('is-revealed');
}

function playGacha(kind, results, poolId) {
  const stage = document.getElementById('gacha-stage');
  const content = document.getElementById('gs-content');
  const hint = document.getElementById('gs-hint');
  if (!stage || !content) return;

  const top = topRarity(results);
  clearStageTimers();
  Fx.clearBurst();
  content.innerHTML = '';

  stage.dataset.rarity = 'R';
  stage.dataset.phase = 'meteor';
  stage.classList.add('active');
  stage.setAttribute('aria-hidden', 'false');
  if (hint) hint.textContent = '跟随流星';

  const cardNodes = [];
  let footEl = null;

  if (kind === 'single') {
    const res = results[0];
    const own = state.owned[res.card.id];
    const r = RARITY[res.rarity];
    const wrap = document.createElement('div');
    wrap.className = 'res-single';

    const cell = document.createElement('div');
    cell.className = 'res-single-cell is-wait';
    const cardEl = CardView.el(res.card, {
      size: 'lg', interactive: true, idle: false, flippable: true, faceDown: true, eager: true,
      stars: own ? own.star : 1,
      level: own ? own.level : 1,
      awake: own ? own.awake : 0,
      style: '--cw:232px;--fs:16px',
    });
    cell.appendChild(cardEl);

    const tag = document.createElement('div');
    tag.className = 'res-tag' + (res.isNew ? ' new' : '');
    tag.textContent = res.isNew
      ? 'NEW · ' + r.name + '「' + res.card.name + '」'
      : '重复获得 · ' + res.card.name + ' 重复卡 +1 · 星辉 +' + r.dust;
    cell.appendChild(tag);

    wrap.appendChild(cell);

    footEl = document.createElement('div');
    footEl.className = 'res-foot is-hidden';
    footEl.innerHTML =
      '<div class="res-sum">稀有度 <b>' + res.rarity + '</b> · 星辉 <b>+' + r.dust + '</b></div>' +
      '<button class="btn-res" data-action="close-stage">收下</button>';
    wrap.appendChild(footEl);
    content.appendChild(wrap);

    cardEl.dataset.rarity = 'R';
    cardEl.classList.add('is-ordinary');
    cardNodes.push({ el: cardEl, res, cell, revealed: false });
  } else {
    const box = document.createElement('div');
    box.className = 'res-box';
    const grid = document.createElement('div');
    grid.className = 'res-ten';

    results.forEach((res, i) => {
      const own = state.owned[res.card.id];
      const cell = document.createElement('div');
      cell.className = 'res-cell is-wait';
      cell.dataset.rarity = 'R';
      cell.style.setProperty('--i', i);
      const cardEl = CardView.el(res.card, {
        size: 'xs', lite: true, flippable: true, faceDown: true, eager: true,
        stars: own ? own.star : 1,
        level: own ? own.level : 1,
        awake: own ? own.awake : 0,
        style: '--fs:10px',
      });
      cell.appendChild(cardEl);

      const badge = document.createElement('span');
      badge.className = 'res-badge ' + (res.isNew ? 'new' : 'dup');
      badge.textContent = res.isNew ? 'NEW' : '重复+1';
      cell.appendChild(badge);

      grid.appendChild(cell);
      cardEl.dataset.rarity = 'R';
      cardEl.classList.add('is-ordinary');
      cardNodes.push({ el: cardEl, res, cell, revealed: false });
    });

    footEl = document.createElement('div');
    footEl.className = 'res-foot is-hidden';
    const newCount = results.filter((r) => r.isNew).length;
    const dust = results.reduce((s, r) => s + RARITY[r.rarity].dust, 0);
    footEl.innerHTML =
      '<div class="res-sum">最高 <b>' + top + '</b> · 新卡 <b>' + newCount + '</b> · 星辉 <b>+' + dust + '</b> · 50抽保底剩余 <b>' + Math.max(0, PITY.ssr - state.pity.ssr) + '</b></div>' +
      '<button class="btn-res" data-action="close-stage">全部收下</button>';

    box.appendChild(grid);
    box.appendChild(footEl);
    content.appendChild(box);
  }

  const token = ++gachaToken;
  stageState = { active: true, phase: 'meteor', kind, results, poolId, nodes: cardNodes, footEl, onSpotlightTap: null, token };

  showMeteorFlight();
  SFX.open();

  requestAnimationFrame(() => {
    const originX = window.innerWidth / 2;
    const originY = window.innerHeight * 0.38;
    cardNodes.forEach(({ cell }) => {
      const r = cell.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      cell.style.setProperty('--from-x', (originX - cx).toFixed(1) + 'px');
      cell.style.setProperty('--from-y', (originY - cy).toFixed(1) + 'px');
    });
    runGachaSequence(token, kind);
  });
}

async function runGachaSequence(token, kind) {
  const stage = document.getElementById('gacha-stage');
  const alive = await stageDelay(1680, token);
  if (!alive) return;
  hideMeteorFlight();
  if (stage) stage.dataset.phase = 'dealing';
  stageState.phase = 'dealing';
  setGachaHint('普通卡飞入');

  for (let i = 0; i < stageState.nodes.length; i++) {
    if (gachaToken !== token) return;
    const node = stageState.nodes[i];
    node.cell.classList.remove('is-wait');
    node.cell.classList.add('is-dealt');
    SFX.cardDeal();
    stageTimers.push(setTimeout(() => { if (gachaToken === token) SFX.jellyLand(); }, 240));
    const gap = kind === 'single' ? 420 : 170;
    if (!(await stageDelay(gap, token))) return;
  }

  if (!(await stageDelay(160, token))) return;
  if (stage) stage.dataset.phase = 'flipping';
  stageState.phase = 'flipping';
  setGachaHint('一张张翻开');

  for (let i = 0; i < stageState.nodes.length; i++) {
    if (gachaToken !== token) return;
    const node = stageState.nodes[i];
    revealOneCard(node, kind === 'ten');
    const high = node.res.rarity === 'SR' || node.res.rarity === 'SSR';
    if (high) {
      if (!(await stageDelay(280, token))) return;
      if (!(await showSpotlight(node, token))) return;
      if (!(await stageDelay(180, token))) return;
    } else if (!(await stageDelay(kind === 'single' ? 360 : 240, token))) {
      return;
    }
  }

  if (gachaToken === token) finishGachaReveal(true);
}

function finishGachaReveal(fromSequence) {
  const stage = document.getElementById('gacha-stage');
  if (!stage || !stageState.active || stageState.phase === 'result') return;
  if (!fromSequence) gachaToken++;
  clearStageTimers();
  hideMeteorFlight();
  hideSpotlight();

  const isTen = stageState.kind === 'ten';
  (stageState.nodes || []).forEach((node) => {
    node.cell.classList.remove('is-wait');
    node.cell.classList.add('is-dealt');
    if (!node.revealed) {
      revealOneCard(node, isTen);
    }
    // Allow tapping revealed card to inspect details
    node.cell.addEventListener('click', (e) => {
      e.stopPropagation();
      if (stageState.phase === 'result') openDetail(node.res.card.id);
    });
  });

  stage.dataset.phase = 'result';
  stageState.phase = 'result';
  if (stageState.footEl) stageState.footEl.classList.remove('is-hidden');
  refreshAll();
}

function closeStage() {
  const stage = document.getElementById('gacha-stage');
  if (!stage || stageState.phase !== 'result') return;
  clearStageTimers();
  stage.classList.remove('active');
  stage.dataset.phase = 'idle';
  stage.setAttribute('aria-hidden', 'true');
  hideMeteorFlight();
  hideSpotlight();
  stageState = { active: false, phase: 'idle', kind: null, results: null, nodes: [], onSpotlightTap: null };
  SFX.tab();
  setTimeout(() => {
    Fx.clearBurst();
    const c = document.getElementById('gs-content');
    if (c) c.innerHTML = '';
  }, 360);
  refreshAll();
}

/* ---------------- 10. COLLECTION (卡集：类型+稀有度筛选、重复卡升星、SR/SSR觉醒) ---------------- */
let bookFilter = 'ALL';
let bookTypeFilter = 'ALL';
let detailTab = 'story';
let detailGrow = 'level';

function renderBook() {
  const owned = ownedCount();
  const total = CARDS.length;
  const pct = Math.round((owned / total) * 100);
  const setTxt = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  setTxt('book-count', owned);
  setTxt('book-total', '/ ' + total + ' 已拥有');
  setTxt('book-percent', pct + '%');
  setTxt('book-power', fmtNum(totalPower()));
  setTxt('book-dupes', totalDupes());
  const ring = document.getElementById('book-ring-fg');
  if (ring) {
    const C = 2 * Math.PI * 18;
    ring.style.strokeDashoffset = String(C * (1 - owned / total));
  }

  const filterHost = document.getElementById('book-filter');
  if (filterHost) {
    const rarities = [
      { key: 'ALL', label: '全部(' + owned + ')' },
      { key: 'SSR', label: 'SSR' },
      { key: 'SR',  label: 'SR' },
      { key: 'R',   label: 'R' },
    ];
    const types = [
      { key: 'ALL', label: '全类型' },
      { key: 'girl', label: '少女' },
      { key: 'boy', label: '男角色' },
      { key: 'pet', label: '宠物' },
      { key: 'monster', label: '怪物' },
    ];
    filterHost.innerHTML =
      '<div class="bf-row">' + rarities.map((f) =>
        '<button class="bf-pill' + (bookFilter === f.key ? ' active' : '') + '" data-action="book-filter" data-filter="' + f.key + '">' + f.label + '</button>'
      ).join('') + '</div>' +
      '<div class="bf-row">' + types.map((f) =>
        '<button class="bf-pill sm' + (bookTypeFilter === f.key ? ' active' : '') + '" data-action="book-type" data-type="' + f.key + '">' + f.label + '</button>'
      ).join('') + '</div>';
  }

  const host = document.getElementById('book-series');
  if (!host) return;
  host.innerHTML = '';

  const ownedCards = CARDS
    .filter((c) => state.owned[c.id] &&
      (bookFilter === 'ALL' || c.rarity === bookFilter) &&
      (bookTypeFilter === 'ALL' || c.type === bookTypeFilter))
    .sort((a, b) => {
      const aMain = state.mainDeck.includes(a.id) ? 1 : 0;
      const bMain = state.mainDeck.includes(b.id) ? 1 : 0;
      if (aMain !== bMain) return bMain - aMain;
      const rDiff = RARITY[b.rarity].order - RARITY[a.rarity].order;
      if (rDiff !== 0) return rDiff;
      const oa = state.owned[a.id], ob = state.owned[b.id];
      return cardPower(b, ob.star, ob.level, ob.awake) - cardPower(a, oa.star, oa.level, oa.awake);
    });

  const colSection = document.createElement('div');
  colSection.className = 'series-block';
  colSection.innerHTML =
    '<div class="series-head">' +
      '<div class="sh-left">' +
        '<span class="sh-dot" style="background:#7df9ff;color:#7df9ff"></span>' +
        '<div><h3>我的闪卡合集</h3><em>MY COLLECTION · 出战主卡 ' + state.mainDeck.length + '/' + BATTLE.maxTeamSize + '</em></div>' +
      '</div>' +
      '<span class="bf-count">点击卡牌养成/设主卡</span>' +
    '</div>';

  if (ownedCards.length) {
    const grid = document.createElement('div');
    grid.className = 'book-grid';
    ownedCards.forEach((card) => {
      const own = state.owned[card.id];
      const isMain = state.mainDeck.includes(card.id);
      const cell = document.createElement('div');
      cell.className = 'book-cell' + (isMain ? ' is-main' : '');
      cell.dataset.action = 'open-detail';
      cell.dataset.card = card.id;
      cell.appendChild(CardView.el(card, {
        size: 'xs', lite: true, stars: own.star, level: own.level || 1, awake: own.awake || 0, isMain,
      }));
      if (isMain) {
        const mTag = document.createElement('span');
        mTag.className = 'cell-main-tag';
        mTag.textContent = '主战';
        cell.appendChild(mTag);
      }
      if ((own.dupes || 0) > 0) {
        const dTag = document.createElement('span');
        dTag.className = 'cell-dupe-tag';
        dTag.textContent = '余×' + own.dupes;
        cell.appendChild(dTag);
      }
      const nm = document.createElement('div');
      nm.className = 'cell-name';
      nm.textContent = card.name + ' · ' + CARD_ROLES[card.role].name;
      cell.appendChild(nm);
      grid.appendChild(cell);
    });
    colSection.appendChild(grid);
  } else {
    const empty = document.createElement('div');
    empty.className = 'book-empty glass';
    empty.innerHTML =
      '<p>' + (owned === 0 ? '你还没有获得闪光卡牌，快去卡池召唤你的第一张闪卡吧！' : '该筛选条件下暂时还没有卡牌') + '</p>' +
      (owned === 0 ? '<button class="btn btn-primary btn-sm" data-action="go-gacha">前往卡池抽卡</button>' : '');
    colSection.appendChild(empty);
  }
  host.appendChild(colSection);

  /* 系列羁绊奖励 */
  const bonusWrap = document.createElement('div');
  bonusWrap.className = 'series-block';
  bonusWrap.innerHTML =
    '<div class="series-head">' +
      '<div class="sh-left">' +
        '<span class="sh-dot" style="background:#ffd166;color:#ffd166"></span>' +
        '<div><h3>系列羁绊奖励</h3><em>SERIES BONUS</em></div>' +
      '</div>' +
    '</div>';
  const bonusList = document.createElement('div');
  bonusList.className = 'book-bonus-list';
  Object.values(SERIES).forEach((s) => {
    const cards = seriesCards(s.id);
    const got = seriesOwned(s.id);
    const complete = got === cards.length;
    const claimed = !!state.seriesClaimed[s.id];
    let btnCls = 'series-reward';
    let btnHtml = '集齐 ' + got + '/' + cards.length;
    let disabled = true;
    if (claimed) { btnCls += ' done'; btnHtml = '<svg><use href="#i-check"/></svg>已领取'; }
    else if (complete) { btnCls += ' ready'; btnHtml = '<svg><use href="#i-gift"/></svg>领取奖励'; disabled = false; }
    const row = document.createElement('div');
    row.className = 'book-bonus-row glass';
    row.innerHTML =
      '<div class="bbr-info">' +
        '<b>' + s.name + '</b>' +
        '<span>' + s.desc + ' · ' + rewardText(s.reward) + '</span>' +
      '</div>' +
      '<button class="' + btnCls + '" data-action="claim-series" data-series="' + s.id + '"' + (disabled ? ' disabled' : '') + '>' + btnHtml + '</button>';
    bonusList.appendChild(row);
  });
  bonusWrap.appendChild(bonusList);
  host.appendChild(bonusWrap);
}

function claimSeries(sid) {
  const s = SERIES[sid];
  if (!s || !seriesComplete(sid) || state.seriesClaimed[sid]) return;
  state.seriesClaimed[sid] = true;
  const parts = grantReward(s.reward);
  SFX.claim();
  toast('集齐「' + s.name + '」：' + parts.join(' · '), 'good', 'gift');
  save();
  refreshAll();
}

/* ---------------- 10b. DETAIL, STAR-UP WITH DUPES, & SR/SSR AWAKENING ---------------- */
let fodderSelection = {}; // { [fodderCardId]: count }
let fodderTargetId = null;

function getAvailableFodderCards(targetCardId) {
  const list = [];
  for (const id in state.owned) {
    const o = state.owned[id];
    const c = CARD_MAP[id];
    if (!c || !o || (o.dupes || 0) <= 0) continue;
    list.push({ id, card: c, dupes: o.dupes });
  }
  // Prefer R dupes first, then others, then same card last (save same SR/SSR for awakening)
  list.sort((a, b) => {
    const aSame = a.id === targetCardId && a.card.rarity !== 'R' ? 1 : 0;
    const bSame = b.id === targetCardId && b.card.rarity !== 'R' ? 1 : 0;
    if (aSame !== bSame) return aSame - bSame;
    return RARITY[a.card.rarity].order - RARITY[b.card.rarity].order;
  });
  return list;
}

function autoPickFodder(targetCardId, needed) {
  const sel = {};
  let rem = needed;
  const list = getAvailableFodderCards(targetCardId);
  for (const item of list) {
    if (rem <= 0) break;
    const take = Math.min(rem, item.dupes);
    if (take > 0) {
      sel[item.id] = take;
      rem -= take;
    }
  }
  return sel;
}

function selectedFodderTotal() {
  let s = 0;
  for (const k in fodderSelection) s += fodderSelection[k] || 0;
  return s;
}

function toggleMainDeck(cardId) {
  if (!state.owned[cardId]) return;
  const idx = state.mainDeck.indexOf(cardId);
  if (idx >= 0) {
    state.mainDeck.splice(idx, 1);
    SFX.click();
    toast('已从出战主卡席位卸下「' + CARD_MAP[cardId].name + '」', 'info', 'star4');
  } else {
    if (state.mainDeck.length >= BATTLE.maxTeamSize) state.mainDeck.shift();
    state.mainDeck.push(cardId);
    SFX.claim();
    toast('已将「' + CARD_MAP[cardId].name + '」设为出战主卡（优先上阵）', 'good', 'swords');
  }
  save();
  refreshAll();
  openDetail(cardId);
}

function openDetail(cardId, opts = {}) {
  const card = CARD_MAP[cardId];
  if (!card) return;
  const own = state.owned[cardId];
  const preview = !!opts.preview;
  const r = RARITY[card.rarity];
  const star = own ? own.star : (preview ? 5 : 0);
  const level = own ? (own.level || 1) : (preview ? 50 : 1);
  const awake = own ? (own.awake || 0) : 0;
  const dupes = own ? (own.dupes || 0) : 0;
  const typeObj = CARD_TYPES[card.type] || CARD_TYPES.girl;
  const roleObj = CARD_ROLES[card.role] || CARD_ROLES.atk;
  const sk = (typeof CARD_SKILLS !== 'undefined' && CARD_SKILLS[card.id]) ? CARD_SKILLS[card.id] : null;
  const isMain = own && state.mainDeck.includes(cardId);

  let levelBox = '';
  let starBox = '';
  let awakeBox = '';

  if (own) {
    // 1. 等级培养
    if (level >= LEVEL_MAX) {
      levelBox =
        '<div class="detail-star-box">' +
          '<div class="dsb-head"><span>等级培养</span><span class="dsb-lv">Lv.' + level + ' / ' + LEVEL_MAX + '</span></div>' +
          '<div class="dsb-cost"><span class="c-item ok">已达最高等级 · 战力全开</span></div>' +
        '</div>';
    } else {
      const lvCost1 = levelUpCost(level).starlight;
      let lvCost5 = 0;
      const steps5 = Math.min(5, LEVEL_MAX - level);
      for (let i = 0; i < steps5; i++) lvCost5 += levelUpCost(level + i).starlight;
      const can1 = state.starlight >= lvCost1;
      const can5 = state.starlight >= lvCost5;
      const gain1 = cardPower(card, own.star, level + 1, awake) - cardPower(card, own.star, level, awake);
      levelBox =
        '<div class="detail-star-box">' +
          '<div class="dsb-head"><span>等级培养</span><span class="dsb-lv">Lv.' + level + ' / ' + LEVEL_MAX + '</span></div>' +
          '<div class="dsb-cost">' +
            '<span class="c-item ' + (can1 ? 'ok' : 'no') + '">星辉 ' + state.starlight + ' / ' + lvCost1 + '</span>' +
            '<span class="c-item">每级魅力 +' + gain1 + '</span>' +
          '</div>' +
          '<div class="dsb-actions">' +
            '<button class="btn ' + (can1 ? 'btn-primary' : 'btn-ghost') + '" data-action="levelup" data-card="' + card.id + '" data-steps="1"' + (can1 ? '' : ' disabled') + '>升级 +1（✦' + lvCost1 + '）</button>' +
            (steps5 > 1 ? '<button class="btn ' + (can5 ? 'btn-gold' : 'btn-ghost') + '" data-action="levelup" data-card="' + card.id + '" data-steps="' + steps5 + '"' + (can5 ? '' : ' disabled') + '>连升 +' + steps5 + '（✦' + lvCost5 + '）</button>' : '') +
          '</div>' +
        '</div>';
    }

    // 2. 星级突破（可用不同重复卡升星）
    if (own.star >= STAR_MAX) {
      starBox =
        '<div class="detail-star-box">' +
          '<div class="dsb-head"><span>星级突破</span><span class="dsb-stars">★★★★★</span></div>' +
          '<div class="dsb-cost"><span class="c-item ok">已达最高星级 · 光效全开</span></div>' +
        '</div>';
    } else {
      const cost = STAR_COST[own.star];
      const availList = getAvailableFodderCards(cardId);
      if (fodderTargetId !== cardId) {
        fodderTargetId = cardId;
        fodderSelection = autoPickFodder(cardId, cost.fodder);
      } else {
        // Clamp existing selection against current dupes
        const clamped = {};
        let totalSel = 0;
        for (const fid in fodderSelection) {
          const maxD = (state.owned[fid] && state.owned[fid].dupes) || 0;
          const cnt = Math.min(maxD, fodderSelection[fid] || 0, Math.max(0, cost.fodder - totalSel));
          if (cnt > 0) { clamped[fid] = cnt; totalSel += cnt; }
        }
        fodderSelection = clamped;
      }

      const selCount = selectedFodderTotal();
      const useFodder = selCount >= cost.fodder;
      const needStarlight = useFodder ? cost.starlight : cost.pureStarlight;
      const okStar = state.starlight >= needStarlight;
      const gain = cardPower(card, own.star + 1, level, awake) - cardPower(card, own.star, level, awake);

      const fodderChips = availList.length
        ? '<div class="fodder-list">' + availList.map((item) => {
            const picked = fodderSelection[item.id] || 0;
            return '<button class="fodder-chip' + (picked > 0 ? ' is-picked' : '') + '" data-action="toggle-fodder" data-card="' + card.id + '" data-fodder="' + item.id + '">' +
              '<img src="' + item.card.img + '" alt="">' +
              '<span class="fc-meta"><b>' + item.card.name + '</b><em>余' + item.dupes + (picked > 0 ? ' · 选' + picked : '') + '</em></span>' +
            '</button>';
          }).join('') + '</div>'
        : '<div class="fodder-empty">暂无多余重复卡（抽卡重复后可作升星材料，当前可用纯星辉升星）</div>';

      starBox =
        '<div class="detail-star-box">' +
          '<div class="dsb-head"><span>升星突破（任意重复卡均可作材料）</span><span class="dsb-stars">' + '★'.repeat(own.star) + '☆'.repeat(STAR_MAX - own.star) + '</span></div>' +
          '<div class="dsb-cost">' +
            '<span class="c-item ' + (useFodder ? 'ok' : '') + '">已选材料卡 ' + selCount + ' / ' + cost.fodder + '</span>' +
            '<span class="c-item ' + (okStar ? 'ok' : 'no') + '">星辉 ' + state.starlight + ' / ' + needStarlight + '</span>' +
          '</div>' +
          fodderChips +
          '<div class="dsb-actions">' +
            '<button class="btn ' + (okStar ? 'btn-primary' : 'btn-ghost') + '" data-action="starup" data-card="' + card.id + '"' + (okStar ? '' : ' disabled') + '>' +
              (useFodder ? '消耗重复卡升至 ' + (own.star + 1) + ' 星' : '纯星辉升至 ' + (own.star + 1) + ' 星') + ' · 魅力 +' + gain +
            '</button>' +
          '</div>' +
        '</div>';
    }

    // 3. 卡牌觉醒（仅 SR / SSR，消耗相同重复卡）
    if (card.rarity === 'SR' || card.rarity === 'SSR') {
      if (awake >= AWAKE_MAX) {
        awakeBox =
          '<div class="detail-star-box awake-box">' +
            '<div class="dsb-head"><span>圣辉觉醒（同卡突破）</span><span class="dsb-lv">觉醒 ' + awake + ' / ' + AWAKE_MAX + '</span></div>' +
            '<div class="dsb-cost"><span class="c-item ok">已达圆满觉醒 · 全属性 +100%</span></div>' +
          '</div>';
      } else {
        const ac = awakeCost(awake);
        const hasDupe = dupes >= ac.dupes;
        const hasStar = state.starlight >= ac.starlight;
        const canAwake = hasDupe && hasStar;
        const gainA = cardPower(card, own.star, level, awake + 1) - cardPower(card, own.star, level, awake);
        awakeBox =
          '<div class="detail-star-box awake-box">' +
            '<div class="dsb-head"><span>圣辉觉醒（需同卡 SR/SSR）</span><span class="dsb-lv">觉醒 ' + awake + ' / ' + AWAKE_MAX + '</span></div>' +
            '<div class="dsb-cost">' +
              '<span class="c-item ' + (hasDupe ? 'ok' : 'no') + '">同名重复卡 ' + dupes + ' / ' + ac.dupes + '</span>' +
              '<span class="c-item ' + (hasStar ? 'ok' : 'no') + '">星辉 ' + state.starlight + ' / ' + ac.starlight + '</span>' +
            '</div>' +
            '<div class="dsb-actions">' +
              '<button class="btn ' + (canAwake ? 'btn-gold' : 'btn-ghost') + '" data-action="awaken" data-card="' + card.id + '"' + (canAwake ? '' : ' disabled') + '>觉醒至 +' + (awake + 1) + ' · 魅力 +' + gainA + ' & 技能+15%</button>' +
            '</div>' +
          '</div>';
      }
    } else {
      awakeBox =
        '<div class="detail-star-box">' +
          '<div class="dsb-head"><span>卡牌定位说明</span><span class="dsb-lv">' + typeObj.name + ' · ' + roleObj.name + '</span></div>' +
          '<div class="dsb-cost"><span class="c-item">R 级重复卡可作为任意主卡升星材料；SR/SSR 重复卡还可用于专属觉醒。</span></div>' +
        '</div>';
    }
  } else {
    starBox = '<div class="detail-star-box"><div class="dsb-cost" style="justify-content:center"><span class="c-item">前往卡池抽取，即可解锁这张卡牌</span></div></div>';
  }

  const tabBtn = (id, label) =>
    '<button type="button" class="detail-tab' + (detailTab === id ? ' on' : '') + '" data-action="detail-tab" data-tab="' + id + '">' + label + '</button>';
  const growBtn = (id, label) =>
    '<button type="button" class="detail-subtab' + (detailGrow === id ? ' on' : '') + '" data-action="detail-grow" data-grow="' + id + '">' + label + '</button>';
  const skillHtml =
    '<div class="detail-star-box">' +
      '<div class="dsb-head"><span>' + (sk ? sk.name : '星辉冲击') + '</span><span class="dsb-lv">' + roleObj.name + '</span></div>' +
      '<p class="detail-quote" style="font-style:normal">' + (sk ? sk.desc : card.trait) + '</p>' +
      '<p class="detail-quote" style="font-style:normal;color:rgba(246,243,255,.7)">' + card.trait + '</p>' +
    '</div>';
  const growHtml = own
    ? '<div class="detail-subtabs">' + growBtn('level', '升级') + growBtn('star', '升星') + growBtn('awake', '觉醒') + '</div>' +
      '<div class="grow-pane" data-grow="level"' + (detailGrow === 'level' ? '' : ' hidden') + '>' + levelBox + '</div>' +
      '<div class="grow-pane" data-grow="star"' + (detailGrow === 'star' ? '' : ' hidden') + '>' + starBox + '</div>' +
      '<div class="grow-pane" data-grow="awake"' + (detailGrow === 'awake' ? '' : ' hidden') + '>' + (awakeBox || starBox) + '</div>'
    : starBox;

  const html =
    '<div class="detail-fit">' +
      '<div class="detail-top">' +
        '<div class="detail-card-wrap"></div>' +
        '<div class="detail-btn-row">' +
          '<button class="btn btn-ghost btn-sm" data-action="flip-detail-card">翻转卡背</button>' +
          (own ? '<button class="btn btn-sm ' + (isMain ? 'btn-gold' : 'btn-primary') + '" data-action="toggle-main" data-card="' + card.id + '">' + (isMain ? '已设为出战主卡 ✓' : '设为出战主卡') + '</button>' : '') +
        '</div>' +
        '<div class="detail-tags-row">' +
          '<span class="detail-rarity" style="background:linear-gradient(120deg,' + r.color2 + ',' + r.color + ');color:#140a20">' + r.key + '</span>' +
          '<span class="detail-pill type">' + typeObj.name + '</span>' +
          '<span class="detail-pill role" style="border-color:' + roleObj.color + ';color:' + roleObj.color + '">擅长 · ' + roleObj.name + '</span>' +
        '</div>' +
        '<div class="detail-name">' + card.name + '<small>' + card.title + '</small></div>' +
        '<div class="detail-stats detail-stats-4">' +
          '<div class="ds-cell"><span>魅力战力</span><b class="gold">' + cardPower(card, star || 1, level, awake) + '</b></div>' +
          '<div class="ds-cell"><span>等级</span><b>Lv.' + (own ? level : (preview ? 50 : '-')) + '</b></div>' +
          '<div class="ds-cell"><span>星级</span><b>' + (own ? own.star : (preview ? 5 : '-')) + ' / 5</b></div>' +
          '<div class="ds-cell"><span>多余重复</span><b>' + dupes + '</b></div>' +
        '</div>' +
      '</div>' +
      '<div class="detail-tabs">' + tabBtn('story', '档案') + tabBtn('grow', '养成') + tabBtn('skill', '技能') + '</div>' +
      '<div class="detail-pane" data-pane="story"' + (detailTab === 'story' ? '' : ' hidden') + '>' +
        '<p class="detail-quote">' + card.quote + '</p>' +
        '<p class="detail-intro">' + card.intro + '</p>' +
      '</div>' +
      '<div class="detail-pane" data-pane="grow"' + (detailTab === 'grow' ? '' : ' hidden') + '>' + growHtml + '</div>' +
      '<div class="detail-pane" data-pane="skill"' + (detailTab === 'skill' ? '' : ' hidden') + '>' + skillHtml + '</div>' +
    '</div>';

  openModal(html, { fit: true });
  const wrap = $('.detail-card-wrap');
  if (wrap) {
    wrap.appendChild(CardView.el(card, {
      size: 'md', interactive: true, idle: true, flippable: true, eager: true,
      stars: star,
      level: own || preview ? level : null,
      awake,
      locked: !own && !preview,
      style: '--cw:148px;--fs:12px',
    }));
  }
  if (own) bumpTask('view', 1);
}

function toggleFodder(targetId, fodderId) {
  const own = state.owned[targetId];
  const fOwn = state.owned[fodderId];
  if (!own || !fOwn || (fOwn.dupes || 0) <= 0) return;
  const need = (STAR_COST[own.star] && STAR_COST[own.star].fodder) || 1;
  const cur = fodderSelection[fodderId] || 0;
  const totalSel = selectedFodderTotal();

  if (cur < fOwn.dupes && totalSel < need) {
    fodderSelection[fodderId] = cur + 1;
  } else {
    delete fodderSelection[fodderId];
  }
  SFX.click();
  openDetail(targetId);
}

function levelUp(cardId, steps = 1) {
  const own = state.owned[cardId];
  if (!own) return;
  const curLv = own.level || 1;
  if (curLv >= LEVEL_MAX) return;
  const actualSteps = Math.min(Math.max(1, Number(steps) || 1), LEVEL_MAX - curLv);
  let totalCost = 0;
  for (let i = 0; i < actualSteps; i++) totalCost += levelUpCost(curLv + i).starlight;
  if (state.starlight < totalCost) {
    SFX.error();
    toast('星辉不足：需要星辉 ' + totalCost, 'warn', 'star4');
    return;
  }
  state.starlight -= totalCost;
  own.level = curLv + actualSteps;
  save();
  SFX.starup();
  toast(CARD_MAP[cardId].name + ' 升至 Lv.' + own.level + '！', 'good', 'star4');
  refreshAll();
  openDetail(cardId);
}

function starUp(cardId) {
  const own = state.owned[cardId];
  if (!own || own.star >= STAR_MAX) return;
  const cost = STAR_COST[own.star];
  const selTotal = (fodderTargetId === cardId) ? selectedFodderTotal() : 0;
  const useFodder = selTotal >= cost.fodder;
  const needStarlight = useFodder ? cost.starlight : cost.pureStarlight;

  if (state.starlight < needStarlight) {
    SFX.error();
    toast('星辉不足：需要星辉 ' + needStarlight, 'warn', 'star4');
    return;
  }
  if (useFodder) {
    for (const fid in fodderSelection) {
      const amt = fodderSelection[fid] || 0;
      if (amt > 0 && state.owned[fid]) {
        state.owned[fid].dupes = Math.max(0, (state.owned[fid].dupes || 0) - amt);
        state.shards[fid] = state.owned[fid].dupes;
      }
    }
    fodderSelection = {};
  }
  state.starlight -= needStarlight;
  own.star++;
  bumpTask('star', 1);
  save();
  SFX.starup();
  toast(CARD_MAP[cardId].name + ' 升至 ' + own.star + ' 星！', 'good', 'star4');
  refreshAll();
  fodderTargetId = null;
  openDetail(cardId);
}

function awakenCard(cardId) {
  const own = state.owned[cardId];
  const card = CARD_MAP[cardId];
  if (!own || !card || (card.rarity !== 'SR' && card.rarity !== 'SSR')) return;
  const curA = own.awake || 0;
  if (curA >= AWAKE_MAX) return;
  const ac = awakeCost(curA);
  if ((own.dupes || 0) < ac.dupes) {
    SFX.error();
    toast('同名重复卡不足，需要重复卡 ×' + ac.dupes, 'warn', 'spark');
    return;
  }
  if (state.starlight < ac.starlight) {
    SFX.error();
    toast('星辉不足，需要星辉 ' + ac.starlight, 'warn', 'star4');
    return;
  }
  own.dupes -= ac.dupes;
  state.shards[cardId] = own.dupes;
  state.starlight -= ac.starlight;
  own.awake = curA + 1;
  bumpTask('star', 1);
  save();
  SFX.awaken();
  toast(card.name + ' 觉醒 +' + own.awake + '！战力与技能大幅提升', 'good', 'spark');
  refreshAll();
  fodderTargetId = null;
  openDetail(cardId);
}

/* ---------------- 11. TASK ---------------- */
function signRewardLabel(r) {
  if (!r) return '';
  if (r.type === 'gems') return r.amount + ' 钻石';
  if (r.type === 'tickets') return '星券 ×' + r.amount;
  if (r.type === 'starlight') return '星辉 ×' + r.amount;
  return '随机 SR 卡牌';
}

function doSignin() {
  const st = signinState();
  if (!st.can) { toast('今天已经签到过啦', 'info'); return; }
  const reward = SIGNIN_REWARDS[st.todayDay - 1];
  state.signin.last = todayStr();
  state.signin.day = st.todayDay;
  let parts = [];
  if (reward.type === 'gems') { state.gems += reward.amount; parts.push('钻石 +' + reward.amount); }
  else if (reward.type === 'tickets') { state.tickets += reward.amount; parts.push('星券 +' + reward.amount); }
  else if (reward.type === 'starlight') { state.starlight += reward.amount; parts.push('星辉 +' + reward.amount); }
  else if (reward.type === 'sr') {
    const got = grantRandomSR();
    parts.push(got.isNew ? '获得 SR「' + got.card.name + '」' : 'SR「' + got.card.name + '」重复卡 +1');
  }
  SFX.claim();
  toast('签到成功：' + parts.join(' · '), 'good', 'check');
  save();
  refreshAll();
}

function claimTask(id) {
  const t = DAILY_TASKS.find((x) => x.id === id);
  if (!t) return;
  const target = t.target || 1;
  if ((state.daily.tasks[id] || 0) < target || state.daily.claimed[id]) return;
  state.daily.claimed[id] = true;
  const parts = grantReward(t.reward);
  SFX.claim();
  toast('任务「' + t.name + '」：' + parts.join(' · '), 'good', 'check');
  save();
  refreshAll();
}

function claimChest() {
  if (activityPoints() < 100 || state.daily.chest) return;
  state.daily.chest = true;
  const parts = grantReward(DAILY_CHEST);
  SFX.claim();
  toast('活跃宝箱：' + parts.join(' · '), 'good', 'gift');
  save();
  refreshAll();
}

function claimAchievement(id) {
  const a = ACHIEVEMENTS.find((x) => x.id === id);
  if (!a || state.achievements[id]) return;
  const pr = achProgress(a);
  if (pr[0] < pr[1]) return;
  state.achievements[id] = true;
  const parts = grantReward(a.reward);
  SFX.claim();
  toast('成就「' + a.name + '」：' + parts.join(' · '), 'good', 'check');
  save();
  refreshAll();
}

function taskIcon(id) {
  return { login: 'home', pull: 'spark', view: 'book', star: 'star4' }[id] || 'task';
}

function taskRewardHtml(r) {
  let html = '';
  if (r.gems) html += '<span class="task-reward"><svg><use href="#i-diamond"/></svg>' + r.gems + '</span> ';
  if (r.tickets) html += '<span class="task-reward"><svg><use href="#i-ticket"/></svg>' + r.tickets + '</span> ';
  if (r.starlight) html += '<span class="task-reward"><svg><use href="#i-star4"/></svg>' + r.starlight + '</span> ';
  if (r.sr) html += '<span class="task-reward"><svg><use href="#i-spark"/></svg>SR</span> ';
  return html;
}

function renderTask() {
  const st = signinState();
  const signHost = document.getElementById('signin-panel');
  if (signHost) {
    const cells = SIGNIN_REWARDS.map((r) => {
      const claimed = r.day <= st.claimedUpTo;
      const isToday = r.day === st.todayDay;
      let ico = 'i-diamond', cls = '', num = '';
      if (r.type === 'gems') { ico = 'i-diamond'; num = r.amount; }
      else if (r.type === 'tickets') { ico = 'i-ticket'; cls = 'tk'; num = '×' + r.amount; }
      else if (r.type === 'starlight') { ico = 'i-star4'; cls = 'st'; num = r.amount; }
      else { ico = 'i-spark'; cls = 'sr'; num = 'SR'; }
      return '<div class="sign-cell' + (claimed ? ' claimed' : '') + (isToday ? ' today' : '') + (r.day === 7 ? ' day7' : '') + '">' +
        '<span class="sc-day">第' + r.day + '天</span>' +
        '<span class="sc-ico ' + cls + '"><svg><use href="#' + ico + '"/></svg></span>' +
        '<span class="sc-num">' + num + '</span>' +
        '<span class="sc-stamp"><svg><use href="#i-check"/></svg></span>' +
      '</div>';
    }).join('');
    signHost.innerHTML =
      '<div class="glass panel">' +
        '<div class="panel-head">' +
          '<div class="panel-title"><svg><use href="#i-gift"/></svg>每日签到</div>' +
          '<div class="panel-sub">连续签到 7 天领随机 SR</div>' +
        '</div>' +
        '<div class="signin-grid">' + cells + '</div>' +
        '<div class="signin-foot">' +
          '<div class="signin-tip">' + (st.can
            ? '今天是第 <b>' + st.todayDay + '</b> 天，可领「' + signRewardLabel(SIGNIN_REWARDS[st.todayDay - 1]) + '」'
            : '今日已签到，明天记得再来哦') + '</div>' +
          '<button class="btn btn-sm ' + (st.can ? 'btn-primary' : 'btn-ghost') + '" data-action="signin"' + (st.can ? '' : ' disabled') + '>' + (st.can ? '立即签到' : '已签到') + '</button>' +
        '</div>' +
      '</div>';
  }

  const dailyHost = document.getElementById('daily-panel');
  if (dailyHost) {
    const pts = activityPoints();
    const chestReady = pts >= 100 && !state.daily.chest;
    const chestClaimed = !!state.daily.chest;
    const rows = DAILY_TASKS.map((t) => {
      const target = t.target || 1;
      const cur = Math.min(target, state.daily.tasks[t.id] || 0);
      const done = cur >= target;
      const claimed = !!state.daily.claimed[t.id];
      const btnCls = claimed ? 'btn-done' : (done ? 'btn-primary' : 'btn-ghost');
      const btnTxt = claimed ? '已领取' : (done ? '领取' : '未完成');
      return '<div class="task-row">' +
        '<div class="task-ico"><svg><use href="#i-' + taskIcon(t.id) + '"/></svg></div>' +
        '<div class="task-main">' +
          '<div class="task-name">' + t.name + '<span class="task-pts">+' + t.points + ' 活跃</span></div>' +
          '<div class="task-desc">' + t.desc + (target > 1 ? '（' + cur + '/' + target + '）' : '') + ' · ' + taskRewardHtml(t.reward) + '</div>' +
        '</div>' +
        '<button class="btn btn-sm ' + btnCls + '" data-action="claim-task" data-task="' + t.id + '"' + ((!done || claimed) ? ' disabled' : '') + '>' + btnTxt + '</button>' +
      '</div>';
    }).join('');
    dailyHost.innerHTML =
      '<div class="glass panel">' +
        '<div class="panel-head">' +
          '<div class="panel-title"><svg><use href="#i-task"/></svg>每日任务</div>' +
          '<div class="panel-sub">每日 0 点刷新</div>' +
        '</div>' +
        '<div class="activity-row">' +
          '<div class="activity-bar"><i style="width:' + Math.min(100, pts) + '%"></i></div>' +
          '<div class="activity-num"><b>' + pts + '</b> / 100</div>' +
          '<button class="chest-btn' + (chestReady ? ' ready' : '') + (chestClaimed ? ' claimed' : '') + '" data-action="claim-chest"' + ((!chestReady || chestClaimed) ? ' disabled' : '') + '>' +
            '<svg><use href="#i-gift"/></svg>' + (chestClaimed ? '已领取' : '活跃宝箱') +
          '</button>' +
        '</div>' +
        '<div class="task-list">' + rows + '</div>' +
      '</div>';
  }

  const achHost = document.getElementById('achieve-panel');
  if (achHost) {
    const rows = ACHIEVEMENTS.map((a) => {
      const pr = achProgress(a);
      const done = pr[0] >= pr[1];
      const claimed = !!state.achievements[a.id];
      const btnCls = claimed ? 'btn-done' : (done ? 'btn-gold' : 'btn-ghost');
      const btnTxt = claimed ? '已领取' : (done ? '领取' : '未达成');
      return '<div class="task-row ach-row">' +
        '<div class="task-ico"><svg><use href="#i-crown"/></svg></div>' +
        '<div class="task-main">' +
          '<div class="task-name">' + a.name + '</div>' +
          '<div class="task-desc">' + a.desc + ' · ' + taskRewardHtml(a.reward) + '</div>' +
          '<div class="ach-progress">进度 ' + fmtNum(pr[0]) + ' / ' + fmtNum(pr[1]) + '</div>' +
        '</div>' +
        '<button class="btn btn-sm ' + btnCls + '" data-action="claim-ach" data-ach="' + a.id + '"' + ((!done || claimed) ? ' disabled' : '') + '>' + btnTxt + '</button>' +
      '</div>';
    }).join('');
    achHost.innerHTML =
      '<div class="glass panel">' +
        '<div class="panel-head">' +
          '<div class="panel-title"><svg><use href="#i-crown"/></svg>成就殿堂</div>' +
          '<div class="panel-sub">永久有效</div>' +
        '</div>' +
        '<div class="task-list">' + rows + '</div>' +
      '</div>';
  }
}

/* ---------------- 12. SHOP ---------------- */
function shopBanner(o) {
  return '<div class="shop-banner" style="--sb-bg:' + o.bg + ';--sb-glow:' + o.glow + '">' +
    '<div class="sb-ico" style="color:' + o.iconColor + '"><svg><use href="#i-' + o.icon + '"/></svg></div>' +
    '<div class="sb-main">' +
      '<div class="sb-title">' + o.title + (o.tag ? '<span class="sb-tag">' + o.tag + '</span>' : '') + '</div>' +
      '<div class="sb-desc">' + o.desc + '</div>' +
      (o.timer ? '<div class="sb-timer"><i></i><span class="js-limited-timer">' + fmtLeft(state.limitedEndsAt - Date.now()) + '</span></div>' : '') +
    '</div>' +
    '<div class="sb-side">' + o.side + '</div>' +
  '</div>';
}

function renderShop() {
  const host = document.getElementById('shop-content');
  if (!host) return;
  const now = Date.now();
  const today = todayStr();
  const monthlyActive = state.monthly.expireAt > now;
  const monthlyDays = monthlyActive ? Math.ceil((state.monthly.expireAt - now) / 86400000) : 0;
  const monthlyClaimed = state.monthly.lastClaim === today;
  let html = '';

  let mSide;
  if (!monthlyActive) mSide = '<button class="sb-price" data-action="buy-monthly">¥' + MONTHLY_CARD.rmb + '</button>';
  else if (monthlyClaimed) mSide = '<span class="sb-price done">今日已领</span>';
  else mSide = '<button class="sb-price" data-action="claim-monthly">领取</button>';
  html += shopBanner({
    bg: 'linear-gradient(120deg,#3a1a5e,#5a1d5e 55%,#8a2b52)',
    glow: 'rgba(255,209,102,.5)',
    icon: 'crown', iconColor: '#ffd166', title: '闪耀月卡', tag: '每日领',
    desc: monthlyActive
      ? '剩余 ' + monthlyDays + ' 天 · 每日可领 100 钻石 + 星券 ×1'
      : '立即获得 300 钻石，30 天内每日可领 100 钻石 + 星券 ×1',
    side: mSide,
  });

  html += shopBanner({
    bg: 'linear-gradient(120deg,#141046,#1d1a5c 42%,#0f3a4a)',
    glow: 'rgba(94,231,255,.45)',
    icon: 'spark', iconColor: '#7df9ff', title: LIMITED_PACK.name, tag: LIMITED_PACK.tag,
    desc: LIMITED_PACK.desc,
    timer: true,
    side: state.limitedPackBought
      ? '<span class="sb-price done">已购买</span>'
      : '<button class="sb-price" data-action="buy-limited">¥' + LIMITED_PACK.rmb + '</button>',
  });

  html += shopBanner({
    bg: 'linear-gradient(120deg,#3d1650,#6a1f4e 55%,#8a3324)',
    glow: 'rgba(255,95,162,.45)',
    icon: 'gift', iconColor: '#ff9ecb', title: NEWBIE_PACK.name, tag: NEWBIE_PACK.tag,
    desc: NEWBIE_PACK.desc,
    side: state.newbiePackBought
      ? '<span class="sb-price done">已购买</span>'
      : '<button class="sb-price" data-action="buy-newbie">¥' + NEWBIE_PACK.rmb + '</button>',
  });

  html += '<div class="shop-sec-title">钻石充值<em>' + (state.firstBuyUsed ? '充值即得钻石' : '首充任意档位双倍钻石') + '</em></div>';
  html += '<div class="gem-grid">';
  GEM_PACKS.forEach((p) => {
    const first = !state.firstBuyUsed;
    const total = first ? p.gems * 2 + p.bonus : p.gems + p.bonus;
    html += '<button class="gem-item" data-action="buy-gems" data-pack="' + p.id + '">' +
      (first ? '<span class="gi-first">首充双倍</span>' : '') +
      '<span class="gi-ico"><svg><use href="#i-diamond"/></svg></span>' +
      '<span class="gi-amt">' + fmtNum(total) + '</span>' +
      '<span class="gi-bonus">' + (p.bonus ? '+' + p.bonus + ' 赠送' : (first ? '首充翻倍' : ' ')) + '</span>' +
      '<span class="gi-price">¥' + p.rmb + '</span>' +
    '</button>';
  });
  html += '</div>';

  const remGems = FREE_WELFARE.adGems.daily - state.daily.adGems;
  const remPull = FREE_WELFARE.adPull.daily - state.daily.adPull;
  html += '<div class="shop-sec-title" id="welfare-sec">免费福利<em>观看激励视频领取 · 每日刷新</em></div>';
  html += '<div class="welfare-list">' +
    '<div class="welfare-row">' +
      '<div class="wf-ico"><svg><use href="#i-play"/></svg></div>' +
      '<div class="wf-main">' +
        '<div class="wf-title">看视频领钻石</div>' +
        '<div class="wf-desc">每次可领 ' + FREE_WELFARE.adGems.gems + ' 钻石，每日 ' + FREE_WELFARE.adGems.daily + ' 次</div>' +
        '<div class="wf-count">今日已领 <b>' + state.daily.adGems + '</b> / ' + FREE_WELFARE.adGems.daily + '</div>' +
      '</div>' +
      '<button class="btn btn-sm ' + (remGems > 0 ? 'btn-primary' : 'btn-done') + '" data-action="ad-gems"' + (remGems > 0 ? '' : ' disabled') + '>' + (remGems > 0 ? '观看视频' : '已领完') + '</button>' +
    '</div>' +
    '<div class="welfare-row">' +
      '<div class="wf-ico" style="color:#ff9ecb;background:linear-gradient(150deg,rgba(255,95,162,.2),rgba(255,179,71,.2));border-color:rgba(255,95,162,.25)"><svg><use href="#i-ticket"/></svg></div>' +
      '<div class="wf-main">' +
        '<div class="wf-title">看视频免费单抽</div>' +
        '<div class="wf-desc">完整观看视频即可免费抽卡 1 次，每日 ' + FREE_WELFARE.adPull.daily + ' 次</div>' +
        '<div class="wf-count">今日已领 <b>' + state.daily.adPull + '</b> / ' + FREE_WELFARE.adPull.daily + '</div>' +
      '</div>' +
      '<button class="btn btn-sm ' + (remPull > 0 ? 'btn-primary' : 'btn-done') + '" data-action="ad-pull"' + (remPull > 0 ? '' : ' disabled') + '>' + (remPull > 0 ? '观看视频' : '已领完') + '</button>' +
    '</div>' +
  '</div>';

  host.innerHTML = html;
}

/* --- simulated payment / ads --- */
let pendingPay = null;

function simulatePay(title, price, cb) {
  pendingPay = { title, price, cb };
  openModal(
    '<div class="modal-title">模拟支付</div>' +
    '<div class="modal-sub">网页演示版为模拟支付流程，正式版将接入微信支付</div>' +
    '<div class="pay-box">' +
      '<div class="pay-row"><span>商品</span><b>' + title + '</b></div>' +
      '<div class="pay-row"><span>支付金额</span><b class="pay-amount">¥' + price + '</b></div>' +
    '</div>' +
    '<div class="modal-actions">' +
      '<button class="btn btn-ghost" data-action="close-modal">取消</button>' +
      '<button class="btn btn-primary" data-action="confirm-pay">确认支付 ¥' + price + '</button>' +
    '</div>'
  );
}

let adTimer = null;
function simulateAd(title, desc, onDone) {
  let left = 3;
  openModal(
    '<div class="ad-box">' +
      '<div class="ad-screen">' +
        '<div class="ad-glow"></div>' +
        '<svg><use href="#i-play"/></svg>' +
        '<span class="ad-label">模拟激励视频</span>' +
      '</div>' +
      '<div class="modal-title" style="margin-top:16px">' + title + '</div>' +
      '<div class="modal-sub" style="margin-bottom:10px">' + desc + '</div>' +
      '<div class="ad-count" id="ad-count">广告播放中 · ' + left + 's</div>' +
      '<div class="ad-progress"><i id="ad-progress-bar"></i></div>' +
    '</div>',
    { closable: false }
  );
  if (adTimer) clearInterval(adTimer);
  adTimer = setInterval(() => {
    left--;
    const bar = document.getElementById('ad-progress-bar');
    const cnt = document.getElementById('ad-count');
    if (bar) bar.style.width = ((3 - left) / 3 * 100) + '%';
    if (left <= 0) {
      clearInterval(adTimer);
      adTimer = null;
      closeModal();
      onDone();
    } else if (cnt) {
      cnt.textContent = '广告播放中 · ' + left + 's';
    }
  }, 1000);
}

function buyGemPack(packId) {
  const p = GEM_PACKS.find((x) => x.id === packId);
  if (!p) return;
  const first = !state.firstBuyUsed;
  const total = first ? p.gems * 2 + p.bonus : p.gems + p.bonus;
  simulatePay('钻石 ' + fmtNum(total), p.rmb, () => {
    state.gems += total;
    if (first) state.firstBuyUsed = true;
    state.totalSpent += p.rmb;
    SFX.claim();
    toast('充值成功：钻石 +' + fmtNum(total), 'good', 'diamond');
    save();
    refreshAll();
  });
}

function buyMonthly() {
  if (state.monthly.expireAt > Date.now()) { toast('月卡仍在有效期内', 'info'); return; }
  simulatePay(MONTHLY_CARD.name + '（30 天）', MONTHLY_CARD.rmb, () => {
    state.monthly.expireAt = Date.now() + MONTHLY_CARD.days * 86400000;
    state.monthly.lastClaim = '';
    state.totalSpent += MONTHLY_CARD.rmb;
    state.gems += MONTHLY_CARD.instant.gems;
    SFX.claim();
    toast('月卡开通成功：钻石 +' + MONTHLY_CARD.instant.gems + '，每日可领奖励', 'good', 'crown');
    save();
    refreshAll();
  });
}

function claimMonthly() {
  if (state.monthly.expireAt <= Date.now()) { toast('月卡未开通或已过期', 'warn'); return; }
  if (state.monthly.lastClaim === todayStr()) { toast('今日月卡奖励已领取', 'info'); return; }
  state.monthly.lastClaim = todayStr();
  const parts = grantReward(MONTHLY_CARD.daily);
  SFX.claim();
  toast('月卡每日奖励：' + parts.join(' · '), 'good', 'gift');
  save();
  refreshAll();
}

function buyNewbiePack() {
  if (state.newbiePackBought) return;
  simulatePay(NEWBIE_PACK.name, NEWBIE_PACK.rmb, () => {
    state.newbiePackBought = true;
    state.totalSpent += NEWBIE_PACK.rmb;
    state.gems += NEWBIE_PACK.items.gems;
    state.tickets += NEWBIE_PACK.items.tickets;
    const got = grantRandomSR();
    SFX.claim();
    toast('新手礼包：钻石 +300 · 星券 +3 · ' + (got.isNew ? 'SR「' + got.card.name + '」' : 'SR 重复卡 +1'), 'good', 'gift');
    save();
    refreshAll();
  });
}

function buyLimitedPack() {
  if (state.limitedPackBought) return;
  if (Date.now() > state.limitedEndsAt) { toast('限时礼包已结束', 'warn'); return; }
  simulatePay(LIMITED_PACK.name, LIMITED_PACK.rmb, () => {
    state.limitedPackBought = true;
    state.totalSpent += LIMITED_PACK.rmb;
    state.gems += LIMITED_PACK.items.gems;
    state.tickets += LIMITED_PACK.items.tickets;
    state.starlight += LIMITED_PACK.items.starlight;
    SFX.claim();
    toast('限定礼包：钻石 +600 · 星券 +10 · 星辉 +150', 'good', 'gift');
    save();
    refreshAll();
  });
}

function adGems() {
  const rem = FREE_WELFARE.adGems.daily - state.daily.adGems;
  if (rem <= 0) { toast('今日钻石福利已领完，明天再来', 'warn'); return; }
  simulateAd('免费钻石', '观看完激励视频即可领取 ' + FREE_WELFARE.adGems.gems + ' 钻石', () => {
    state.daily.adGems++;
    state.gems += FREE_WELFARE.adGems.gems;
    SFX.claim();
    toast('钻石 +' + FREE_WELFARE.adGems.gems, 'good', 'diamond');
    save();
    refreshAll();
  });
}

function adPull() {
  const rem = FREE_WELFARE.adPull.daily - state.daily.adPull;
  if (rem <= 0) { toast('今日免费单抽已用完，明天再来', 'warn'); return; }
  simulateAd('免费单抽', '观看完激励视频即可免费抽卡 1 次', () => {
    state.daily.adPull++;
    if (currentPool === 'limited' && Date.now() > state.limitedEndsAt) currentPool = 'standard';
    const res = applyPlan(rollPlan(currentPool));
    bumpTask('pull', 1);
    save();
    updateResBar();
    updateDots();
    playGacha('single', [res], currentPool);
  });
}

/* ---------------- 13. MODALS ---------------- */
const modalState = { open: false, closable: true, onClose: null };

function openModal(html, opts = {}) {
  const root = document.getElementById('modal-root');
  if (!root) return;
  const closable = opts.closable !== false;
  root.innerHTML =
    '<div class="modal-mask" data-action="mask-close"></div>' +
    '<div class="modal-card">' +
      (closable ? '<button class="modal-close" data-action="close-modal" aria-label="关闭"><svg><use href="#i-close"/></svg></button>' : '') +
      html +
    '</div>';
  root.classList.add('show');
  root.setAttribute('aria-hidden', 'false');
  modalState.open = true;
  modalState.closable = closable;
  modalState.onClose = opts.onClose || null;
  const card = $('.modal-card', root);
  if (card) {
    card.scrollTop = 0;
    if (opts.fit) card.classList.add('is-detail');
  }
}

function closeModal() {
  const root = document.getElementById('modal-root');
  if (!root || !root.classList.contains('show')) return;
  root.classList.remove('show');
  root.setAttribute('aria-hidden', 'true');
  root.innerHTML = '';
  modalState.open = false;
  if (modalState.onClose) {
    const fn = modalState.onClose;
    modalState.onClose = null;
    fn();
  }
}

function openRates() {
  const rows = ['SSR', 'SR', 'R'].map((k) => {
    const r = RARITY[k];
    return '<div class="rate-row">' +
      '<span class="rr-tag" style="background:linear-gradient(120deg,' + r.color2 + ',' + r.color + ');color:#140a20">' + k + '</span>' +
      '<span class="rr-name">' + r.name + '</span>' +
      '<span class="rr-val">' + r.rate + '%</span>' +
    '</div>';
  }).join('');
  openModal(
    '<div class="modal-title">概率公示</div>' +
    '<div class="modal-sub">50 抽必出 SSR · 十连保底 SR</div>' +
    '<div class="rate-table">' + rows + '</div>' +
    '<ul class="rule-list">' +
      '<li>卡池共 ' + CARDS.length + ' 张，含少女、男角色、宠物、妖怪与 Boss。飞入时统一显示普通卡背，翻开后才见稀有度。</li>' +
      '<li>默认结果以普通 R 卡为主（85%），少数为 SR（13%），较低概率获得 SSR（2%）。</li>' +
      '<li>40 抽起逐步提升 SSR 概率，第 50 抽必出 SSR 彩金流光卡（出 SSR 后重置保底计数）。</li>' +
      '<li>重复获得的卡牌可作为任意主卡升星材料，SR/SSR 同名重复卡更可用于专属觉醒。</li>' +
    '</ul>'
  );
}

function openHistory() {
  const list = state.history.length
    ? state.history.map((h) => {
        const c = CARD_MAP[h.id];
        const r = RARITY[h.rarity];
        const d = new Date(h.t);
        const time = pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
        return '<div class="hist-row">' +
          '<span class="hr-dot" style="background:' + r.color + ';box-shadow:0 0 8px ' + r.color + '"></span>' +
          '<span class="hr-name">' + (c ? c.name : h.id) + ' · ' + (c ? c.title : '') + '</span>' +
          (h.isNew ? '<span class="hr-new">NEW</span>' : '') +
          '<span class="hr-time">' + time + '</span>' +
        '</div>';
      }).join('')
    : '<div class="modal-sub" style="padding:18px 0">还没有抽卡记录，去卡池试试手气吧</div>';
  openModal(
    '<div class="modal-title">抽卡记录</div>' +
    '<div class="modal-sub">最近 40 次 · 累计抽卡 ' + state.totalPulls + ' 次</div>' +
    '<div class="hist-list">' + list + '</div>'
  );
}

function openSettings() {
  const soundOn = state.settings.sound !== false;
  const bgmOn = state.settings.bgm !== false;
  openModal(
    '<div class="modal-title">设置</div>' +
    '<div class="modal-sub">闪光宝贝 · 移动端优化版 v2.0</div>' +
    '<div class="set-list">' +
      '<div class="set-row"><div><b>背景音乐 (BGM)</b><span>大厅舒缓星光 / 战斗燃向旋律</span></div>' +
        '<button class="btn btn-sm ' + (bgmOn ? 'btn-primary' : 'btn-ghost') + '" data-action="toggle-bgm">' + (bgmOn ? '已开启' : '已关闭') + '</button></div>' +
      '<div class="set-row"><div><b>游戏音效 (SFX)</b><span>抽卡爆金、翻卡、战斗打击音效</span></div>' +
        '<button class="btn btn-sm ' + (soundOn ? 'btn-primary' : 'btn-ghost') + '" data-action="toggle-sound">' + (soundOn ? '已开启' : '已关闭') + '</button></div>' +
      '<div class="set-row"><div><b>累计抽卡</b><span>所有卡池合计</span></div><b class="set-val">' + state.totalPulls + ' 次</b></div>' +
      '<div class="set-row"><div><b>SSR 保底计数</b><span>50 抽必出 SSR</span></div><b class="set-val">' + state.pity.ssr + ' / 50</b></div>' +
    '</div>' +
    '<div class="modal-actions">' +
      '<button class="btn btn-ghost" data-action="reset">重置存档</button>' +
      '<button class="btn btn-primary" data-action="close-modal">完成</button>' +
    '</div>'
  );
}

function confirmReset() {
  openModal(
    '<div class="modal-title">重置存档</div>' +
    '<div class="modal-sub">将清空所有已收集的闪光卡牌、钻石与进度，且无法恢复。</div>' +
    '<div class="modal-actions">' +
      '<button class="btn btn-ghost" data-action="close-modal">取消</button>' +
      '<button class="btn btn-primary" data-action="reset-confirm">确认重置</button>' +
    '</div>'
  );
}

/* ---------------- 14. EVENTS ---------------- */
function onAction(action, el) {
  switch (action) {
    case 'settings': openSettings(); break;
    case 'close-modal': closeModal(); break;
    case 'mask-close': if (modalState.closable) closeModal(); break;
    case 'go-shop': closeModal(); go('shop'); break;
    case 'go-book': closeModal(); go('book'); break;
    case 'go-battle': closeModal(); go('battle'); break;
    case 'go-gacha': closeModal(); go('gacha'); break;
    case 'go-task': closeModal(); go('task'); break;
    case 'go-shop-from-modal': closeModal(); go('shop'); break;
    case 'go-signin':
      closeModal(); go('task');
      setTimeout(() => { const p = document.getElementById('signin-panel'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
      break;
    case 'go-freepull':
      closeModal(); go('shop');
      setTimeout(() => { const p = document.getElementById('welfare-sec'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
      break;
    case 'go-limited':
      closeModal(); currentPool = 'limited'; go('gacha'); break;
    case 'showcase-prev':
      scIndex = (scIndex + SHOWCASE_IDS.length - 1) % SHOWCASE_IDS.length;
      SFX.swipe();
      updateShowcase(); restartShowcaseTimer();
      break;
    case 'showcase-next':
      scIndex = (scIndex + 1) % SHOWCASE_IDS.length;
      SFX.swipe();
      updateShowcase(); restartShowcaseTimer();
      break;
    case 'rates': openRates(); break;
    case 'history': openHistory(); break;
    case 'claim-series': claimSeries(el.dataset.series); break;
    case 'book-filter':
      bookFilter = el.dataset.filter || 'ALL';
      SFX.tab();
      renderBook();
      break;
    case 'book-type':
      bookTypeFilter = el.dataset.type || 'ALL';
      SFX.tab();
      renderBook();
      break;
    case 'open-detail': openDetail(el.dataset.card); break;
    case 'detail-tab': {
      detailTab = el.dataset.tab || 'story';
      const fit = document.querySelector('.detail-fit');
      if (fit) {
        fit.querySelectorAll('.detail-tab').forEach((b) => b.classList.toggle('on', b.dataset.tab === detailTab));
        fit.querySelectorAll('.detail-pane').forEach((p) => { p.hidden = p.dataset.pane !== detailTab; });
      }
      SFX.tab();
      break;
    }
    case 'detail-grow': {
      detailGrow = el.dataset.grow || 'level';
      const fit = document.querySelector('.detail-fit');
      if (fit) {
        fit.querySelectorAll('.detail-subtab').forEach((b) => b.classList.toggle('on', b.dataset.grow === detailGrow));
        fit.querySelectorAll('.grow-pane').forEach((p) => { p.hidden = p.dataset.grow !== detailGrow; });
      }
      SFX.tab();
      break;
    }
    case 'toggle-main': toggleMainDeck(el.dataset.card); break;
    case 'toggle-fodder': toggleFodder(el.dataset.card, el.dataset.fodder); break;
    case 'starup': starUp(el.dataset.card); break;
    case 'awaken': awakenCard(el.dataset.card); break;
    case 'levelup': levelUp(el.dataset.card, el.dataset.steps); break;
    case 'flip-detail-card': {
      const cardEl = $('.detail-card-wrap .card');
      if (cardEl) {
        cardEl.classList.toggle('is-flipped');
        SFX.flip();
      }
      break;
    }
    case 'signin': doSignin(); break;
    case 'claim-task': claimTask(el.dataset.task); break;
    case 'claim-chest': claimChest(); break;
    case 'claim-ach': claimAchievement(el.dataset.ach); break;
    case 'buy-monthly': buyMonthly(); break;
    case 'claim-monthly': claimMonthly(); break;
    case 'buy-newbie': buyNewbiePack(); break;
    case 'buy-limited': buyLimitedPack(); break;
    case 'buy-gems': buyGemPack(el.dataset.pack); break;
    case 'confirm-pay': {
      const cb = pendingPay && pendingPay.cb;
      pendingPay = null;
      closeModal();
      if (cb) cb();
      break;
    }
    case 'ad-gems': adGems(); break;
    case 'ad-pull': adPull(); break;
    case 'close-stage': closeStage(); break;
    case 'toggle-bgm': {
      state.settings.bgm = state.settings.bgm === false;
      SFX.setBgmEnabled(state.settings.bgm);
      save();
      updateTopAudioBtn();
      openSettings();
      break;
    }
    case 'toggle-sound': {
      state.settings.sound = state.settings.sound === false;
      SFX.setEnabled(state.settings.sound);
      save();
      updateTopAudioBtn();
      openSettings();
      if (state.settings.sound) SFX.click();
      break;
    }
    case 'toggle-audio-quick': {
      const allOn = state.settings.bgm !== false && state.settings.sound !== false;
      state.settings.bgm = !allOn;
      state.settings.sound = !allOn;
      SFX.setBgmEnabled(state.settings.bgm);
      SFX.setEnabled(state.settings.sound);
      save();
      updateTopAudioBtn();
      toast(allOn ? '已静音音乐与音效' : '已开启音乐与音效', 'info', allOn ? 'music-off' : 'music');
      break;
    }
    case 'reset': confirmReset(); break;
    case 'reset-confirm':
      try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
      location.reload();
      break;
    default:
      if (action && action.indexOf('battle-') === 0 && typeof Battle !== 'undefined') {
        Battle.onAction(action, el);
      }
      break;
  }
}

function bindEvents() {
  document.addEventListener('click', (e) => {
    SFX.unlock();
    const t = e.target.closest('[data-action]');
    if (t) {
      if (t.disabled) return;
      onAction(t.dataset.action, t);
      return;
    }
    const tab = e.target.closest('.tab[data-page]');
    if (tab) {
      if (tab.dataset.page !== currentPage) go(tab.dataset.page);
      return;
    }
  });

  const sw = document.getElementById('pool-switch');
  if (sw) {
    sw.addEventListener('click', (e) => {
      const b = e.target.closest('.pool-tab');
      if (!b || b.dataset.pool === currentPool) return;
      currentPool = b.dataset.pool;
      SFX.tab();
      renderGacha();
    });
  }

  const b1 = document.getElementById('btn-pull1');
  const b10 = document.getElementById('btn-pull10');
  if (b1) b1.addEventListener('click', () => { SFX.unlock(); doPull('single'); });
  if (b10) b10.addEventListener('click', () => { SFX.unlock(); doPull('ten'); });

  const stage = document.getElementById('gacha-stage');
  if (stage) {
    stage.addEventListener('click', (e) => {
      if (e.target.closest('[data-action]')) return;
      if (!stageState.active) return;
      if (stageState.phase === 'spotlight' && stageState.onSpotlightTap) {
        stageState.onSpotlightTap();
        return;
      }
      if (stageState.phase === 'result') closeStage();
      else finishGachaReveal(false);
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modalState.open && modalState.closable) closeModal();
  });
}

/* ---------------- 15. TIMERS ---------------- */
function updateTimers() {
  const left = state.limitedEndsAt - Date.now();
  const txt = left > 0 ? '剩余 ' + fmtLeft(left) : '限定已结束';
  $$('.js-limited-timer').forEach((el) => {
    if (el.closest('.pb-timer') && currentPool !== 'limited') return;
    el.textContent = txt;
  });
}

function startTimers() {
  setInterval(() => {
    if (!state) return;
    const t = todayStr();
    if (!state.daily || state.daily.date !== t) {
      ensureDaily();
      refreshAll();
      if (currentPage === 'home') toast('新的一天，每日任务已刷新', 'info', 'spark');
    }
    updateTimers();
  }, 1000);
  restartShowcaseTimer();
}

/* ---------------- 16. FAST BOOT & PREWARM ---------------- */
function hideBootLoader() {
  const loader = document.getElementById('boot-loader');
  if (!loader || loader.classList.contains('is-done')) return;
  loader.classList.add('is-done');
  setTimeout(() => loader.remove(), 360);
}

function prewarmShowcaseAndHideLoader() {
  const firstUrls = ['assets/webp/ur_guanghui.webp', 'assets/webp/ssr_xinglan.webp', 'assets/webp/ssr_jiguang.webp'];
  const promises = firstUrls.map((url) => new Promise((resolve) => {
    const img = new Image();
    img.onload = resolve;
    img.onerror = resolve;
    img.src = url;
  }));
  const timeout = new Promise((resolve) => setTimeout(resolve, 1100));
  Promise.race([Promise.all(promises), timeout]).then(() => {
    hideBootLoader();
    // Preload remaining WebP cards lazily during idle time
    const rest = CARDS.filter((c) => c.img && c.img.indexOf('assets/webp/') === 0 && !firstUrls.includes(c.img));
    const loadRest = () => {
      rest.forEach((c, idx) => {
        setTimeout(() => { const im = new Image(); im.src = c.img; }, idx * 90);
      });
    };
    if (window.requestIdleCallback) window.requestIdleCallback(loadRest, { timeout: 2000 });
    else setTimeout(loadRest, 900);
  });
}

/* ---------------- 17. INIT ---------------- */
function init() {
  const loaded = loadState();
  hadSave = !!loaded;
  state = loaded || defaultState();
  if (!state.limitedEndsAt) state.limitedEndsAt = Date.now() + 3 * 86400000;
  if (!state.settings) state.settings = { sound: true, bgm: true };
  if (!state.battle) state.battle = (typeof defaultBattleSave === 'function' ? defaultBattleSave() : { cleared: {}, claimed: {}, current: null, wins: 0, losses: 0, history: [] });
  ensureDaily();

  SFX.setEnabled(state.settings.sound !== false);
  SFX.setBgmEnabled(state.settings.bgm !== false);

  Fx.initBg();
  buildShowcase();
  buildNotice();
  bindEvents();
  if (typeof Battle !== 'undefined' && Battle.init) Battle.init();
  refreshAll();
  startTimers();
  prewarmShowcaseAndHideLoader();

  if (!hadSave) {
    setTimeout(() => toast('欢迎来到闪光宝贝！新手首次十连免费', 'good', 'spark'), 750);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
