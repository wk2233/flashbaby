/* =========================================================
   闪光宝贝 · SHINING BABIES — battle.js
   Story Mode (Chapters → Religious Stages → Dialogue → Chessboard Auto-Flight Battle)
   ========================================================= */

const Battle = (() => {
  /* ---------------- module state ---------------- */
  let screen = 'chapters';     // 'chapters' | 'stages' | 'dialogue' | 'fight'
  let activeChapterId = CHAPTERS[0].id;
  let dialogueIdx = 0;
  let S = null;                // live battle session
  let timers = [];
  let lastResult = null;
  let speedMul = 1;            // 1 or 2

  function T(fn, ms) {
    const id = setTimeout(fn, Math.max(40, Math.round(ms / speedMul)));
    timers.push(id);
    return id;
  }
  function clearTimers() {
    timers.forEach((id) => clearTimeout(id));
    timers = [];
  }

  function B() { return state.battle; }
  function elOf(cardId) { return CARD_ELEMENT[cardId] || 'light'; }
  function skillOf(id) { return CARD_SKILLS[id] || { name: '星辉冲击', type: 'strike', mul: 1 }; }
  function chapterById(id) { return CHAPTERS.find((c) => c.id === id) || CHAPTERS[0]; }
  function stageById(id) { return STAGES.find((s) => s.id === id) || null; }
  function stageIndex(id) { return STAGES.findIndex((s) => s.id === id); }

  function isStageUnlocked(stageId) {
    const idx = stageIndex(stageId);
    if (idx <= 0) return true;
    const prev = STAGES[idx - 1];
    return !!(B() && B().cleared[prev.id]);
  }
  function isChapterUnlocked(chIdx) {
    if (chIdx <= 0) return true;
    const prevCh = CHAPTERS[chIdx - 1];
    const lastStage = prevCh.stages[prevCh.stages.length - 1];
    return !!(B() && B().cleared[lastStage.id]);
  }

  function playerTeam() {
    const owned = Object.keys(state.owned || {})
      .map((id) => ({
        uid: 'p_' + id,
        card: CARD_MAP[id],
        star: state.owned[id].star || 1,
        level: state.owned[id].level || 1,
      }))
      .filter((o) => o.card)
      .sort((a, b) => cardPower(b.card, b.star, b.level) - cardPower(a.card, a.star, a.level));
    if (owned.length) return owned.slice(0, BATTLE.maxTeamSize);
    // Fallback trial squad if player hasn't pulled any cards yet
    return ['n_xiaoman', 'r_yingxue', 'r_mint'].map((id, i) => ({
      uid: 'trial_' + i,
      card: CARD_MAP[id],
      star: 1,
      level: 1,
      isTrial: true,
    }));
  }

  function syncBattleViewport() {
    const app = document.getElementById('app');
    if (!app) return;
    const immerse = currentPage === 'battle' && (screen === 'dialogue' || screen === 'fight');
    app.classList.toggle('in-battle-mode', immerse);
  }

  /* ---------------- damage & stats ---------------- */
  function calcAllyDamage(ally, enemyUnit, buffPct = 0) {
    const pwr = cardPower(ally.card, ally.star, ally.level);
    const sk = skillOf(ally.card.id);
    const atkEl = elOf(ally.card.id);
    const defEl = enemyUnit.unit.el || 'light';
    const eff = elementEffect(atkEl, defEl);
    const raw = (10 + pwr * 0.088) * (sk.mul || 1) * (1 + buffPct) * eff;
    return { dmg: Math.max(4, Math.round(raw)), eff, sk };
  }

  function calcEnemyDamage(enemyUnit) {
    return Math.max(4, Math.round(enemyUnit.atk * (0.92 + Math.random() * 0.16)));
  }

  /* =========================================================
     SESSION LIFECYCLE
     ========================================================= */
  function openChapter(chId) {
    const idx = CHAPTERS.findIndex((c) => c.id === chId);
    if (idx < 0) return;
    if (!isChapterUnlocked(idx)) {
      SFX.error();
      toast('先通关上一章节的终战 Boss，即可开启本篇章', 'info', 'lock');
      return;
    }
    activeChapterId = chId;
    screen = 'stages';
    SFX.tab();
    render();
  }

  function enterStage(stageId) {
    const st = stageById(stageId);
    if (!st) return;
    if (!isStageUnlocked(stageId)) {
      SFX.error();
      toast('请先通过前一关卡，再挑战此圣境', 'info', 'lock');
      return;
    }
    clearTimers();
    lastResult = null;
    const team = playerTeam();
    const isTrial = team.some((t) => t.isTrial);
    if (isTrial) {
      toast('当前未持有卡牌，已为你派出试炼助战小队', 'info', 'spark');
    }
    const totalTeamPower = team.reduce((s, a) => s + cardPower(a.card, a.star, a.level), 0);

    // 估算己方全队单回合总伤害，确保战斗至少持续 5 个回合
    const enemyCount = st.enemies.length;
    const estRoundDmg = team.reduce((sum, ally) => {
      const sk = skillOf(ally.card.id);
      const base = (10 + cardPower(ally.card, ally.star, ally.level) * 0.088) * (sk.mul || 1);
      const factor = (sk.type === 'aoe' || sk.type === 'superAoe') ? enemyCount : (sk.type === 'double' ? 2 : 1);
      return sum + base * factor;
    }, 0);

    const baseEnemyTotal = st.enemies.reduce((s, e) => s + e.hp, 0);
    const minEnemyTotal = Math.round(estRoundDmg * 5.8);
    const hpScale = minEnemyTotal > baseEnemyTotal ? (minEnemyTotal / baseEnemyTotal) : 1;

    const enemies = st.enemies.map((e, idx) => {
      const unit = ENEMY_UNITS[e.unit];
      const scaledHp = Math.round(e.hp * hpScale);
      return {
        uid: 'e_' + idx,
        slot: idx,
        unit,
        hp: scaledHp,
        maxHp: scaledHp,
        atk: e.atk,
        alive: true,
      };
    });

    const enemyRoundAtk = enemies.reduce((s, e) => s + e.atk, 0);
    const maxHp = Math.max(
      Math.round(BATTLE.playerBaseHp + totalTeamPower * 0.14),
      Math.round(enemyRoundAtk * 7.2)
    );

    S = {
      aborted: false,
      stageId: st.id,
      stage: st,
      turn: 1,
      phase: 'ready',        // 'ready' | 'fighting' | 'paused' | 'over'
      statusText: '准备就绪 · 点击开始战斗',
      over: null,
      buffPct: 0,
      pendingSkillId: null,
      player: {
        hp: maxHp,
        maxHp,
        energy: BATTLE.energyStart,
        team,
      },
      enemies,
    };

    dialogueIdx = 0;
    screen = 'dialogue';
    SFX.open();
    render();
  }

  function nextDialogue() {
    if (!S) return;
    const list = S.stage.dialogues || [];
    if (dialogueIdx < list.length - 1) {
      dialogueIdx++;
      SFX.click();
      render();
    } else {
      enterFightScreen();
    }
  }

  function enterFightScreen() {
    if (!S) return;
    screen = 'fight';
    SFX.open();
    render();
  }

  function abort() {
    if (S) S.aborted = true;
    clearTimers();
    S = null;
    lastResult = null;
    const el = document.getElementById('bt-result');
    if (el) el.remove();
    document.querySelectorAll('.bt-flyer').forEach((n) => n.remove());
  }

  /* =========================================================
     AUTO BATTLE SEQUENCE
     ========================================================= */
  function startAutoBattle() {
    if (!S || S.phase !== 'ready' || S.over) return;
    S.phase = 'fighting';
    S.statusText = '第 ' + S.turn + ' 回合 · 我方依次出击';
    SFX.click();
    refreshFightUI();
    runTurn(S);
  }

  function queuePlayerSkill(skillId) {
    if (!S || S.over) return;
    if (S.phase === 'ready') {
      toast('请先点击「开始战斗」进入对决回合', 'info', 'bolt');
      return;
    }
    const sk = PLAYER_SKILLS.find((x) => x.id === skillId);
    if (!sk) return;
    if (S.player.energy < sk.cost) {
      SFX.error();
      toast('圣能不足，需要 ' + sk.cost + ' 点圣能', 'warn', 'bolt');
      return;
    }
    if (S.pendingSkillId === skillId) {
      S.pendingSkillId = null;
    } else {
      S.pendingSkillId = skillId;
      SFX.click();
      toast('已预约「' + sk.fullName + '」，将在当前卡片落地后释放', 'good', 'spark');
    }
    refreshFightUI();
  }

  function runTurn(session) {
    if (!S || S !== session || S.aborted || S.over) return;
    S.buffPct = 0;
    S.statusText = '第 ' + S.turn + ' 回合 · 己方卡片依次出击';
    refreshFightUI();
    runAllyStep(session, 0);
  }

  function runAllyStep(session, idx) {
    if (!S || S !== session || S.aborted || S.over) return;
    const aliveEnemies = S.enemies.filter((e) => e.alive);
    if (!aliveEnemies.length) { endBattle('win'); return; }

    if (S.pendingSkillId) {
      const skId = S.pendingSkillId;
      const sk = PLAYER_SKILLS.find((x) => x.id === skId);
      S.pendingSkillId = null;
      if (sk && S.player.energy >= sk.cost) {
        executePlayerSkill(session, sk, () => runAllyStep(session, idx));
        return;
      }
    }

    if (idx >= S.player.team.length) {
      S.statusText = '第 ' + S.turn + ' 回合 · 敌方反击';
      refreshFightUI();
      T(() => runEnemyStep(session, 0), 300);
      return;
    }

    const ally = S.player.team[idx];
    const target = aliveEnemies.find((e) => e.unit.isBoss) || aliveEnemies[0];
    const { dmg, eff, sk } = calcAllyDamage(ally, target, S.buffPct);

    S.statusText = ally.card.name + ' 释放「' + sk.name + '」';
    refreshFightUI();

    animateUnitStrike(session, {
      side: 'player',
      uid: ally.uid,
      card: ally.card,
      star: ally.star,
      level: ally.level,
      skillName: sk.name,
      targetUid: target.uid,
      onImpact: (centerPos) => {
        if (!S || S !== session || S.aborted || S.over) return;
        const aliveList = S.enemies.filter((e) => e.alive);
        if (!aliveList.length) return;

        if (sk.type === 'aoe' || sk.type === 'superAoe') {
          aliveList.forEach((en) => {
            const d = calcAllyDamage(ally, en, S.buffPct).dmg;
            damageEnemy(en, d, eff);
          });
          SFX.skill();
        } else if (sk.type === 'double') {
          damageEnemy(target, dmg, eff);
          setTimeout(() => {
            if (!S || S !== session || S.aborted || !target.alive) return;
            damageEnemy(target, dmg, eff);
            SFX.strike();
            refreshFightUI();
          }, Math.round(130 / speedMul));
          SFX.strike();
        } else {
          damageEnemy(target, dmg, eff);
          SFX.strike();
        }

        if (sk.heal) {
          healPlayer(sk.heal);
          spawnBoardFloat('+' + sk.heal + ' 生命', 'good', centerPos.x, centerPos.y + 18);
        }
        const gainE = BATTLE.energyPerCard + (sk.energy || 0);
        S.player.energy = Math.min(BATTLE.energyMax, S.player.energy + gainE);
        refreshFightUI();
      },
      onDone: () => {
        if (!S || S !== session || S.aborted || S.over) return;
        if (S.enemies.every((e) => !e.alive)) { endBattle('win'); return; }
        T(() => runAllyStep(session, idx + 1), 110);
      },
    });
  }

  function executePlayerSkill(session, sk, onDone) {
    if (!S || S !== session || S.aborted || S.over) return;
    S.player.energy = Math.max(0, S.player.energy - sk.cost);
    S.statusText = '圣光技能 ·「' + sk.fullName + '」';
    refreshFightUI();

    const board = document.querySelector('#battle-root .bt-chessboard');
    const br = board ? board.getBoundingClientRect() : null;
    const cx = br ? br.width / 2 : 160;
    const cy = br ? br.height / 2 : 80;

    if (board) {
      spawnCastBanner(board, '主角圣能 · ' + sk.fullName, true);
      spawnImpact(board, cx, cy, true);
      board.classList.add('is-flash');
      setTimeout(() => board.classList.remove('is-flash'), 420);
    }

    if (sk.type === 'heal') {
      const healAmt = Math.max(12, Math.round(S.player.maxHp * sk.healPct));
      healPlayer(healAmt);
      SFX.heal();
      spawnBoardFloat('圣愈 +' + healAmt, 'good', cx, cy);
    } else {
      const teamAvg = S.player.team.reduce((s, a) => s + cardPower(a.card, a.star, a.level), 0) / Math.max(1, S.player.team.length);
      const totalDmg = Math.round(sk.power + teamAvg * 0.08);
      if (sk.buffPct) S.buffPct = Math.max(S.buffPct, sk.buffPct);
      S.enemies.filter((e) => e.alive).forEach((en) => {
        damageEnemy(en, totalDmg, 1.35);
      });
      SFX.skill();
      spawnBoardFloat(sk.fullName + ' -' + totalDmg, 'gold', cx, cy);
    }

    refreshFightUI();
    T(() => {
      if (!S || S !== session || S.aborted || S.over) return;
      if (S.enemies.every((e) => !e.alive)) { endBattle('win'); return; }
      onDone();
    }, 520);
  }

  function runEnemyStep(session, idx) {
    if (!S || S !== session || S.aborted || S.over) return;
    const aliveEnemies = S.enemies.filter((e) => e.alive);
    if (!aliveEnemies.length) { endBattle('win'); return; }
    if (idx >= aliveEnemies.length) {
      S.turn++;
      T(() => runTurn(session), 340);
      return;
    }

    const en = aliveEnemies[idx];
    const dmg = calcEnemyDamage(en);
    S.statusText = en.unit.name + ' 施放「' + en.unit.skillName + '」';
    refreshFightUI();

    animateUnitStrike(session, {
      side: 'enemy',
      uid: en.uid,
      unit: en.unit,
      skillName: en.unit.skillName,
      onImpact: (centerPos) => {
        if (!S || S !== session || S.aborted || S.over) return;
        let actualDmg = dmg;
        if (S.turn < 5 && S.player.hp - actualDmg <= 0) {
          actualDmg = Math.max(0, S.player.hp - 1);
          S.player.hp = 1;
          spawnBoardFloat('圣佑护盾', 'gold', centerPos.x, centerPos.y - 22);
        } else {
          S.player.hp = Math.max(0, S.player.hp - actualDmg);
        }
        SFX.strike();
        shakePlayerHp();
        spawnBoardFloat('-' + actualDmg, 'bad', centerPos.x, centerPos.y);
        refreshFightUI();
      },
      onDone: () => {
        if (!S || S !== session || S.aborted || S.over) return;
        if (S.player.hp <= 0) { endBattle('lose'); return; }
        T(() => runEnemyStep(session, idx + 1), 130);
      },
    });
  }

  function damageEnemy(en, dmg, eff) {
    let shielded = false;
    const othersAlive = S && S.enemies.some((x) => x !== en && x.alive);
    if (S && S.turn < 5 && !othersAlive && en.hp - dmg <= 0) {
      en.hp = 1;
      shielded = true;
    } else {
      en.hp = Math.max(0, en.hp - dmg);
    }
    if (en.hp <= 0) en.alive = false;
    const cardNode = document.querySelector('.bt-enemy-card[data-enemy="' + en.uid + '"]');
    if (cardNode) {
      cardNode.classList.remove('is-hit');
      void cardNode.offsetWidth;
      cardNode.classList.add('is-hit');
      setTimeout(() => cardNode.classList.remove('is-hit'), 380);
      const pop = document.createElement('div');
      pop.className = 'bt-float ' + (shielded ? 'gold' : (eff > 1.05 ? 'gold' : 'bad'));
      pop.textContent = shielded ? ('-' + dmg + ' 护盾') : ('-' + dmg + (eff > 1.05 ? ' 克制' : ''));
      pop.style.left = '50%';
      pop.style.top = '18%';
      cardNode.appendChild(pop);
      setTimeout(() => pop.remove(), 950);
    }
  }

  function healPlayer(n) {
    S.player.hp = Math.min(S.player.maxHp, S.player.hp + n);
    const box = document.querySelector('#battle-root .bt-hud-hp');
    if (box) {
      box.classList.remove('is-heal');
      void box.offsetWidth;
      box.classList.add('is-heal');
      setTimeout(() => box.classList.remove('is-heal'), 450);
    }
  }

  function shakePlayerHp() {
    const bar = document.querySelector('#battle-root .bt-hud-hp');
    if (!bar) return;
    bar.classList.remove('shake');
    void bar.offsetWidth;
    bar.classList.add('shake');
    setTimeout(() => bar.classList.remove('shake'), 420);
  }

  function endBattle(outcome) {
    if (!S || S.over) return;
    S.over = outcome;
    S.phase = 'over';
    const stage = S.stage;
    const b = B();
    let reward = null, extra = null, firstWin = false;
    if (outcome === 'win') {
      firstWin = !b.cleared[stage.id];
      b.cleared[stage.id] = true;
      b.wins = (b.wins || 0) + 1;
      reward = Object.assign({}, stage.reward);
      grantReward(reward);
      if (firstWin && stage.firstBonus) {
        extra = Object.assign({}, stage.firstBonus);
        grantReward(extra);
      }
      lastResult = { outcome: 'win', reward, extra, firstWin, stage, turn: S.turn };
    } else {
      b.losses = (b.losses || 0) + 1;
      lastResult = { outcome: 'lose', stage, turn: S.turn };
    }
    b.history.unshift({ stage: stage.id, outcome, at: Date.now() });
    b.history = b.history.slice(0, 20);
    save();
    if (typeof refreshAll === 'function') refreshAll();
    T(() => renderResult(), 360);
  }

  /* =========================================================
     CHESSBOARD FLIGHT ANIMATION (飞出 → 中场释放技能打击 → 返回)
     ========================================================= */
  function animateUnitStrike(session, opt) {
    const root = document.getElementById('battle-root');
    const board = root && root.querySelector('.bt-board');
    const chess = root && root.querySelector('.bt-chessboard');
    if (!board || !chess) {
      if (opt.onImpact) opt.onImpact({ x: 160, y: 80 });
      if (opt.onDone) opt.onDone();
      return;
    }

    const srcEl = opt.side === 'player'
      ? root.querySelector('.bt-ally-slot[data-ally="' + opt.uid + '"]')
      : root.querySelector('.bt-enemy-card[data-enemy="' + opt.uid + '"]');

    const br = board.getBoundingClientRect();
    const cr = chess.getBoundingClientRect();
    const sr = srcEl ? srcEl.getBoundingClientRect() : cr;

    const startX = sr.left + sr.width / 2 - br.left;
    const startY = sr.top + sr.height / 2 - br.top;
    const midX = cr.left + cr.width / 2 - br.left;
    const midY = cr.top + cr.height / 2 - br.top;
    const chessLocalCenter = { x: cr.width / 2, y: cr.height / 2 };

    const flyer = document.createElement('div');
    flyer.className = 'bt-flyer' + (opt.side === 'enemy' ? ' enemy' : '');
    if (opt.side === 'player') {
      flyer.appendChild(CardView.el(opt.card, {
        size: 'sm', stars: opt.star, level: opt.level, lite: true, idle: false, tilt: null,
      }));
    } else {
      flyer.innerHTML =
        '<div class="bt-enemy-fly-card' + (opt.unit.isBoss ? ' is-boss' : '') + '">' +
          '<img src="' + opt.unit.img + '" alt="' + opt.unit.name + '">' +
          '<div class="bef-name">' + opt.unit.name + '</div>' +
        '</div>';
    }
    flyer.style.left = startX + 'px';
    flyer.style.top = startY + 'px';
    flyer.style.transform = 'translate(-50%,-50%) scale(0.95)';
    board.appendChild(flyer);
    if (srcEl) srcEl.classList.add('is-flying');

    const flyOutMs = Math.round(250 / speedMul);
    const holdMs = Math.round(210 / speedMul);
    const flyBackMs = Math.round(240 / speedMul);

    function lerpPos(fromX, fromY, toX, toY, dur, scaleFn, rotFn, done) {
      const t0 = performance.now();
      function frame(now) {
        if (!S || S !== session || S.aborted) {
          flyer.remove();
          if (srcEl) srcEl.classList.remove('is-flying');
          return;
        }
        const p = Math.min(1, (now - t0) / dur);
        const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        const x = fromX + (toX - fromX) * ease;
        const y = fromY + (toY - fromY) * ease;
        const sc = scaleFn(p, ease);
        const rt = rotFn(p, ease);
        flyer.style.left = x + 'px';
        flyer.style.top = y + 'px';
        flyer.style.transform = 'translate(-50%,-50%) scale(' + sc.toFixed(3) + ') rotate(' + rt.toFixed(1) + 'deg)';
        if (p < 1) requestAnimationFrame(frame);
        else done();
      }
      requestAnimationFrame(frame);
    }

    // 1. 飞往中间空白棋盘
    lerpPos(
      startX, startY, midX, midY, flyOutMs,
      (p) => 0.95 + 0.25 * Math.sin(p * Math.PI * 0.5),
      (p) => (opt.side === 'player' ? -8 : 8) * Math.sin(p * Math.PI),
      () => {
        if (!S || S !== session || S.aborted) { flyer.remove(); return; }
        // 2. 在中间棋盘释放技能与打击
        spawnCastBanner(chess, (opt.side === 'player' ? opt.card.name : opt.unit.name) + ' · ' + opt.skillName, opt.side === 'player');
        spawnImpact(chess, chessLocalCenter.x, chessLocalCenter.y, opt.side === 'player');
        chess.classList.add('is-flash');
        setTimeout(() => chess.classList.remove('is-flash'), 340);

        if (opt.onImpact) opt.onImpact(chessLocalCenter);

        T(() => {
          if (!S || S !== session || S.aborted) { flyer.remove(); return; }
          // 3. 返回原位
          lerpPos(
            midX, midY, startX, startY, flyBackMs,
            (p) => 1.20 - 0.25 * p,
            (p) => (opt.side === 'player' ? 5 : -5) * Math.sin(p * Math.PI),
            () => {
              flyer.remove();
              if (srcEl) srcEl.classList.remove('is-flying');
              if (opt.onDone) opt.onDone();
            }
          );
        }, holdMs);
      }
    );
  }

  function spawnCastBanner(container, text, isAlly) {
    const b = document.createElement('div');
    b.className = 'bt-cast-banner' + (isAlly ? ' ally' : ' enemy');
    b.textContent = text;
    container.appendChild(b);
    setTimeout(() => b.remove(), Math.round(780 / speedMul));
  }

  function spawnImpact(container, x, y, isAlly) {
    const imp = document.createElement('div');
    imp.className = 'bt-impact' + (isAlly ? ' ally' : ' enemy');
    imp.style.left = x + 'px';
    imp.style.top = y + 'px';
    container.appendChild(imp);
    setTimeout(() => imp.remove(), 520);
  }

  function spawnBoardFloat(text, cls, x, y) {
    const chess = document.querySelector('#battle-root .bt-chessboard');
    if (!chess) return;
    const f = document.createElement('div');
    f.className = 'bt-float ' + cls;
    f.textContent = text;
    f.style.left = x + 'px';
    f.style.top = y + 'px';
    chess.appendChild(f);
    setTimeout(() => f.remove(), 980);
  }

  /* =========================================================
     PARTIAL UI REFRESH IN FIGHT
     ========================================================= */
  function refreshFightUI() {
    const root = document.getElementById('battle-root');
    if (!root || !S || screen !== 'fight') return;
    const stageEl = root.querySelector('.battle-stage');
    if (!stageEl) return;

    // turn & status
    const sub = stageEl.querySelector('.bt-hud-sub');
    if (sub) sub.textContent = S.stage.num + ' · TURN ' + S.turn;
    const statusPill = stageEl.querySelector('.bt-status-pill');
    if (statusPill) statusPill.textContent = S.statusText;

    // enemies
    S.enemies.forEach((en) => {
      const node = stageEl.querySelector('.bt-enemy-card[data-enemy="' + en.uid + '"]');
      if (!node) return;
      node.classList.toggle('is-dead', !en.alive);
      const fill = node.querySelector('.be-hp-fill');
      const txt = node.querySelector('.be-hp-txt');
      const pct = Math.max(0, Math.min(100, (en.hp / en.maxHp) * 100));
      if (fill) fill.style.width = pct + '%';
      if (txt) txt.textContent = en.hp + '/' + en.maxHp;
    });

    // start button / state
    const startBtn = stageEl.querySelector('[data-action="battle-start"]');
    if (startBtn) {
      startBtn.style.display = S.phase === 'ready' ? 'inline-flex' : 'none';
    }
    const hint = stageEl.querySelector('.bt-board-hint');
    if (hint) {
      hint.style.display = S.phase === 'ready' ? 'block' : 'none';
    }

    // player HP (bottom left)
    const p = S.player;
    const hpVal = stageEl.querySelector('.bt-hp-val');
    const hpFill = stageEl.querySelector('.bt-hp-fill');
    if (hpVal) hpVal.textContent = p.hp + ' / ' + p.maxHp;
    if (hpFill) {
      const pct = Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100));
      hpFill.style.width = pct + '%';
      hpFill.classList.toggle('low', pct <= 30);
    }

    // player skills (bottom right)
    const eVal = stageEl.querySelector('.bt-skill-energy-val');
    const eFill = stageEl.querySelector('.bt-skill-energy-fill');
    if (eVal) eVal.textContent = p.energy + ' / ' + BATTLE.energyMax;
    if (eFill) eFill.style.width = Math.min(100, (p.energy / BATTLE.energyMax) * 100) + '%';

    PLAYER_SKILLS.forEach((sk) => {
      const btn = stageEl.querySelector('[data-skill="' + sk.id + '"]');
      if (!btn) return;
      const ready = p.energy >= sk.cost && S.phase === 'fighting' && !S.over;
      btn.classList.toggle('is-ready', ready);
      btn.classList.toggle('is-queued', S.pendingSkillId === sk.id);
      btn.disabled = !(p.energy >= sk.cost && !S.over);
    });
  }

  /* =========================================================
     RENDER SCREENS
     ========================================================= */
  function render() {
    syncBattleViewport();
    const root = document.getElementById('battle-root');
    if (!root) return;
    if (screen === 'chapters') { renderChapters(root); return; }
    if (screen === 'stages') { renderStages(root); return; }
    if (screen === 'dialogue') { renderDialogue(root); return; }
    renderFight(root);
  }

  /* ---------- 1. CHAPTERS (故事模式大章节) ---------- */
  function renderChapters(root) {
    const b = B();
    const clearedTotal = STAGES.filter((s) => b.cleared[s.id]).length;

    let html = '<div class="b-head">' +
      '<h2><span class="b-head-ico"><svg><use href="#i-swords"/></svg></span><span class="b-gold">星光对决 · 故事模式</span></h2>' +
      '<p>踏入神圣与秘教交织的三重圣域篇章，净化妖灵与堕落圣徒</p>' +
    '</div>';

    html += '<div class="b-rankbar b-panel glass-sci">' +
      '<span class="b-rank-ico"><svg><use href="#i-crown"/></svg></span>' +
      '<div class="b-rank-main">' +
        '<div class="b-rank-title">' + (clearedTotal >= STAGES.length ? '圣域终末守护者' : '朝圣星光司祭') +
          '<span class="tag">' + clearedTotal + '/' + STAGES.length + ' 关</span></div>' +
        '<div class="b-rank-sub">胜 <b>' + (b.wins || 0) + '</b> 场 · 败 <b>' + (b.losses || 0) + '</b> 场</div>' +
      '</div>' +
      '<div class="b-rank-side"><b>' + Math.round((clearedTotal / STAGES.length) * 100) + '%</b><span>圣域探索</span></div>' +
    '</div>';

    html += '<div class="b-chapters">';
    CHAPTERS.forEach((ch, idx) => {
      const unlocked = isChapterUnlocked(idx);
      const chCleared = ch.stages.filter((s) => b.cleared[s.id]).length;
      const done = chCleared === ch.stages.length;
      html += '<div class="chapter-card glass-sci' + (unlocked ? '' : ' is-locked') + (done ? ' is-done' : '') + '" data-action="battle-chapter" data-chapter="' + ch.id + '" style="--ch-c:' + ch.color + '">' +
        '<div class="ch-top">' +
          '<div class="ch-roman">' + ch.roman + '</div>' +
          '<div class="ch-head-txt">' +
            '<div class="ch-kicker">' + ch.num + ' · ' + ch.religionTag + '</div>' +
            '<div class="ch-name">' + ch.name + '</div>' +
            '<div class="ch-en">' + ch.sub + '</div>' +
          '</div>' +
          '<div class="ch-prog">' + chCleared + '/' + ch.stages.length + '</div>' +
        '</div>' +
        '<p class="ch-desc">' + ch.desc + '</p>' +
        '<div class="ch-foot">' +
          '<span class="ch-boss-tip">终战 BOSS：' + ENEMY_UNITS[ch.stages[ch.stages.length - 1].enemies[1].unit].name + '</span>' +
          '<span class="sc-go">' + (unlocked ? (done ? '回顾圣域' : '进入篇章') : '未解锁') + ' <svg><use href="#i-chevron"/></svg></span>' +
        '</div>' +
      '</div>';
    });
    html += '</div>';

    root.innerHTML = html;
  }

  /* ---------- 2. STAGES (章节内部宗教背景关卡) ---------- */
  function renderStages(root) {
    const ch = chapterById(activeChapterId);
    const b = B();

    let html = '<div class="bt-subnav">' +
      '<button class="bt-back" data-action="battle-to-chapters" aria-label="返回章节"><svg><use href="#i-back"/></svg></button>' +
      '<div class="bt-subnav-txt">' +
        '<b>' + ch.roman + ' · ' + ch.name + '</b>' +
        '<span>' + ch.religionTag + '</span>' +
      '</div>' +
    '</div>';

    html += '<div class="ch-prologue glass-sci" style="--ch-c:' + ch.color + '">' +
      '<div class="cp-kicker">' + ch.sub + '</div>' +
      '<p>' + ch.desc + '</p>' +
    '</div>';

    html += '<div class="b-stages">';
    ch.stages.forEach((st, i) => {
      const cleared = !!b.cleared[st.id];
      const unlocked = isStageUnlocked(st.id);
      const faces = st.enemies.map((e) => {
        const u = ENEMY_UNITS[e.unit];
        return '<i class="' + (u.isBoss ? 'is-boss' : '') + '" data-el="' + u.el + '" style="background-image:url(' + u.img + ')" title="' + u.name + '"></i>';
      }).join('');
      const cls = 'stage-card glass-sci' + (unlocked ? '' : ' is-locked') + (cleared ? ' is-done' : '') + (st.isBossStage ? ' is-boss' : '');
      const lineupLabel = st.isBossStage
        ? '主 BOSS + 2 小妖'
        : (st.enemies.length === 1 ? '1 名小妖' : st.enemies.length + ' 名小妖');

      html += '<div class="' + cls + '" data-action="battle-stage" data-stage="' + st.id + '" style="--sd:' + (i * 0.5) + 's">' +
        '<div class="sc-row-top">' +
          '<div class="sc-left"><span class="sc-no">' + st.num + '</span><span class="sc-rank">' + st.rank + '</span></div>' +
          '<div class="sc-mid">' +
            '<div class="sc-name">' + st.name + (cleared ? '<span class="cleared"><svg><use href="#i-check"/></svg>已净化</span>' : '') + '</div>' +
            '<div class="sc-enemy">' + lineupLabel + ' · 奖励 ◆' + st.reward.gems + ' ✦' + st.reward.starlight + '</div>' +
          '</div>' +
          '<span class="sc-go">' + (!unlocked ? '未解锁' : (cleared ? '再战' : '挑战')) + ' <svg><use href="#i-chevron"/></svg></span>' +
        '</div>' +
        '<p class="sc-lore">' + st.lore + '</p>' +
        '<div class="sc-faces">' + faces + '</div>' +
      '</div>';
    });
    html += '</div>';

    root.innerHTML = html;
  }

  /* ---------- 3. DIALOGUE (战前剧情对话：上敌小 · 中对话 · 下己大 · 点击任意处播下一段) ---------- */
  function renderDialogue(root) {
    if (!S) return;
    const st = S.stage;
    const list = st.dialogues || [];
    const cur = list[dialogueIdx] || list[0];
    const isLast = dialogueIdx >= list.length - 1;
    const bossOrMainEnemy = S.enemies.find((e) => e.unit.isBoss) || S.enemies[0];
    const leadAlly = S.player.team[0];

    const dots = list.map((_, i) => '<i class="' + (i === dialogueIdx ? 'on' : '') + '"></i>').join('');

    root.innerHTML =
      '<div class="bt-dialogue-screen">' +
        '<div class="bt-hud">' +
          '<button class="bt-back" data-action="battle-abort-to-stages" aria-label="返回"><svg><use href="#i-back"/></svg></button>' +
          '<div class="bt-hud-mid">' +
            '<div class="bt-hud-title">' + st.num + ' · ' + st.name + '</div>' +
            '<div class="bt-hud-sub">' + st.rank + '</div>' +
          '</div>' +
          '<button class="bt-btn ghost bt-skip-btn" data-action="battle-skip-dialogue">跳过剧情</button>' +
        '</div>' +

        '<div class="bt-dialogue-stage" data-action="battle-next-dialogue">' +
          /* 上方：敌方（较小） */
          '<div class="bt-dlg-enemy' + (cur.side === 'enemy' ? ' is-speaking' : ' is-dim') + '">' +
            '<div class="bde-portrait" style="background-image:url(' + bossOrMainEnemy.unit.img + ')"></div>' +
            '<div class="bde-meta">' +
              '<div class="bde-tag">' + (bossOrMainEnemy.unit.isBoss ? '主 BOSS' : '圣域妖灵') + ' · ' + bossOrMainEnemy.unit.name + '</div>' +
              '<p class="bde-lore">' + st.lore + '</p>' +
            '</div>' +
          '</div>' +

          /* 中间：对话信息内容居中 */
          '<div class="bt-dialogue-box glass-sci">' +
            '<div class="bdb-head">' +
              '<span class="bdb-name ' + cur.side + '">' + cur.speaker + '</span>' +
              '<span class="bdb-title">' + cur.title + '</span>' +
              '<span class="bdb-step">' + (dialogueIdx + 1) + ' / ' + list.length + '</span>' +
            '</div>' +
            '<p class="bdb-text">' + cur.text + '</p>' +
            '<div class="bdb-foot">' +
              '<div class="bdb-dots">' + dots + '</div>' +
              '<span class="bdb-tap-tip">轻触继续</span>' +
              '<span class="bt-btn bdb-next-pill">' + (isLast ? '进入战场' : '下一句') + ' <svg><use href="#i-chevron"/></svg></span>' +
            '</div>' +
          '</div>' +

          /* 下方：己方（较大） */
          '<div class="bt-dlg-ally' + (cur.side === 'player' ? ' is-speaking' : ' is-dim') + '">' +
            '<div class="bda-portrait" style="background-image:url(' + leadAlly.card.img + ')"></div>' +
            '<div class="bda-label">星光司祭 · ' + leadAlly.card.name + '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  /* ---------- 4. FIGHT (五层棋盘战斗主界面) ---------- */
  function renderFight(root) {
    if (!S) return;
    const p = S.player;
    const st = S.stage;

    const enemiesHtml = S.enemies.map((en) => {
      const u = en.unit;
      const pct = Math.max(0, Math.min(100, (en.hp / en.maxHp) * 100));
      return '<div class="bt-enemy-card' + (u.isBoss ? ' is-boss' : ' is-minion') + (!en.alive ? ' is-dead' : '') + '" data-enemy="' + en.uid + '">' +
        '<div class="be-tag">' + (u.isBoss ? '主 BOSS' : '小妖怪') + '</div>' +
        '<div class="be-frame">' +
          '<img src="' + u.img + '" alt="' + u.name + '">' +
          '<span class="be-el" data-el="' + u.el + '">' + ELEMENTS[u.el].glyph + '</span>' +
          '<div class="be-name">' + u.name + '</div>' +
        '</div>' +
        '<div class="be-hp">' +
          '<div class="be-hp-bar"><div class="be-hp-fill" style="width:' + pct + '%"></div></div>' +
          '<div class="be-hp-txt">' + en.hp + '/' + en.maxHp + '</div>' +
        '</div>' +
      '</div>';
    }).join('');

    const skillsHtml = PLAYER_SKILLS.map((sk) => {
      const ready = p.energy >= sk.cost && S.phase === 'fighting' && !S.over;
      return '<button class="bt-skill-btn' + (ready ? ' is-ready' : '') + (S.pendingSkillId === sk.id ? ' is-queued' : '') + '" data-action="battle-skill" data-skill="' + sk.id + '"' + (p.energy < sk.cost ? ' disabled' : '') + ' title="' + sk.desc + '">' +
        '<span class="bsk-ico"><svg><use href="#i-' + sk.icon + '"/></svg></span>' +
        '<span class="bsk-name">' + sk.name + '</span>' +
        '<span class="bsk-cost">' + sk.cost + '</span>' +
      '</button>';
    }).join('');

    const hpPct = Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100));
    const energyPct = Math.min(100, (p.energy / BATTLE.energyMax) * 100);

    root.innerHTML =
      '<div class="battle-stage">' +
        /* 1. 最上方按钮栏 */
        '<div class="bt-hud">' +
          '<button class="bt-back" data-action="battle-quit" aria-label="撤退"><svg><use href="#i-back"/></svg></button>' +
          '<div class="bt-hud-mid">' +
            '<div class="bt-hud-title">' + st.name + '</div>' +
            '<div class="bt-hud-sub">' + st.num + ' · TURN ' + S.turn + '</div>' +
          '</div>' +
          '<button class="bt-turn" data-action="battle-speed"><svg><use href="#i-bolt"/></svg>' + speedMul + 'x 速度</button>' +
        '</div>' +

        /* 棋盘主容器 */
        '<div class="bt-board">' +
          /* 2. 敌方卡片：上方按钮下面，居中，底部水平对齐 */
          '<div class="bt-enemy-row">' + enemiesHtml + '</div>' +

          /* 3. 中间空白棋盘区域 */
          '<div class="bt-chessboard">' +
            '<div class="bt-chess-grid"></div>' +
            '<div class="bt-chess-seal"></div>' +
            '<div class="bt-board-hint"' + (S.phase === 'ready' ? '' : ' style="display:none"') + '>点击「开始战斗」，卡片将依次飞入棋盘释放技能</div>' +
            '<div class="bt-status-pill">' + S.statusText + '</div>' +
          '</div>' +

          /* 4. 己方按钮与卡牌（整体上移、卡片放大） */
          '<div class="bt-player-zone">' +
            '<div class="bt-start-row">' +
              '<button class="bt-btn bt-start-btn" data-action="battle-start"' + (S.phase === 'ready' ? '' : ' style="display:none"') + '>' +
                '<svg><use href="#i-play"/></svg>开始战斗' +
              '</button>' +
            '</div>' +
            '<div class="bt-player-cards" id="bt-player-cards"></div>' +
          '</div>' +

          /* 5. 己方卡片下方左右两侧：左整体血条，右玩家技能条 */
          '<div class="bt-player-hud">' +
            '<div class="bt-hud-hp glass-sci">' +
              '<div class="bhp-head"><span>整体生命</span><b class="bt-hp-val">' + p.hp + ' / ' + p.maxHp + '</b></div>' +
              '<div class="bt-hp-bar"><div class="bt-hp-fill' + (hpPct <= 30 ? ' low' : '') + '" style="width:' + hpPct + '%"></div></div>' +
            '</div>' +
            '<div class="bt-hud-skills glass-sci">' +
              '<div class="bsk-head"><span>玩家圣能</span><b class="bt-skill-energy-val">' + p.energy + ' / ' + BATTLE.energyMax + '</b></div>' +
              '<div class="bsk-bar"><div class="bt-skill-energy-fill" style="width:' + energyPct + '%"></div></div>' +
              '<div class="bsk-row">' + skillsHtml + '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    // Mount enlarged player cards in arc fan layout
    const cardsHost = root.querySelector('#bt-player-cards');
    if (cardsHost) {
      const cnt = p.team.length;
      const mid = (cnt - 1) / 2;
      p.team.forEach((ally, idx) => {
        const off = idx - mid;
        const rot = (off * 4.5).toFixed(2) + 'deg';
        const dy = (off * off * 3.6).toFixed(1) + 'px';
        const slot = document.createElement('div');
        slot.className = 'bt-ally-slot';
        slot.dataset.ally = ally.uid;
        slot.style.setProperty('--idx', idx);
        slot.style.setProperty('--cnt', cnt);
        slot.style.setProperty('--rot', rot);
        slot.style.setProperty('--dy', dy);
        slot.appendChild(CardView.el(ally.card, {
          size: 'md',
          lite: true,
          stars: ally.star,
          level: ally.level,
          idle: false,
          tilt: null,
        }));
        const sk = skillOf(ally.card.id);
        const tag = document.createElement('div');
        tag.className = 'bt-ally-skill';
        tag.textContent = sk.name;
        slot.appendChild(tag);
        cardsHost.appendChild(slot);
      });
    }
  }

  /* =========================================================
     RESULT OVERLAY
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

    const nextIdx = stageIndex(stage.id) + 1;
    const hasNext = win && nextIdx < STAGES.length && isStageUnlocked(STAGES[nextIdx].id);

    el.innerHTML =
      '<div class="bt-result-card glass-sci' + (win ? '' : ' lose') + '">' +
        '<span class="bt-sparkles">' + sparkles + '</span>' +
        '<div class="bt-result-burst"></div>' +
        '<div class="bt-result-badge">' + (win ? 'SANCTUARY CLEARED' : 'DEFEAT') + '</div>' +
        '<div class="bt-result-title">' + (win ? '净化胜利' : '圣光黯淡') + '</div>' +
        '<div class="bt-result-sub">' + (win ? ('通关「' + stage.num + ' · ' + stage.name + '」· 用时 ' + r.turn + ' 回合') : '提升卡牌等级与星级，或善用圣愈技能后再战') + '</div>' +
        rewardsHtml +
        '<div class="bt-result-actions">' +
          '<button class="bt-btn ghost" data-action="battle-back-stages">返回关卡</button>' +
          (hasNext
            ? '<button class="bt-btn" data-action="battle-next-stage" data-stage="' + STAGES[nextIdx].id + '">下一关</button>'
            : '<button class="bt-btn" data-action="battle-retry">再战一场</button>') +
        '</div>' +
      '</div>';
    document.body.appendChild(el);
    SFX.reveal(win ? 'SSR' : 'R');
  }

  /* =========================================================
     ACTIONS / PUBLIC API
     ========================================================= */
  function onAction(action, el) {
    switch (action) {
      case 'battle-chapter':
        openChapter(el.dataset.chapter);
        break;
      case 'battle-to-chapters':
        abort();
        screen = 'chapters';
        SFX.tab();
        render();
        break;
      case 'battle-stage':
        enterStage(el.dataset.stage);
        break;
      case 'battle-abort-to-stages':
        abort();
        screen = 'stages';
        SFX.tab();
        render();
        break;
      case 'battle-next-dialogue':
        nextDialogue();
        break;
      case 'battle-skip-dialogue':
        enterFightScreen();
        break;
      case 'battle-start':
        startAutoBattle();
        break;
      case 'battle-speed':
        speedMul = speedMul === 1 ? 2 : 1;
        SFX.click();
        refreshFightUI();
        const spdBtn = document.querySelector('[data-action="battle-speed"]');
        if (spdBtn) spdBtn.innerHTML = '<svg><use href="#i-bolt"/></svg>' + speedMul + 'x 速度';
        break;
      case 'battle-skill':
        queuePlayerSkill(el.dataset.skill);
        break;
      case 'battle-quit':
      case 'battle-back-stages':
        abort();
        screen = 'stages';
        SFX.tab();
        render();
        break;
      case 'battle-retry': {
        const sid = S ? S.stageId : STAGES[0].id;
        abort();
        enterStage(sid);
        break;
      }
      case 'battle-next-stage': {
        const sid = el.dataset.stage;
        abort();
        if (sid) {
          const st = stageById(sid);
          if (st) activeChapterId = st.chapterId;
          enterStage(sid);
        }
        break;
      }
    }
  }

  function init() {}

  function hasPendingReward() {
    return STAGES.some((s) => isStageUnlocked(s.id) && !B().cleared[s.id]);
  }

  return { init, render, onAction, hasPendingReward, _get: () => S, _screen: () => screen };
})();

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => { Battle.init(); });
} else {
  Battle.init();
}
