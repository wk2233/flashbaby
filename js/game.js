/* =========================================================
   闪光宝贝 · SHINING BABIES — game.js
   State, economy, gacha, UI rendering, events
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
    v: 2,
    createdAt: Date.now(),
    gems: 1200,
    tickets: 5,
    starlight: 120,
    owned: {},
    shards: {},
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
    settings: { sound: true },
    totalSpent: 0,
    battle: (typeof defaultBattleSave === 'function' ? defaultBattleSave() : { cleared: {}, claimed: {}, current: null, wins: 0, losses: 0, history: [] }),
  };
}

function migrateState(s) {
  if (!s.pity || typeof s.pity.ssr !== 'number') s.pity = { ssr: 0 };
  if (s.owned) {
    for (const id in s.owned) {
      const o = s.owned[id];
      if (o && typeof o === 'object') {
        if (!o.level || o.level < 1) o.level = 1;
        if (!o.star || o.star < 1) o.star = 1;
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
  if (s.achievements && s.achievements.firstUR) {
    s.achievements.firstSSR = true;
  }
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
function cardPower(card, star, level = 1) {
  const sIdx = Math.max(0, Math.min(4, (star || 1) - 1));
  const lvMul = typeof levelMultiplier === 'function' ? levelMultiplier(level || 1) : 1;
  return Math.round(card.charm * STAR_MUL[sIdx] * lvMul);
}
function seriesCards(sid) { return CARDS.filter((c) => c.series === sid); }
function seriesOwned(sid) { return seriesCards(sid).filter((c) => state.owned[c.id]).length; }
function seriesComplete(sid) { return seriesOwned(sid) === seriesCards(sid).length; }
function ownedCount() { return Object.keys(state.owned).length; }

function totalPower() {
  let p = 0;
  for (const id in state.owned) {
    const c = CARD_MAP[id];
    if (c) p += cardPower(c, state.owned[id].star, state.owned[id].level || 1);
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
  const res = { card, isNew: false, shard: 0, starlight: r.dust };
  if (state.owned[id]) {
    state.owned[id].count++;
    state.shards[id] = (state.shards[id] || 0) + 1;
    res.shard = 1;
  } else {
    state.owned[id] = { star: 1, level: 1, count: 1 };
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
    parts.push(got.isNew ? '获得 SR「' + got.card.name + '」' : 'SR「' + got.card.name + '」碎片 +1');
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
    setTimeout(() => el.remove(), 320);
  }, 2100);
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
  renderPage(currentPage);
  updateTimers();
}

function go(page, opts = {}) {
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

/* ---------------- 7. HOME ---------------- */
const SHOWCASE_IDS = ['ur_guanghui', 'ssr_xinglan', 'ssr_jiguang'];
let scIndex = 0;
let scTimer = null;

function buildShowcase() {
  const stage = document.getElementById('showcase-stage');
  if (!stage) return;
  stage.innerHTML = '';
  SHOWCASE_IDS.forEach((id, i) => {
    const item = document.createElement('div');
    item.className = 'sc-item';
    item.dataset.idx = i;
    const card = CardView.el(CARD_MAP[id], {
      size: 'md', stars: 5, interactive: true, idle: true,
      style: '--cw:214px;--fs:14px',
    });
    item.appendChild(card);
    item.addEventListener('click', () => {
      if (i === scIndex) {
        openDetail(id, { preview: true });
      } else {
        scIndex = i;
        updateShowcase();
        restartShowcaseTimer();
      }
    });
    stage.appendChild(item);
  });
  updateShowcase();
}

