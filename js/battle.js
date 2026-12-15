/* =========================================================
   闪光宝贝 · SHINING BABIES — battle.js
   Circular Path Map -> Dialogue -> Enlarged Chessboard Battle
   Supports 1v1 / 2v1 / 2v2 / 3v3 progressive slots, mainDeck, & shields.
   ========================================================= */

const Battle = (() => {
  /* ---------------- module state ---------------- */
  let screen = 'map';          // 'map' | 'dialogue' | 'fight'
  let activeChapterId = CHAPTERS[0].id;
  let selectedStageId = CHAPTERS[0].stages[0].id;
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

  function defaultSelectedStageForChapter(ch) {
    const b = B();
    const nextUnfinished = ch.stages.find((s) => isStageUnlocked(s.id) && !b.cleared[s.id]);
    if (nextUnfinished) return nextUnfinished.id;
    const lastUnlocked = [...ch.stages].reverse().find((s) => isStageUnlocked(s.id));
    return (lastUnlocked || ch.stages[0]).id;
  }

  /* Respect user's mainDeck priority, then highest power cards up to maxSlots */
  function playerTeam(maxSlots = BATTLE.maxTeamSize) {
    const slots = Math.max(1, Math.min(BATTLE.maxTeamSize, maxSlots || BATTLE.maxTeamSize));
    const ownedMap = state.owned || {};
    const mainIds = Array.isArray(state.mainDeck) ? state.mainDeck.filter((id) => ownedMap[id] && CARD_MAP[id]) : [];

    const rest = Object.keys(ownedMap)
      .filter((id) => CARD_MAP[id] && !mainIds.includes(id))
      .sort((a, b) => {
        const oa = ownedMap[a], ob = ownedMap[b];
        return cardPower(CARD_MAP[b], ob.star, ob.level, ob.awake) - cardPower(CARD_MAP[a], oa.star, oa.level, oa.awake);
      });

    const pickedIds = mainIds.concat(rest).slice(0, slots);
    if (pickedIds.length) {
      return pickedIds.map((id) => ({
        uid: 'p_' + id,
        card: CARD_MAP[id],
        star: ownedMap[id].star || 1,
        level: ownedMap[id].level || 1,
        awake: ownedMap[id].awake || 0,
      }));
    }

    // Fallback trial squad if player hasn't pulled any cards yet
    const trialPool = ['n_xiaoman', 'r_boy_qiyue', 'r_yingxue'];
    return trialPool.slice(0, slots).map((id, i) => ({
      uid: 'trial_' + i,
      card: CARD_MAP[id],
      star: 1,
      level: 1,
      awake: 0,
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
    const pwr = cardPower(ally.card, ally.star, ally.level, ally.awake);
    const sk = skillOf(ally.card.id);
    const atkEl = elOf(ally.card.id);
    const defEl = enemyUnit.unit.el || 'light';
    const eff = elementEffect(atkEl, defEl);
    const raw = (12 + pwr * 0.092) * (sk.mul || 1) * (1 + buffPct) * eff;
    return { dmg: Math.max(6, Math.round(raw)), eff, sk };
  }

  function calcAllySupport(ally, baseVal) {
    const lvBonus = 1 + ((ally.level || 1) - 1) * 0.03;
    const starBonus = 1 + ((ally.star || 1) - 1) * 0.14;
    const awakeBonus = 1 + (ally.awake || 0) * 0.15;
    return Math.max(6, Math.round(baseVal * lvBonus * starBonus * awakeBonus));
  }

  function calcEnemyDamage(enemyUnit) {
    return Math.max(4, Math.round(enemyUnit.atk * (0.92 + Math.random() * 0.16)));
  }

  /* =========================================================
     SESSION LIFECYCLE
     ========================================================= */
  function selectChapter(chId) {
    const idx = CHAPTERS.findIndex((c) => c.id === chId);
    if (idx < 0) return;
    if (!isChapterUnlocked(idx)) {
      SFX.error();
      toast('先通关上一章节的第 4 关 BOSS，即可解锁本篇章', 'info', 'lock');
      return;
    }
    activeChapterId = chId;
    selectedStageId = defaultSelectedStageForChapter(chapterById(chId));
    SFX.tab();
    render();
  }

  function selectStageNode(stageId) {
    const st = stageById(stageId);
    if (!st) return;
    if (!isStageUnlocked(stageId)) {
      SFX.error();
      toast('请先净化前一关卡节点', 'info', 'lock');
      return;
    }
    if (selectedStageId === stageId) {
      enterStage(stageId);
      return;
    }
    selectedStageId = stageId;
    SFX.click();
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
    const team = playerTeam(st.allySlots || BATTLE.maxTeamSize);
    const isTrial = team.some((t) => t.isTrial);
    if (isTrial) {
      toast('当前未持有卡牌，已为你派出试炼助战小队', 'info', 'spark');
    }
    const totalTeamPower = team.reduce((s, a) => s + cardPower(a.card, a.star, a.level, a.awake), 0);

    const enemies = st.enemies.map((e, idx) => {
      const unit = ENEMY_UNITS[e.unit];
      return {
        uid: 'e_' + idx,
        slot: idx,
        unit,
        hp: e.hp,
        maxHp: e.hp,
        atk: e.atk,
        alive: true,
      };
    });

    const enemyRoundAtk = enemies.reduce((s, e) => s + e.atk, 0);
    const maxHp = Math.max(
      Math.round(BATTLE.playerBaseHp + totalTeamPower * 0.16),
      Math.round(enemyRoundAtk * 5.2)
    );

    S = {
      aborted: false,
      stageId: st.id,
      stage: st,
      turn: 1,
      phase: 'ready',        // 'ready' | 'fighting' | 'over'
      statusText: st.format + ' 对决就绪 · 点击开始战斗',
      over: null,
      buffPct: 0,
      pendingSkillId: null,
      player: {
        hp: maxHp,
        maxHp,
        shield: 0,
        energy: BATTLE.energyStart,
        team,
      },
      enemies,
    };

    dialogueIdx = 0;
    if (st.dialogues && st.dialogues.length) {
      screen = 'dialogue';
    } else {
      screen = 'fight';
      if (typeof SFX.setBgmMode === 'function') SFX.setBgmMode('battle');
    }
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
    if (typeof SFX.setBgmMode === 'function') SFX.setBgmMode('battle');
    SFX.open();
    render();
  }

  function abort() {
    if (S) S.aborted = true;
    clearTimers();
    S = null;
    lastResult = null;
    if (typeof SFX.setBgmMode === 'function') SFX.setBgmMode('lobby');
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
    S.statusText = '第 ' + S.turn + ' 回合 · 我方出击';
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
      toast('已预约「' + sk.fullName + '」', 'good', 'spark');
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
      T(() => runEnemyStep(session, 0), 280);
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
      awake: ally.awake,
      skillName: sk.name,
      targetUid: target.uid,
      onImpact: (centerPos) => {
        if (!S || S !== session || S.aborted || S.over) return;
        const aliveList = S.enemies.filter((e) => e.alive);
        if (!aliveList.length) return;

        if (sk.type === 'aoe' || sk.type === 'superAoe' || sk.isAoe) {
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
          const healVal = calcAllySupport(ally, sk.heal);
          healPlayer(healVal);
          SFX.heal();
          spawnBoardFloat('+' + healVal + ' 生命', 'good', centerPos.x, centerPos.y + 18);
        }
        if (sk.shield) {
          const shVal = calcAllySupport(ally, sk.shield);
          grantShield(shVal);
          SFX.shield();
          spawnBoardFloat('+' + shVal + ' 护盾', 'shield', centerPos.x, centerPos.y - 18);
        }
        const gainE = BATTLE.energyPerCard + (sk.energy || 0);
        S.player.energy = Math.min(BATTLE.energyMax, S.player.energy + gainE);
        refreshFightUI();
      },
      onDone: () => {
        if (!S || S !== session || S.aborted || S.over) return;
        if (S.enemies.every((e) => !e.alive)) { endBattle('win'); return; }
        T(() => runAllyStep(session, idx + 1), 100);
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
      setTimeout(() => board.classList.remove('is-flash'), 400);
    }

    if (sk.type === 'heal') {
      const healAmt = Math.max(16, Math.round(S.player.maxHp * sk.healPct));
      healPlayer(healAmt);
      SFX.heal();
      spawnBoardFloat('圣愈 +' + healAmt, 'good', cx, cy);
    } else {
      const teamAvg = S.player.team.reduce((s, a) => s + cardPower(a.card, a.star, a.level, a.awake), 0) / Math.max(1, S.player.team.length);
      const totalDmg = Math.round(sk.power + teamAvg * 0.09);
      if (sk.buffPct) S.buffPct = Math.max(S.buffPct, sk.buffPct);
      S.enemies.filter((e) => e.alive).forEach((en) => {
        damageEnemy(en, totalDmg, 1.32);
      });
      SFX.skill();
      spawnBoardFloat(sk.fullName + ' -' + totalDmg, 'gold', cx, cy);
    }

    refreshFightUI();
    T(() => {
      if (!S || S !== session || S.aborted || S.over) return;
      if (S.enemies.every((e) => !e.alive)) { endBattle('win'); return; }
      onDone();
    }, 480);
  }

  function runEnemyStep(session, idx) {
    if (!S || S !== session || S.aborted || S.over) return;
    const aliveEnemies = S.enemies.filter((e) => e.alive);
    if (!aliveEnemies.length) { endBattle('win'); return; }
    if (idx >= aliveEnemies.length) {
      S.turn++;
      T(() => runTurn(session), 300);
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
        let remain = dmg;
        let absorbed = 0;
        if (S.player.shield > 0) {
          absorbed = Math.min(S.player.shield, remain);
          S.player.shield -= absorbed;
          remain -= absorbed;
        }
        S.player.hp = Math.max(0, S.player.hp - remain);
        SFX.strike();
        if (remain > 0) {
          shakePlayerHp();
          spawnBoardFloat('-' + remain + (absorbed > 0 ? ' (盾挡' + absorbed + ')' : ''), 'bad', centerPos.x, centerPos.y);
        } else {
          spawnBoardFloat('护盾抵消 -' + absorbed, 'shield', centerPos.x, centerPos.y);
        }
        refreshFightUI();
      },
      onDone: () => {
        if (!S || S !== session || S.aborted || S.over) return;
        if (S.player.hp <= 0) { endBattle('lose'); return; }
        T(() => runEnemyStep(session, idx + 1), 120);
      },
    });
  }

  function damageEnemy(en, dmg, eff) {
    en.hp = Math.max(0, en.hp - dmg);
    if (en.hp <= 0) en.alive = false;
    const cardNode = document.querySelector('.bt-enemy-card[data-enemy="' + en.uid + '"]');
    if (cardNode) {
      cardNode.classList.remove('is-hit');
      void cardNode.offsetWidth;
      cardNode.classList.add('is-hit');
      setTimeout(() => cardNode.classList.remove('is-hit'), 360);
      const pop = document.createElement('div');
      pop.className = 'bt-float ' + (eff > 1.05 ? 'gold' : 'bad');
      pop.textContent = '-' + dmg + (eff > 1.05 ? ' 克制' : '');
      pop.style.left = '50%';
      pop.style.top = '18%';
      cardNode.appendChild(pop);
      setTimeout(() => pop.remove(), 900);
    }
  }

  function healPlayer(n) {
    S.player.hp = Math.min(S.player.maxHp, S.player.hp + n);
    const box = document.querySelector('#battle-root .bt-hud-hp');
    if (box) {
      box.classList.remove('is-heal');
      void box.offsetWidth;
      box.classList.add('is-heal');
      setTimeout(() => box.classList.remove('is-heal'), 420);
    }
  }

  function grantShield(n) {
    S.player.shield = Math.min(S.player.maxHp, S.player.shield + n);
    const box = document.querySelector('#battle-root .bt-hud-hp');
    if (box) {
      box.classList.remove('is-shield');
      void box.offsetWidth;
      box.classList.add('is-shield');
      setTimeout(() => box.classList.remove('is-shield'), 420);
    }
  }

  function shakePlayerHp() {
    const bar = document.querySelector('#battle-root .bt-hud-hp');
    if (!bar) return;
    bar.classList.remove('shake');
    void bar.offsetWidth;
    bar.classList.add('shake');
    setTimeout(() => bar.classList.remove('shake'), 400);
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
      const nextIdx = stageIndex(stage.id) + 1;
      if (nextIdx < STAGES.length && isStageUnlocked(STAGES[nextIdx].id)) {
        const nextSt = STAGES[nextIdx];
        activeChapterId = nextSt.chapterId;
        selectedStageId = nextSt.id;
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
    if (typeof SFX.setBgmMode === 'function') SFX.setBgmMode('lobby');
    T(() => renderResult(), 320);
  }

  /* =========================================================
     CHESSBOARD FLIGHT ANIMATION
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
        size: 'sm', stars: opt.star, level: opt.level, awake: opt.awake, lite: true, idle: false, tilt: null,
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

    const flyOutMs = Math.round(240 / speedMul);
    const holdMs = Math.round(200 / speedMul);
    const flyBackMs = Math.round(230 / speedMul);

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

    lerpPos(
      startX, startY, midX, midY, flyOutMs,
      (p) => 0.95 + 0.22 * Math.sin(p * Math.PI * 0.5),
      (p) => (opt.side === 'player' ? -7 : 7) * Math.sin(p * Math.PI),
      () => {
        if (!S || S !== session || S.aborted) { flyer.remove(); return; }
        spawnCastBanner(chess, (opt.side === 'player' ? opt.card.name : opt.unit.name) + ' · ' + opt.skillName, opt.side === 'player');
        spawnImpact(chess, chessLocalCenter.x, chessLocalCenter.y, opt.side === 'player');
        chess.classList.add('is-flash');
        setTimeout(() => chess.classList.remove('is-flash'), 320);

        if (opt.onImpact) opt.onImpact(chessLocalCenter);

        T(() => {
          if (!S || S !== session || S.aborted) { flyer.remove(); return; }
          lerpPos(
            midX, midY, startX, startY, flyBackMs,
            (p) => 1.17 - 0.22 * p,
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
    setTimeout(() => b.remove(), Math.round(740 / speedMul));
  }

  function spawnImpact(container, x, y, isAlly) {
    const imp = document.createElement('div');
    imp.className = 'bt-impact' + (isAlly ? ' ally' : ' enemy');
    imp.style.left = x + 'px';
    imp.style.top = y + 'px';
    container.appendChild(imp);
    setTimeout(() => imp.remove(), 480);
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
    setTimeout(() => f.remove(), 920);
  }

  /* =========================================================
     PARTIAL UI REFRESH IN FIGHT
     ========================================================= */
  function refreshFightUI() {
    const root = document.getElementById('battle-root');
    if (!root || !S || screen !== 'fight') return;
    const stageEl = root.querySelector('.battle-stage');
    if (!stageEl) return;

    const sub = stageEl.querySelector('.bt-hud-sub');
    if (sub) sub.textContent = S.stage.num + ' · ' + S.stage.format + ' · TURN ' + S.turn;
    const statusPill = stageEl.querySelector('.bt-status-pill');
    if (statusPill) statusPill.textContent = S.statusText;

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

    const startBtn = stageEl.querySelector('[data-action="battle-start"]');
    if (startBtn) startBtn.style.display = S.phase === 'ready' ? 'inline-flex' : 'none';
    const hint = stageEl.querySelector('.bt-board-hint');
    if (hint) hint.style.display = S.phase === 'ready' ? 'block' : 'none';

    const p = S.player;
    const hpVal = stageEl.querySelector('.bt-hp-val');
    const hpFill = stageEl.querySelector('.bt-hp-fill');
    const shFill = stageEl.querySelector('.bt-shield-fill');
    const shPill = stageEl.querySelector('.bt-shield-pill');
    if (hpVal) hpVal.textContent = p.hp + ' / ' + p.maxHp;
    if (hpFill) {
      const pct = Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100));
      hpFill.style.width = pct + '%';
      hpFill.classList.toggle('low', pct <= 30);
    }
    if (shFill) {
      const shPct = Math.max(0, Math.min(100, (p.shield / p.maxHp) * 100));
      shFill.style.width = shPct + '%';
    }
    if (shPill) {
      shPill.style.display = p.shield > 0 ? 'inline-flex' : 'none';
      shPill.textContent = '盾 ' + p.shield;
    }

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
    if (screen === 'map') { renderPathMap(root); return; }
    if (screen === 'dialogue') { renderDialogue(root); return; }
    renderFight(root);
  }

  /* ---------- 1. CIRCULAR PATH MAP (章节切换 + 圆形路线节点 + 关卡情报) ---------- */
  // Coordinates in % inside 360x270 viewBox S-curve path
  const NODE_POS = [
    { x: 20, y: 24 },
    { x: 74, y: 38 },
    { x: 26, y: 62 },
    { x: 72, y: 78 },
  ];

  function renderPathMap(root) {
    const b = B();
    const ch = chapterById(activeChapterId);
    if (!ch.stages.some((s) => s.id === selectedStageId)) {
      selectedStageId = defaultSelectedStageForChapter(ch);
    }
    const selStage = stageById(selectedStageId) || ch.stages[0];
    const clearedTotal = STAGES.filter((s) => b.cleared[s.id]).length;
    const chCleared = ch.stages.filter((s) => b.cleared[s.id]).length;

    // 章节切换胶囊
    const chTabsHtml = CHAPTERS.map((c, idx) => {
      const unlocked = isChapterUnlocked(idx);
      const cnt = c.stages.filter((s) => b.cleared[s.id]).length;
      const active = c.id === ch.id;
      return '<button class="bt-ch-tab' + (active ? ' active' : '') + (unlocked ? '' : ' is-locked') + '" data-action="battle-chapter" data-chapter="' + c.id + '" style="--ch-c:' + c.color + '">' +
        '<span class="bct-roman">' + c.roman + '</span>' +
        '<span class="bct-meta"><b>' + c.name + '</b><em>' + (unlocked ? (cnt + '/' + c.stages.length + ' 关') : '未解锁') + '</em></span>' +
      '</button>';
    }).join('');

    // SVG 路径线段
    const pts = NODE_POS.map((p) => ({ x: p.x * 3.6, y: p.y * 2.7 }));
    let segsHtml = '';
    for (let i = 0; i < pts.length - 1; i++) {
      const p1 = pts[i], p2 = pts[i + 1];
      const cx1 = p1.x + (p2.x - p1.x) * 0.5;
      const cy1 = p1.y;
      const cx2 = p1.x + (p2.x - p1.x) * 0.5;
      const cy2 = p2.y;
      const d = 'M ' + p1.x + ' ' + p1.y + ' C ' + cx1 + ' ' + cy1 + ', ' + cx2 + ' ' + cy2 + ', ' + p2.x + ' ' + p2.y;
      const segCleared = !!b.cleared[ch.stages[i].id];
      const segOpen = isStageUnlocked(ch.stages[i + 1].id);
      segsHtml += '<path class="bt-path-seg' + (segCleared ? ' is-done' : (segOpen ? ' is-open' : ' is-lock')) + '" d="' + d + '" />';
    }

    // 圆形关卡节点
    const nodesHtml = ch.stages.map((st, idx) => {
      const pos = NODE_POS[idx] || { x: 50, y: 50 };
      const cleared = !!b.cleared[st.id];
      const unlocked = isStageUnlocked(st.id);
      const isSelected = st.id === selStage.id;
      const isCurrent = unlocked && !cleared;
      const mainUnit = ENEMY_UNITS[(st.enemies.find((e) => ENEMY_UNITS[e.unit].isBoss) || st.enemies[0]).unit];

      const cls = 'bt-node' +
        (st.isBossStage ? ' is-boss' : '') +
        (cleared ? ' is-done' : '') +
        (!unlocked ? ' is-locked' : '') +
        (isCurrent ? ' is-current' : '') +
        (isSelected ? ' is-selected' : '');

      return '<button class="' + cls + '" data-action="battle-select-node" data-stage="' + st.id + '" style="left:' + pos.x + '%;top:' + pos.y + '%">' +
        (st.isBossStage ? '<span class="btnode-boss-crown"><svg><use href="#i-crown"/></svg>BOSS</span>' : '') +
        '<span class="btnode-circle" style="background-image:url(' + mainUnit.img + ')">' +
          '<span class="btnode-num">' + st.num + '</span>' +
          (cleared ? '<span class="btnode-check"><svg><use href="#i-check"/></svg></span>' : '') +
          (!unlocked ? '<span class="btnode-lock"><svg><use href="#i-lock"/></svg></span>' : '') +
        '</span>' +
        '<span class="btnode-name">' + st.name + '</span>' +
        '<span class="btnode-fmt">' + st.format + '</span>' +
      '</button>';
    }).join('');

    // 底部选中关卡情报
    const selTeam = playerTeam(selStage.allySlots || BATTLE.maxTeamSize);
    const selCleared = !!b.cleared[selStage.id];
    const selUnlocked = isStageUnlocked(selStage.id);
    const allyMiniHtml = selTeam.map((a) =>
      '<span class="bsb-mini-card" title="' + a.card.name + '">' +
        '<img src="' + a.card.img + '" alt="' + a.card.name + '">' +
        '<i>' + a.card.rarity + '</i>' +
      '</span>'
    ).join('');
    const enemyMiniHtml = selStage.enemies.map((e) => {
      const u = ENEMY_UNITS[e.unit];
      return '<span class="bsb-mini-card enemy' + (u.isBoss ? ' is-boss' : '') + '" title="' + u.name + '">' +
        '<img src="' + u.img + '" alt="' + u.name + '">' +
        (u.isBoss ? '<i>BOSS</i>' : '') +
      '</span>';
    }).join('');

    root.innerHTML =
      '<div class="bt-map-page">' +
        '<div class="bt-map-head">' +
          '<div class="bmh-title">' +
            '<h2><svg><use href="#i-swords"/></svg><span class="b-gold">星光对决</span></h2>' +
            '<span class="bmh-total">全圣域 ' + clearedTotal + '/' + STAGES.length + ' 关</span>' +
          '</div>' +
          '<div class="bt-ch-tabs">' + chTabsHtml + '</div>' +
        '</div>' +

        '<div class="bt-path-wrap glass" style="--ch-c:' + ch.color + '">' +
          '<div class="bt-path-meta">' +
            '<span><b>' + ch.roman + ' · ' + ch.name + '</b> · 共 ' + ch.stages.length + ' 关（第 4 关为 BOSS）</span>' +
            '<em>' + chCleared + '/' + ch.stages.length + ' 已净化</em>' +
          '</div>' +
          '<div class="bt-path-map">' +
            '<svg class="bt-path-svg" viewBox="0 0 360 270" preserveAspectRatio="none">' + segsHtml + '</svg>' +
            nodesHtml +
          '</div>' +
        '</div>' +

        '<div class="bt-stage-brief glass">' +
          '<div class="bsb-top">' +
            '<div class="bsb-title-row">' +
              '<span class="bsb-no">' + selStage.num + '</span>' +
              '<b>' + selStage.name + '</b>' +
              '<span class="bsb-fmt-tag">' + selStage.format + '</span>' +
              (selStage.isBossStage ? '<span class="bsb-boss-tag">BOSS战</span>' : '') +
            '</div>' +
            '<div class="bsb-reward">奖励 ◆' + selStage.reward.gems + ' · ✦' + selStage.reward.starlight + ((!selCleared && selStage.firstBonus) ? ' · 首通星券+' + selStage.firstBonus.tickets : '') + '</div>' +
          '</div>' +
          '<div class="bsb-matchup">' +
            '<div class="bsb-side"><span>我方出战(' + selStage.allySlots + ')</span><div class="bsb-minis">' + allyMiniHtml + '</div></div>' +
            '<span class="bsb-vs">VS</span>' +
            '<div class="bsb-side right"><span>敌方阵容(' + selStage.enemies.length + ')</span><div class="bsb-minis">' + enemyMiniHtml + '</div></div>' +
          '</div>' +
          '<button class="bt-btn bsb-go-btn" data-action="battle-stage" data-stage="' + selStage.id + '"' + (selUnlocked ? '' : ' disabled') + '>' +
            (!selUnlocked ? '尚未解锁' : (selCleared ? '再次挑战 · ' + selStage.format : '开始挑战 · ' + selStage.format)) +
          '</button>' +
        '</div>' +
      '</div>';
  }

  /* ---------- 2. DIALOGUE ---------- */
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
          '<button class="bt-back" data-action="battle-abort-to-map" aria-label="返回"><svg><use href="#i-back"/></svg></button>' +
          '<div class="bt-hud-mid">' +
            '<div class="bt-hud-title">' + st.num + ' · ' + st.name + '</div>' +
            '<div class="bt-hud-sub">' + st.format + ' · ' + st.rank + '</div>' +
          '</div>' +
          '<button class="bt-btn ghost bt-skip-btn" data-action="battle-skip-dialogue">跳过剧情</button>' +
        '</div>' +

        '<div class="bt-dialogue-stage" data-action="battle-next-dialogue">' +
          '<div class="bt-dlg-enemy' + (cur.side === 'enemy' ? ' is-speaking' : ' is-dim') + '">' +
            '<div class="bde-portrait" style="background-image:url(' + bossOrMainEnemy.unit.img + ')"></div>' +
            '<div class="bde-meta">' +
              '<div class="bde-tag">' + (bossOrMainEnemy.unit.isBoss ? '主 BOSS' : '圣域妖灵') + ' · ' + bossOrMainEnemy.unit.name + '</div>' +
              '<p class="bde-lore">' + st.lore + '</p>' +
            '</div>' +
          '</div>' +

          '<div class="bt-dialogue-box glass">' +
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

          '<div class="bt-dlg-ally' + (cur.side === 'player' ? ' is-speaking' : ' is-dim') + '">' +
            '<div class="bda-portrait" style="background-image:url(' + leadAlly.card.img + ')"></div>' +
            '<div class="bda-label">出战主力 · ' + leadAlly.card.name + '</div>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  /* ---------- 3. FIGHT (放大双方卡牌 + 渐进阵型 + 护盾/血量/技能) ---------- */
  function renderFight(root) {
    if (!S) return;
    const p = S.player;
    const st = S.stage;

    const enemiesHtml = S.enemies.map((en) => {
      const u = en.unit;
      const pct = Math.max(0, Math.min(100, (en.hp / en.maxHp) * 100));
      return '<div class="bt-enemy-card' + (u.isBoss ? ' is-boss' : ' is-minion') + (!en.alive ? ' is-dead' : '') + '" data-enemy="' + en.uid + '">' +
        '<div class="be-tag">' + (u.isBoss ? 'BOSS' : '敌方') + '</div>' +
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
    const shPct = Math.max(0, Math.min(100, (p.shield / p.maxHp) * 100));
    const energyPct = Math.min(100, (p.energy / BATTLE.energyMax) * 100);

    root.innerHTML =
      '<div class="battle-stage">' +
        '<div class="bt-hud">' +
          '<button class="bt-back" data-action="battle-quit" aria-label="撤退"><svg><use href="#i-back"/></svg></button>' +
          '<div class="bt-hud-mid">' +
            '<div class="bt-hud-title">' + st.name + '</div>' +
            '<div class="bt-hud-sub">' + st.num + ' · ' + st.format + ' · TURN ' + S.turn + '</div>' +
          '</div>' +
          '<button class="bt-turn" data-action="battle-speed"><svg><use href="#i-bolt"/></svg>' + speedMul + 'x 速度</button>' +
        '</div>' +

        '<div class="bt-board">' +
          '<div class="bt-enemy-row" data-count="' + S.enemies.length + '">' + enemiesHtml + '</div>' +

          '<div class="bt-chessboard">' +
            '<div class="bt-chess-grid"></div>' +
            '<div class="bt-chess-seal"></div>' +
            '<div class="bt-board-hint"' + (S.phase === 'ready' ? '' : ' style="display:none"') + '>点击下方「开始战斗」，卡牌将飞入棋盘出击</div>' +
            '<div class="bt-status-pill">' + S.statusText + '</div>' +
          '</div>' +

          '<div class="bt-player-zone">' +
            '<div class="bt-start-row">' +
              '<button class="bt-btn bt-start-btn" data-action="battle-start"' + (S.phase === 'ready' ? '' : ' style="display:none"') + '>' +
                '<svg><use href="#i-play"/></svg>开始战斗' +
              '</button>' +
            '</div>' +
            '<div class="bt-player-cards" id="bt-player-cards" data-count="' + p.team.length + '"></div>' +
          '</div>' +

          '<div class="bt-player-hud">' +
            '<div class="bt-hud-hp glass">' +
              '<div class="bhp-head"><span>生命 <em class="bt-shield-pill" style="display:' + (p.shield > 0 ? 'inline-flex' : 'none') + '">盾 ' + p.shield + '</em></span><b class="bt-hp-val">' + p.hp + ' / ' + p.maxHp + '</b></div>' +
              '<div class="bt-hp-bar">' +
                '<div class="bt-hp-fill' + (hpPct <= 30 ? ' low' : '') + '" style="width:' + hpPct + '%"></div>' +
                '<div class="bt-shield-fill" style="width:' + shPct + '%"></div>' +
              '</div>' +
            '</div>' +
            '<div class="bt-hud-skills glass">' +
              '<div class="bsk-head"><span>圣能</span><b class="bt-skill-energy-val">' + p.energy + ' / ' + BATTLE.energyMax + '</b></div>' +
              '<div class="bsk-bar"><div class="bt-skill-energy-fill" style="width:' + energyPct + '%"></div></div>' +
              '<div class="bsk-row">' + skillsHtml + '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    const cardsHost = root.querySelector('#bt-player-cards');
    if (cardsHost) {
      const cnt = p.team.length;
      const mid = (cnt - 1) / 2;
      p.team.forEach((ally, idx) => {
        const off = idx - mid;
        const rot = cnt === 1 ? '0deg' : (off * 4).toFixed(2) + 'deg';
        const dy = cnt === 1 ? '0px' : (off * off * 4).toFixed(1) + 'px';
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
          awake: ally.awake,
          idle: false,
          tilt: null,
          eager: true,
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

    const nextIdx = stageIndex(stage.id) + 1;
    const hasNext = win && nextIdx < STAGES.length && isStageUnlocked(STAGES[nextIdx].id);

    el.innerHTML =
      '<div class="bt-result-card glass' + (win ? '' : ' lose') + '">' +
        '<div class="bt-result-burst"></div>' +
        '<div class="bt-result-badge">' + (win ? 'SANCTUARY CLEARED' : 'DEFEAT') + '</div>' +
        '<div class="bt-result-title">' + (win ? '净化胜利' : '圣光黯淡') + '</div>' +
        '<div class="bt-result-sub">' + (win ? ('通关「' + stage.num + ' · ' + stage.name + '」· 用时 ' + r.turn + ' 回合') : '去卡集升级、升星或觉醒你的主卡，再回来挑战吧') + '</div>' +
        rewardsHtml +
        '<div class="bt-result-actions">' +
          '<button class="bt-btn ghost" data-action="battle-back-map">返回地图</button>' +
          (hasNext
            ? '<button class="bt-btn" data-action="battle-next-stage" data-stage="' + STAGES[nextIdx].id + '">下一关</button>'
            : '<button class="bt-btn" data-action="battle-retry">再战一场</button>') +
        '</div>' +
      '</div>';
    document.body.appendChild(el);
    if (win) SFX.victory(); else SFX.defeat();
  }

  /* =========================================================
     ACTIONS / PUBLIC API
     ========================================================= */
  function onAction(action, el) {
    switch (action) {
      case 'battle-chapter':
        selectChapter(el.dataset.chapter);
        break;
      case 'battle-select-node':
        selectStageNode(el.dataset.stage);
        break;
      case 'battle-stage':
        enterStage(el.dataset.stage);
        break;
      case 'battle-abort-to-map':
      case 'battle-quit':
      case 'battle-back-map':
        abort();
        screen = 'map';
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
      case 'battle-retry': {
        const sid = S ? S.stageId : selectedStageId;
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
          selectedStageId = sid;
          enterStage(sid);
        }
        break;
      }
    }
  }

  function init() {
    if (typeof state !== 'undefined' && state && state.battle) {
      selectedStageId = defaultSelectedStageForChapter(chapterById(activeChapterId));
    }
  }

  function hasPendingReward() {
    return STAGES.some((s) => isStageUnlocked(s.id) && !B().cleared[s.id]);
  }

  return { init, render, onAction, hasPendingReward, abort, _get: () => S, _screen: () => screen };
})();

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => { Battle.init(); });
} else {
  Battle.init();
}
