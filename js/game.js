/* =========================================================
   闪光宝贝 · SHINING BABIES — game.js
   State, economy, 50-pull pity gacha, seamless jelly-deal & burst reveal,
   Collection, draw, growth, tasks, and page rendering.
   ========================================================= */

/* ---------------- 1. utils ---------------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const pad2 = (n) => String(n).padStart(2, '0');

function todayStr(d = new Date()) {
  return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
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

function defaultState() {
  return {
    v: 5,
    createdAt: Date.now(),
    gems: 360,
    tickets: 2,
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
    journey: { starterClaimed: false, lastSupply: '', claimed: {} },
    exploration: ExplorationRules.defaultState(),
    gallery: Gallery.defaultState(),
    studio: Studio.defaultState(),
    limitedEndsAt: 0,
    featuredIndex: 0,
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
  if (!s.journey || typeof s.journey !== 'object') s.journey = {};
  if (!s.journey.claimed || typeof s.journey.claimed !== 'object') s.journey.claimed = {};
  if (!s.signin || typeof s.signin !== 'object') s.signin = { last: '', day: 0 };
  if (s.daily && typeof s.daily.freePullUsed !== 'boolean') s.daily.freePullUsed = s.daily.adPull > 0;
  s.gallery = Gallery.migrate(s.gallery);
  s.studio = Studio.migrate(s.studio, CARD_MAP);
  s.exploration = ExplorationRules.migrate(s.exploration);
  s.v = 5;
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
    state.daily = { date: t, tasks: { login: 1 }, claimed: {}, chest: false, freePullUsed: false };
    save();
  }
}

function bumpTask(id, n = 1) {
  ensureDaily();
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
  const last = state.signin.last;
  const day = Math.max(0, Math.min(7, Number(state.signin.day) || 0));
  if (last === today) return { todayDay: day, claimedUpTo: day, can: false };
  const next = (day % 7) + 1;
  return { todayDay: next, claimedUpTo: next - 1, can: true };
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
  if (Journey.hasClaimable()) return true;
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
  const brand = document.querySelector('.topbar .brand');
  if (brand) {
    const museum = ['home', 'book', 'task', 'shop', 'studio'].includes(page);
    brand.disabled = museum;
    if (museum) {
      brand.removeAttribute('data-action');
      brand.setAttribute('aria-hidden', 'true');
    } else {
      brand.dataset.action = 'settings';
      brand.removeAttribute('aria-hidden');
    }
  }
  switch (page) {
    case 'home': renderHome(); break;
    case 'gacha': renderGacha(); break;
    case 'book': renderBook(); break;
    case 'task': renderTask(); Journey.renderGoals(); break;
    case 'shop': Journey.renderSupply(); break;
    case 'studio': Studio.render(); break;
    case 'exploration': Exploration.paint(); break;
    case 'battle': if (typeof Battle !== 'undefined') Battle.render(); break;
  }
}

function refreshAll() {
  const page = ['home', 'book', 'task', 'shop'].includes(currentPage) ? document.getElementById('page-' + currentPage) : null;
  const active = document.activeElement;
  const focusKey = page && active && page.contains(active) && active.dataset.action
    ? JSON.stringify({ ...active.dataset }) : null;
  updateResBar();
  updateDots();
  updateTopAudioBtn();
  renderPage(currentPage);
  updateTimers();
  if (focusKey && page.classList.contains('active')) {
    const target = Array.from(page.querySelectorAll('[data-action]')).find((el) =>
      !el.disabled && !el.closest('[hidden]') && JSON.stringify({ ...el.dataset }) === focusKey);
    const fallback = page.querySelector('[data-action="claim-task"]:not(:disabled), [data-action="claim-ach"]:not(:disabled), .museum-button:not(:disabled)');
    (target || fallback)?.focus({ preventScroll: true });
  }
}

function go(page, opts = {}) {
  Gallery.close();
  if (currentPage === 'battle' && page !== 'battle' && typeof Battle !== 'undefined' && Battle.abort) {
    Battle.abort();
  }
  currentPage = page;
  $$('.page').forEach((p) => p.classList.toggle('active', p.id === 'page-' + page));
  $$('.tab').forEach((t) => {
    const active = t.dataset.page === (['studio', 'exploration'].includes(page) ? 'home' : page);
    t.classList.toggle('active', active);
    if (active) t.setAttribute('aria-current', ['studio', 'exploration'].includes(page) ? 'location' : 'page'); else t.removeAttribute('aria-current');
  });
  const appEl = document.getElementById('app');
  if (appEl && page !== 'battle') appEl.classList.remove('in-battle-mode');
  const pages = document.getElementById('pages');
  if (pages) pages.scrollTop = 0;
  renderPage(page);
  if (!opts.silent) SFX.tab();
}

function renderHome() {
  Gallery.renderHome();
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
}

/* ---------------- 8. GACHA (50-Pull Pity + Realistic R/SR/SSR Rates) ---------------- */
function isNewbieFree() { return !state.newbieTenPullUsed; }

function isDailyFreePull() { return !state.daily.freePullUsed; }

function drawOdds(pity) {
  if (pity >= PITY.ssr - 1) return { SSR: 1, SR: 0, R: 0 };
  let ssr = RARITY.SSR.rate / 100;
  if (pity >= PITY.ssrSoftStart - 1) {
    const k = (pity - PITY.ssrSoftStart + 2) / (PITY.ssr - PITY.ssrSoftStart + 1);
    ssr = ssr + (1 - ssr) * Math.pow(k, 1.8);
  }
  const sr = Math.min(1 - ssr, RARITY.SR.rate / 100);
  return { SSR: ssr, SR: sr, R: 1 - ssr - sr };
}