function updateShowcase() {
  $$('#showcase-stage .sc-item').forEach((item, i) => {
    let off = i - scIndex;
    if (off > 1) off -= 3;
    if (off < -1) off += 3;
    if (off === 0) {
      item.style.transform = 'translate(-50%,-50%) translateZ(0) scale(1)';
      item.style.opacity = '1';
      item.style.zIndex = '3';
      item.style.filter = 'none';
    } else {
      const dir = off < 0 ? -1 : 1;
      item.style.transform = 'translate(-50%,-50%) translateX(' + (dir * 74) + '%) rotateY(' + (-dir * 26) + 'deg) scale(.72)';
      item.style.opacity = '.52';
      item.style.zIndex = '2';
      item.style.filter = 'brightness(.6) saturate(.9)';
    }
  });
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
      nextTxt.textContent = '距离「' + t.next.name + '」还需 ' + fmtNum(t.next.min - t.power) + ' 闪耀值';
    } else {
      bar.style.width = '100%';
      nextTxt.textContent = '已达到最高称号 · 万华之主';
    }
  }
  const st = signinState();
  const qs = document.getElementById('quick-signin-sub');
  if (qs) qs.textContent = st.can ? '第 ' + st.todayDay + ' 天可领' : '今日已签到';
  const remPull = FREE_WELFARE.adPull.daily - state.daily.adPull;
  const qf = document.getElementById('quick-freepull-sub');
  if (qf) qf.textContent = remPull > 0 ? '剩余 ' + remPull + ' 次' : '今日已用完';
  const ql = document.getElementById('quick-limited-sub');
  if (ql) ql.textContent = Date.now() < state.limitedEndsAt ? '极光 UP · ' + shortLeft(state.limitedEndsAt - Date.now()) : '限定已结束';
}

function shortLeft(ms) {
  if (ms <= 0) return '已结束';
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  if (d > 0) return d + '天' + h + '时';
  const m = Math.floor((s % 3600) / 60);
  return h + '时' + m + '分';
}

function buildNotice() {
  const track = document.getElementById('notice-track');
  if (!track) return;
  const text = NOTICES.map((n) => '<span>' + n + '</span>').join('');
  track.innerHTML = text + text;
}

/* ---------------- 8. GACHA ---------------- */
function isNewbieFree() { return !state.newbieTenPullUsed; }

function pickRarity() {
  const p = state.pity;
  if (p.ssr >= PITY.ssr - 1) return 'SSR';
  let ssr = RARITY.SSR.rate / 100;
  if (p.ssr >= PITY.ssrSoftStart) {
    const k = (p.ssr - PITY.ssrSoftStart) / (PITY.ssr - PITY.ssrSoftStart);
    ssr = ssr + (1 - ssr) * Math.pow(k, 2);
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
  if (rarity === 'SSR') { state.pity.ssr = 0; }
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

    // 约束十连：必得 1~2 张 SSR，其余以 R 银卡为主 + 少量 SR 金闪
    let ssrIdx = plans.map((p, i) => (p.rarity === 'SSR' ? i : -1)).filter((i) => i >= 0);
    if (ssrIdx.length === 0) {
      const k = Math.floor(Math.random() * plans.length);
      plans[k] = { card: pickCard('SSR', currentPool), rarity: 'SSR', pool: currentPool };
    } else if (ssrIdx.length > PITY.tenMaxSSR) {
      // 随机打乱后只保留前 2 张 SSR，多余降级为 R（75%）或 SR（25%）
      for (let i = ssrIdx.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ssrIdx[i], ssrIdx[j]] = [ssrIdx[j], ssrIdx[i]];
      }
      for (let t = PITY.tenMaxSSR; t < ssrIdx.length; t++) {
        const idx = ssrIdx[t];
        const fallback = Math.random() < 0.25 ? 'SR' : 'R';
        plans[idx] = { card: pickCard(fallback, currentPool), rarity: fallback, pool: currentPool };
      }
    }
    // 保证至少有少量 SR（若全为 R+SSR 且 R 超过 3 张，将 1 张 R 调整为 SR）
    const hasSR = plans.some((p) => p.rarity === 'SR');
    const rIdx = plans.map((p, i) => (p.rarity === 'R' ? i : -1)).filter((i) => i >= 0);
    if (!hasSR && rIdx.length > 3) {
      const k = rIdx[Math.floor(Math.random() * rIdx.length)];
      plans[k] = { card: pickCard('SR', currentPool), rarity: 'SR', pool: currentPool };
    }
    // 根据最终结果校准 SSR 保底计数
    let tailNonSSR = 0;
    for (let i = plans.length - 1; i >= 0; i--) {
      if (plans[i].rarity === 'SSR') break;
      tailNonSSR++;
    }
    state.pity.ssr = tailNonSSR;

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
    const upCard = pool.up ? CARD_MAP[pool.up] : CARD_MAP['ur_guanghui'];
    banner.innerHTML =
      '<div class="pb-inner">' +
        '<div class="pb-text">' +
          '<div class="pb-kicker">' + pool.en + '</div>' +
          '<div class="pb-name">' + pool.name + '</div>' +
          '<div class="pb-up">' + (pool.up ? '概率 UP <b>' + upCard.name + ' · ' + upCard.title + '</b>' : '常驻 <b>12 位闪光宝贝</b>') + '</div>' +
          '<p class="pb-desc">' + pool.desc + '</p>' +
          '<div class="pb-timer"><i></i><span class="js-limited-timer">' + (currentPool === 'limited' ? '剩余 ' + fmtLeft(state.limitedEndsAt - Date.now()) : '常驻开放中') + '</span></div>' +
        '</div>' +
        '<div class="pb-card"></div>' +
      '</div>';
    const pbCard = banner.querySelector('.pb-card');
    if (pbCard) {
      pbCard.appendChild(CardView.el(upCard, { size: 'md', stars: 5, lite: true, style: '--cw:146px;--fs:12px' }));
    }
  }

  const p = state.pity;
  const pity = document.getElementById('pity-panel');
  if (pity) {
    pity.innerHTML =
      '<div class="pity-row">' +
        '<div class="pity-label"><span class="pity-tag ssr">SSR</span>10抽保底</div>' +
        '<div class="pity-bar ssr"><i style="width:' + Math.min(100, (p.ssr / PITY.ssr) * 100) + '%"></i></div>' +
        '<div class="pity-val"><b>' + Math.max(0, PITY.ssr - p.ssr) + '</b> 抽</div>' +
      '</div>' +
      '<div class="pity-row">' +
        '<div class="pity-label"><span class="pity-tag sr">十连</span>SSR上限</div>' +
        '<div class="pity-bar sr"><i style="width:100%"></i></div>' +
        '<div class="pity-val"><b>1~2 张</b></div>' +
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
      item.appendChild(CardView.el(card, {
        size: 'sm', lite: true, stars: own ? own.star : 0, level: own ? own.level : null,
        style: '--cw:96px;--fs:10px',
      }));
      strip.appendChild(item);
    });
  }
}

