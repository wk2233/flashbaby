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
  let buffCountdown = null;
  const BATTLE_BUFFS = BattleBuffs.choices;
  const BUFF_SELECT_MS = BattleBuffs.selectionMs;
  let lineupFilter = { rarity: 'ALL', role: 'ALL' };

  function T(fn, ms) {
    const id = setTimeout(fn, Math.max(40, Math.round(ms / speedMul)));
    timers.push(id);
    return id;
  }
  function clearTimers() {
    timers.forEach((id) => clearTimeout(id));
    timers = [];
    clearBuffCountdown();
  }

  function clearBuffCountdown() {
    if (buffCountdown !== null) clearInterval(buffCountdown);
    buffCountdown = null;
  }

  function B() { return state.battle; }
  function stageStars(id) {
    const b = B();
    return (b.stars && b.stars[id]) || (b.cleared[id] ? 1 : 0);
  }
  function campaignSummary() {
    const b = typeof state !== 'undefined' && state && state.battle;
    const cleared = b ? STAGES.filter((st) => b.cleared && b.cleared[st.id]).length : 0;
    const stars = b ? STAGES.reduce((sum, st) => sum + stageStars(st.id), 0) : 0;
    const next = STAGES.find((st) => !b || !b.cleared || !b.cleared[st.id]);
    return { cleared, total: STAGES.length, stars, maxStars: STAGES.length * 3,
      nextName: next ? next.name : '', completed: !next };
  }
  function selectCampaignNext() {
    const next = STAGES.find((stage) => !B().cleared[stage.id]) ||
      STAGES.find((stage) => stageStars(stage.id) < 3) || STAGES[STAGES.length - 1];
    activeChapterId = next.chapterId;
    selectedStageId = next.id;
  }
  function lobbyPreview() {
    const stage = STAGES.find((item) => !B().cleared[item.id]) ||
      STAGES.find((item) => stageStars(item.id) < 3) || STAGES[STAGES.length - 1];
    const slots = allyCap(stage);
    const team = playerTeam(slots);
    return { stage, slots, team, trial: team.some((member) => member.isTrial) };
  }
  function selectStage(stageId) {
    const stage = stageById(stageId);
    if (!stage || !isStageUnlocked(stageId)) return false;
    activeChapterId = stage.chapterId;
    selectedStageId = stage.id;
    return true;
  }
  function chapterComplete(ch) {
    return ch.stages.every((st) => B().cleared[st.id]);
  }
  function repeatReward(st) {
    return { gems: Math.max(5, Math.floor(st.reward.gems * 0.1)),
      starlight: Math.max(5, Math.floor(st.reward.starlight * 0.25)) };
  }
  function claimChapter(id) {
    const ch = CHAPTERS.find((item) => item.id === id);
    const b = B();
    if (!ch || !chapterComplete(ch) || b.claimed[id]) return;
    b.claimed[id] = true;
    const parts = grantReward(CHAPTER_SUPPLIES[id]);
    save();
    refreshAll();
    toast(parts.join(' · '), 'good', 'gift');
    render();
  }
  function chapterStars(ch) {
    return ch.stages.reduce((sum, stage) => sum + stageStars(stage.id), 0);
  }
  function claimStarRewards(id) {
    const ch = CHAPTERS.find((item) => item.id === id);
    if (!ch) return;
    const claims = B().starClaims[id] || (B().starClaims[id] = {});
    const stars = chapterStars(ch);
    const rewards = CHAPTER_STAR_REWARDS.filter((tier) => stars >= tier.stars && !claims[tier.stars]);
    if (!rewards.length) return;
    const parts = [];
    rewards.forEach((tier) => {
      claims[tier.stars] = true;
      parts.push(...grantReward(tier.reward));
    });
    save();
    refreshAll();
    toast(parts.join(' · '), 'good', 'gift');
  }
  function elOf(cardId) { return CARD_ELEMENT[cardId] || 'light'; }
  function skillOf(id) { return CARD_SKILLS[id] || { name: '星辉冲击', type: 'strike', mul: 1 }; }
  function chapterById(id) { return CHAPTERS.find((c) => c.id === id) || CHAPTERS[0]; }
  function stageById(id) { return STAGES.find((s) => s.id === id) || null; }
  function stageIndex(id) { return STAGES.findIndex((s) => s.id === id); }

  /* 上阵上限沿关卡只增不减，后面的关不会比前面更少 */
  function allyCap(stage) {
    const idx = stageIndex(stage.id);
    let cap = 1;
    const last = idx < 0 ? 0 : idx;
    for (let i = 0; i <= last; i++) cap = Math.max(cap, STAGES[i].allySlots || 1);
    return Math.min(BATTLE.maxTeamSize, cap);
  }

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
    const immerse = currentPage === 'battle' && (screen === 'dialogue' || screen === 'fight' || screen === 'lineup');
    app.classList.toggle('in-battle-mode', immerse);
  }

  /* ---------------- damage & stats ---------------- */
  function calcAllyDamage(ally, enemyUnit, buffPct = 0) {
    const pwr = cardPower(ally.card, ally.star, ally.level, ally.awake);
    const sk = skillOf(ally.card.id);
    const atkEl = elOf(ally.card.id);
    const defEl = enemyUnit.unit.el || 'light';
    const eff = elementEffect(atkEl, defEl);
    const raw = (12 + pwr * 0.092) * (sk.mul || 1) * (1 + buffPct) * eff * BattleBuffs.damageMultiplier(S?.buffId);
    return { dmg: Math.max(6, Math.round(raw)), eff, sk };
  }

  function calcAllySupport(ally, baseVal) {
    const lvBonus = 1 + ((ally.level || 1) - 1) * 0.03;
    const starBonus = 1 + ((ally.star || 1) - 1) * 0.14;
    const awakeBonus = 1 + (ally.awake || 0) * 0.15;
    return Math.max(6, Math.round(baseVal * lvBonus * starBonus * awakeBonus));
  }

  function enemyMove(enemy, session) {
    const tactic = EncounterTactics.activeFor(session.stage, enemy.configId, session.turn, enemy.hp / enemy.maxHp);
    let move = { name: enemy.unit.skillName, attack: enemy.atk };
    if (tactic) {
      move = { ...tactic, attack: tactic.supportOnly ? 0 : Math.round(enemy.atk * (tactic.multiplier || 1)) };
    }
    move.attack = Math.round(move.attack * CampaignRules.enemyMultiplier(session));
    return move;
  }

  function describeEnemyMove(move) {
    const effects = [];
    if (move.attack) effects.push('攻击约 ' + move.attack);
    if (move.pierce) effects.push('穿盾 ' + Math.round(move.pierce * 100) + '%');
    if (move.shield) effects.push('自身护盾 ' + Math.round(move.shield * 100) + '%');
    if (move.heal) effects.push('治疗最低生命 ' + Math.round(move.heal * 100) + '%');
    return effects.join(' · ');
  }

  function attackTarget(session) {
    const alive = session.enemies.filter((enemy) => enemy.alive);
    return alive.find((enemy) => enemy.uid === session.focusUid) ||
      alive.find((enemy) => enemy.unit.isBoss) || alive[0];
  }

  /* =========================================================
     SESSION LIFECYCLE
     ========================================================= */
  function selectChapter(chId) {
    const idx = CHAPTERS.findIndex((c) => c.id === chId);
    if (idx < 0) return;
    activeChapterId = chId;
    selectedStageId = defaultSelectedStageForChapter(chapterById(chId));
    SFX.tab();
    render();
  }

  function selectStageNode(stageId) {
    const st = stageById(stageId);
    if (!st) return;
    selectedStageId = stageId;
    SFX.click();
    render();
  }

  function enterStage(stageId) {
    const st = stageById(stageId);
    if (!st) return;
    const oldResult = document.getElementById('bt-result');
    if (oldResult) oldResult.remove();
    if (!isStageUnlocked(stageId)) {
      SFX.error();
      toast('请先通过前一关卡，再挑战此圣境', 'info', 'lock');
      return;
    }
    selectStage(stageId);
    clearTimers();
    lastResult = null;
    const team = playerTeam(allyCap(st));
    team.forEach((a) => { a.stat = { dmg: 0, heal: 0, taken: 0, shield: 0 }; });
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
        configId: e.unit,
        unit,
        hp: e.hp,
        maxHp: e.hp,
        shield: 0,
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
      phase: 'ready',        // 'ready' | 'selecting' | 'fighting' | 'over'
      statusText: st.format + ' 对决就绪 · 可配置阵容，再按底部战斗',
      over: null,
      buffPct: 0,
      buffId: null,
      suggestedBuff: null,
      buffDeadline: 0,
      pendingSkillId: null,
      pendingUltimate: false,
      ultimateUsed: false,
      focusUid: null,
      player: {
        hp: maxHp,
        maxHp,
        shield: 0,
        energy: BATTLE.energyStart,
        combo: 0,
        team,
      },
      enemies,
    };

    dialogueIdx = 0;
    if (st.dialogues && st.dialogues.length && !B().cleared[st.id]) {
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
      const keepFocus = document.activeElement?.classList.contains('bdb-next-pill');
      dialogueIdx++;
      SFX.click();
      render();
      if (keepFocus) document.querySelector('.bt-dialogue-screen .bdb-next-pill')?.focus({ preventScroll: true });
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
    screen = 'map';
    if (typeof SFX.setBgmMode === 'function') SFX.setBgmMode('lobby');
    const el = document.getElementById('bt-result');
    if (el) el.remove();
    document.querySelectorAll('.bt-flyer, .bt-ult').forEach((n) => n.remove());
  }

  /* =========================================================
     AUTO BATTLE SEQUENCE
     ========================================================= */
  function startAutoBattle() {
    if (!S || S.phase !== 'ready' || S.over) return;
    SFX.click();
    const session = S;
    session.phase = 'selecting';
    session.suggestedBuff = BattleBuffs.roll();
    session.buffDeadline = Date.now() + BUFF_SELECT_MS;
    session.statusText = '选择本场增益';
    refreshFightUI();
    clearBuffCountdown();
    // Use real time so the battle speed setting never shortens the selection window.
    buffCountdown = setInterval(() => {
      if (S !== session || session.aborted || session.phase !== 'selecting') {
        clearBuffCountdown();
        return;
      }
      if (Date.now() >= session.buffDeadline) chooseBuff(session.suggestedBuff);
      else paintBuffCountdown(document.querySelector('#battle-root .battle-stage'));
    }, 100);
  }

  function chooseBuff(buffId) {
    if (!S || S.over || S.phase !== 'selecting' || !BATTLE_BUFFS.some((buff) => buff.id === buffId)) return;
    const session = S;
    clearBuffCountdown();
    S.buffId = buffId;
    BattleBuffs.apply(buffId, S.player, BATTLE.energyMax, grantShield);
    SFX.click();
    runTurn(session);
  }

  function queuePlayerSkill(skillId) {
    if (!S || S.over) return;
    if (S.phase !== 'fighting') {
      toast('请先点击底部「战斗」进入对决', 'info', 'bolt');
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
    S.enemyActing = null;
    S.buffPct = 0;
    S.phase = 'fighting';
    S.ruleNotice = CampaignRules.turnStart(S);
    S.statusText = '第 ' + S.turn + ' 回合 · 己方卡片依次出击';
    refreshFightUI();
    runAllyStep(session, 0);
  }

  function runAllyStep(session, idx) {
    if (!S || S !== session || S.aborted || S.over) return;
    if (S.ultPlaying) { T(() => runAllyStep(session, idx), 180); return; }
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
    const target = attackTarget(S);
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
            const hit = calcAllyDamage(ally, en, S.buffPct);
            const d = hit.dmg;
            damageEnemy(en, d, hit.eff);
            addStat(ally, 'dmg', d);
          });
          SFX.skill();
        } else if (sk.type === 'double') {
          damageEnemy(target, dmg, eff);
          addStat(ally, 'dmg', dmg);
          setTimeout(() => {
            if (!S || S !== session || S.aborted || !target.alive) return;
            damageEnemy(target, dmg, eff);
            addStat(ally, 'dmg', dmg);
            SFX.strike();
            refreshFightUI();
          }, Math.round(130 / speedMul));
          SFX.strike();
        } else {
          damageEnemy(target, dmg, eff);
          addStat(ally, 'dmg', dmg);
          SFX.strike();
        }

        if (sk.heal) {
          const healVal = calcAllySupport(ally, sk.heal);
          healPlayer(healVal);
          addStat(ally, 'heal', healVal);
          SFX.heal();
          spawnBoardFloat('+' + healVal + ' 生命', 'good', centerPos.x, centerPos.y + 18);
        }
        if (sk.shield) {
          const shVal = calcAllySupport(ally, sk.shield);
          grantShield(shVal);
          addStat(ally, 'shield', shVal);
          SFX.shield();
          spawnBoardFloat('+' + shVal + ' 护盾', 'shield', centerPos.x, centerPos.y - 18);
        }
        const gainE = BATTLE.energyPerCard + (sk.energy || 0);
        S.player.energy = Math.min(BATTLE.energyMax, S.player.energy + gainE);
        const isArea = sk.type === 'aoe' || sk.type === 'superAoe' || sk.isAoe;
        const weakHit = isArea
          ? aliveList.some((en) => elementEffect(elOf(ally.card.id), en.unit.el) > 1.05)
          : eff > 1.05;
        const bonus = CampaignRules.weaknessBonus(S, weakHit);
        if (bonus) spawnBoardFloat('共鸣 · 圣能 +' + bonus, 'gold', centerPos.x, centerPos.y - 34);
        gainCombo(8);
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
      splitStat('heal', healAmt);
      SFX.heal();
      spawnBoardFloat('圣愈 +' + healAmt, 'good', cx, cy);
    } else {
      const teamAvg = S.player.team.reduce((s, a) => s + cardPower(a.card, a.star, a.level, a.awake), 0) / Math.max(1, S.player.team.length);
      const totalDmg = Math.round(sk.power + teamAvg * 0.09);
      if (sk.buffPct) S.buffPct = Math.max(S.buffPct, sk.buffPct);
      const living = S.enemies.filter((e) => e.alive);
      living.forEach((en) => {
        damageEnemy(en, totalDmg, 1.32);
      });
      splitStat('dmg', totalDmg * living.length);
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

  function gainCombo(amount) {
    if (!S || S.ultimateUsed || S.over || S.phase !== 'fighting') return;
    S.player.combo = Math.min(100, (S.player.combo || 0) + amount);
  }

  function playUltimateShow() {
    const stage = document.querySelector('#battle-root .battle-stage');
    if (!stage) return;
    const old = stage.querySelector('.bt-ult');
    if (old) old.remove();
    const fx = document.createElement('div');
    fx.className = 'bt-ult';
    fx.innerHTML =
      '<div class="bt-ult-flash"></div>' +
      '<div class="bt-ult-beam"></div>' +
      '<div class="bt-ult-ring"></div><div class="bt-ult-ring r2"></div><div class="bt-ult-ring r3"></div>' +
      '<div class="bt-ult-title">星辉合击</div>';
    stage.appendChild(fx);
    stage.classList.add('is-ult');
    stage.querySelectorAll('.bt-ally-slot').forEach((el) => el.classList.add('is-ult-lift'));
    stage.querySelectorAll('.bt-enemy-card').forEach((el) => el.classList.add('is-ult-hit'));
    if (typeof Fx !== 'undefined' && Fx.burst) {
      Fx.burst(['255,244,210', '255,209,102', '255,143,196', '125,249,255', '255,255,255'], {
        x: window.innerWidth / 2,
        y: window.innerHeight * 0.46,
        count: 120,
        power: 1.45,
      });
    }
    if (SFX.ssrBurst) SFX.ssrBurst(); else SFX.skill();
    setTimeout(() => {
      fx.remove();
      stage.classList.remove('is-ult');
      stage.querySelectorAll('.is-ult-lift').forEach((el) => el.classList.remove('is-ult-lift'));
      stage.querySelectorAll('.is-ult-hit').forEach((el) => el.classList.remove('is-ult-hit'));
    }, 2600);
  }

  function executeUltimate(session) {
    if (!S || S !== session || S.aborted || S.over) return;
    S.player.combo = 0;
    S.pendingUltimate = false;
    S.ultPlaying = true;
    S.statusText = '星辉合击';
    refreshFightUI();
    playUltimateShow();

    T(() => {
      if (!S || S !== session || S.aborted || S.over) return;
      const board = document.querySelector('#battle-root .bt-chessboard');
      const br = board ? board.getBoundingClientRect() : null;
      const cx = br ? br.width / 2 : 160;
      const cy = br ? br.height / 2 : 80;
      const team = S.player.team;
      let healSum = Math.round(S.player.maxHp * 0.08);
      let shieldSum = 0;
      let shown = 0;
      const baseHeal = healSum;
      S.enemies.filter((e) => e.alive).forEach((en) => {
        const parts = team.map((ally) => calcAllyDamage(ally, en, 0.2).dmg);
        const total = parts.reduce((sum, n) => sum + n, 0);
        const hit = Math.max(18, Math.round(total * 0.62));
        damageEnemy(en, hit, 1.35);
        shown = Math.max(shown, hit);
        parts.forEach((part, i) => {
          addStat(team[i], 'dmg', total > 0 ? Math.round(hit * part / total) : 0);
        });
      });
      team.forEach((ally) => {
        const sk = skillOf(ally.card.id);
        if (sk.heal) {
          const hv = calcAllySupport(ally, sk.heal);
          healSum += hv;
          addStat(ally, 'heal', hv);
        }
        if (sk.shield) {
          const sv = calcAllySupport(ally, sk.shield);
          shieldSum += sv;
          addStat(ally, 'shield', sv);
        }
      });
      splitStat('heal', baseHeal);
      if (healSum > 0) healPlayer(healSum);
      if (shieldSum > 0) grantShield(shieldSum);
      spawnBoardFloat('合击 -' + shown, 'gold', cx, cy - 6);
      if (healSum > 0) spawnBoardFloat('+' + healSum + ' 生命', 'good', cx - 36, cy + 18);
      if (shieldSum > 0) spawnBoardFloat('+' + shieldSum + ' 护盾', 'shield', cx + 36, cy + 18);
      refreshFightUI();
      T(() => {
        if (!S || S !== session || S.aborted) return;
        S.ultPlaying = false;
        if (S.over) return;
        if (S.enemies.every((e) => !e.alive)) endBattle('win');
      }, Math.round(1200 * speedMul));
    }, Math.round(480 * speedMul));
  }

  function onOrb() {
    if (!S || S.over) return;
    if (S.phase === 'ready') {
      startAutoBattle();
      return;
    }
    if (S.phase !== 'fighting') return;
    if (S.ultimateUsed) {
      toast('本场合击已经释放过了', 'info', 'spark');
      return;
    }
    const combo = S.player.combo || 0;
    if (combo < 100) {
      toast('合击还在蓄力 ' + combo + '%', 'info', 'spark');
      return;
    }
    S.ultimateUsed = true;
    SFX.click();
    executeUltimate(S);
  }

  function runEnemyStep(session, idx) {
    if (!S || S !== session || S.aborted || S.over) return;
    if (S.ultPlaying) { T(() => runEnemyStep(session, idx), 180); return; }
    const aliveEnemies = S.enemies.filter((e) => e.alive);
    if (!aliveEnemies.length) { endBattle('win'); return; }
    const nextIndex = S.enemies.findIndex((enemy, index) => index >= idx && enemy.alive);
    if (nextIndex === -1) {
      const field = CampaignRules.afterEnemies(S);
      if (field) {
        S.statusText = field.message;
        S.ruleNotice = field.message;
        weightTaken(field.damage);
        refreshFightUI();
        if (S.player.hp <= 0) { endBattle('lose'); return; }
      }
      S.turn++;
      T(() => runTurn(session), field ? 650 : 300);
      return;
    }
    const en = S.enemies[nextIndex];
    S.enemyActing = en;
    const move = enemyMove(en, S);
    S.activeEnemyMove = move;
    const dmg = Math.max(4, Math.round(move.attack * (0.92 + Math.random() * 0.16)));
    S.statusText = en.unit.name + ' 施放「' + move.name + '」';
    refreshFightUI();

    animateUnitStrike(session, {
      side: 'enemy',
      uid: en.uid,
      unit: en.unit,
      skillName: move.name,
      onImpact: (centerPos) => {
        if (!S || S !== session || S.aborted || S.over || !en.alive) return;
        if (move.shield) {
          const shield = Math.round(en.maxHp * move.shield);
          en.shield += shield;
          spawnBoardFloat('护盾 +' + shield, 'shield', centerPos.x, centerPos.y - 28);
        }
        if (move.heal) {
          const recipient = S.enemies.filter((enemy) => enemy.alive)
            .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
          const healed = Math.min(recipient.maxHp - recipient.hp, Math.round(recipient.maxHp * move.heal));
          recipient.hp += healed;
          if (healed) spawnBoardFloat(recipient.unit.name + ' +' + healed, 'good', centerPos.x, centerPos.y - 28);
        }
        if (move.supportOnly) {
          refreshFightUI();
          return;
        }
        const blockedDamage = dmg - Math.round(dmg * (move.pierce || 0));
        const absorbed = Math.min(S.player.shield, blockedDamage);
        const remain = dmg - absorbed;
        S.player.shield -= absorbed;
        S.player.hp = Math.max(0, S.player.hp - remain);
        SFX.strike();
        if (remain > 0 || absorbed > 0) weightTaken(remain + absorbed);
        if (remain > 0) {
          shakePlayerHp();
          spawnBoardFloat('-' + remain + (absorbed > 0 ? ' (盾挡' + absorbed + ')' : ''), 'bad', centerPos.x, centerPos.y);
        } else {
          spawnBoardFloat('护盾抵消 -' + absorbed, 'shield', centerPos.x, centerPos.y);
        }
        gainCombo(4);
        refreshFightUI();
      },
      onDone: () => {
        if (!S || S !== session || S.aborted || S.over) return;
        if (S.player.hp <= 0) { endBattle('lose'); return; }
        T(() => runEnemyStep(session, nextIndex + 1), 120);
      },
    });
  }

  function damageEnemy(en, dmg, eff) {
    const hit = EncounterTactics.absorbDamage(en, dmg);
    if (en.hp <= 0) en.alive = false;
    const cardNode = document.querySelector('.bt-enemy-card[data-enemy="' + en.uid + '"]');
    if (cardNode) {
      cardNode.classList.remove('is-hit');
      void cardNode.offsetWidth;
      cardNode.classList.add('is-hit');
      setTimeout(() => cardNode.classList.remove('is-hit'), 360);
      const pop = document.createElement('div');
      pop.className = 'bt-float ' + (eff > 1.05 ? 'gold' : 'bad');
      pop.textContent = '-' + hit.dealt + (hit.absorbed ? ' 盾挡 ' + hit.absorbed : '') + (eff > 1.05 ? ' 克制' : '');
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

  function addStat(ally, key, n) {
    if (!ally || !n) return;
    if (!ally.stat) ally.stat = { dmg: 0, heal: 0, taken: 0, shield: 0 };
    ally.stat[key] = (ally.stat[key] || 0) + n;
  }

  function splitStat(key, total) {
    if (!S || !total) return;
    const team = S.player.team;
    if (!team.length) return;
    const base = Math.floor(total / team.length);
    let rest = total - base * team.length;
    team.forEach((a) => {
      const n = base + (rest > 0 ? 1 : 0);
      if (rest > 0) rest -= 1;
      addStat(a, key, n);
    });
  }

  function weightTaken(total) {
    if (!S || !total) return;
    const team = S.player.team;
    if (!team.length) return;
    const weights = team.map((a) => (a.card.role === 'def' ? 2 : 1));
    const sum = weights.reduce((s, n) => s + n, 0) || 1;
    let used = 0;
    team.forEach((a, i) => {
      const n = i === team.length - 1 ? total - used : Math.round(total * weights[i] / sum);
      used += n;
      addStat(a, 'taken', Math.max(0, n));
    });
  }

  function cardScore(row) {
    return (row.dmg || 0) + Math.round((row.heal || 0) * 1.25) + Math.round((row.taken || 0) * 0.8) + Math.round((row.shield || 0) * 0.5);
  }

  function snapshotTeam() {
    return (S ? S.player.team : []).map((a) => ({
      id: a.card.id,
      name: a.card.name,
      img: a.card.img,
      rarity: a.card.rarity,
      role: a.card.role,
      dmg: (a.stat && a.stat.dmg) || 0,
      heal: (a.stat && a.stat.heal) || 0,
      taken: (a.stat && a.stat.taken) || 0,
      shield: (a.stat && a.stat.shield) || 0,
    }));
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
      const petReady = Gallery.onBattleWin(S.player.team);
      const commissionReward = Journey.onBattleWin(stage.id);
      bumpTask('battleWin', 1);
      const { hpRatio, turns } = stage.rating || BATTLE.rating;
      const earnedStars = 1 + Number(S.player.hp >= S.player.maxHp * hpRatio) + Number(S.turn <= turns);
      if (!b.stars) b.stars = {};
      b.stars[stage.id] = Math.max(stageStars(stage.id), earnedStars);
      b.cleared[stage.id] = true;
      b.wins = (b.wins || 0) + 1;
      reward = firstWin ? Object.assign({}, stage.reward) : repeatReward(stage);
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
      lastResult = { outcome: 'win', reward, extra, firstWin, petReady, commissionReward, earnedStars, stage, turn: S.turn,
        hpRatio: S.player.hp / S.player.maxHp, team: snapshotTeam() };
    } else {
      b.losses = (b.losses || 0) + 1;
      selectStage(stage.id);
      lastResult = { outcome: 'lose', stage, turn: S.turn, team: snapshotTeam() };
    }
    b.history.unshift({ stage: stage.id, outcome, at: Date.now() });
    b.history = b.history.slice(0, 20);
    save();
    if (typeof refreshAll === 'function') refreshAll();
    if (typeof SFX.setBgmMode === 'function') SFX.setBgmMode('lobby');
    T(() => {
      if (outcome === 'win') SFX.victory(); else SFX.defeat();
      openFinale('mvp');
    }, 280);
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

  function paintOrb(stageEl) {
    const orb = stageEl.querySelector('.bt-orb');
    if (!orb || !S) return;
    const p = S.player;
    const combo = Math.max(0, Math.min(100, p.combo || 0));
    const ready = S.phase === 'ready';
    const spent = !ready && !!S.ultimateUsed;
    const full = !ready && !spent && combo >= 100;
    orb.classList.toggle('is-ready', ready);
    orb.classList.toggle('is-full', full);
    orb.classList.toggle('is-spent', spent);
    orb.classList.toggle('is-armed', full);
    const ring = orb.querySelector('.bt-orb-progress');
    if (ring) {
      const circ = 276.46;
      ring.style.strokeDashoffset = String(circ * (1 - (ready ? 0 : combo) / 100));
    }
    const face = orb.querySelector('.bt-orb-face');
    if (face) {
      if (ready) {
        face.innerHTML = '<b class="orb-go">战斗</b>';
      } else if (spent) {
        face.innerHTML = '<b class="orb-spent">已放</b>';
      } else {
        face.innerHTML = '<b class="orb-charge">' + (full ? '合击' : combo + '%') + '</b>' +
          '<em class="orb-ult' + (full ? '' : ' dim') + '">' + (full ? '释放' : '蓄力') + '</em>';
      }
    }
    orb.disabled = S.phase === 'selecting' || !!S.over;
    orb.setAttribute('aria-label', ready ? '开始战斗' : full ? '释放星辉合击' : '合击蓄力 ' + combo + '%');
    const cap = stageEl.querySelector('.bt-orb-caption');
    if (cap) {
      if (ready) cap.textContent = '开战';
      else if (spent) cap.textContent = '本场已释放';
      else if (full) cap.textContent = '点一次释放';
      else cap.textContent = '星辉合击';
    }
  }

  function paintBuffCountdown(stageEl) {
    if (!stageEl || !S || S.phase !== 'selecting') return;
    const left = BattleBuffs.remaining(S.buffDeadline);
    const time = stageEl.querySelector('.bt-buff-time');
    const progress = stageEl.querySelector('.bt-buff-progress i');
    if (time) time.textContent = Math.ceil(left / 1000) + ' 秒';
    if (progress) progress.style.width = (left / BUFF_SELECT_MS * 100) + '%';
  }

  function buffIcon(icon) {
    if (icon === 'shield') {
      return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8 20 6v5.5c0 4.6-3 7.8-8 10-5-2.2-8-5.4-8-10V6l8-3.2Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="m8.5 12 2.4 2.4 4.8-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    }
    return '<svg aria-hidden="true"><use href="#i-' + icon + '"/></svg>';
  }

  function paintBuffs(stageEl) {
    const panel = stageEl.querySelector('.bt-buff-picker');
    if (panel) {
      panel.hidden = S.phase !== 'selecting';
      panel.querySelectorAll('[data-buff]').forEach((btn) => {
        const suggested = btn.dataset.buff === S.suggestedBuff;
        btn.classList.toggle('is-suggested', suggested);
        btn.disabled = S.phase !== 'selecting';
      });
    }
    const status = stageEl.querySelector('.bt-buff-status');
    const buff = BATTLE_BUFFS.find((item) => item.id === S.buffId);
    if (status) {
      status.hidden = !buff;
      status.textContent = buff ? '本场增益 · ' + buff.name + ' · ' + buff.effect : '';
    }
    paintBuffCountdown(stageEl);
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
    const notice = stageEl.querySelector('.bt-rule-notice');
    if (notice) notice.textContent = S.ruleNotice || CampaignRules.forStage(S.stage).description;
    const statusPill = stageEl.querySelector('.bt-status-pill');
    if (statusPill) statusPill.textContent = S.statusText;
    const intent = stageEl.querySelector('.bt-enemy-intent');
    if (intent) {
      const special = S.enemies.find((en) => en.alive &&
        EncounterTactics.activeFor(S.stage, en.configId, S.turn, en.hp / en.maxHp));
      const next = (S.enemyActing?.alive && S.enemyActing) || special || S.enemies.find((en) => en.alive);
      const move = next && (next === S.enemyActing ? S.activeEnemyMove : enemyMove(next, S));
      intent.textContent = move ? '敌方行动 · ' + next.unit.name + ' / ' + move.name + ' · ' + describeEnemyMove(move) : '敌方已倒下';
    }

    const focus = attackTarget(S);
    S.enemies.forEach((en) => {
      const node = stageEl.querySelector('.bt-enemy-card[data-enemy="' + en.uid + '"]');
      if (!node) return;
      node.classList.toggle('is-dead', !en.alive);
      node.classList.toggle('is-target', focus === en);
      node.disabled = !en.alive || !!S.over;
      node.setAttribute('aria-pressed', String(focus === en));
      const fill = node.querySelector('.be-hp-fill');
      const txt = node.querySelector('.be-hp-txt');
      const pct = Math.max(0, Math.min(100, (en.hp / en.maxHp) * 100));
      if (fill) fill.style.width = pct + '%';
      if (txt) txt.textContent = en.hp + '/' + en.maxHp + (en.shield ? ' · 盾 ' + en.shield : '');
    });

    stageEl.classList.toggle('is-ready', S.phase === 'ready');
    stageEl.classList.toggle('is-fighting', S.phase === 'fighting' || S.phase === 'selecting');
    const hint = stageEl.querySelector('.bt-board-hint');
    if (hint) hint.style.display = S.phase === 'ready' ? 'block' : 'none';
    paintOrb(stageEl);
    paintBuffs(stageEl);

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
      btn.disabled = !ready;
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
    if (screen === 'lineup') { renderLineup(root); return; }
    renderFight(root);
  }

  /* Chapter map and briefing */
  function renderPathMap(root) {
    const chapter = chapterById(activeChapterId);
    if (!chapter.stages.some((stage) => stage.id === selectedStageId)) {
      selectedStageId = defaultSelectedStageForChapter(chapter);
    }
    CampaignAtlas.render(root, {
      chapters: CHAPTERS, chapter, stage: stageById(selectedStageId) || chapter.stages[0],
      save: B(), summary: campaignSummary(), unlockedStage: isStageUnlocked,
      unlockedChapter: isChapterUnlocked, stars: stageStars, complete: chapterComplete,
      capacity: allyCap, team: playerTeam, repeatReward,
      chapterStars: chapterStars(chapter), starClaims: B().starClaims[chapter.id] || {},
    });
  }

  /* ---------- 2. DIALOGUE ---------- */
  function dlgCard(img, name, boss) {
    return '<figure class="dlg-card' + (boss ? ' is-boss' : '') + '"><img src="' + img + '" alt="' + name + '"><figcaption>' + name + '</figcaption></figure>';
  }

  function renderDialogue(root) {
    if (!S) return;
    const st = S.stage;
    const list = st.dialogues || [];
    const cur = list[dialogueIdx] || list[0];
    const isLast = dialogueIdx >= list.length - 1;
    const enemyTalk = cur.side === 'enemy';
    const dots = list.map((_, i) => '<i class="' + (i === dialogueIdx ? 'on' : '') + '"></i>').join('');

    const enemyCards = S.enemies.map((en) => dlgCard(en.unit.img, en.unit.name, en.unit.isBoss)).join('');
    const allyCards = S.player.team.map((a) => dlgCard(a.card.img, a.card.name, false)).join('');

    const bubble =
      '<div class="bt-dialogue-box">' +
        '<div class="bdb-head"><span class="bdb-name ' + cur.side + '">' + cur.speaker + '</span>' +
          '<span class="bdb-title">' + cur.title + '</span>' +
          '<span class="bdb-step">' + (dialogueIdx + 1) + ' / ' + list.length + '</span></div>' +
        '<p class="bdb-text" aria-live="polite">' + cur.text + '</p>' +
        '<div class="bdb-foot"><div class="bdb-dots" aria-hidden="true">' + dots + '</div>' +
          '<button type="button" class="bt-btn bdb-next-pill" data-action="battle-next-dialogue">' +
            (isLast ? '进入战场' : '下一句') + ' <svg aria-hidden="true"><use href="#i-chevron"/></svg></button></div>' +
      '</div>';

    root.innerHTML =
      '<div class="bt-dialogue-screen" data-chapter="' + st.chapterId + '" data-stage-index="' + st.num.split('-')[1] + '">' +
        '<div class="bt-hud"><button class="bt-back" data-action="battle-abort-to-map" aria-label="返回"><svg><use href="#i-back"/></svg></button>' +
          '<div class="bt-hud-mid"><div class="bt-hud-title">' + st.num + ' · ' + st.name + '</div>' +
          '<div class="bt-hud-sub">战前剧情 · ' + st.format + ' · ' + st.rank + '</div></div>' +
          '<button class="bt-btn ghost bt-skip-btn" data-action="battle-skip-dialogue">跳过剧情</button></div>' +
        '<div class="bt-dialogue-stage" data-action="battle-next-dialogue">' +
          '<div class="bt-dialogue-cast">' +
            '<div class="dlg-corner dlg-enemy' + (enemyTalk ? ' is-speaking' : ' is-dim') + '"><div class="dlg-cards">' + enemyCards + '</div></div>' +
            '<div class="dlg-corner dlg-player' + (!enemyTalk ? ' is-speaking' : ' is-dim') + '"><div class="dlg-cards">' + allyCards + '</div></div>' +
          '</div>' + bubble +
        '</div>' +
      '</div>';
  }

  function rebuildReadyTeam(ids) {
    if (!S || S.phase !== 'ready') return;
    const cap = allyCap(S.stage);
    const unique = [];
    ids.forEach((id) => {
      if (state.owned[id] && CARD_MAP[id] && unique.indexOf(id) < 0 && unique.length < cap) unique.push(id);
    });
    if (!unique.length) {
      toast('至少保留 1 张上阵卡牌', 'info', 'swords');
      return;
    }
    const ownedMap = state.owned;
    S.player.team = unique.map((id) => ({
      uid: 'p_' + id,
      card: CARD_MAP[id],
      star: ownedMap[id].star || 1,
      level: ownedMap[id].level || 1,
      awake: ownedMap[id].awake || 0,
    }));
    const totalTeamPower = S.player.team.reduce((s, a) => s + cardPower(a.card, a.star, a.level, a.awake), 0);
    const enemyRoundAtk = S.enemies.reduce((s, e) => s + e.atk, 0);
    const maxHp = Math.max(
      Math.round(BATTLE.playerBaseHp + totalTeamPower * 0.16),
      Math.round(enemyRoundAtk * 5.2)
    );
    S.player.maxHp = maxHp;
    S.player.hp = maxHp;
    S.player.shield = 0;
    S.player.combo = 0;
    S.pendingUltimate = false;
    rememberLineup(unique);
    render();
  }

  function rememberLineup(ids) {
    if (typeof state === 'undefined' || !state) return;
    const rest = (state.mainDeck || []).filter((id) => ids.indexOf(id) < 0 && state.owned[id] && CARD_MAP[id]);
    state.mainDeck = ids.concat(rest).slice(0, BATTLE.maxTeamSize);
    if (typeof save === 'function') save();
  }

  function toggleLineupCard(cardId) {
    if (!S || S.phase !== 'ready') return;
    if (S.player.team.some((a) => a.isTrial)) {
      toast('试炼小队不可调整，获得卡牌后即可自选阵容', 'info', 'lock');
      return;
    }
    const cap = allyCap(S.stage);
    const ids = S.player.team.map((a) => a.card.id);
    const idx = ids.indexOf(cardId);
    if (idx >= 0) {
      if (ids.length <= 1) {
        toast('至少保留 1 张上阵卡牌', 'info', 'swords');
        return;
      }
      ids.splice(idx, 1);
    } else if (ids.length < cap) {
      ids.push(cardId);
    } else {
      ids[ids.length - 1] = cardId;
      toast('本关最多 ' + cap + ' 张，已替换最后一位', 'info', 'swords');
    }
    SFX.click();
    rebuildReadyTeam(ids);
  }

  function ownedLineupIds() {
    const ownedIds = Object.keys(state.owned || {}).filter((id) => CARD_MAP[id]);
    ownedIds.sort((a, b) => {
      const am = state.mainDeck.indexOf(a) >= 0 ? 1 : 0;
      const bm = state.mainDeck.indexOf(b) >= 0 ? 1 : 0;
      if (am !== bm) return bm - am;
      const oa = state.owned[a], ob = state.owned[b];
      return cardPower(CARD_MAP[b], ob.star, ob.level, ob.awake) - cardPower(CARD_MAP[a], oa.star, oa.level, oa.awake);
    });
    return ownedIds;
  }

  function roleName(role) {
    if (role === 'heal') return '治疗';
    if (role === 'def') return '防御';
    return '攻击';
  }

  function renderLineup(root) {
    if (!S) return;
    const cap = allyCap(S.stage);
    const selected = S.player.team.map((a) => a.card.id);
    const slots = [];
    for (let i = 0; i < cap; i++) {
      const id = selected[i];
      if (!id || !CARD_MAP[id]) {
        slots.push(
          '<div class="lu-eq is-empty"><div class="lu-eq-art"><span>' + (i + 1) + '</span></div><b>空位</b><em>点击下方上阵</em></div>'
        );
      } else {
        const c = CARD_MAP[id];
        slots.push(
          '<button type="button" class="lu-eq" data-action="battle-lineup" data-card="' + id + '">' +
            '<div class="lu-eq-art"><i>' + (i + 1) + '</i><img src="' + c.img + '" alt="' + c.name + '"></div>' +
            '<b>' + c.name + '</b><em>' + c.rarity + ' · ' + roleName(c.role) + '</em>' +
          '</button>'
        );
      }
    }

    const rarities = [
      ['ALL', '全部'],
      ['R', 'R'],
      ['SR', 'SR'],
      ['SSR', 'SSR'],
    ];
    const roles = [
      ['ALL', '全部'],
      ['atk', '攻击'],
      ['heal', '治疗'],
      ['def', '防御'],
    ];
    const rarityTabs = rarities.map(([key, label]) =>
      '<button type="button" class="lu-tab' + (lineupFilter.rarity === key ? ' on' : '') + '" data-action="battle-lineup-rarity" data-rarity="' + key + '">' + label + '</button>'
    ).join('');
    const roleTabs = roles.map(([key, label]) =>
      '<button type="button" class="lu-tab role' + (lineupFilter.role === key ? ' on' : '') + '" data-action="battle-lineup-role" data-role="' + key + '">' + label + '</button>'
    ).join('');

    const cards = ownedLineupIds().filter((id) => {
      const c = CARD_MAP[id];
      if (lineupFilter.rarity !== 'ALL' && c.rarity !== lineupFilter.rarity) return false;
      if (lineupFilter.role !== 'ALL' && c.role !== lineupFilter.role) return false;
      return true;
    }).map((id) => {
      const c = CARD_MAP[id];
      const order = selected.indexOf(id);
      const own = state.owned[id];
      return '<button type="button" class="lu-card' + (order >= 0 ? ' is-on' : '') + '" data-action="battle-lineup" data-card="' + id + '" data-rarity="' + c.rarity + '">' +
        (order >= 0 ? '<i class="lu-order">' + (order + 1) + '</i>' : '') +
        '<img src="' + c.img + '" alt="">' +
        '<b>' + c.name + '</b>' +
        '<em>' + roleName(c.role) + ' · Lv.' + (own.level || 1) + '</em>' +
      '</button>';
    }).join('');

    root.innerHTML =
      '<div class="bt-lineup-screen">' +
        '<div class="bt-hud">' +
          '<button class="bt-back" data-action="battle-lineup-back" aria-label="返回"><svg><use href="#i-back"/></svg></button>' +
          '<div class="bt-hud-mid">' +
            '<div class="bt-hud-title">阵容配置</div>' +
            '<div class="bt-hud-sub">' + S.stage.num + ' · 已装备 ' + selected.length + ' / ' + cap + '</div>' +
          '</div>' +
        '</div>' +
        '<section class="lu-top">' +
          '<div class="lu-top-h">已装备</div>' +
          '<div class="lu-equipped is-' + cap + '">' + slots.join('') + '</div>' +
        '</section>' +
        '<section class="lu-bank">' +
          '<div class="lu-tabs">' + rarityTabs + '</div>' +
          '<div class="lu-tabs sub">' + roleTabs + '</div>' +
          '<div class="lu-grid">' + (cards || '<div class="bt-lineup-empty">这个分类里还没有卡牌</div>') + '</div>' +
          '<button type="button" class="bt-btn lu-confirm" data-action="battle-lineup-back">确认出战</button>' +
        '</section>' +
      '</div>';
  }

  /* ---------- 3. FIGHT (放大双方卡牌 + 渐进阵型 + 护盾/血量/技能) ---------- */
  function renderFight(root) {
    if (!S) return;
    const p = S.player;
    const st = S.stage;

    const focus = attackTarget(S);
    const enemiesHtml = S.enemies.map((en) => {
      const u = en.unit;
      const pct = Math.max(0, Math.min(100, (en.hp / en.maxHp) * 100));
      return '<button type="button" class="bt-enemy-card' + (u.isBoss ? ' is-boss' : ' is-minion') + (!en.alive ? ' is-dead' : '') + (focus === en ? ' is-target' : '') +
        '" data-action="battle-target" data-enemy="' + en.uid + '" aria-label="集火' + u.name + '" aria-pressed="' + (focus === en) + '"' + (!en.alive || S.over ? ' disabled' : '') + '>' +
        '<span class="be-tag">' + (u.isBoss ? 'BOSS' : '敌方') + '</span>' +
        '<span class="be-frame">' +
          '<img src="' + u.img + '" alt="">' +
          '<span class="be-el" data-el="' + u.el + '">' + ELEMENTS[u.el].glyph + '</span>' +
          '<span class="be-name">' + u.name + '</span>' +
        '</span>' +
        '<span class="be-hp">' +
          '<span class="be-hp-bar"><span class="be-hp-fill" style="width:' + pct + '%"></span></span>' +
          '<span class="be-hp-txt">' + en.hp + '/' + en.maxHp + (en.shield ? ' · 盾 ' + en.shield : '') + '</span>' +
        '</span>' +
      '</button>';
    }).join('');

    const skillsHtml = PLAYER_SKILLS.map((sk) => {
      const ready = p.energy >= sk.cost && S.phase === 'fighting' && !S.over;
      return '<button class="bt-skill-btn' + (ready ? ' is-ready' : '') + (S.pendingSkillId === sk.id ? ' is-queued' : '') + '" data-action="battle-skill" data-skill="' + sk.id + '"' + (!ready ? ' disabled' : '') + ' title="' + sk.desc + '">' +
        '<span class="bsk-ico"><svg><use href="#i-' + sk.icon + '"/></svg></span>' +
        '<span class="bsk-name">' + sk.name + '</span>' +
        '<span class="bsk-cost">' + sk.cost + '</span>' +
      '</button>';
    });

    const hpPct = Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100));
    const shPct = Math.max(0, Math.min(100, (p.shield / p.maxHp) * 100));
    const energyPct = Math.min(100, (p.energy / BATTLE.energyMax) * 100);

    const phaseClass = S.phase === 'ready' ? ' is-ready' : (S.phase === 'fighting' || S.phase === 'selecting' ? ' is-fighting' : '');
    const capNow = allyCap(st);

    root.innerHTML =
      '<div class="battle-stage' + phaseClass + '" data-chapter="' + st.chapterId + '" data-stage-index="' + st.num.split('-')[1] + '">' +
        '<div class="bt-hud">' +
          '<button class="bt-back" data-action="battle-quit" aria-label="撤退"><svg><use href="#i-back"/></svg></button>' +
          '<div class="bt-hud-mid">' +
            '<div class="bt-hud-title">' + st.name + '</div>' +
            '<div class="bt-hud-sub">' + st.num + ' · ' + st.format + ' · TURN ' + S.turn + '</div>' +
          '</div>' +
        '</div>' +

        '<div class="bt-rule-banner" title="' + CampaignRules.forStage(st).description + '"><b>场地 · ' +
          CampaignRules.forStage(st).name + '</b><span class="bt-rule-notice">' + CampaignRules.forStage(st).description + '</span>' +
          '<span class="bt-buff-status" hidden></span></div>' +
        '<div class="bt-board">' +
          '<div class="bt-enemy-row" data-count="' + S.enemies.length + '">' + enemiesHtml + '</div>' +

          '<div class="bt-chessboard">' +
            '<div class="bt-chess-grid"></div>' +
            '<div class="bt-chess-seal"></div>' +
            '<div class="bt-board-hint"' + (S.phase === 'ready' ? '' : ' style="display:none"') + '>可先配置阵容，再点击底部战斗</div>' +
            '<div class="bt-status-pill">' + S.statusText + '</div>' +
            '<div class="bt-enemy-intent"></div>' +
        '<div class="bt-buff-picker" hidden role="group" aria-label="选择本场增益">' +
          '<div class="bt-buff-heading"><strong>选择增益</strong><span class="bt-buff-time">5 秒</span></div>' +
          '<div class="bt-buff-progress" aria-hidden="true"><i></i></div>' +
          '<div class="bt-buff-options">' + BATTLE_BUFFS.map((buff) =>
            '<button type="button" data-action="battle-buff" data-buff="' + buff.id + '">' +
              '<span class="bt-buff-disc">' + buffIcon(buff.icon) + '</span>' +
              '<b>' + buff.name + '</b><small>' + buff.effect + '</small>' +
              '<em class="bt-buff-default">随机推荐</em>' +
            '</button>').join('') + '</div>' +
          '<span class="bt-buff-note">点击选择，倒计时结束自动采用随机推荐</span>' +
        '</div>' +
          '</div>' +

          '<div class="bt-player-dock">' +
            '<div class="bt-player-cards" id="bt-player-cards" data-count="' + p.team.length + '"></div>' +
            '<span class="bt-ready-cap">本关可上 <b>' + capNow + '</b> 张 · 已选 ' + p.team.length + '</span>' +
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
              '</div>' +
            '</div>' +
            '<div class="bt-control-bar">' +
            '<div class="bt-control-side bt-control-left">' +
              '<div class="bt-ready-tools"><button type="button" class="bt-lineup-open" data-action="battle-open-lineup"><b>阵容</b><span>配置</span></button></div>' +
              '<div class="bt-side-skills">' + skillsHtml.slice(0, 2).join('') + '</div>' +
            '</div>' +
            '<div class="bt-orb-wrap">' +
              '<button type="button" class="bt-orb is-ready" data-action="battle-orb" aria-label="战斗">' +
                '<svg class="bt-orb-svg" viewBox="0 0 100 100" aria-hidden="true">' +
                  '<circle class="bt-orb-track" cx="50" cy="50" r="44"></circle>' +
                  '<circle class="bt-orb-progress" cx="50" cy="50" r="44"></circle>' +
                '</svg>' +
                '<span class="bt-orb-face"><b class="orb-go">战斗</b></span>' +
              '</button>' +
              '<div class="bt-orb-caption">开战</div>' +
            '</div>' +
            '<div class="bt-control-side bt-control-right">' +
              '<div class="bt-side-skills">' + skillsHtml.slice(2).join('') + '</div>' +
              '<button type="button" class="bt-turn" data-action="battle-speed" aria-label="切换战斗速度"><svg><use href="#i-bolt"/></svg><b>' + speedMul + 'x</b><small>速度</small></button>' +
            '</div>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    paintOrb(root.querySelector('.battle-stage') || root);
    paintBuffs(root.querySelector('.battle-stage') || root);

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
  function openFinale(step) {
    if (!lastResult) return;
    lastResult.step = step;
    paintFinale();
  }

  function confettiHtml(win) {
    const colors = win
      ? ['#ffd166', '#ff8fc4', '#7df9ff', '#fff', '#c4b5fd', '#86efac']
      : ['#9aa4c7', '#7dd3fc', '#c7cff0', '#ffffff'];
    let bits = '';
    for (let i = 0; i < 64; i++) {
      const color = colors[i % colors.length];
      const left = Math.round((i * 37) % 100);
      const delay = ((i % 10) * 0.06).toFixed(2);
      const dur = (1.5 + (i % 5) * 0.22).toFixed(2);
      const rot = (i * 47) % 360;
      bits += '<i style="left:' + left + '%;background:' + color + ';animation-delay:' + delay + 's;animation-duration:' + dur + 's;transform:rotate(' + rot + 'deg)"></i>';
    }
    return '<div class="bt-confetti">' + bits + '</div>';
  }

  function statRowsHtml(team) {
    const maxD = Math.max(1, ...team.map((a) => a.dmg));
    const maxH = Math.max(1, ...team.map((a) => a.heal));
    const maxT = Math.max(1, ...team.map((a) => a.taken));
    return team.map((a) => {
      const dPct = Math.round(a.dmg / maxD * 100);
      const hPct = Math.round(a.heal / maxH * 100);
      const tPct = Math.round(a.taken / maxT * 100);
      return '<div class="br-row">' +
        '<img src="' + a.img + '" alt="' + a.name + '">' +
        '<div class="br-main">' +
          '<div class="br-name"><b>' + a.name + '</b><em>' + a.rarity + ' · ' + roleName(a.role) + '</em></div>' +
          '<div class="br-line"><span>伤害</span><div class="br-track"><i class="dmg" style="width:' + dPct + '%"></i></div><b>' + a.dmg + '</b></div>' +
          '<div class="br-line"><span>治疗</span><div class="br-track"><i class="heal" style="width:' + hPct + '%"></i></div><b>' + a.heal + '</b></div>' +
          '<div class="br-line"><span>承伤</span><div class="br-track"><i class="taken" style="width:' + tPct + '%"></i></div><b>' + a.taken + '</b></div>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  function paintFinale() {
    if (!lastResult) return;
    const existing = document.getElementById('bt-result');
    if (existing) existing.remove();
    const r = lastResult;
    const win = r.outcome === 'win';
    const stage = r.stage;
    const team = r.team || [];
    const el = document.createElement('div');
    el.id = 'bt-result';
    el.className = 'bt-result show step-' + r.step;

    if (r.step === 'stats') {
      const sumD = team.reduce((s, a) => s + a.dmg, 0);
      const sumH = team.reduce((s, a) => s + a.heal, 0);
      const sumT = team.reduce((s, a) => s + a.taken, 0);
      el.innerHTML =
        '<div class="bt-result-card glass br-sheet">' +
          '<div class="bt-result-badge">战斗数据</div>' +
          '<div class="bt-result-title">' + (win ? '伤害对比' : '本场结算') + '</div>' +
          '<div class="br-totals">' +
            '<span>伤害 <b>' + sumD + '</b></span>' +
            '<span>治疗 <b>' + sumH + '</b></span>' +
            '<span>承伤 <b>' + sumT + '</b></span>' +
          '</div>' +
          '<div class="br-list">' + (statRowsHtml(team) || '<div class="bt-lineup-empty">没有出战卡牌</div>') + '</div>' +
          '<button type="button" class="bt-btn br-next" data-action="battle-finale-next">返回结算</button>' +
        '</div>';
      document.body.appendChild(el);
      return;
    }

    const ranked = team.slice().sort((a, b) => cardScore(b) - cardScore(a));
    const mvp = ranked[0];
    let rewardsHtml = '';
    if (win && r.reward) {
      rewardsHtml = '<div class="bt-result-rewards">' +
        '<div class="bt-reward-row"><span><img src="assets/gamref/campaign/icon-2.webp" alt=""> 钻石</span><b>+' + r.reward.gems + '</b></div>' +
        '<div class="bt-reward-row"><span><img src="assets/gamref/campaign/icon-3.webp" alt=""> 星辉</span><b>+' + r.reward.starlight + '</b></div>' +
        ((r.extra && r.extra.tickets) ? '<div class="bt-reward-row"><span>✦ 首通奖励 星券</span><b>+' + r.extra.tickets + '</b></div>' : '') +
      '</div>';
    }
    const nextIdx = stageIndex(stage.id) + 1;
    const hasNext = win && nextIdx < STAGES.length && isStageUnlocked(STAGES[nextIdx].id);
    const nextAction = hasNext
      ? '<button class="bt-btn" data-action="battle-next-stage" data-stage="' + STAGES[nextIdx].id + '">下一关</button>'
      : win
        ? '<button class="bt-btn" data-action="battle-back-map">查看远征地图</button>'
        : '<button class="bt-btn" data-action="battle-retry">再战一场</button>';
    const burst = win && !r.showedBurst ? confettiHtml(true) : '';
    r.showedBurst = true;
    el.innerHTML = burst +
      '<div class="bt-result-card glass' + (win ? '' : ' lose') + '">' +
        '<div class="bt-result-burst"></div>' +
        '<div class="bt-result-badge">' + stage.num + ' · ' + stage.name + '</div>' +
        '<div class="bt-result-heading">' + (win ? '关卡通关' : '挑战失败') + '</div>' +
        '<div class="bt-result-sub">共 ' + r.turn + ' 回合</div>' +
        (hasNext ? '<div class="bt-result-sub">下一关 · ' + STAGES[nextIdx].name + '</div>' : '') +
        (!win ? '<div class="bt-result-sub">' + STAGE_TIPS[stage.id] + '</div>' : '') +
        (win ? '<div class="bt-result-stars">' + '★'.repeat(r.earnedStars) + '☆'.repeat(3 - r.earnedStars) + '</div>' +
          '<div class="bt-result-criteria"><span>✓ 通关</span><span>' +
          (r.hpRatio >= (stage.rating || BATTLE.rating).hpRatio ? '✓' : '○') + ' 生命达标</span><span>' +
          (r.turn <= (stage.rating || BATTLE.rating).turns ? '✓' : '○') + ' 回合达标</span></div>' : '') +
        (win && !hasNext ? '<div class="bt-result-sub">圣域已净化，所有章节通关。返回地图领取补给并挑战三星评价。</div>' : '') +
        rewardsHtml +
        (r.commissionReward ? '<div class="bt-result-sub">每日巡星奖励 · ' + r.commissionReward + '</div>' : '') +
        (mvp ? '<div class="bt-result-mvp"><img src="' + mvp.img + '" alt="">' +
          '<div><b>MVP · ' + mvp.name + '</b><small>伤害 ' + mvp.dmg + ' · 治疗 ' + mvp.heal +
          ' · 承伤 ' + mvp.taken + '</small></div></div>' : '') +
        '<div class="bt-result-actions">' +
          '<button class="bt-btn ghost" data-action="battle-back-map">返回地图</button>' +
          (r.petReady ? '<button class="bt-btn ghost" data-action="battle-gallery-reward">领取青鳞</button>' : '') +
          (!win ? '<button class="bt-btn ghost" data-action="battle-grow">培养卡牌</button>' : '') +
          nextAction +
        '</div>' +
        '<button type="button" class="link-btn bt-result-stats" data-action="battle-finale-next">战斗数据</button>' +
      '</div>';
    document.body.appendChild(el);
  }

  /* =========================================================
     ACTIONS / PUBLIC API
     ========================================================= */
  function onAction(action, el) {
    switch (action) {
      case 'battle-gallery-reward':
        go('home');
        Gallery.handle('gallery-open-pet', el);
        break;
      case 'battle-claim-chapter':
        claimChapter(el.dataset.chapter);
        break;
      case 'battle-claim-stars':
        claimStarRewards(el.dataset.chapter);
        break;
      case 'battle-grow':
        abort();
        Journey.openTraining();
        break;
      case 'battle-chapter':
        selectChapter(el.dataset.chapter);
        break;
      case 'battle-select-node':
        selectStageNode(el.dataset.stage);
        break;
      case 'battle-atlas-map':
        document.querySelector('.atlas-map')?.scrollIntoView({ block: 'start', behavior: 'auto' });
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
      case 'battle-orb':
        onOrb();
        break;
      case 'battle-finale-next':
        if (!lastResult) break;
        SFX.click();
        openFinale(lastResult.step === 'stats' ? 'mvp' : 'stats');
        break;
      case 'battle-open-lineup':
        if (!S || S.phase !== 'ready') break;
        if (S.player.team.some((a) => a.isTrial)) {
          toast('试炼小队不可调整，获得卡牌后即可自选阵容', 'info', 'lock');
          break;
        }
        lineupFilter = { rarity: 'ALL', role: 'ALL' };
        screen = 'lineup';
        SFX.click();
        render();
        break;
      case 'battle-lineup-rarity':
        if (screen !== 'lineup') break;
        lineupFilter.rarity = el.dataset.rarity || 'ALL';
        SFX.click();
        render();
        break;
      case 'battle-lineup-role':
        if (screen !== 'lineup') break;
        lineupFilter.role = el.dataset.role || 'ALL';
        SFX.click();
        render();
        break;
      case 'battle-lineup-back':
        if (screen === 'lineup') {
          screen = 'fight';
          SFX.click();
          render();
        }
        break;
      case 'battle-lineup':
        toggleLineupCard(el.dataset.card);
        break;
      case 'battle-speed':
        speedMul = speedMul === 1 ? 2 : 1;
        SFX.click();
        refreshFightUI();
        const spdBtn = document.querySelector('[data-action="battle-speed"]');
        if (spdBtn) spdBtn.innerHTML = '<svg><use href="#i-bolt"/></svg><b>' + speedMul + 'x</b><small>速度</small>';
        break;
      case 'battle-skill':
        queuePlayerSkill(el.dataset.skill);
        break;
      case 'battle-buff':
        chooseBuff(el.dataset.buff);
        break;
      case 'battle-target':
        if (S && !S.over && S.enemies.some((enemy) => enemy.uid === el.dataset.enemy && enemy.alive)) {
          S.focusUid = el.dataset.enemy;
          SFX.click();
          refreshFightUI();
        }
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
      const b = state.battle;
      b.stars = b.stars || {};
      b.cleared = b.cleared || {};
      b.claimed = b.claimed || {};
      b.starClaims = b.starClaims || {};
      b.history = b.history || [];
      STAGES.forEach((st) => {
        if (b.cleared[st.id] && !b.stars[st.id]) b.stars[st.id] = 1;
      });
      selectCampaignNext();
    }
  }

  function hasPendingReward() {
    return CHAPTERS.some((ch) => chapterComplete(ch) && !B().claimed[ch.id]) ||
      CHAPTERS.some((ch) => CHAPTER_STAR_REWARDS.some((tier) =>
        chapterStars(ch) >= tier.stars && !(B().starClaims[ch.id] || {})[tier.stars])) ||
      STAGES.some((s) => isStageUnlocked(s.id) && !B().cleared[s.id]);
  }

  return { init, render, onAction, hasPendingReward, campaignSummary, lobbyPreview, selectCampaignNext, selectStage, abort, _get: () => S, _screen: () => screen };
})();

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => { Battle.init(); });
} else {
  Battle.init();
}