function pickRarity() {
  const odds = drawOdds(state.pity.ssr);
  const r = Math.random();
  if (r < odds.SSR) return 'SSR';
  if (r < odds.SSR + odds.SR) return 'SR';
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
  if (stageState.active) return;
  ensureDaily();
  if (syncFeatured() && currentPool === 'limited') {
    renderGacha();
    toast('精选卡池已轮换，请确认当期卡牌', 'info', 'spark');
    return;
  }
  if (kind === 'single') {
    if (isDailyFreePull()) state.daily.freePullUsed = true;
    else {
      if (!canAffordSingle()) { needCurrency('单抽需要 1 张星券或 60 钻石'); return; }
      if (state.tickets >= 1) state.tickets--; else state.gems -= PULL_COST.single;
    }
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
  playGacha(kind, results);
}

function needCurrency(msg) {
  SFX.error();
  toast(msg, 'warn', 'diamond');
  openModal(
    '<div class="modal-title">余额不足</div>' +
    '<div class="modal-sub">' + msg + '</div>' +
    '<div class="modal-body" style="text-align:center">领取每日补给，或继续挑战主线获取星券与钻石。</div>' +
    '<div class="modal-actions"><button class="btn btn-ghost" data-action="close-modal">再想想</button>' +
    '<button class="btn btn-primary" data-action="go-shop">查看补给</button></div>'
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
    const upCard = CARD_MAP[pool.up || 'ur_guanghui'];
    banner.innerHTML =
      '<div class="pb-inner">' +
        '<div class="pb-text">' +
          '<div class="pb-kicker">' + pool.en + '</div>' +
          '<div class="pb-name">' + pool.name + '</div>' +
          '<div class="pb-up">' + (pool.up ? 'UP <b>' + upCard.name + ' · ' + CARD_ROLES[upCard.role].name + ' SSR</b>' : '全 ' + CARDS.length + ' 卡 · <b>少女与灵宠</b>') + '</div>' +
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
  if (c1) {
    c1.innerHTML = isDailyFreePull() ? '<span class="free">今日免费</span>' :
      (state.tickets >= 1 ? '<svg><use href="#i-ticket"/></svg>1' : '<svg><use href="#i-diamond"/></svg>' + PULL_COST.single);
  }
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

/* ---------------- 9. GACHA STAGE ---------------- */
let gachaToken = 0;
let stageState = { active: false, phase: 'idle' };
const stageTimers = new Map();

function clearStageTimers() {
  stageTimers.forEach((resolve, timer) => {
    clearTimeout(timer);
    resolve(false);
  });
  stageTimers.clear();
}

function stageDelay(ms, token) {
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      stageTimers.delete(timer);
      resolve(gachaToken === token && stageState.active);
    }, ms);
    stageTimers.set(timer, resolve);
  });
}

function setGachaHint(text) {
  const hint = document.getElementById('gs-hint');
  if (hint) hint.textContent = text;
}

function rarityColors(r) {
  switch (r) {
    case 'SSR': return ['255,211,126', '113,221,192', '255,240,193', '235,255,244'];
    case 'SR':  return ['255,211,126', '213,163,81', '255,240,193'];
    default:    return ['158,215,197', '211,238,222'];
  }
}

function topRarity(results) {
  return results.reduce((a, b) => (RARITY[a.rarity].order >= RARITY[b.rarity].order ? a : b)).rarity;
}

function clearGachaFocus() {
  const focus = document.getElementById('gs-focus');
  if (!focus) return;
  focus.hidden = true;
  focus.classList.remove('is-visible', 'is-ready');
  focus.querySelector('.gs-focus-photo')?.replaceChildren();
}

async function showGachaFocus(node, token) {
  const focus = document.getElementById('gs-focus');
  const photo = focus?.querySelector('.gs-focus-photo');
  const name = focus?.querySelector('.gs-focus-name');
  if (!focus || !photo || !name || !node) return true;

  const source = node.el.getBoundingClientRect();
  const card = node.el.cloneNode(true);
  card.classList.remove('is-flipped', 'is-flipping', 'is-burst-r', 'is-burst-sr', 'is-burst-ssr');
  card.classList.add('is-fast-reveal');
  card.dataset.size = 'lg';
  delete card.dataset.fx;
  card.style.setProperty('--cw', '100%');
  card.style.setProperty('--fs', '16px');
  photo.replaceChildren(card);
  name.textContent = node.res.rarity + ' · ' + node.res.card.name;
  focus.dataset.rarity = node.res.rarity;
  focus.hidden = false;
  const destination = photo.getBoundingClientRect();
  if (!source.width || !destination.width) { clearGachaFocus(); return true; }
  photo.style.setProperty('--from-x', (source.left + source.width / 2 - destination.left - destination.width / 2) + 'px');
  photo.style.setProperty('--from-y', (source.top + source.height / 2 - destination.top - destination.height / 2) + 'px');
  photo.style.setProperty('--from-scale-x', String(source.width / destination.width));
  photo.style.setProperty('--from-scale-y', String(source.height / destination.height));
  if (!(await stageDelay(35, token))) return false;
  focus.classList.add('is-ready', 'is-visible');
  if (!(await stageDelay(node.res.rarity === 'SSR' ? 950 : 720, token))) return false;
  focus.classList.remove('is-visible');
  if (!(await stageDelay(300, token))) return false;
  clearGachaFocus();
  return true;
}

function revealOneCard(node, isTen, effects, onImpact = false) {
  if (!node || node.revealed) return;
  node.revealed = true;
  const r = node.res.rarity;
  const el = node.el;
  el.dataset.rarity = r;
  const cell = node.cell;
  cell.dataset.rarity = r;
  el.classList.toggle('is-flipping', effects && !onImpact);
  el.classList.toggle('is-fast-reveal', !effects || onImpact);
  el.classList.remove('is-ordinary', 'is-flipped');
  cell.classList.add('is-revealed');
  if (!effects) return;

  const rect = el.getBoundingClientRect();
  const cx = rect.width ? (rect.left + rect.width / 2) : window.innerWidth / 2;
  const cy = rect.height ? (rect.top + rect.height / 2) : window.innerHeight * 0.45;

  if (r === 'SSR') {
    el.classList.add('is-burst-ssr');
    SFX.ssrBurst();
    Fx.burst(rarityColors('SSR'), { x: cx, y: cy, count: isTen ? 58 : 105, power: 1.22 });
  } else if (r === 'SR') {
    el.classList.add('is-burst-sr');
    SFX.reveal('SR');
    Fx.burst(rarityColors('SR'), { x: cx, y: cy, count: isTen ? 32 : 64, power: 0.92 });
  } else {
    el.classList.add('is-burst-r');
    SFX.flip();
    Fx.burst(rarityColors('R'), { x: cx, y: cy, count: isTen ? 12 : 24, power: 0.5 });
  }

}