/* ---------------- 9. GACHA STAGE ---------------- */
let stageTimers = [];
let stageState = { active: false, phase: 'idle', kind: null, results: null };

function clearStageTimers() {
  stageTimers.forEach((t) => clearTimeout(t));
  stageTimers = [];
}

function rarityColors(r) {
  switch (r) {
    case 'SSR': return ['255,209,102', '255,110,199', '94,231,255', '255,255,255'];
    case 'SR':  return ['255,209,102', '245,158,11', '255,244,194', '255,255,255'];
    default:    return ['216,226,240', '255,209,102', '255,255,255'];
  }
}

function topRarity(results) {
  return results.reduce((a, b) => (RARITY[a.rarity].order >= RARITY[b.rarity].order ? a : b)).rarity;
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
  stage.dataset.rarity = top;
  stage.dataset.phase = 'back';
  stage.classList.add('active');
  stage.setAttribute('aria-hidden', 'false');
  stageState = { active: true, phase: 'back', kind, results, poolId };
  if (hint) hint.textContent = '金光汇聚中 · 轻触跳过';

  const cardNodes = [];
  if (kind === 'single') {
    const res = results[0];
    const own = state.owned[res.card.id];
    const wrap = document.createElement('div');
    wrap.className = 'res-single is-intro';
    const cardEl = CardView.el(res.card, {
      size: 'lg', interactive: false, idle: false, flippable: true, faceDown: true,
      stars: own ? own.star : 1,
      level: own ? own.level : 1,
      style: '--cw:252px;--fs:17px',
    });
    wrap.appendChild(cardEl);
    content.appendChild(wrap);
    cardNodes.push({ el: cardEl, res, cell: wrap });
  } else {
    const box = document.createElement('div');
    box.className = 'res-box is-intro';
    const grid = document.createElement('div');
    grid.className = 'res-ten';
    results.forEach((res, i) => {
      const own = state.owned[res.card.id];
      const cell = document.createElement('div');
      cell.className = 'res-cell is-intro';
      cell.style.setProperty('--i', i);
      const cardEl = CardView.el(res.card, {
        size: 'xs', lite: true, flippable: true, faceDown: true,
        stars: own ? own.star : 1,
        level: own ? own.level : 1,
        style: '--fs:11px',
      });
      cell.appendChild(cardEl);
      grid.appendChild(cell);
      cardNodes.push({ el: cardEl, res, cell });
    });
    box.appendChild(grid);
    content.appendChild(box);
  }

  SFX.open();

  // Phase 2: Gold shake
  stageTimers.push(setTimeout(() => {
    stage.dataset.phase = 'shake';
    stageState.phase = 'shake';
    SFX.shake();
    cardNodes.forEach(({ el }) => el.classList.add('is-shaking'));
  }, 420));

  // Phase 3: Gold explosion + 3D flip to front
  stageTimers.push(setTimeout(() => {
    stage.dataset.phase = 'explode';
    stageState.phase = 'explode';
    SFX.burst();
    try {
      Fx.burst(['255,209,102', '255,240,180', ...rarityColors(top)], {
        count: kind === 'ten' ? 140 : 170,
        power: top === 'SSR' ? 1.38 : 1.12,
      });
    } catch (err) {
      console.warn('burst fx failed', err);
    }

    if (kind === 'single') {
      const node = cardNodes[0];
      node.el.classList.remove('is-shaking');
      node.el.classList.add('is-exploding', 'is-flipping');
      requestAnimationFrame(() => node.el.classList.remove('is-flipped'));
      SFX.reveal(results[0].rarity);
      stageTimers.push(setTimeout(() => showResult(kind, results), 720));
    } else {
      cardNodes.forEach((node, idx) => {
        stageTimers.push(setTimeout(() => {
          node.el.classList.remove('is-shaking');
          node.el.classList.add('is-exploding', 'is-flipping');
          node.el.classList.remove('is-flipped');
          SFX.flip();
          if (idx === cardNodes.length - 1) {
            SFX.reveal(top);
          }
        }, idx * 65));
      });
      stageTimers.push(setTimeout(() => showResult(kind, results), cardNodes.length * 65 + 640));
    }
  }, 1260));
}

