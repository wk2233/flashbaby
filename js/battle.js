/* =========================================================
   闪光宝贝 · SHINING BABIES — battle.js
   Star Duel（星光对决）v1.2 — Hearthstone-like turn battle
   ========================================================= */

const Battle = (() => {

  /* ---------------- module state ---------------- */
  let screen = 'list';        // 'list' | 'intro' | 'fight' | 'result'
  let S = null;                // live battle session
  let busy = false;            // animation / AI lock
  let timers = [];
  let lastResult = null;
  let selectedHand = null;
  let dragState = null;        // pointer drag state

  function T(fn, ms) { const id = setTimeout(fn, ms); timers.push(id); return id; }
  function clearTimers() { timers.forEach((id) => clearTimeout(id)); timers = []; }

  function B() { return state.battle; }
  function elOf(cardId) { return CARD_ELEMENT[cardId] || 'light'; }
  function skillOf(id) { return CARD_SKILLS[id] || { name: '必杀', desc: '' }; }
  function stageById(id) { return STAGES.find((s) => s.id === id) || null; }
  function stageIndex(id) { return STAGES.findIndex((s) => s.id === id); }
  function isUnlocked(index) {
    if (index === 0) return true;
    return !!(B() && B().cleared[STAGES[index - 1].id]);
  }
  function playerCards() {
    return Object.keys(state.owned || {})
      .map((id) => ({ card: CARD_MAP[id], star: state.owned[id].star }))
      .filter((o) => o.card)
      .sort((a, b) => b.card.charm - a.card.charm);
  }
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  /* ---------------- damage ---------------- */
  function calcDamage(card, star, atkEl, defEl) {
    const base = cardPower(card, star);
    const eff = elementEffect(atkEl, defEl);
    return { dmg: Math.max(1, Math.round(base * 0.075 * eff)), eff };
  }
  function calcUltDamage(card, star, atkEl, defEl) {
    const table = { N: 6, R: 9, SR: 12, SSR: 20, UR: 24 };
    const base = table[card.rarity] || 8;
    const starBonus = 1 + (Math.min(5, star) - 1) * 0.1;
    const eff = elementEffect(atkEl, defEl);
    return { dmg: Math.max(1, Math.round(base * starBonus * eff)), eff };
  }

  /* =========================================================
     SESSION LIFECYCLE
     ========================================================= */
  function startStage(stageId) {
    const stage = stageById(stageId);
    if (!stage) return;
    if (!isUnlocked(stageIndex(stageId))) {
      toast('先通关前一关，才能挑战这里哦', 'info', 'lock');
      return;
    }
    const owned = playerCards();
    if (!owned.length) {
      toast('先去卡池抽一张闪光宝贝，再来对决吧', 'info', 'spark');
      return;
    }
    clearTimers();
    busy = false; selectedHand = null; dragState = null; lastResult = null;
    const lineup = owned.slice(0, 3).map((o, i) => ({ uid: i + 1, card: o.card, star: o.star }));
    const enemySlots = stage.lineup.map((l) => ({ card: CARD_MAP[l.card], star: l.star || 1 }));

    S = {
      stageId: stage.id, stage, turn: 1, phase: 'player', over: null,
      _uid: 100,
      player: {
        hp: BATTLE.playerHp, maxHp: BATTLE.playerHp,
        energy: BATTLE.energyStart,
        lineup, hand: [], pool: owned.slice(),
        els: lineup.map((o) => elOf(o.card.id)),
      },
      enemy: {
        name: stage.enemyName, title: stage.enemyTitle,
        hp: stage.enemyHp, maxHp: stage.enemyHp,
        energy: 0, lineup: enemySlots,
        els: enemySlots.map((o) => elOf(o.card.id)),
        sealUlt: false,
      },
    };
    screen = 'intro';
    render();
    SFX.open();
  }

  function drawPlayerCard(silent) {
    const p = S.player;
    if (p.hand.length >= BATTLE.handSize) return;
    const pool = p.pool;
    if (!pool.length) return;
    const inHand = new Set(p.hand.map((h) => h.card.id));
    let pick = pool.find((o) => !inHand.has(o.card.id));
    if (!pick) pick = pool[Math.floor(Math.random() * pool.length)];
    p.hand.push({ uid: ++S._uid, card: pick.card, star: pick.star });
    if (!silent) SFX.flip();
  }

  function beginFight() {
    if (!S) return;
    S.player.hand = [];
    S.player.pool = playerCards();
    for (let i = 0; i < BATTLE.handSize; i++) drawPlayerCard(true);
    screen = 'fight';
    render();
    SFX.click();
  }

  function abort() {
    clearTimers();
    busy = false; selectedHand = null; dragState = null;
    screen = 'list'; S = null; lastResult = null;
    const el = document.getElementById('bt-result');
    if (el) el.remove();
  }

  /* 重新渲染战斗界面，不重建手牌 DOM（避免拖拽中断） */
  function refreshFight() {
    const root = document.getElementById('battle-root');
    if (!root || !S) return;
    const stage = root.querySelector('.battle-stage');
    if (!stage) { renderFight(root); return; }
    const p = S.player, e = S.enemy;
    const hpP = stage.querySelector('[data-hp="player"]');
    const hpE = stage.querySelector('[data-hp="enemy"]');
    if (hpP) hpP.textContent = p.hp;
    if (hpE) hpE.textContent = e.hp;
    setHpFill(stage.querySelector('.bt-side.hero .bt-hpfill'), p.hp, p.maxHp);
    setHpFill(stage.querySelector('.bt-side.enemy .bt-hpfill'), e.hp, e.maxHp);
    const dotsP = stage.querySelectorAll('.bt-side.hero .bt-energy i');
    const dotsE = stage.querySelectorAll('.bt-side.enemy .bt-energy i');
    dotsP.forEach((d, i) => d.classList.toggle('on', i < p.energy));
    dotsE.forEach((d, i) => d.classList.toggle('on', i < e.energy));
    const turnEl = stage.querySelector('.bt-turn');
    if (turnEl) turnEl.innerHTML = '<svg><use href="#i-bolt"/></svg>' + (S.phase === 'enemy' ? '敌方回合' : '你的回合');
    const hint = stage.querySelector('.bc-hint');
    if (hint) hint.textContent = S.over ? '对决结束' : (S.phase === 'enemy' ? '敌方行动中……' : '拖一张手牌到战场发动攻击');
    const handLabel = stage.querySelector('.bt-handlabel b');
    if (handLabel) handLabel.textContent = p.energy;
    const ultBtn = stage.querySelector('[data-action="battle-ult"]');
    const endBtn = stage.querySelector('[data-action="battle-endturn"]');
    const canAct = S.phase === 'player' && !S.busy && !S.over;
    const hasUltCard = p.hand.length > 0 && p.energy >= BATTLE.ultCost;
    if (endBtn) endBtn.disabled = !canAct;
    if (ultBtn) ultBtn.disabled = !(canAct && selectedHand != null && hasUltCard);
    const tipbar = stage.querySelector('.bt-tipbar');
    if (tipbar) tipbar.textContent = canAct ? '拖动卡牌到战场，或点击卡牌后使用必杀' : '敌方正在行动……';
  }

  function setHpFill(fill, hp, maxHp) {
    if (!fill) return;
    const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
    fill.style.width = pct + '%';
    fill.classList.toggle('low', pct <= 30);
  }

  /* =========================================================
     ACTIONS
     ========================================================= */
  function canPlay() {
    return !!S && screen === 'fight' && S.phase === 'player' && !busy && !S.over;
  }

  function playCard(handUid) {
    if (!canPlay()) return;
    const idx = S.player.hand.findIndex((h) => h.uid === handUid);
    if (idx < 0) return;
    const h = S.player.hand[idx];
    const atkEl = elOf(h.card.id);
    const defEl = S.enemy.els[0];
    const { dmg, eff } = calcDamage(h.card, h.star, atkEl, defEl);
    const node = document.querySelector('.hand-card[data-hand="' + handUid + '"]');
    const originRect = node ? node.getBoundingClientRect() : null;

    S.player.hand.splice(idx, 1);
    busy = true; S.busy = true; selectedHand = null;
    renderHandOnly();

    animateCardFlight({
      side: 'player', card: h.card, dmg, eff, ult: false, originRect,
      onHit: () => {
        applyDamageToEnemy(dmg);
        refreshFight();
        hpShake('enemy');
        finishTurnAnim();
      },
    });
  }

  function useUlt() {
    if (!canPlay()) return;
    if (selectedHand == null) { SFX.error(); toast('请先点击一张手牌，再使用必杀', 'info', 'bolt'); return; }
    const idx = S.player.hand.findIndex((h) => h.uid === selectedHand);
    if (idx < 0) { SFX.error(); return; }
    if (S.player.energy < BATTLE.ultCost) { SFX.error(); toast('能量不足，再积攒一下吧', 'info', 'bolt'); return; }
    const h = S.player.hand[idx];
    const atkEl = elOf(h.card.id);
    const defEl = S.enemy.els[0];
    const { dmg, eff } = calcUltDamage(h.card, h.star, atkEl, defEl);
    const skill = skillOf(h.card.id);
    const node = document.querySelector('.hand-card[data-hand="' + h.uid + '"]');
    const originRect = node ? node.getBoundingClientRect() : null;

    S.player.energy -= BATTLE.ultCost;
    S.player.hand.splice(idx, 1);
    busy = true; S.busy = true; selectedHand = null;
    renderHandOnly();

    animateCardFlight({
      side: 'player', card: h.card, dmg, eff, ult: true, originRect,
      onHit: () => {
        applyDamageToEnemy(dmg);
        refreshFight();
        hpShake('enemy');
        const notes = [];
        if (h.card.id === 'ur_guanghui') { healPlayer(6); notes.push('回复 6'); }
        if (h.card.id === 'ssr_xinglan' && S.enemy.energy > 0) { S.enemy.energy = Math.max(0, S.enemy.energy - 1); notes.push('削减能量'); }
        if (h.card.id === 'ssr_jiguang') { S.player.energy = Math.min(BATTLE.energyMax, S.player.energy + 1); notes.push('能量 +1'); }
        if (h.card.id === 'ssr_feiyan') { S.enemy.energy = Math.max(0, S.enemy.energy - 2); notes.push('削减敌方 2 能量'); }
        if (h.card.id === 'sr_shuangyue') { S.enemy.sealUlt = true; notes.push('封印大招'); }
        if (h.card.id === 'sr_diemeng') { healPlayer(4); notes.push('回复 4'); }
        if (h.card.id === 'sr_yuqin') { drawPlayerCard(true); notes.push('抽 1 张'); }
        if (h.card.id === 'n_xiaoman') { healPlayer(2); notes.push('回复 2'); }
        if (h.card.id === 'n_shuyu') { drawPlayerCard(true); notes.push('抽 1 张'); }
        if (notes.length) toast('「' + skill.name + '」' + notes.join(' · '), 'good', 'spark');
        finishTurnAnim();
      },
    });
  }

  function finishTurnAnim() {
    if (S.enemy.hp <= 0) { busy = false; S.busy = false; endBattle('win'); return; }
    // 保持锁定直到敌方回合开始，避免 560ms 间隙里出现"看起来能出牌但实际禁用"的状态
    busy = true; S.busy = true;
    T(() => enemyTurn(), 560);
  }

  function healPlayer(n) { S.player.hp = Math.min(S.player.maxHp, S.player.hp + n); }
  function applyDamageToEnemy(dmg) { S.enemy.hp = Math.max(0, S.enemy.hp - dmg); }
  function applyDamageToPlayer(dmg) { S.player.hp = Math.max(0, S.player.hp - dmg); }

  function enemyTurn() {
    if (!S || S.over) return;
    S.phase = 'enemy'; S.busy = true; busy = true;
    refreshFight();
    S.enemy.energy = Math.min(BATTLE.energyMax, S.enemy.energy + BATTLE.energyPerTurn);
    refreshFight();

    T(() => {
      const pick = S.enemy.lineup[Math.floor(Math.random() * S.enemy.lineup.length)];
      const atkEl = elOf(pick.card.id);
      const defEl = S.player.els[0];
      const willUlt = S.enemy.energy >= BATTLE.ultCost && !S.enemy.sealUlt;
      if (willUlt) {
        S.enemy.energy -= BATTLE.ultCost;
        const skill = skillOf(pick.card.id);
        const { dmg, eff } = calcUltDamage(pick.card, pick.star, atkEl, defEl);
        animateCardFlight({
          side: 'enemy', card: pick.card, dmg, eff, ult: true,
          onHit: () => {
            applyDamageToPlayer(dmg);
            refreshFight();
            hpShake('player');
            finishEnemyTurn();
          },
        });
      } else {
        const { dmg, eff } = calcDamage(pick.card, pick.star, atkEl, defEl);
        animateCardFlight({
          side: 'enemy', card: pick.card, dmg, eff, ult: false,
          onHit: () => {
            applyDamageToPlayer(dmg);
            refreshFight();
            hpShake('player');
            finishEnemyTurn();
          },
        });
      }
    }, 420);
  }

  function finishEnemyTurn() {
    if (S.player.hp <= 0) { endBattle('lose'); return; }
    S.enemy.sealUlt = false;
    S.turn++;
    S.phase = 'player';
    S.player.energy = Math.min(BATTLE.energyMax, S.player.energy + BATTLE.energyPerTurn);
    const want = Math.min(BATTLE.handSize, Math.max(2, S.player.lineup.length + 2));
    while (S.player.hand.length < want && S.player.hand.length < BATTLE.handSize) drawPlayerCard(true);
    busy = false; S.busy = false;
    refreshFight();
    renderHandOnly();
  }

  function endBattle(outcome) {
    S.over = outcome; S.phase = 'over';
    busy = false; S.busy = false;
    const stage = S.stage;
    const b = B();
    let reward = null, extra = null, firstWin = false;
    if (outcome === 'win') {
      firstWin = !b.cleared[stage.id];
      b.cleared[stage.id] = true;
      b.wins = (b.wins || 0) + 1;
      reward = Object.assign({}, stage.reward);
      grantReward(reward);
      if (firstWin && stage.firstBonus) { extra = Object.assign({}, stage.firstBonus); grantReward(extra); }
      lastResult = { outcome: 'win', reward, extra, firstWin, stage, turn: S.turn };
    } else {
      b.losses = (b.losses || 0) + 1;
      lastResult = { outcome: 'lose', stage, turn: S.turn };
    }
    b.history.unshift({ stage: stage.id, outcome, at: Date.now() });
    b.history = b.history.slice(0, 20);
    save();
    if (typeof refreshAll === 'function') refreshAll();
    T(() => { screen = 'result'; renderResult(); refreshFight(); }, 380);
  }

  /* =========================================================
     ANIMATION
     ========================================================= */
  function animateCardFlight({ side, card, dmg, eff, ult, onHit, originRect }) {
    const session = S;
    const root = document.getElementById('battle-root');
    if (!root) { if (onHit) onHit(); return; }
    const board = root.querySelector('.bt-board');
    if (!board) { if (onHit) onHit(); return; }

    const from = side === 'player'
      ? root.querySelector('.bt-hand .hand-card.is-dragging, .bt-hand .hand-card:last-child') || root.querySelector('.bt-hand')
      : root.querySelector('.bt-team.top');
    const to = side === 'player'
      ? root.querySelector('.bt-side.enemy .bt-ava')
      : root.querySelector('.bt-side.hero .bt-ava');

    const fr = originRect || (from ? from.getBoundingClientRect() : board.getBoundingClientRect());
    const tr = to ? to.getBoundingClientRect() : board.getBoundingClientRect();
    const br = board.getBoundingClientRect();

    const start = { x: fr.left + fr.width / 2 - br.left, y: fr.top + fr.height / 2 - br.top };
    const end = { x: tr.left + tr.width / 2 - br.left, y: tr.top + tr.height / 2 - br.top };

    const flyer = document.createElement('div');
    flyer.className = 'bt-flyer' + (ult ? ' ult' : '');
    flyer.appendChild(CardView.el(card, { size: 'sm', stars: (card.id && state.owned[card.id] ? state.owned[card.id].star : 1), lite: true, idle: false, tilt: null }));
    flyer.style.left = start.x + 'px';
    flyer.style.top = start.y + 'px';
    flyer.style.transform = 'translate(-50%,-50%) scale(0.86) rotate(0deg)';
    board.appendChild(flyer);

    if (ult) SFX.burst(); else SFX.flip();

    const duration = 520;
    const startT = performance.now();
    function step(now) {
      if (!S || S !== session) { flyer.remove(); return; }
      const t = Math.min(1, (now - startT) / duration);
      const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      const x = start.x + (end.x - start.x) * ease;
      const y = start.y + (end.y - start.y) * ease;
      const rot = side === 'player' ? -18 * Math.sin(t * Math.PI) : 18 * Math.sin(t * Math.PI);
      const scale = 0.86 + 0.34 * Math.sin(t * Math.PI);
      flyer.style.left = x + 'px';
      flyer.style.top = y + 'px';
      flyer.style.transform = 'translate(-50%,-50%) scale(' + scale.toFixed(2) + ') rotate(' + rot.toFixed(1) + 'deg)';
      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        // impact flash
        const flash = document.createElement('div');
        flash.className = 'bt-impact';
        flash.style.left = end.x + 'px';
        flash.style.top = end.y + 'px';
        board.appendChild(flash);
        setTimeout(() => flash.remove(), 520);
        flyer.remove();
        if (onHit) onHit();
      }
    }
    requestAnimationFrame(step);

    // floating damage number
    T(() => {
      const f = document.createElement('div');
      f.className = 'bt-float ' + (ult ? 'gold' : (eff > 1.01 ? 'good' : 'bad'));
      f.textContent = (ult ? '✦ ' : '') + '-' + dmg + (eff > 1.01 ? ' 克制!' : (eff < 0.99 ? ' 抵抗' : ''));
      f.style.left = end.x + 'px';
      f.style.top = (end.y - 30) + 'px';
      board.appendChild(f);
      setTimeout(() => f.remove(), 1100);
    }, duration - 60);
  }

  function hpShake(side) {
    const root = document.getElementById('battle-root');
    if (!root) return;
    const bar = root.querySelector('.bt-side.' + (side === 'enemy' ? 'enemy' : 'hero') + ' .bt-hpbar');
    if (!bar) return;
    bar.classList.remove('shake');
    void bar.offsetWidth;
    bar.classList.add('shake');
    setTimeout(() => bar.classList.remove('shake'), 420);
  }

  /* =========================================================
     RENDER
     ========================================================= */
  function render() {
    const root = document.getElementById('battle-root');
    if (!root) return;
    if (screen === 'list') { renderList(root); return; }
    if (screen === 'intro') { renderIntro(root); return; }
    renderFight(root);
  }

  /* ---------- LIST ---------- */
  function renderList(root) {
    const b = B();
    const clearedCount = STAGES.filter((s) => b.cleared[s.id]).length;

    let html = '<div class="b-head">' +
        '<h2><span class="b-head-ico"><svg><use href="#i-swords"/></svg></span><span class="b-gold">星光对决</span></h2>' +
        '<p>集结你的闪光宝贝，与她们并肩作战</p>' +
      '</div>';

    html += '<div class="b-rankbar b-panel">' +
        '<span class="b-rank-ico"><svg><use href="#i-swords"/></svg></span>' +
        '<div class="b-rank-main">' +
          '<div class="b-rank-title">' + (clearedCount >= STAGES.length ? '流光大师' : '流光新星') +
            '<span class="tag">' + clearedCount + '/' + STAGES.length + '</span></div>' +
          '<div class="b-rank-sub">胜 <b>' + (b.wins || 0) + '</b> 场 · 败 <b>' + (b.losses || 0) + '</b> 场</div>' +
        '</div>' +
        '<div class="b-rank-side"><b>' + clearedCount + '</b><span>已通关</span></div>' +
      '</div>';

    html += '<div class="b-stages">';
    STAGES.forEach((st, i) => {
      const cleared = !!b.cleared[st.id];
      const locked = !isUnlocked(i);
      const faces = st.lineup.map((l) => {
        const c = CARD_MAP[l.card];
        return '<i data-el="' + elOf(l.card) + '" style="background-image:url(' + c.img + ')"></i>';
      }).join('');
      const cls = 'stage-card' + (locked ? ' is-locked' : '') + (cleared ? ' is-done' : '') + (st.id === 'st6' ? ' is-boss' : '');
      html += '<div class="' + cls + '" data-action="battle-stage" data-stage="' + st.id + '" style="--sd:' + (i * 0.6) + 's">' +
        '<span class="strain"></span>' +
        '<div class="sc-left"><span class="sc-no">' + (i + 1) + '</span><span class="sc-rank">' + st.rank + '</span></div>' +
        '<div class="sc-mid">' +
          '<div class="sc-name">' + st.name + (cleared ? '<span class="cleared"><svg><use href="#i-check"/></svg>已通关</span>' : '') + '</div>' +
          '<div class="sc-enemy">对手 · <b>' + st.enemyName + '</b> · ' + st.enemyTitle + '</div>' +
          '<div class="sc-faces">' + faces + '</div>' +
        '</div>' +
        '<div class="sc-right">' +
          '<div class="sc-rew"><span class="r-gem">◆ ' + st.reward.gems + '</span><span class="r-star">✦ ' + st.reward.starlight + '</span></div>' +
          '<span class="sc-go">' + (locked ? '未解锁' : (cleared ? '再战' : '挑战')) + ' <svg><use href="#i-chevron"/></svg></span>' +
        '</div>' +
      '</div>';
    });
    html += '</div>';

    html += '<div class="b-tip">' +
        '<b>玩法</b>：每回合从手牌 <b>拖到战场</b>（或直接点击卡牌）发动攻击，能量满 ' + BATTLE.ultCost + ' 点可打出<b>必杀技</b>。' +
        '属性克制可造成 <b>1.5 倍</b> 伤害——光克影、影克焰、焰克冰、冰克光。' +
      '</div>';

    root.innerHTML = html;
  }

  /* ---------- INTRO ---------- */
  function renderIntro(root) {
    const st = S.stage;
    const faces = st.lineup.map((l) => {
      const c = CARD_MAP[l.card];
      return '<div>' + CardView.el(c, { size: 'sm', stars: l.star || 1, lite: true }).outerHTML + '</div>';
    }).join('');
    const line = ENEMY_LINES.start[Math.floor(Math.random() * ENEMY_LINES.start.length)];
    root.innerHTML = '<div class="bt-intro show">' +
        '<div class="bt-intro-inner">' +
          '<div class="ii-rank">' + st.sub + ' · ' + st.rank + '</div>' +
          '<div class="ii-name">' + st.name + '</div>' +
          '<div class="ii-title">对手 · ' + st.enemyName + ' · ' + st.enemyTitle + '</div>' +
          '<div class="ii-faces">' + faces + '</div>' +
          '<div class="ii-line">' + line + '</div>' +
          '<div class="ii-actions">' +
            '<button class="bt-btn ghost" data-action="battle-cancel">撤退</button>' +
            '<button class="bt-btn" data-action="battle-begin">开战 <svg><use href="#i-play"/></svg></button>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  /* ---------- FIGHT ---------- */
  function energyDots(val, max) {
    let s = '';
    for (let i = 0; i < max; i++) s += '<i class="' + (i < val ? 'on' : '') + '"></i>';
    return s;
  }

  function handCardHtml(h) {
    const card = h.card;
    const el = elOf(card.id);
    const defEl = S.enemy.els[0];
    const { dmg, eff } = calcDamage(card, h.star, el, defEl);
    const wrap = document.createElement('div');
    wrap.className = 'hand-card' + (selectedHand === h.uid ? ' is-selected' : '');
    wrap.dataset.hand = h.uid;
    wrap.appendChild(CardView.el(card, { size: 'sm', stars: h.star, lite: true, idle: false, tilt: null }));
    const badge = document.createElement('span');
    badge.className = 'bt-el'; badge.dataset.el = el;
    badge.textContent = ELEMENTS[el] ? ELEMENTS[el].glyph : '✦';
    wrap.appendChild(badge);
    const dmgTag = document.createElement('span');
    dmgTag.className = 'bt-dmg';
    dmgTag.textContent = '≈' + dmg + (eff > 1.01 ? '↑' : '');
    wrap.appendChild(dmgTag);
    const tip = document.createElement('span');
    tip.className = 'bt-skill-tip';
    const sk = skillOf(card.id);
    tip.textContent = sk.name;
    wrap.appendChild(tip);
    return wrap;
  }

  function renderFight(root) {
    const p = S.player, e = S.enemy, stage = S.stage;

    let html = '<div class="battle-stage">';

    html += '<div class="bt-hud">' +
      '<button class="bt-back" data-action="battle-quit" aria-label="返回"><svg><use href="#i-back"/></svg></button>' +
      '<div class="bt-hud-mid"><div class="bt-hud-title">' + stage.name + '</div>' +
        '<div class="bt-hud-sub">' + stage.sub + ' · TURN ' + S.turn + '</div></div>' +
      '<div class="bt-turn"><svg><use href="#i-bolt"/></svg>' + (S.phase === 'enemy' ? '敌方回合' : '你的回合') + '</div>' +
    '</div>';

    html += '<div class="bt-board">';

    /* enemy */
    html += '<div class="bt-side enemy">' +
        '<div class="bt-ava">' + e.name.slice(0, 1) + '</div>' +
        '<div class="bt-info">' +
          '<div class="bt-name"><span>' + e.name + '</span><span class="lvl blue">' + e.title + '</span></div>' +
          '<div class="bt-hpwrap">' +
            '<div class="bt-hpbar"><div class="bt-hpfill' + (Math.max(0, (e.hp / e.maxHp) * 100) <= 30 ? ' low' : '') + '" style="width:' + Math.max(0, Math.min(100, (e.hp / e.maxHp) * 100)) + '%; background: linear-gradient(90deg,#a78bfa,#5ee7ff)"></div></div>' +
            '<div class="bt-hptext"><span class="bt-hpnum" data-hp="enemy">' + e.hp + '</span><span>/ ' + e.maxHp + '</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="bt-energy" title="敌方能量">' + energyDots(e.energy, BATTLE.energyMax) + '</div>' +
      '</div>';

    /* clash */
    const enemyFaces = e.lineup.map((o) => {
      const el = elOf(o.card.id);
      return '<i class="cf-item enemy" data-el="' + el + '" style="background-image:url(' + o.card.img + ')"><em>' + ELEMENTS[el].glyph + '</em></i>';
    }).join('');
    const allyFaces = p.lineup.map((o) => {
      const el = elOf(o.card.id);
      return '<i class="cf-item ally" data-el="' + el + '" style="background-image:url(' + o.card.img + ')"><em>' + ELEMENTS[el].glyph + '</em></i>';
    }).join('');

    html += '<div class="bt-arena">' +
      '<div class="bt-team top">' + enemyFaces + '</div>' +
      '<div class="bt-clash' + (S.phase === 'player' && !S.over ? ' can-drop' : '') + '">' +
        '<div class="bt-dropzone"></div>' +
        '<div class="bc-hint">' + (S.over ? '对决结束' : (S.phase === 'enemy' ? '敌方行动中……' : '拖一张手牌到这里发动攻击')) + '</div>' +
      '</div>' +
      '<div class="bt-team bottom">' + allyFaces + '</div>' +
    '</div>';

    /* player */
    html += '<div class="bt-side hero">' +
        '<div class="bt-ava">你</div>' +
        '<div class="bt-info">' +
          '<div class="bt-name"><span>你</span><span class="lvl">流光收藏家</span></div>' +
          '<div class="bt-hpwrap">' +
            '<div class="bt-hpbar"><div class="bt-hpfill' + (Math.max(0, (p.hp / p.maxHp) * 100) <= 30 ? ' low' : '') + '" style="width:' + Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100)) + '%"></div></div>' +
            '<div class="bt-hptext"><span class="bt-hpnum" data-hp="player">' + p.hp + '</span><span>/ ' + p.maxHp + '</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="bt-energy" title="你的能量">' + energyDots(p.energy, BATTLE.energyMax) + '</div>' +
      '</div>';
    html += '</div>'; /* board */

    /* hand */
    html += '<div class="bt-handwrap">';
    html += '<div class="bt-handlabel"><span>你的手牌</span><span>能量 <b>' + p.energy + '</b> / ' + BATTLE.energyMax + ' · 每回合 +' + BATTLE.energyPerTurn + '</span></div>';
    html += '<div class="bt-hand" id="bt-hand"></div>';

    /* controls */
    const canAct = S.phase === 'player' && !S.busy && !S.over;
    const hasUltCard = p.hand.length > 0 && p.energy >= BATTLE.ultCost;
    html += '<div class="bt-ctl">' +
      '<button class="bt-btn ghost" data-action="battle-endturn"' + (!canAct ? ' disabled' : '') + '>结束回合</button>' +
      '<button class="bt-btn ult" data-action="battle-ult"' + (!canAct || selectedHand == null ? ' disabled' : '') + '><svg><use href="#i-bolt"/></svg>必杀（' + BATTLE.ultCost + '能量）</button>' +
    '</div>';
    html += '<div class="bt-tipbar">' +
      (S.phase === 'player' ? '拖动卡牌到战场，或点击卡牌后使用必杀' : '敌方正在行动……') +
    '</div>';
    html += '</div>'; /* handwrap */

    html += '</div>'; /* battle-stage */

    root.innerHTML = html;
    renderHandOnly();
  }

  function renderHandOnly() {
    const root = document.getElementById('battle-root');
    if (!root || !S) return;
    const hand = root.querySelector('#bt-hand');
    if (!hand) return;
    hand.innerHTML = '';
    S.player.hand.forEach((h) => {
      hand.appendChild(handCardHtml(h));
    });
    bindHand(root);
  }

  /* ---------- HAND INTERACTION ---------- */
  function bindHand(root) {
    const hand = root.querySelector('#bt-hand');
    if (!hand) return;
    const cards = Array.from(hand.querySelectorAll('.hand-card'));
    const playable = canPlay();
    cards.forEach((w) => {
      w.classList.toggle('is-disabled', !playable);
    });

    // remove old listeners by cloning
    cards.forEach((w) => {
      const nw = w.cloneNode(true);
      w.parentNode.replaceChild(nw, w);
    });
    const fresh = Array.from(hand.querySelectorAll('.hand-card'));
    const clash = root.querySelector('.bt-clash');

    fresh.forEach((w) => {
      w.addEventListener('pointerdown', onPointerDown);
    });

    function onPointerDown(ev) {
      if (!canPlay()) return;
      ev.preventDefault();
      const cardEl = ev.currentTarget;
      const rect = cardEl.getBoundingClientRect();
      const clone = cardEl.cloneNode(true);
      clone.classList.add('bt-drag-ghost');
      clone.classList.remove('is-selected');
      document.body.appendChild(clone);
      dragState = {
        cardEl,
        clone,
        startX: ev.clientX,
        startY: ev.clientY,
        moved: false,
        id: Number(cardEl.dataset.hand),
      };
      updateClonePos(ev.clientX, ev.clientY, rect);
      try { cardEl.setPointerCapture(ev.pointerId); } catch (e) {}

      cardEl.addEventListener('pointermove', onPointerMove);
      cardEl.addEventListener('pointerup', onPointerUp);
      cardEl.addEventListener('pointercancel', onPointerCancel);
    }

    function onPointerMove(ev) {
      if (!dragState) return;
      const dist = Math.hypot(ev.clientX - dragState.startX, ev.clientY - dragState.startY);
      if (dist < 5) return;
      dragState.moved = true;
      dragState.cardEl.classList.add('is-dragging');
      updateClonePos(ev.clientX, ev.clientY);
      if (clash) {
        const cr = clash.getBoundingClientRect();
        const over = ev.clientX > cr.left - 30 && ev.clientX < cr.right + 30 && ev.clientY > cr.top - 30 && ev.clientY < cr.bottom + 30;
        clash.classList.toggle('just-hit', over);
      }
    }

    function onPointerUp(ev) {
      if (!dragState) return;
      const { cardEl, clone, moved, id } = dragState;
      dragState = null;
      clone.remove();
      cardEl.classList.remove('is-dragging');
      if (clash) clash.classList.remove('just-hit');
      cardEl.removeEventListener('pointermove', onPointerMove);
      cardEl.removeEventListener('pointerup', onPointerUp);
      cardEl.removeEventListener('pointercancel', onPointerCancel);
      try { cardEl.releasePointerCapture(ev.pointerId); } catch (e) {}
      if (!moved) { selectCard(id); return; }
      if (clash) {
        const cr = clash.getBoundingClientRect();
        const over = ev.clientX > cr.left - 40 && ev.clientX < cr.right + 40 && ev.clientY > cr.top - 40 && ev.clientY < cr.bottom + 40;
        if (over) { playCard(id); return; }
      }
      // snap back animation handled by CSS
    }

    function onPointerCancel(ev) {
      if (!dragState) return;
      const { cardEl, clone } = dragState;
      dragState = null;
      clone.remove();
      cardEl.classList.remove('is-dragging');
      if (clash) clash.classList.remove('just-hit');
      cardEl.removeEventListener('pointermove', onPointerMove);
      cardEl.removeEventListener('pointerup', onPointerUp);
      cardEl.removeEventListener('pointercancel', onPointerCancel);
    }
  }

  function updateClonePos(x, y, baseRect) {
    if (!dragState || !dragState.clone) return;
    const clone = dragState.clone;
    const rect = baseRect || dragState.cardEl.getBoundingClientRect();
    clone.style.width = rect.width + 'px';
    clone.style.height = rect.height + 'px';
    clone.style.left = (x - rect.width / 2) + 'px';
    clone.style.top = (y - rect.height / 2) + 'px';
  }

  function selectCard(uid) {
    if (!canPlay()) return;
    selectedHand = (selectedHand === uid) ? null : uid;
    const root = document.getElementById('battle-root');
    if (!root) return;
    root.querySelectorAll('.hand-card').forEach((w) => {
      const on = Number(w.dataset.hand) === selectedHand;
      w.classList.toggle('is-selected', on);
    });
    const ultBtn = root.querySelector('[data-action="battle-ult"]');
    if (ultBtn) {
      ultBtn.disabled = !(canPlay() && selectedHand != null && S.player.energy >= BATTLE.ultCost);
    }
    SFX.click();
  }

  /* =========================================================
     RESULT
     ========================================================= */
  function renderResult() {
    if (!lastResult) return;
    const existing = document.getElementById('bt-result');
    if (existing) existing.remove();
    const r = lastResult;
    const win = r.outcome === 'win';
    const stage = r.stage;

    const el = document.createElement('div');
    el.id = 'bt-result';
    el.className = 'bt-result show';
    let rewardsHtml = '';
    if (win) {
      rewardsHtml = '<div class="bt-result-rewards">' +
        '<div class="bt-reward-row"><span>◆ 钻石</span><b>+' + r.reward.gems + '</b></div>' +
        '<div class="bt-reward-row"><span>✦ 星辉</span><b>+' + r.reward.starlight + '</b></div>' +
        ((r.extra && r.extra.tickets) ? '<div class="bt-reward-row"><span>✦ 首通奖励 星券</span><b>+' + r.extra.tickets + '</b></div>' : '') +
      '</div>';
    }
    let sparkles = '';
    if (win) {
      for (let i = 0; i < 16; i++) {
        const left = 4 + Math.random() * 92;
        const top = 12 + Math.random() * 76;
        const delay = (Math.random() * 2.4).toFixed(2);
        const dur = (2.0 + Math.random() * 1.6).toFixed(2);
        const size = (3 + Math.random() * 5).toFixed(1);
        sparkles += '<i style="left:' + left.toFixed(1) + '%;top:' + top.toFixed(1) + '%;animation-delay:' + delay + 's;animation-duration:' + dur + 's;width:' + size + 'px;height:' + size + 'px"></i>';
      }
    }

    el.innerHTML =
      '<div class="bt-result-card' + (win ? '' : ' lose') + '">' +
        '<span class="bt-sparkles">' + sparkles + '</span>' +
        '<div class="bt-result-burst"></div>' +
        '<div class="bt-result-badge">' + (win ? 'VICTORY' : 'DEFEAT') + '</div>' +
        '<div class="bt-result-title">' + (win ? '胜利' : '败北') + '</div>' +
        '<div class="bt-result-sub">' + (win ? ('击败了 ' + stage.enemyName + ' · 用时 ' + r.turn + ' 回合') : '胜负乃兵家常事，调整阵容再来一次吧') + '</div>' +
        rewardsHtml +
        '<div class="bt-result-actions">' +
          '<button class="bt-btn ghost" data-action="battle-back-list">返回</button>' +
          '<button class="bt-btn" data-action="battle-retry">再战一场</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(el);
    SFX.reveal(win ? 'SSR' : 'N');
  }

  /* =========================================================
     ACTIONS / PUBLIC API
     ========================================================= */
  function onAction(action, el) {
    switch (action) {
      case 'battle-stage': startStage(el.dataset.stage); break;
      case 'battle-begin': beginFight(); break;
      case 'battle-cancel': abort(); render(); break;
      case 'battle-quit': abort(); render(); break;
      case 'battle-endturn':
        if (!canPlay()) return;
        busy = true; S.busy = true; selectedHand = null;
        refreshFight();
        T(() => enemyTurn(), 300);
        break;
      case 'battle-ult':
        if (!canPlay()) return;
        useUlt();
        break;
      case 'battle-back-list': {
        abort(); render();
        break;
      }
      case 'battle-retry': {
        const sid = S ? S.stageId : STAGES[0].id;
        abort();
        const e = document.getElementById('bt-result'); if (e) e.remove();
        startStage(sid);
        break;
      }
    }
  }

  function init() {
    /* battle actions are delegated from game.js's global click handler */
  }

  function hasPendingReward() {
    return STAGES.some((s, i) => isUnlocked(i) && !B().cleared[s.id]);
  }

  return { init, render, onAction, hasPendingReward, _get: () => S, _screen: () => screen };
})();

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => { Battle.init(); });
} else {
  Battle.init();
}