function playGacha(kind, results) {
  const stage = document.getElementById('gacha-stage');
  const content = document.getElementById('gs-content');
  if (!stage || !content) return;
  const app = document.getElementById('app');
  const returnFocus = document.activeElement;

  const top = topRarity(results);
  clearStageTimers();
  clearGachaFocus();
  Fx.clearBurst();
  content.innerHTML = '';
  stage.querySelector('.gs-flash')?.classList.remove('is-go');

  stage.dataset.rarity = 'R';
  stage.dataset.phase = 'meteor';
  document.getElementById('gs-title').textContent = '星辉共鸣';
  stage.classList.add('active');
  stage.inert = false;
  stage.setAttribute('aria-hidden', 'false');
  setGachaHint('星盘正在汇聚星辉');
  const skip = document.getElementById('gs-skip');
  if (skip) skip.hidden = false;
  if (app) app.inert = true;
  skip?.focus({ preventScroll: true });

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
  stageState = { active: true, phase: 'meteor', nodes: cardNodes, footEl, flight: null, returnFocus };
  SFX.open();
  runGachaSequence(token, kind, top);
}

async function runGachaSequence(token, kind, top) {
  const stage = document.getElementById('gacha-stage');
  const flightHost = document.getElementById('gs-flight');
  const canvas = document.getElementById('gs-flight-canvas');
  if (!canvas || !flightHost) { finishGachaReveal(true); return; }

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const nodes = stageState.nodes;
  flightHost.hidden = false;
  stageState.flight = MeteorFlight.play(canvas, nodes.map((node) => node.el), (index) => {
    if (token !== gachaToken) return;
    const node = nodes[index];
    node.cell.classList.remove('is-wait');
    node.cell.classList.add('is-landed');
    if (kind === 'ten' && !reducedMotion) {
      if (index === 0) setGachaHint('星辉显现');
      revealOneCard(node, true, true, true);
    } else if (!reducedMotion && (index === 0 || index === nodes.length - 1)) {
      SFX.jellyLand();
    }
  }, { rarity: top });

  const landed = await stageState.flight.finished;
  if (!landed || gachaToken !== token) return;
  stageState.flight = null;
  flightHost.hidden = true;
  stage.dataset.phase = 'flipping';
  stage.dataset.rarity = top;
  stageState.phase = 'flipping';
  setGachaHint('星辉显现');
  if (reducedMotion) {
    finishGachaReveal(true);
    return;
  }

  if (kind === 'ten') {
    if (top !== 'R') {
      if (!(await stageDelay(280, token))) return;
      const featured = nodes.find(node => node.res.rarity === top);
      if (!(await showGachaFocus(featured, token))) return;
    }
    if (await stageDelay(310, token)) finishGachaReveal(true);
    return;
  }

  stage.querySelector('.gs-flash')?.classList.add('is-go');
  SFX.burst();
  if (!(await stageDelay(115, token))) return;
  for (const node of nodes) {
    revealOneCard(node, kind === 'ten', true);
    const gap = node.res.rarity === 'SSR' ? 225 : node.res.rarity === 'SR' ? 145 : 85;
    if (!(await stageDelay(gap, token))) return;
  }
  if (await stageDelay(310, token)) finishGachaReveal(true);
}

function finishGachaReveal(fromSequence) {
  const stage = document.getElementById('gacha-stage');
  if (!stage || !stageState.active || stageState.phase === 'result') return;
  if (!fromSequence) gachaToken++;
  clearStageTimers();
  clearGachaFocus();
  stageState.flight?.cancel();
  stageState.flight = null;
  const flightHost = document.getElementById('gs-flight');
  if (flightHost) flightHost.hidden = true;
  if (!fromSequence) {
    Fx.clearBurst();
    stage.querySelector('.gs-flash')?.classList.remove('is-go');
  }

  stage.dataset.rarity = topRarity(stageState.nodes.map((node) => node.res));
  stageState.nodes.forEach((node) => {
    node.cell.classList.remove('is-wait', 'is-landed');
    if (!fromSequence) {
      node.el.classList.add('is-fast-reveal');
      node.el.classList.remove('is-flipping', 'is-burst-r', 'is-burst-sr', 'is-burst-ssr');
    }
    revealOneCard(node, false, false);
    node.cell.addEventListener('click', (event) => {
      event.stopPropagation();
      if (stageState.phase === 'result') openDetail(node.res.card.id);
    });
  });

  stage.dataset.phase = 'result';
  document.getElementById('gs-title').textContent = '共鸣结果';
  stageState.phase = 'result';
  stageState.footEl?.classList.remove('is-hidden');
  const skip = document.getElementById('gs-skip');
  if (skip) {
    const hadFocus = document.activeElement === skip;
    skip.hidden = true;
    if (hadFocus) stageState.footEl?.querySelector('.btn-res')?.focus({ preventScroll: true });
  }
  refreshAll();
}

function closeStage() {
  const stage = document.getElementById('gacha-stage');
  if (!stage || stageState.phase !== 'result') return;
  const token = ++gachaToken;
  const returnFocus = stageState.returnFocus;
  stage.classList.remove('active');
  stage.dataset.phase = 'idle';
  stage.inert = true;
  stage.setAttribute('aria-hidden', 'true');
  stageState = { active: false, phase: 'idle' };
  const app = document.getElementById('app');
  if (app) app.inert = false;
  if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
  SFX.tab();
  setTimeout(() => {
    if (token !== gachaToken) return;
    Fx.clearBurst();
    document.getElementById('gs-content')?.replaceChildren();
  }, 280);
  refreshAll();
}

/* ---------------- 10. COLLECTION (卡集：类型+稀有度筛选、重复卡升星、SR/SSR觉醒) ---------------- */
let bookFilter = 'ALL';
let bookTypeFilter = 'ALL';
let detailTab = 'story';
let detailGrow = 'level';

let bookScope = 'owned';
let bookSeries = 'ALL';
let bookSearch = '';
let bookSeriesView = 'cards';
let bookFiltersOpen = false;

