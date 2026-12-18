const Gallery = (() => {
  const hero = 'beauty_feitian';
  const pet = 'pet_qinglin';
  let dialog;
  let opener;
  let view = null;

  function defaultState() {
    return { featured: { girl: hero, pet }, visited: false };
  }

  function migrate(value) {
    const result = defaultState();
    if (!value || typeof value !== 'object') return result;
    result.visited = value.visited === true;
    for (const type of ['girl', 'pet']) {
      const id = value.featured && value.featured[type];
      if (CARD_MAP[id] && CARD_MAP[id].type === type) result.featured[type] = id;
    }
    return result;
  }

  function owns(id) { return !!state.owned[id]; }

  function featured(type) {
    const id = state.gallery.featured[type];
    if (owns(id)) return id;
    return type === 'girl' ? hero : pet;
  }

  function renderHome() {
    const target = document.getElementById('gallery-home');
    if (!target) return;
    const summary = Battle.campaignSummary();
    const preview = Battle.lobbyPreview();
    const primaryLabel = summary.completed ? (summary.stars < summary.maxStars ? '挑战满星' : '查看远征') :
      (summary.cleared ? '继续远征' : '开始远征');
    const icon = (id, cls = '') => '<svg aria-hidden="true"' + (cls ? ' class="' + cls + '"' : '') +
      '><use href="#i-' + id + '"/></svg>';
    const supplyReady = Journey.availableSupply();
    const signReady = signinState().can;
    const completed = DAILY_TASKS.filter((task) => (state.daily.tasks[task.id] || 0) >= (task.target || 1));
    const claimable = completed.filter((task) => !state.daily.claimed[task.id]).length;
    const dailyItems = [
      { icon: 'gift', title: '每日补给', detail: '钻石 ×60 · 星辉 ×40', status: supplyReady ? '可领取' : '已领取', action: supplyReady ? 'journey-supply' : 'go-shop' },
      { icon: 'check', title: '每日签到', detail: '累计签到领取奖励', status: signReady ? '可签到' : '已签到', action: 'go-task-section', section: 'signin' },
      { icon: 'task', title: '每日任务', detail: '完成任务获取活跃奖励', status: claimable ? claimable + ' 项可领' : completed.length + ' / ' + DAILY_TASKS.length, action: 'go-task-section', section: 'daily' }
    ];
    const dailyHtml = dailyItems.map((item) =>
      '<button type="button" class="lobby-daily" data-action="' + item.action + '"' +
      (item.section ? ' data-section="' + item.section + '"' : '') + '>' +
      '<span class="lobby-daily-icon">' + icon(item.icon) + '</span>' +
      '<span class="lobby-daily-copy"><b>' + item.title + '</b><small>' + item.detail + '</small></span>' +
      '<span class="lobby-daily-state">' + item.status + '</span>' + icon('chevron', 'lobby-chevron') + '</button>'
    ).join('');
    const teamHtml = preview.team.map((member) =>
      '<span class="lobby-team-member"><span class="lobby-avatar-wrap"><img class="lobby-avatar" src="' + member.card.img + '" alt="">' +
      '<i class="lobby-avatar-role" style="color:' + CARD_ROLES[member.card.role].color + '">' + CARD_ROLES[member.card.role].short + '</i></span>' +
      '<span>' + member.card.name + '</span></span>'
    ).join('');
    const shortcut = (name, symbol, action, id = '') =>
      '<button type="button" class="lobby-shortcut" data-action="' + action + '"' +
      (id ? ' data-card="' + id + '"' : '') + '>' + icon(symbol) + '<span>' + name + '</span></button>';
    const girl = featured('girl'), companion = featured('pet');
    target.innerHTML = '<section class="lobby-portrait" aria-label="游戏主界面">' +
      '<div class="lobby-art"><div class="lobby-art-content">' +
      '<div class="lobby-location">星域远征' + (summary.completed ? '' : ' · ' + preview.stage.num) + '</div>' +
      '<h2 class="lobby-campaign">' + (summary.completed ? '远征已完成' : summary.nextName) + '</h2>' +
      '<div class="lobby-campaign-meta">已通关 ' + summary.cleared + ' / ' + summary.total +
      ' · 星级 ' + summary.stars + ' / ' + summary.maxStars + '</div>' +
      '<button type="button" class="lobby-primary" data-action="journey-continue">' + primaryLabel + icon('chevron') + '</button>' +
      '</div></div>' +
      '<section class="lobby-team"><div class="lobby-section-head"><h3>出战阵容 <small>本关 ' + preview.slots + ' 位</small></h3>' +
      '<button type="button" class="lobby-text-action" data-action="' +
      (preview.trial && !state.journey.starterClaimed ? 'journey-starters' : 'go-book') + '">' +
      (preview.trial && !state.journey.starterClaimed ? '领取伙伴' : '管理卡集') + '</button></div>' +
      '<div class="lobby-team-list">' + teamHtml +
      (preview.trial ? '<small class="lobby-team-note">试炼助战<br>获取伙伴后可调整阵容</small>' :
        preview.team.length < preview.slots ? '<small class="lobby-team-note">尚有 ' + (preview.slots - preview.team.length) + ' 个空位</small>' : '') +
      '</div></section>' +
      '<section class="lobby-dailies"><div class="lobby-section-head"><h3>今日事项</h3><small>每日刷新</small></div>' +
      '<div class="lobby-daily-list">' + dailyHtml + '</div></section>' +
      '<button type="button" class="lobby-event" data-action="gallery-pair">' +
      '<span class="lobby-event-art" aria-hidden="true"><img src="' + CARD_MAP[hero].img + '" alt=""></span>' +
      '<span class="lobby-event-copy"><small>纪念展厅</small><b>敦煌拾光</b><em>飞天与青鳞 · 已收集 ' +
      (Number(owns(hero)) + Number(owns(pet))) + ' / 2</em></span>' + icon('chevron', 'lobby-chevron') + '</button>' +
      '<section class="lobby-shortcuts"><div class="lobby-section-head"><h3>快捷入口</h3></div>' +
      '<div class="lobby-shortcut-list">' + shortcut('卡池', 'spark', 'go-gacha') +
      shortcut('角色鉴赏', 'heart', owns(girl) ? 'gallery-view' : 'gallery-open-hero', owns(girl) ? girl : '') +
      shortcut('灵宠鉴赏', 'star4', owns(companion) ? 'gallery-view' : 'gallery-pair', owns(companion) ? companion : '') +
      '</div></section></section>';
  }
  function renderBook() {
    const target = document.getElementById('gallery-book');
    if (!target) return;
    target.innerHTML = '<button type="button" class="gallery-book-link" data-action="gallery-pair">敦煌拾光 · 专属同框 ' +
      (owns(hero) && owns(pet) ? '已解锁' : '待集齐') + '</button>';
  }

  function close() {
    if (dialog && dialog.open) dialog.close();
    view = null;
    if (opener && opener.isConnected) opener.focus();
    opener = null;
  }

  function ensureDialog() {
    if (dialog) return dialog;
    dialog = document.createElement('dialog');
    dialog.className = 'gallery-view';
    dialog.setAttribute('aria-label', '宝贝鉴赏');
    dialog.addEventListener('close', () => {
      if (dialog.open) return;
      view = null;
      if (opener && opener.isConnected) opener.focus();
      opener = null;
    });
    dialog.addEventListener('click', (event) => {
      const button = event.target.closest('[data-action]');
      if (!button) return;
      event.stopPropagation();
      handle(button.dataset.action, button);
    });
    document.body.appendChild(dialog);
    return dialog;
  }

  function open(nextView) {
    const el = ensureDialog();
    if (!el.open) opener = document.activeElement;
    view = nextView;
    paint();
    if (!el.open) {
      el.showModal();
      const focus = el.querySelector('.gallery-primary') || el.querySelector('[data-action="gallery-close"]');
      if (focus) focus.focus();
    }
  }

  function fullCard(id, back = false) {
    const card = CARD_MAP[id];
    const locked = back || (view.kind === 'pair' && !owns(id));
    return '<div class="gallery-view-card' + (locked ? ' gallery-view-card--locked' : '') + '">' +
      (locked ? '<div class="gallery-back" aria-label="未翻开的卡背">✦</div>' :
        '<img src="' + card.img + '" alt="' + card.name + '"><div class="gallery-view-copy"><b>' + card.name + '</b><span>' + card.title + '</span>' +
        (view.kind === 'pair' ? '' : '<blockquote>' + (card.quote || '「愿这一刻的光，永远留在你的图鉴里。」') + '</blockquote>') + '</div>') +
      '</div>';
  }

  function petAction() {
    if (!owns(hero)) return '<button class="gallery-primary" data-action="gallery-open-hero">先领取飞天</button>';
    if (state.gallery.visited) return '<button class="gallery-primary" data-action="gallery-open-pet">领取青鳞</button>';
    return '<button class="gallery-primary" data-action="gallery-visit">带飞天寻访</button>';
  }

  function paint() {
    if (!dialog || !view) return;
    const paired = view.kind === 'pair';
    const reveal = view.kind === 'reveal';
    const back = reveal && !view.flipped;
    const card = CARD_MAP[view.id];
    dialog.className = 'gallery-view' + (paired ? ' gallery-view--paired' : '') +
      (reveal && view.id === pet ? ' gallery-view--pet' : '') +
      (reveal && !back ? ' gallery-view--revealed' : '');
    let title = paired ? '敦煌拾光 · 专属同框' : back ? '纪念闪卡' : card.name;
    let actions;
    let story = '';
    if (back) {
      actions = '<button class="gallery-primary" data-action="gallery-flip">翻开纪念卡</button>';
    } else if (paired) {
      const count = Number(owns(hero)) + Number(owns(pet));
      if (count === 2) {
        story = '<div class="gallery-pair-story"><h3>归途同辉</h3><p>飞天收起散落在沙海的金色飘带，青鳞便循着最后一线晚霞游来。</p><p>她将它托在掌心，旅途的每一道光，都有了归处。</p></div>';
      }
      actions = '<p>已收集 ' + count + '/2</p>' + (count === 2
        ? '<button class="gallery-primary" data-action="gallery-feature-pair">设为首页展示</button>'
        : owns(hero) ? petAction() : '<button class="gallery-primary" data-action="gallery-open-hero">开启飞天纪念卡</button>');
    } else if (reveal) {
      const canVisit = view.id === hero && !state.gallery.visited && !owns(pet);
      actions = '<p>已收入卡集 · ' + card.title + '</p><button class="gallery-primary" data-action="' +
        (canVisit ? 'gallery-visit' : 'gallery-close') + '">' + (canVisit ? '带飞天寻访' : '完成') + '</button>';
    } else {
      actions = '<p>' + (owns(view.id) ? '已收藏 · ' : '尚未收藏 · ') + card.title + '</p>';
      if (owns(view.id) && (card.type === 'girl' || card.type === 'pet')) {
        actions += '<button class="gallery-primary" data-action="gallery-feature" data-card="' + view.id + '">设为首页</button>';
      } else if (view.id === pet) {
        actions = '<p>带飞天完成第一关寻访，即可领取青鳞。</p>' + petAction();
      } else if (view.id === hero) {
        actions += '<button class="gallery-primary" data-action="gallery-open-hero">开启纪念闪卡</button>';
      } else if (!owns(view.id)) {
        actions += '<button class="gallery-primary" data-action="gallery-source" data-card="' + view.id + '">查看获取途径</button>';
      }
    }
    dialog.innerHTML = '<div class="gallery-view-top"><span>' + title + '</span>' +
      '<button type="button" class="gallery-secondary" data-action="gallery-close" aria-label="关闭鉴赏">关闭</button></div>' +
      '<div class="gallery-view-stage">' + (paired ? fullCard(hero) + fullCard(pet) : fullCard(view.id, back)) + '</div>' + story +
      '<div class="gallery-view-actions">' + actions + '</div>';
    if (dialog.open) {
      const focus = dialog.querySelector('.gallery-primary') || dialog.querySelector('[data-action="gallery-close"]');
      if (focus) focus.focus();
    }
  }

  function persist() {
    save();
    refreshAll();
  }

  function onBattleWin(team) {
    if (state.gallery.visited || !owns(hero) || !team.some((ally) => ally.card?.id === hero)) return false;
    state.gallery.visited = true;
    return !owns(pet);
  }

  function handle(action, el) {
    switch (action) {
      case 'gallery-close': close(); break;
      case 'gallery-view': {
        const card = CARD_MAP[el.dataset.card];
        if (card && ['girl', 'pet'].includes(card.type)) open({ kind: 'view', id: card.id });
        break;
      }
      case 'gallery-pair': open({ kind: 'pair', id: hero }); break;
      case 'gallery-source':
        go('gacha');
        break;
      case 'gallery-feature-pair':
        if (!owns(hero) || !owns(pet)) break;
        state.gallery.featured = { girl: hero, pet };
        persist();
        close();
        break;
      case 'gallery-open-hero':
        if (!owns(hero)) open({ kind: 'reveal', id: hero, flipped: false });
        break;
      case 'gallery-open-pet':
        if (owns(hero) && state.gallery.visited && !owns(pet)) open({ kind: 'reveal', id: pet, flipped: false });
        break;
      case 'gallery-flip':
        if (!view || view.kind !== 'reveal' || view.flipped) break;
        if (!owns(view.id)) addCard(view.id);
        view.flipped = true;
        persist();
        SFX.collectionReveal(CARD_MAP[view.id].type);
        paint();
        break;
      case 'gallery-feature': {
        const id = el.dataset.card;
        const card = CARD_MAP[id];
        if (!card || !owns(id) || !['girl', 'pet'].includes(card.type)) break;
        state.gallery.featured[card.type] = id;
        persist();
        close();
        break;
      }
      case 'gallery-visit':
        if (!owns(hero) || state.gallery.visited) break;
        state.mainDeck = [hero, ...state.mainDeck.filter((id) => id !== hero)].slice(0, BATTLE.maxTeamSize);
        persist();
        close();
        go('battle');
        Battle.onAction('battle-stage', { dataset: { stage: 'c1_s1' } });
        break;
    }
  }

  return { defaultState, migrate, renderHome, renderBook, handle, onBattleWin, close };
})();