function showResult(kind, results) {
  const stage = document.getElementById('gacha-stage');
  const content = document.getElementById('gs-content');
  if (!stage || !content) return;
  clearStageTimers();
  stage.dataset.phase = 'result';
  stageState.phase = 'result';
  content.innerHTML = '';
  if (kind === 'single') renderSingleResult(content, results[0]);
  else renderTenResult(content, results);
  refreshAll();
}

function renderSingleResult(host, res) {
  const card = res.card;
  const r = RARITY[res.rarity];
  const own = state.owned[card.id];
  const wrap = document.createElement('div');
  wrap.className = 'res-single';
  wrap.appendChild(CardView.el(card, {
    size: 'lg', interactive: true, idle: true, flippable: true,
    stars: own ? own.star : 1,
    level: own ? own.level : 1,
    style: '--cw:252px;--fs:17px',
  }));
  const tag = document.createElement('div');
  tag.className = 'res-tag' + (res.isNew ? ' new' : '');
  tag.textContent = res.isNew
    ? 'NEW · ' + r.name + '「' + card.name + '」降临'
    : '重复获得 · ' + card.name + ' 碎片 +1 · 星辉 +' + r.dust;
  wrap.appendChild(tag);
  host.appendChild(wrap);

  const foot = document.createElement('div');
  foot.className = 'res-foot';
  foot.innerHTML =
    '<div class="res-sum">最高稀有度 <b>' + res.rarity + '</b> · 星辉 <b>+' + r.dust + '</b></div>' +
    '<button class="btn-res" data-action="close-stage">收下</button>';
  host.appendChild(foot);
}

function renderTenResult(host, results) {
  const box = document.createElement('div');
  box.className = 'res-box';
  const grid = document.createElement('div');
  grid.className = 'res-ten';
  results.forEach((res, i) => {
    const own = state.owned[res.card.id];
    const cell = document.createElement('div');
    cell.className = 'res-cell';
    cell.style.setProperty('--i', i);
    cell.appendChild(CardView.el(res.card, {
      size: 'xs', lite: true,
      stars: own ? own.star : 1,
      level: own ? own.level : 1,
      style: '--fs:11px',
    }));
    const badge = document.createElement('span');
    badge.className = 'res-badge ' + (res.isNew ? 'new' : 'dup');
    badge.textContent = res.isNew ? 'NEW' : '碎片+1';
    cell.appendChild(badge);
    grid.appendChild(cell);
  });
  const foot = document.createElement('div');
  foot.className = 'res-foot';
  const newCount = results.filter((r) => r.isNew).length;
  const dust = results.reduce((s, r) => s + RARITY[r.rarity].dust, 0);
  foot.innerHTML =
    '<div class="res-sum">最高稀有度 <b>' + topRarity(results) + '</b> · 新宝贝 <b>' + newCount + '</b> · 星辉 <b>+' + dust + '</b></div>' +
    '<button class="btn-res" data-action="close-stage">全部收下</button>';
  box.appendChild(grid);
  box.appendChild(foot);
  host.appendChild(box);
}