function renderBook() {
  Gallery.renderBook();
  const owned = ownedCount(), total = CARDS.length;
  const setTxt = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  setTxt('book-count', owned);
  setTxt('book-total', '/ ' + total + ' 已拥有');
  setTxt('book-percent', Math.round(owned / total * 100) + '%');
  setTxt('book-power', fmtNum(totalPower()));
  setTxt('book-dupes', totalDupes());
  const ring = document.getElementById('book-ring-fg');
  if (ring) ring.style.strokeDashoffset = String(2 * Math.PI * 18 * (1 - owned / total));
  const host = document.getElementById('book-filter');
  if (!host) return;
  const scopes = [['owned', '已收藏'], ['all', '全图鉴'], ['series', '系列']];
  const types = [['ALL', '全类型'], ['girl', '少女'], ['boy', '男角色'], ['pet', '灵宠'], ['monster', '怪物']];
  const rarities = [['ALL', '全稀有度'], ['R', 'R'], ['SR', 'SR'], ['SSR', 'SSR']];
  const opts = (arr, value) => arr.map(([key, label]) => '<option value="' + key + '"' + (key === value ? ' selected' : '') + '>' + label + '</option>').join('');
  host.innerHTML = '<div class="museum-tabs" aria-label="图鉴范围">' + scopes.map(([key, label]) =>
    '<button data-action="book-scope" data-scope="' + key + '" aria-pressed="' + (bookScope === key) + '">' + label + '</button>').join('') +
    '</div>' + (bookScope === 'series' ? '<div class="book-view-switch"><button class="museum-button" data-action="book-series-view" data-view="cards" aria-pressed="' + (bookSeriesView === 'cards') + '">系列卡牌</button><button class="museum-button" data-action="book-series-view" data-view="rewards" aria-pressed="' + (bookSeriesView === 'rewards') + '">羁绊奖励</button></div>' : '') +
    '<details class="book-filter-fold"' + (bookFiltersOpen ? ' open' : '') + '><summary aria-label="筛选与搜索">筛选</summary><div class="museum-filters"><label>搜索<input id="book-search" type="search" placeholder="名称或称号" value="' +
    Studio.escapeHtml(bookSearch) + '"></label><label>类型<select id="book-type-select">' + opts(types, bookTypeFilter) +
    '</select></label><label>稀有度<select id="book-rarity-select">' + opts(rarities, bookFilter) +
    '</select></label>' + (bookScope === 'series' ? '<label>系列<select id="book-series-select">' +
    opts([['ALL', '全部系列'], ...Object.values(SERIES).map((x) => [x.id, x.name])], bookSeries) + '</select></label>' : '') +
    '<button type="button" class="museum-button book-clear" data-action="book-clear">清空筛选</button></div>';
  renderBookGrid();
}

function renderBookGrid() {
  const host = document.getElementById('book-series');
  if (!host) return;
  host.innerHTML = '';
  const query = bookSearch.trim().toLocaleLowerCase();
  const matches = CARDS.filter((card) =>
    (bookScope !== 'owned' || state.owned[card.id]) &&
    (bookScope !== 'series' || bookSeries === 'ALL' || card.series === bookSeries) &&
    (bookFilter === 'ALL' || card.rarity === bookFilter) &&
    (bookTypeFilter === 'ALL' || card.type === bookTypeFilter) &&
    (!query || (card.name + ' ' + card.title).toLocaleLowerCase().includes(query))
  ).sort((a, b) => Number(!!state.owned[b.id]) - Number(!!state.owned[a.id]) || RARITY[b.rarity].order - RARITY[a.rarity].order);
  const layout = ScreenPages.bookLayout(bookScope === 'series');
  const page = ScreenPages.slice(matches, 'book', layout.size);
  const section = document.createElement('section');
  section.className = 'museum-panel museum-catalog';
  section.innerHTML = '<div class="museum-section-heading"><h3>' + (bookScope === 'owned' ? '我的收藏' : '馆藏目录') +
    '</h3><small>' + matches.length + ' 张</small>' + ScreenPages.controls(page) + '</div>';
  if (!matches.length) {
    const empty = document.createElement('p');
    empty.className = 'museum-muted';
    empty.textContent = bookScope === 'owned' && !ownedCount() ? '还没有收藏。可以先领取飞天，或前往全图鉴查看。' : '没有符合筛选条件的卡牌。';
    const actions = document.createElement('div');
    actions.className = 'book-empty-actions';
    if (bookScope === 'owned' && !ownedCount()) {
      const intro = document.createElement('div');
      intro.className = 'book-empty';
      intro.innerHTML = '<img src="' + CARD_MAP.beauty_feitian.img + '" alt="">';
      intro.appendChild(empty);
      section.appendChild(intro);
      const claim = document.createElement('button');
      claim.className = 'museum-button primary';
      claim.dataset.action = 'gallery-open-hero';
      claim.textContent = '免费领取飞天';
      actions.appendChild(claim);
    } else section.appendChild(empty);
    const next = document.createElement('button');
    next.type = 'button';
    next.className = 'museum-button';
    next.dataset.action = bookScope === 'owned' && !ownedCount() ? 'book-show-all' : 'book-clear';
    next.textContent = bookScope === 'owned' && !ownedCount() ? '查看全图鉴' : '清空筛选';
    actions.appendChild(next);
    section.appendChild(actions);
  } else {
    const grid = document.createElement('div');
    grid.className = 'museum-card-grid';
    grid.style.setProperty('--book-columns', String(layout.cols));
    grid.style.setProperty('--book-card-width', layout.width + 'px');
    page.items.forEach((card) => {
      const own = state.owned[card.id];
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'museum-card-entry';
      cell.dataset.action = own ? 'open-detail' : 'gallery-view';
      cell.dataset.card = card.id;
      cell.appendChild(CardView.el(card, { size: 'xs', lite: true, stars: own?.star || 0,
        level: own?.level || null, awake: own?.awake || 0, isMain: state.mainDeck.includes(card.id) }));
      const caption = document.createElement('span');
      caption.className = 'museum-card-caption';
      caption.textContent = card.name + ' · ' + CARD_TYPES[card.type].name + (own ? '' : ' · 未收藏');
      cell.appendChild(caption);
      grid.appendChild(cell);
    });
    section.appendChild(grid);
  }
  if (bookScope === 'series' && bookSeriesView === 'rewards') {
    const rewards = document.createElement('section');
    rewards.className = 'museum-panel museum-series-rewards';
    rewards.innerHTML = '<div class="museum-section-heading"><h3>系列羁绊奖励</h3></div>';
    const seriesPage = ScreenPages.slice(Object.values(SERIES).filter((s) => bookSeries === 'ALL' || s.id === bookSeries), 'series', ScreenPages.rowSize());
    seriesPage.items.forEach((series) => {
      const count = seriesOwned(series.id), total = seriesCards(series.id).length;
      const claimed = !!state.seriesClaimed[series.id];
      const row = document.createElement('div');
      row.className = 'book-bonus-row';
      row.innerHTML = '<div class="bbr-info"><b>' + series.name + ' · ' + count + '/' + total + '</b><span>' +
        series.desc + ' · 奖励 ' + rewardText(series.reward) + '</span><span class="series-progress"><i style="width:' +
        (total ? count / total * 100 : 0) + '%"></i></span></div><button class="museum-button" data-action="claim-series" data-series="' +
        series.id + '"' + (claimed || count !== total ? ' disabled' : '') + '>' + (claimed ? '已领取' : count === total ? '领取奖励' : '未集齐') + '</button>';
      rewards.appendChild(row);
    });
    rewards.insertAdjacentHTML('beforeend', ScreenPages.controls(seriesPage));
    host.appendChild(rewards);
  } else {
    host.appendChild(section);
  }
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

function openDetail(cardId) {
  const card = CARD_MAP[cardId];
  if (!card) return;
  const own = state.owned[cardId];
  const canView = card.type === 'girl' || card.type === 'pet';
  const r = RARITY[card.rarity];
  const star = own ? own.star : 0;
  const level = own ? (own.level || 1) : 1;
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
      (['home', 'book', 'task', 'shop', 'studio'].includes(currentPage) ? '<div class="detail-heading"><span class="museum-kicker">馆藏档案</span><h2>卡牌详情</h2></div>' : '') +
      '<div class="detail-top">' +
        '<div class="detail-card-wrap"></div>' +
        '<div class="detail-btn-row">' +
          (canView ? '<button class="btn btn-ghost btn-sm" data-action="gallery-view" data-card="' + card.id + '">全屏鉴赏</button>' :
            '<button class="btn btn-ghost btn-sm" data-action="flip-detail-card">翻转卡背</button>' +
            (currentPage === 'book' ? '<button class="btn btn-ghost btn-sm" data-action="gallery-view" data-card="' + card.id + '">全屏鉴赏</button>' : '')) +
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
          '<div class="ds-cell"><span>等级</span><b>Lv.' + (own ? level : '-') + '</b></div>' +
          '<div class="ds-cell"><span>星级</span><b>' + (own ? own.star : '-') + ' / 5</b></div>' +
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
      level: own ? level : null,
      awake,
      locked: !own,
      style: '--cw:148px;--fs:12px',
    }));
  }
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
  bumpTask('star', 1);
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

