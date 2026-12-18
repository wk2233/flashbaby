const Journey = (() => {
  const starters = ['r_yingxue', 'yokai_kappa', 'r_mint'];
  const supply = { gems: 60, starlight: 40 };
  const milestones = [
    { id: 'firstWin', name: '第一束星光', desc: '赢下任意一场主线对决', reached: (campaign) => campaign.cleared > 0, reward: { sr: 1, starlight: 60 } },
    { id: 'grow', name: '整装待发', desc: '将任意闪光卡升至 Lv.3', reached: () => Object.values(state.owned).some((card) => card.level >= 3), reward: { starlight: 80, tickets: 1 } },
    { id: 'collect', name: '同行之约', desc: '收集 8 张不同卡牌', reached: () => ownedCount() >= 8, reward: { starlight: 120, tickets: 3 } },
    { id: 'chapterOne', name: '晨钟归来', desc: '通关晨钟圣殿全部关卡', reached: () => CHAPTERS[0].stages.every((stage) => state.battle.cleared[stage.id]), reward: { gems: 80, starlight: 60 } },
    { id: 'campaignDone', name: '星域见证者', desc: '通关全部主线关卡', reached: (campaign) => campaign.completed, reward: { gems: 160, tickets: 2 } },
  ];

  function commission() {
    const journey = state.journey;
    const date = todayStr();
    if (!CHAPTERS[0].stages.every((stage) => state.battle.cleared[stage.id])) return null;
    if (journey.commission?.date === date) return journey.commission;
    const cleared = STAGES.filter((stage) => state.battle.cleared[stage.id]);
    const [year, month, day] = date.split('-').map(Number);
    const dayNumber = Math.floor(Date.UTC(year, month - 1, day) / 86400000);
    journey.commission = { date, stageId: cleared[dayNumber % cleared.length].id, done: false };
    save();
    return journey.commission;
  }

  function commissionMarkup() {
    const daily = commission();
    if (!daily) return '';
    const stage = STAGES.find((item) => item.id === daily.stageId);
    if (!stage) return '';
    return '<section class="journey-commission"><div><b>每日巡星委托</b><p>' + stage.num + ' · ' + stage.name +
      ' · 星辉 ×60 / 星券 ×1</p></div><button class="btn btn-sm btn-ghost" data-action="journey-commission"' +
      (daily.done ? ' disabled' : '') + '>' + (daily.done ? '今日已完成' : '前往关卡') + '</button></section>';
  }

  function openCommission() {
    const daily = commission();
    if (!daily || daily.done || !Battle.selectStage(daily.stageId)) return;
    go('battle');
  }

  function onBattleWin(stageId) {
    const daily = commission();
    if (!daily || daily.done || daily.stageId !== stageId) return '';
    daily.done = true;
    return grantReward({ starlight: 60, tickets: 1 }).join(' · ');
  }

  function campaignProgress() {
    return Battle.campaignSummary();
  }

  function availableSupply() {
    return state.journey.lastSupply !== todayStr();
  }

  function hasClaimable() {
    const campaign = campaignProgress();
    return milestones.some((goal) => !state.journey.claimed[goal.id] && goal.reached(campaign));
  }

  function claimStarters() {
    if (state.journey.starterClaimed) return;
    const previousLineup = state.mainDeck.slice();
    const hadCards = ownedCount() > 0;
    starters.forEach((id) => {
      if (!state.owned[id]) addCard(id);
    });
    if (hadCards) state.mainDeck = previousLineup;
    grantReward({ starlight: 60 });
    state.journey.starterClaimed = true;
    save();
    SFX.claim();
    refreshAll();
    openModal(
      '<div class="modal-title">三位伙伴已归队</div>' +
      '<div class="modal-sub">第一关上阵 1 张卡。向后推进可逐步解锁 5 个席位。</div>' +
      '<div class="journey-starters">' + starters.map((id) => {
        const card = CARD_MAP[id];
        return '<div><img src="' + card.img + '" alt=""><b>' + card.name + '</b><span>' + CARD_ROLES[card.role].name + '</span></div>';
      }).join('') + '</div>' +
      '<div class="modal-actions"><button class="btn btn-primary" data-action="go-battle">前往星光对决</button></div>'
    );
  }

  function claimMilestone(id) {
    const goal = milestones.find((item) => item.id === id);
    if (!goal || state.journey.claimed[id] || !goal.reached(campaignProgress())) return;
    state.journey.claimed[id] = true;
    const items = grantReward(goal.reward);
    save();
    SFX.claim();
    toast(items.join(' · '), 'good', 'gift');
    refreshAll();
  }

  function claimSupply() {
    if (!availableSupply()) return;
    state.journey.lastSupply = todayStr();
    const items = grantReward(supply);
    save();
    SFX.claim();
    toast(items.join(' · '), 'good', 'gift');
    refreshAll();
  }

  function nextStep(campaign) {
    if (!state.journey.starterClaimed) {
      return { title: '集结你的第一支队伍', desc: '领取樱雪、河童、薄荷和培养星辉。', label: '领取初始伙伴', action: 'journey-starters' };
    }
    if (campaign.cleared > 0 && !state.journey.claimed.firstWin) {
      return { title: '第一束星光', desc: '领取首胜奖励，招募一位 SR 伙伴。', label: '领取首胜奖励', action: 'journey-first-win' };
    }
    if (campaign.cleared > 0 && !milestones[1].reached()) {
      return { title: '让王牌再进一步', desc: '用星辉将任意卡牌培养至 Lv.3。', label: '去培养', action: 'journey-train' };
    }
    if (campaign.cleared > 0 && isNewbieFree()) {
      return { title: '为下一战补充阵容', desc: '首次十连免费，至少获得一张 SR。', label: '前往卡池', action: 'go-gacha' };
    }
    if (campaign.completed) {
      return { title: '星轨主线已通关', desc: '收集剩余关卡星级，解锁章节奖励。', label: '查看主线地图', action: 'go-battle' };
    }
    return { title: campaign.nextName || '星光对决', desc: '推进主线可解锁新席位，赢取星辉与星券。', label: campaign.cleared ? '继续主线' : '开启第一战', action: 'journey-continue' };
  }

  function renderHome() {
    const target = document.getElementById('journey-panel');
    if (!target) return;
    const campaign = campaignProgress();
    const step = nextStep(campaign);
    target.innerHTML =
      '<section class="journey-next" aria-label="冒险进度">' +
        '<div class="journey-next-copy"><p class="journey-progress">主线 ' + campaign.cleared + '/' + campaign.total +
          ' <span aria-hidden="true">·</span> 星级 ' + campaign.stars + '/' + campaign.maxStars + '</p>' +
          '<h2>' + step.title + '</h2><p>' + step.desc + '</p></div>' +
        '<button class="journey-button" data-action="' + step.action + '">' + step.label + '<svg aria-hidden="true"><use href="#i-chevron"/></svg></button>' +
      '</section>';
  }

  function renderGoals() {
    const target = document.getElementById('journey-goals');
    if (!target) return;
    const campaign = campaignProgress();
    const ready = (state.journey.starterClaimed ? 0 : 1) + milestones.filter((goal) => !state.journey.claimed[goal.id] && goal.reached(campaign)).length;
    taskSectionStatus('goals', ready ? String(ready) : '');
    target.innerHTML = '<section class="journey-board"><h3>冒险里程碑</h3>' +
      (state.journey.starterClaimed ? '' :
        '<div class="journey-row"><div><b>集结你的第一支队伍</b><p>领取樱雪、河童、薄荷和培养星辉。</p></div>' +
        '<button class="btn btn-sm btn-primary" data-action="journey-starters">领取初始伙伴</button></div>') + milestones.map((goal) => {
      const claimed = state.journey.claimed[goal.id];
      const reached = goal.reached(campaign);
      return '<div class="journey-row"><div><b>' + goal.name + '</b><p>' + goal.desc +
        '</p><span>' + rewardText(goal.reward) + '</span></div>' +
        '<button class="btn btn-sm ' + (reached && !claimed ? 'btn-primary' : 'btn-ghost') +
          '" data-action="journey-milestone" data-goal="' + goal.id + '"' + (claimed || !reached ? ' disabled' : '') + '>' +
          (claimed ? '已领取' : (reached ? '领取' : '未达成')) + '</button></div>';
    }).join('') + '</section>';
  }

  function renderSupply() {
    const target = document.getElementById('shop-content');
    if (!target) return;
    const available = availableSupply();
    target.innerHTML =
      '<section class="journey-board"><h3>每日补给</h3>' +
        '<div class="journey-row"><div><b>星轨补给</b><p>' + rewardText(supply) + '</p></div>' +
        '<button class="btn btn-sm ' + (available ? 'btn-primary' : 'btn-ghost') +
          '" data-action="journey-supply"' + (available ? '' : ' disabled') + '>' + (available ? '领取' : '已领取') + '</button></div>' +
        '<div class="journey-row"><div><b>激励广告 · 本地演示</b><p>自愿观看 8 秒 · 奖励 1 张星券 · 每日一次</p></div>' +
        '<button class="btn btn-sm btn-ghost' +
          '" data-action="rewarded-demo"' + (RewardedDemo.available() ? '' : ' disabled') + '>' +
          (RewardedDemo.available() ? '观看演示' : '今日已领取') + '</button></div>' +
      '</section><section class="journey-board"><h3>其他途径</h3>' +
        '<div class="journey-row"><div><b>每日单抽</b><p>' + (isDailyFreePull() ? '今日可免费抽取任一卡池 1 次' : '今日免费次数已用') + '</p></div>' +
        '<button class="btn btn-sm btn-ghost" data-action="go-gacha">去卡池</button></div>' +
        '<div class="journey-row"><div><b>对决奖励</b><p>首通领补给，重打关卡可获得星辉</p></div>' +
        '<button class="btn btn-sm btn-ghost" data-action="go-battle">去对决</button></div>' +
      '</section>';
  }

  function openTraining() {
    const cardId = state.mainDeck.find((id) => state.owned[id] && CARD_MAP[id]) ||
      Object.keys(state.owned).find((id) => CARD_MAP[id]);
    if (!cardId) {
      go('task');
      return;
    }
    go('book');
    detailTab = 'grow';
    detailGrow = 'level';
    openDetail(cardId);
  }

  return { claimStarters, claimMilestone, claimSupply, availableSupply, hasClaimable, renderHome, renderGoals, renderSupply, openTraining,
    commissionMarkup, openCommission, onBattleWin };
})();