function closeStage() {
  const stage = document.getElementById('gacha-stage');
  if (!stage || stageState.phase !== 'result') return;
  clearStageTimers();
  stage.classList.remove('active');
  stage.dataset.phase = 'idle';
  stage.setAttribute('aria-hidden', 'true');
  stageState = { active: false, phase: 'idle', kind: null, results: null };
  SFX.tab();
  setTimeout(() => {
    Fx.clearBurst();
    const c = document.getElementById('gs-content');
    if (c) c.innerHTML = '';
  }, 400);
  refreshAll();
}

/* ---------------- 10. COLLECTION (卡集) ---------------- */
let bookFilter = 'ALL';

function renderBook() {
  const owned = ownedCount();
  const total = CARDS.length;
  const pct = Math.round((owned / total) * 100);
  const setTxt = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
  setTxt('book-count', owned);
  setTxt('book-percent', pct + '%');
  setTxt('book-power', fmtNum(totalPower()));
  setTxt('book-maxstar', Object.values(state.owned).filter((o) => o.star >= 5).length);
  const ring = document.getElementById('book-ring-fg');
  if (ring) {
    const C = 2 * Math.PI * 18;
    ring.style.strokeDashoffset = String(C * (1 - owned / total));
  }

  const filterHost = document.getElementById('book-filter');
  if (filterHost) {
    const filters = [
      { key: 'ALL', label: '全部 (' + owned + ')' },
      { key: 'SSR', label: 'SSR 彩金' },
      { key: 'SR',  label: 'SR 金闪' },
      { key: 'R',   label: 'R 银卡' },
    ];
    filterHost.innerHTML = filters.map((f) =>
      '<button class="bf-pill' + (bookFilter === f.key ? ' active' : '') + '" data-action="book-filter" data-filter="' + f.key + '">' + f.label + '</button>'
    ).join('');
  }

  const host = document.getElementById('book-series');
  if (!host) return;
  host.innerHTML = '';

  const ownedCards = CARDS
    .filter((c) => state.owned[c.id] && (bookFilter === 'ALL' || c.rarity === bookFilter))
    .sort((a, b) => {
      const rDiff = RARITY[b.rarity].order - RARITY[a.rarity].order;
      if (rDiff !== 0) return rDiff;
      const oa = state.owned[a.id], ob = state.owned[b.id];
      return cardPower(b, ob.star, ob.level) - cardPower(a, oa.star, oa.level);
    });

  const colSection = document.createElement('div');
  colSection.className = 'series-block';
  colSection.innerHTML =
    '<div class="series-head">' +
      '<div class="sh-left">' +
        '<span class="sh-dot" style="background:#7df9ff;color:#7df9ff"></span>' +
        '<div><h3>我的闪卡合集</h3><em>MY FLASH COLLECTION</em></div>' +
      '</div>' +
      '<span class="bf-count">点击卡牌查看详情与养成</span>' +
    '</div>';

  if (ownedCards.length) {
    const grid = document.createElement('div');
    grid.className = 'book-grid';
    ownedCards.forEach((card) => {
      const own = state.owned[card.id];
      const cell = document.createElement('div');
      cell.className = 'book-cell';
      cell.dataset.action = 'open-detail';
      cell.dataset.card = card.id;
      cell.appendChild(CardView.el(card, {
        size: 'xs', lite: true, stars: own.star, level: own.level || 1,
      }));
      const nm = document.createElement('div');
      nm.className = 'cell-name';
      nm.textContent = card.name + ' · Lv.' + (own.level || 1);
      cell.appendChild(nm);
      const stEl = document.createElement('div');
      stEl.className = 'cell-star';
      stEl.textContent = '★'.repeat(own.star);
      cell.appendChild(stEl);
      grid.appendChild(cell);
    });
    colSection.appendChild(grid);
  } else {
    const empty = document.createElement('div');
    empty.className = 'book-empty glass';
    empty.innerHTML =
      '<p>' + (owned === 0 ? '你还没有获得闪光宝贝，快去卡池召唤你的第一张闪卡吧！' : '该稀有度下暂时还没有闪卡') + '</p>' +
      (owned === 0 ? '<button class="btn btn-primary btn-sm" data-action="go-gacha">前往卡池抽卡</button>' : '');
    colSection.appendChild(empty);
  }
  host.appendChild(colSection);

  /* 系列羁绊收集奖励（精简展示） */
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

function openDetail(cardId, opts = {}) {
  const card = CARD_MAP[cardId];
  if (!card) return;
  const own = state.owned[cardId];
  const preview = !!opts.preview;
  const r = RARITY[card.rarity];
  const star = own ? own.star : (preview ? 5 : 0);
  const level = own ? (own.level || 1) : (preview ? 50 : 1);
  const shards = state.shards[cardId] || 0;

  let levelBox = '';
  if (own) {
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
      const gain1 = cardPower(card, own.star, level + 1) - cardPower(card, own.star, level);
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
  }

  let starBox = '';
  if (own) {
    if (own.star >= STAR_MAX) {
      starBox =
        '<div class="detail-star-box">' +
          '<div class="dsb-head"><span>星级突破</span><span class="dsb-stars">★★★★★</span></div>' +
          '<div class="dsb-cost"><span class="c-item ok">已达最高星级 · 光效全开</span></div>' +
        '</div>';
    } else {
      const cost = STAR_COST[own.star];
      const useShard = shards >= cost.shard;
      const needStarlight = useShard ? cost.shardStarlight : cost.starlight;
      const okStar = state.starlight >= needStarlight;
      const gain = cardPower(card, own.star + 1, level) - cardPower(card, own.star, level);
      starBox =
        '<div class="detail-star-box">' +
          '<div class="dsb-head"><span>星级突破</span><span class="dsb-stars">' + '★'.repeat(own.star) + '☆'.repeat(STAR_MAX - own.star) + '</span></div>' +
          '<div class="dsb-cost">' +
            (useShard
              ? '<span class="c-item ok">碎片折抵 ' + shards + ' / ' + cost.shard + '</span>'
              : '<span class="c-item">自主升星（全额星辉）</span>') +
            '<span class="c-item ' + (okStar ? 'ok' : 'no') + '">星辉 ' + state.starlight + ' / ' + needStarlight + '</span>' +
          '</div>' +
          '<div class="dsb-actions">' +
            '<button class="btn ' + (okStar ? 'btn-primary' : 'btn-ghost') + '" data-action="starup" data-card="' + card.id + '"' + (okStar ? '' : ' disabled') + '>升至 ' + (own.star + 1) + ' 星 · 魅力 +' + gain + '</button>' +
          '</div>' +
        '</div>';
    }
  } else {
    starBox = '<div class="detail-star-box"><div class="dsb-cost" style="justify-content:center"><span class="c-item">前往卡池抽取，即可解锁这张闪光宝贝</span></div></div>';
  }

  const html =
    '<div class="detail-top">' +
      '<div class="detail-card-wrap"></div>' +
      '<button class="btn btn-ghost btn-sm detail-flip-btn" data-action="flip-detail-card">翻转查看统一卡背</button>' +
      '<div class="detail-rarity" style="background:linear-gradient(120deg,' + r.color2 + ',' + r.color + ');color:#140a20">' + r.key + ' · ' + r.name + '</div>' +
      '<div class="detail-name">' + card.name + '<small>' + card.title + '</small></div>' +
      '<p class="detail-quote">' + card.quote + '</p>' +
      '<div class="detail-stats detail-stats-4">' +
        '<div class="ds-cell"><span>魅力值</span><b class="gold">' + cardPower(card, star || 1, level) + '</b></div>' +
        '<div class="ds-cell"><span>等级</span><b>Lv.' + (own ? level : (preview ? 50 : '-')) + '</b></div>' +
        '<div class="ds-cell"><span>星级</span><b>' + (own ? own.star : (preview ? 5 : '-')) + ' / 5</b></div>' +
        '<div class="ds-cell"><span>碎片</span><b>' + shards + '</b></div>' +
      '</div>' +
      levelBox +
      starBox +
      '<p class="detail-quote" style="margin-top:14px;font-style:normal;font-size:11px;color:rgba(246,243,255,.42)">' + card.intro + '</p>' +
    '</div>';

  openModal(html);
  const wrap = $('.detail-card-wrap');
  if (wrap) {
    wrap.appendChild(CardView.el(card, {
      size: 'lg', interactive: true, idle: true, flippable: true,
      stars: star,
      level: own || preview ? level : null,
      locked: !own && !preview,
      style: '--cw:240px;--fs:17px',
    }));
  }
  if (own) bumpTask('view', 1);
}

function levelUp(cardId, steps = 1) {
  const own = state.owned[cardId];
  if (!own) return;
  const curLv = own.level || 1;
  if (curLv >= LEVEL_MAX) return;
  const actualSteps = Math.min(Math.max(1, Number(steps) || 1), LEVEL_MAX - curLv);
  let totalCost = 0;
  for (let i = 0; i < actualSteps; i++) {
    totalCost += levelUpCost(curLv + i).starlight;
  }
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
  const shards = state.shards[cardId] || 0;
  const useShard = shards >= cost.shard;
  const needStarlight = useShard ? cost.shardStarlight : cost.starlight;
  if (state.starlight < needStarlight) {
    SFX.error();
    toast('星辉不足：需要星辉 ' + needStarlight, 'warn', 'star4');
    return;
  }
  if (useShard) state.shards[cardId] = shards - cost.shard;
  state.starlight -= needStarlight;
  own.star++;
  bumpTask('star', 1);
  save();
  SFX.starup();
  toast(CARD_MAP[cardId].name + ' 升至 ' + own.star + ' 星！', 'good', 'star4');
  refreshAll();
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
    parts.push(got.isNew ? '获得 SR「' + got.card.name + '」' : 'SR「' + got.card.name + '」碎片 +1');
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
  /* --- signin --- */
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
            ? '今天是第 <b>' + st.todayDay + '</b> 天，可领取「' + signRewardLabel(SIGNIN_REWARDS[st.todayDay - 1]) + '」'
            : '今日已签到，明天记得再来哦') + '</div>' +
          '<button class="btn btn-sm ' + (st.can ? 'btn-primary' : 'btn-ghost') + '" data-action="signin"' + (st.can ? '' : ' disabled') + '>' + (st.can ? '立即签到' : '已签到') + '</button>' +
        '</div>' +
      '</div>';
  }

  /* --- daily --- */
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

  /* --- achievements --- */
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

  /* monthly */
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

  /* limited pack */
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

  /* newbie pack */
  html += shopBanner({
    bg: 'linear-gradient(120deg,#3d1650,#6a1f4e 55%,#8a3324)',
    glow: 'rgba(255,95,162,.45)',
    icon: 'gift', iconColor: '#ff9ecb', title: NEWBIE_PACK.name, tag: NEWBIE_PACK.tag,
    desc: NEWBIE_PACK.desc,
    side: state.newbiePackBought
      ? '<span class="sb-price done">已购买</span>'
      : '<button class="sb-price" data-action="buy-newbie">¥' + NEWBIE_PACK.rmb + '</button>',
  });

  /* gems */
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

  /* welfare */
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
    toast('新手礼包：钻石 +300 · 星券 +3 · ' + (got.isNew ? 'SR「' + got.card.name + '」' : 'SR 碎片 +1'), 'good', 'gift');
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
  if (card) card.scrollTop = 0;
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
    '<div class="modal-sub">星辉常驻 / 月华限定 共享以下基础概率</div>' +
    '<div class="rate-table">' + rows + '</div>' +
    '<ul class="rule-list">' +
      '<li>卡池默认以 R 银卡为主（75%）、少量 SR 金闪（20%）及 SSR 彩金流光（5%）。</li>' +
      '<li>每 10 抽必得 SSR 彩金流光卡，且单次十连严格控制为 1 ~ 2 张 SSR。</li>' +
      '<li>「月华限定」卡池中，SSR「极光」占 SSR 出率的 50%。</li>' +
      '<li>重复获得的卡牌转化为该卡碎片 ×1 与星辉，也可直接消耗星辉自主升星与升级。</li>' +
      '<li>本页面为演示用概率说明，实际以游戏内公示为准。</li>' +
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
          '<span class="hr-name">' + c.name + ' · ' + c.title + '</span>' +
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
  openModal(
    '<div class="modal-title">设置</div>' +
    '<div class="modal-sub">闪光宝贝 · 网页演示版 v1.0</div>' +
    '<div class="set-list">' +
      '<div class="set-row"><div><b>音效</b><span>点击、抽卡与揭晓音效</span></div>' +
        '<button class="btn btn-sm ' + (soundOn ? 'btn-primary' : 'btn-ghost') + '" data-action="toggle-sound">' + (soundOn ? '已开启' : '已关闭') + '</button></div>' +
      '<div class="set-row"><div><b>累计抽卡</b><span>所有卡池合计</span></div><b class="set-val">' + state.totalPulls + ' 次</b></div>' +
      '<div class="set-row"><div><b>模拟消费</b><span>网页演示版累计</span></div><b class="set-val">¥' + state.totalSpent + '</b></div>' +
    '</div>' +
    '<div class="modal-actions">' +
      '<button class="btn btn-ghost" data-action="reset">重置存档</button>' +
      '<button class="btn btn-primary" data-action="close-modal">完成</button>' +
    '</div>' +
    '<p class="modal-body" style="margin-top:14px;font-size:11px;color:rgba(246,243,255,.4)">网页版数据保存在本机浏览器 localStorage；正式微信小游戏版将迁移至微信云存档，并接入微信支付与激励视频广告。</p>'
  );
}