function claimReadyTasks() {
  ensureDaily();
  const ready = DAILY_TASKS.filter((t) => (state.daily.tasks[t.id] || 0) >= (t.target || 1) && !state.daily.claimed[t.id]);
  if (!ready.length) return;
  const rewards = [];
  ready.forEach((t) => {
    state.daily.claimed[t.id] = true;
    rewards.push(...grantReward(t.reward));
  });
  save(); SFX.claim();
  toast('已领取 ' + ready.length + ' 项任务 · ' + rewards.join(' · '), 'good', 'check');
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
  return { login: 'home', pull: 'spark', battleWin: 'swords', star: 'star4' }[id] || 'task';
}

function taskRewardHtml(r) {
  let html = '';
  if (r.gems) html += '<span class="task-reward"><svg><use href="#i-diamond"/></svg>' + r.gems + '</span> ';
  if (r.tickets) html += '<span class="task-reward"><svg><use href="#i-ticket"/></svg>' + r.tickets + '</span> ';
  if (r.starlight) html += '<span class="task-reward"><svg><use href="#i-star4"/></svg>' + r.starlight + '</span> ';
  if (r.sr) html += '<span class="task-reward"><svg><use href="#i-spark"/></svg>SR</span> ';
  return html;
}

let taskSection = 'daily';
function selectTaskSection(section) {
  if (!['daily', 'goals', 'signin', 'achieve'].includes(section)) return;
  taskSection = section;
  const panels = { daily: 'daily-panel', goals: 'journey-goals', signin: 'signin-panel', achieve: 'achieve-panel' };
  Object.entries(panels).forEach(([key, id]) => {
    const panel = document.getElementById(id);
    if (panel) panel.hidden = key !== section;
  });
  document.querySelectorAll('.task-segments button').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.section === section));
  });
}
function taskSectionStatus(section, label) {
  const el = document.getElementById('task-count-' + section);
  if (el) el.textContent = label;
}

function renderTask() {
  const st = signinState();
  const dailyReady = DAILY_TASKS.filter((t) => (state.daily.tasks[t.id] || 0) >= (t.target || 1) && !state.daily.claimed[t.id]).length;
  const chestReadyCount = activityPoints() >= 100 && !state.daily.chest ? 1 : 0;
  const achReady = ACHIEVEMENTS.filter((a) => !state.achievements[a.id] && achProgress(a)[0] >= achProgress(a)[1]).length;
  const bannerReady = document.getElementById('task-banner-ready');
  const bannerActivity = document.getElementById('task-banner-activity');
  const bannerMeter = document.querySelector('.museum-task-meter');
  const points = activityPoints();
  if (bannerReady) bannerReady.textContent = '每日可领取 ' + (dailyReady + chestReadyCount) + ' 项';
  if (bannerActivity) bannerActivity.textContent = '活跃 ' + points + ' / 100';
  if (bannerMeter) {
    const percent = Math.max(0, Math.min(100, points));
    bannerMeter.setAttribute('aria-valuenow', String(percent));
    bannerMeter.querySelector('i').style.width = percent + '%';
  }
  taskSectionStatus('daily', dailyReady + chestReadyCount ? String(dailyReady + chestReadyCount) : '');
  taskSectionStatus('signin', st.can ? '可领' : '已签');
  taskSectionStatus('achieve', achReady ? String(achReady) : '');
  selectTaskSection(taskSection);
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
      return '<div class="sign-cell' + (claimed ? ' claimed' : '') + (isToday ? ' today' : '') + (r.day === 7 ? ' day7' : '') + '"' +
        (isToday ? ' aria-current="date"' : '') + '>' +
        '<span class="sc-day">第' + r.day + '天' + (isToday ? ' · 今日' : '') + '</span>' +
        '<span class="sc-ico ' + cls + '"><svg><use href="#' + ico + '"/></svg></span>' +
        '<span class="sc-num">' + num + '</span>' +
        '<span class="sc-stamp"><svg><use href="#i-check"/></svg></span>' +
      '</div>';
    }).join('');
    signHost.innerHTML =
      '<div class="glass panel">' +
        '<div class="panel-head">' +
          '<div class="panel-title"><svg><use href="#i-gift"/></svg>每日签到</div>' +
          '<div class="panel-sub">累计签到 7 天领随机 SR</div>' +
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
      const next = { pull: ['go-gacha', '前往卡池'], battleWin: ['journey-continue', '前往远征'],
        star: ownedCount() ? ['journey-train', '前往培养'] : ['gallery-open-hero', '领取飞天'] }[t.id];
      return { group: claimed ? 'claimed' : done ? 'ready' : 'progress', html: '<div class="task-row' + (done && !claimed ? ' task-ready' : '') + '">' +
        '<div class="task-ico"><svg><use href="#i-' + taskIcon(t.id) + '"/></svg></div>' +
        '<div class="task-main">' +
          '<div class="task-name">' + t.name + '<span class="task-pts">+' + t.points + ' 活跃</span></div>' +
          '<div class="task-desc">' + t.desc + '</div>' +
          '<div class="task-progress"><span>进度 ' + cur + '/' + target + '</span><i><b style="width:' + (cur / target * 100) + '%"></b></i></div>' +
          '<div class="task-meta"><span>奖励 ' + taskRewardHtml(t.reward) + '</span></div>' +
        '</div>' +
        (!done && next ? '<button class="btn btn-sm btn-ghost" data-action="' + next[0] + '">' + next[1] + '</button>' :
          '<button class="btn btn-sm ' + btnCls + '" data-action="claim-task" data-task="' + t.id + '"' + ((!done || claimed) ? ' disabled' : '') + '>' + btnTxt + '</button>') +
      '</div>' };
    });
    const ordered = ['ready', 'progress', 'claimed'].flatMap((key) => rows.filter((row) => row.group === key));
    const taskPage = ScreenPages.slice(ordered, 'daily-tasks', ScreenPages.rowSize());
    const groups = taskPage.items.map((item) => '<section class="museum-task-group">' + item.html + '</section>').join('') +
      ScreenPages.controls(taskPage);
    dailyHost.innerHTML =
      '<div class="glass panel">' +
        '<div class="panel-head">' +
          '<div class="panel-title"><svg><use href="#i-task"/></svg>每日任务</div>' +
          '<button class="museum-button" data-action="claim-ready-tasks"' + (dailyReady ? '' : ' disabled') + '>一键领取</button>' +
        '</div>' +
        '<div class="activity-row">' +
          '<div class="activity-bar"><i style="width:' + Math.min(100, pts) + '%"></i></div>' +
          '<div class="activity-num"><b>' + pts + '</b> / 100</div>' +
          '<button class="chest-btn' + (chestReady ? ' ready' : '') + (chestClaimed ? ' claimed' : '') + '" data-action="claim-chest"' + ((!chestReady || chestClaimed) ? ' disabled' : '') + '>' +
            '<svg><use href="#i-gift"/></svg>' + (chestClaimed ? '宝箱已领取' : chestReady ? '领取活跃宝箱' : '宝箱未解锁') +
          '</button>' +
        '</div>' +
        '<p class="museum-muted chest-reward">活跃达到 100 可领取 · ' + rewardText(DAILY_CHEST) + '</p>' +
        '<div class="task-list">' + groups + '</div>' +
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
      return { group: claimed ? 'claimed' : done ? 'ready' : 'progress', html: '<div class="task-row ach-row' + (done && !claimed ? ' task-ready' : '') + '">' +
        '<div class="task-ico"><svg><use href="#i-crown"/></svg></div>' +
        '<div class="task-main">' +
          '<div class="task-name">' + a.name + '</div>' +
          '<div class="task-desc">' + a.desc + '</div>' +
          '<div class="task-progress"><span>进度 ' + fmtNum(pr[0]) + ' / ' + fmtNum(pr[1]) + '</span><i><b style="width:' +
            Math.min(100, pr[0] / pr[1] * 100) + '%"></b></i></div>' +
          '<div class="task-meta"><span>奖励 ' + taskRewardHtml(a.reward) + '</span></div>' +
        '</div>' +
        '<button class="btn btn-sm ' + btnCls + '" data-action="claim-ach" data-ach="' + a.id + '"' + ((!done || claimed) ? ' disabled' : '') + '>' + btnTxt + '</button>' +
      '</div>' };
    });
    const ordered = ['ready', 'progress', 'claimed'].flatMap((key) => rows.filter((row) => row.group === key));
    const achPage = ScreenPages.slice(ordered, 'achievements', ScreenPages.rowSize());
    const groups = achPage.items.map((item) => '<section class="museum-task-group">' + item.html + '</section>').join('') +
      ScreenPages.controls(achPage);
    achHost.innerHTML =
      '<div class="glass panel">' +
        '<div class="panel-head">' +
          '<div class="panel-title"><svg><use href="#i-crown"/></svg>成就殿堂</div>' +
          '<div class="panel-sub">永久有效</div>' +
        '</div>' +
        '<div class="task-list">' + groups + '</div>' +
      '</div>';
  }
}

/* ---------------- 13. MODALS ---------------- */
const modalState = { open: false, closable: true, onClose: null };