function confirmReset() {
  openModal(
    '<div class="modal-title">重置存档</div>' +
    '<div class="modal-sub">将清空所有已收集的闪光宝贝、钻石与进度，且无法恢复。</div>' +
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
      updateShowcase(); restartShowcaseTimer();
      break;
    case 'showcase-next':
      scIndex = (scIndex + 1) % SHOWCASE_IDS.length;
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
    case 'open-detail': openDetail(el.dataset.card); break;
    case 'locked-card':
      SFX.error();
      toast('这张宝贝还没有收集到，去卡池试试手气吧', 'info', 'lock');
      break;
    case 'starup': starUp(el.dataset.card); break;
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
    case 'toggle-sound': {
      state.settings.sound = state.settings.sound === false;
      SFX.setEnabled(state.settings.sound);
      save();
      openSettings();
      if (state.settings.sound) SFX.click();
      break;
    }
    case 'reset': confirmReset(); break;
    case 'reset-confirm':
      try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
      location.reload();
      break;
    default:
      /* delegate battle actions to the battle module */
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

  /* pool tabs */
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

  /* pull buttons */
  const b1 = document.getElementById('btn-pull1');
  const b10 = document.getElementById('btn-pull10');
  if (b1) b1.addEventListener('click', () => { SFX.unlock(); doPull('single'); });
  if (b10) b10.addEventListener('click', () => { SFX.unlock(); doPull('ten'); });

  /* gacha stage clicks (skip / close) */
  const stage = document.getElementById('gacha-stage');
  if (stage) {
    stage.addEventListener('click', (e) => {
      if (e.target.closest('[data-action]')) return;
      if (!stageState.active) return;
      if (stageState.phase === 'result') closeStage();
      else showResult(stageState.kind, stageState.results);
    });
  }

  /* keyboard esc closes modal */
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
  const ql = document.getElementById('quick-limited-sub');
  if (ql && currentPage === 'home') {
    ql.textContent = left > 0 ? '极光 UP · ' + shortLeft(left) : '限定已结束';
  }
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

/* ---------------- 16. INIT ---------------- */
function init() {
  const loaded = loadState();
  hadSave = !!loaded;
  state = loaded || defaultState();
  if (!state.limitedEndsAt) state.limitedEndsAt = Date.now() + 3 * 86400000;
  if (!state.settings) state.settings = { sound: true };
  if (!state.battle) state.battle = (typeof defaultBattleSave === 'function' ? defaultBattleSave() : { cleared: {}, claimed: {}, current: null, wins: 0, losses: 0, history: [] });
  ensureDaily();
  SFX.setEnabled(state.settings.sound !== false);

  Fx.initBg();
  buildShowcase();
  buildNotice();
  bindEvents();
  refreshAll();
  startTimers();

  if (!hadSave) {
    setTimeout(() => toast('欢迎来到闪光宝贝！新手首次十连免费', 'good', 'spark'), 700);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