function openModal(html, opts = {}) {
  const root = document.getElementById('modal-root');
  if (!root) return;
  const closable = opts.closable !== false;
  root.classList.toggle('museum-modal', ['home', 'book', 'task', 'shop', 'studio'].includes(currentPage));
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
  root.classList.remove('museum-modal');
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
  const odds = drawOdds(state.pity.ssr);
  const pool = POOLS[currentPool];
  const rows = ['SSR', 'SR', 'R'].map((k) => {
    const r = RARITY[k];
    return '<div class="rate-row">' +
      '<span class="rr-tag" style="background:linear-gradient(120deg,' + r.color2 + ',' + r.color + ');color:#140a20">' + k + '</span>' +
      '<span class="rr-name">' + r.name + '</span>' +
      '<span class="rr-val">' + (odds[k] * 100).toFixed(2).replace(/\.?0+$/, '') + '%</span>' +
    '</div>';
  }).join('');
  openModal(
    '<div class="modal-title">概率公示</div>' +
    '<div class="modal-sub">下一抽概率 · 单抽和十连共用 SSR 保底</div>' +
    '<div class="rate-table">' + rows + '</div>' +
    '<ul class="rule-list">' +
      '<li>卡池共 ' + CARDS.length + ' 张，含少女、男角色、宠物、妖怪与 Boss。飞入时统一显示普通卡背，翻开后才见稀有度。</li>' +
      '<li>基础概率为 R 85%、SR 13%、SSR 2%。上表已计入当前 SSR 保底。</li>' +
      '<li>40 抽起逐步提升 SSR 概率，第 50 抽必出 SSR 彩金流光卡（出 SSR 后重置保底计数）。</li>' +
      '<li>若十连未出现 SR 或 SSR，其中一张会替换为 SR。常驻与精选共用保底。' +
        (pool.up ? '当期精选「' + CARD_MAP[pool.up].name + '」占抽到 SSR 时的 50%。' : '同稀有度的卡牌等概率抽取。') + '</li>' +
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
    '<div class="settings-heading"><span class="museum-kicker">馆务设置</span><div class="modal-title">设置与存档</div></div>' +
    '<div class="modal-sub">管理声音与本地游戏进度</div>' +
    '<div class="set-list">' +
      '<h3 class="settings-section">声音</h3>' +
      '<div class="set-row"><div><b>背景音乐 (BGM)</b><span>大厅舒缓星光 / 战斗燃向旋律</span></div>' +
        '<button class="btn btn-sm ' + (bgmOn ? 'btn-primary' : 'btn-ghost') + '" aria-pressed="' + bgmOn + '" data-action="toggle-bgm">' + (bgmOn ? '已开启' : '已关闭') + '</button></div>' +
      '<div class="set-row"><div><b>游戏音效 (SFX)</b><span>抽卡爆金、翻卡、战斗打击音效</span></div>' +
        '<button class="btn btn-sm ' + (soundOn ? 'btn-primary' : 'btn-ghost') + '" aria-pressed="' + soundOn + '" data-action="toggle-sound">' + (soundOn ? '已开启' : '已关闭') + '</button></div>' +
      '<h3 class="settings-section">存档记录</h3>' +
      '<div class="set-row"><div><b>累计抽卡</b><span>所有卡池合计</span></div><b class="set-val">' + state.totalPulls + ' 次</b></div>' +
      '<div class="set-row"><div><b>SSR 保底计数</b><span>50 抽必出 SSR</span></div><b class="set-val">' + state.pity.ssr + ' / 50</b></div>' +
    '</div>' +
    '<div class="modal-actions">' +
      '<button class="btn btn-ghost settings-reset" data-action="reset">重置存档</button>' +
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
  if (action === 'explore-enter') { Exploration.open(); return; }
  if (action === 'explore-library') { Exploration.openCatalog(); return; }
  if (action && action.startsWith('explore-')) { Exploration.handle(action, el); return; }
  if (action === 'screen-page') {
    const key = el.dataset.key;
    ScreenPages.set(key, el.dataset.index);
    if (currentPage === 'book') renderBookGrid();
    else if (currentPage === 'task') { renderTask(); Journey.renderGoals(); }
    else if (currentPage === 'shop') Journey.renderSupply();
    const host = document.getElementById('page-' + currentPage);
    const candidates = host && Array.from(host.querySelectorAll('[data-action="screen-page"]')).filter((b) => b.dataset.key === key && !b.disabled);
    (candidates?.find((b) => b.dataset.index === el.dataset.index) || candidates?.[0])?.focus({ preventScroll: true });
    SFX.tab();
    return;
  }
  if (action && action.startsWith('studio-')) { Studio.handle(action, el); return; }
  if (action && action.startsWith('gallery-')) {
    if (modalState.open) closeModal();
    Gallery.handle(action, el);
    return;
  }
  switch (action) {
    case 'settings': openSettings(); break;
    case 'close-modal': closeModal(); break;
    case 'mask-close': if (modalState.closable) closeModal(); break;
    case 'supply-tab':
      Journey.setSupplyTab(el.dataset.tab);
      document.querySelector('[data-action="supply-tab"][data-tab="' + el.dataset.tab + '"]')?.focus({ preventScroll: true });
      break;
    case 'go-shop': closeModal(); go('shop'); break;
    case 'go-home': closeModal(); go('home'); break;
    case 'go-book': closeModal(); go('book'); break;
    case 'go-battle': closeModal(); go('battle'); break;
    case 'go-gacha': closeModal(); go('gacha'); break;
    case 'go-task': closeModal(); go('task'); break;
    case 'go-studio': closeModal(); go('studio'); break;
    case 'go-task-section':
      closeModal(); go('task'); selectTaskSection(el.dataset.section);
      break;
    case 'go-signin':
      closeModal(); go('task'); selectTaskSection('signin');
      break;
    case 'rates': openRates(); break;
    case 'history': openHistory(); break;
    case 'claim-series': claimSeries(el.dataset.series); break;
    case 'book-filter':
      bookFilter = el.dataset.filter || 'ALL';
      SFX.tab();
      renderBook();
      break;
    case 'book-scope':
      if (['owned', 'all', 'series'].includes(el.dataset.scope)) bookScope = el.dataset.scope;
      bookSeriesView = 'cards'; ScreenPages.reset('book');
      SFX.tab(); renderBook();
      document.querySelector('[data-action="book-scope"][data-scope="' + bookScope + '"]')?.focus({ preventScroll: true });
      break;
    case 'book-series-view':
      bookSeriesView = el.dataset.view === 'rewards' ? 'rewards' : 'cards';
      renderBook();
      document.querySelector('[data-action="book-series-view"][data-view="' + bookSeriesView + '"]')?.focus({ preventScroll: true });
      break;
    case 'book-show-all':
    case 'book-clear':
      if (action === 'book-show-all') bookScope = 'all';
      bookSearch = ''; bookFilter = 'ALL'; bookTypeFilter = 'ALL'; bookSeries = 'ALL'; ScreenPages.reset('book');
      renderBook();
      document.getElementById('book-search')?.focus({ preventScroll: true });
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
    case 'task-section': selectTaskSection(el.dataset.section); SFX.tab(); break;
    case 'signin': doSignin(); break;
    case 'claim-task': claimTask(el.dataset.task); break;
    case 'claim-ready-tasks': claimReadyTasks(); break;
    case 'claim-chest': claimChest(); break;
    case 'claim-ach': claimAchievement(el.dataset.ach); break;
    case 'journey-starters': Journey.claimStarters(); break;
    case 'journey-first-win': Journey.claimMilestone('firstWin'); break;
    case 'journey-milestone': Journey.claimMilestone(el.dataset.goal); break;
    case 'journey-train': Journey.openTraining(); break;
    case 'journey-supply': Journey.claimSupply(); break;
    case 'rewarded-demo': RewardedDemo.open(); break;
    case 'journey-continue': Battle.selectCampaignNext(); go('battle'); break;
    case 'journey-commission': Journey.openCommission(); break;
    case 'close-stage': closeStage(); break;
    case 'skip-gacha': finishGachaReveal(false); break;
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
  document.addEventListener('input', (e) => {
    if (e.target.id === 'book-search') { bookSearch = e.target.value; ScreenPages.reset('book'); renderBookGrid(); }
    if (e.target.id === 'studio-note') Studio.setDraft(e.target.value);
  });
  document.addEventListener('change', (e) => {
    if (e.target.matches('[data-page-jump]')) {
      const action = e.target.dataset.pageJump;
      if (['screen-page', 'studio-page'].includes(action)) {
        const key = e.target.dataset.key;
        onAction(action, { dataset: { key, index: e.target.value } });
        document.querySelector('[data-page-jump="' + action + '"][data-key="' + key + '"]')?.focus({ preventScroll: true });
      }
      return;
    }
    const id = e.target.id;
    if (id === 'book-type-select') bookTypeFilter = e.target.value;
    else if (id === 'book-rarity-select') bookFilter = e.target.value;
    else if (id === 'book-series-select') bookSeries = e.target.value;
    else return;
    ScreenPages.reset('book'); ScreenPages.reset('series'); renderBookGrid();
  });
  document.addEventListener('toggle', (e) => { if (e.target.matches?.('.book-filter-fold')) bookFiltersOpen = e.target.open; }, true);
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
    stage.inert = true;
    stage.addEventListener('click', (e) => {
      if (e.target.closest('[data-action]')) return;
      if (!stageState.active) return;
      if (stageState.phase === 'result') closeStage();
      else finishGachaReveal(false);
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
    if (modalState.open && modalState.closable) closeModal();
    else if (stageState.phase === 'result') closeStage();
    else if (stageState.active) finishGachaReveal(false);
  });
}

/* ---------------- 15. TIMERS ---------------- */
function updateTimers() {
  const left = state.limitedEndsAt - Date.now();
  const txt = left > 0 ? '下次轮换 ' + fmtLeft(left) : '精选卡池更新中';
  $$('.js-limited-timer').forEach((el) => {
    if (el.closest('.pb-timer') && currentPool !== 'limited') return;
    el.textContent = txt;
  });
}

function syncFeatured(now = Date.now()) {
  const week = 7 * 86400000;
  const pool = POOLS.limited;
  const prior = pool.up;
  const index = Number.isInteger(state.featuredIndex) && state.featuredIndex >= 0 ? state.featuredIndex : 0;
  state.featuredIndex = index % FEATURED_CARDS.length;
  if (!Number.isFinite(state.limitedEndsAt) || state.limitedEndsAt <= 0) {
    state.limitedEndsAt = now + week;
    save();
  } else if (now >= state.limitedEndsAt) {
    const elapsed = Math.floor((now - state.limitedEndsAt) / week) + 1;
    state.featuredIndex = (state.featuredIndex + elapsed) % FEATURED_CARDS.length;
    state.limitedEndsAt += elapsed * week;
    save();
  }
  pool.up = FEATURED_CARDS[state.featuredIndex];
  return prior !== pool.up;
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
    if (syncFeatured() && (currentPage === 'gacha' || currentPage === 'home')) renderPage(currentPage);
    updateTimers();
  }, 1000);
}

/* ---------------- 16. FAST BOOT & PREWARM ---------------- */
function hideBootLoader() {
  const loader = document.getElementById('boot-loader');
  if (!loader || loader.classList.contains('is-done')) return;
  loader.classList.add('is-done');
  setTimeout(() => loader.remove(), 360);
}

function waitForGalleryArt() {
  const promises = $$('#gallery-home img').map((img) => new Promise((resolve) => {
    if (img.complete) resolve();
    else {
      img.addEventListener('load', resolve, { once: true });
      img.addEventListener('error', resolve, { once: true });
    }
  }));
  const timeout = new Promise((resolve) => setTimeout(resolve, 1100));
  Promise.race([Promise.all(promises), timeout]).then(hideBootLoader);
}

/* ---------------- 17. INIT ---------------- */
function init() {
  state = loadState() || defaultState();
  if (!state.settings) state.settings = { sound: true, bgm: true };
  if (!state.battle) state.battle = (typeof defaultBattleSave === 'function' ? defaultBattleSave() : { cleared: {}, claimed: {}, current: null, wins: 0, losses: 0, history: [] });
  ensureDaily();
  syncFeatured();

  SFX.setEnabled(state.settings.sound !== false);
  SFX.setBgmEnabled(state.settings.bgm !== false);

  Fx.initBg();
  bindEvents();
  if (typeof Battle !== 'undefined' && Battle.init) Battle.init();
  refreshAll();
  startTimers();
  waitForGalleryArt();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

// Recalculate page sizes when the available screen changes.
let screenResizeTimer;
window.addEventListener('resize', () => {
  clearTimeout(screenResizeTimer);
  screenResizeTimer = setTimeout(() => {
    if (document.activeElement?.matches('input, textarea, select')) return;
    if (['book', 'task', 'shop', 'studio'].includes(currentPage)) {
      renderPage(currentPage);
    }
  }, 120);
});
