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

  function cardMarkup(id, type) {
    const card = CARD_MAP[id];
    const label = type === 'girl' ? (id === hero ? '本期主角' : '我的展示') : '灵宠展位';
    return '<button type="button" class="gallery-card gallery-card--' + (type === 'girl' ? 'hero' : 'pet') +
      '" data-action="gallery-view" data-card="' + id + '">' +
      '<img src="' + card.img + '" alt="' + card.name + '">' +
      '<span class="gallery-card-badge">' + label + '</span>' +
      '<span class="gallery-card-copy"><b>' + card.name + '</b><small>' + card.title + '</small></span></button>';
  }

  function renderHome() {
    const target = document.getElementById('gallery-home');
    if (!target) return;
    const paired = owns(hero) && owns(pet);
    let action = 'gallery-open-hero';
    let label = '开启纪念闪卡';
    let hint = '免费获得飞天，翻开她的纪念卡。';
    if (owns(hero)) {
      action = paired ? 'gallery-pair' : state.gallery.visited ? 'gallery-open-pet' : 'gallery-visit';
      label = paired ? '鉴赏专属同框' : state.gallery.visited ? '领取青鳞' : '带飞天寻访';
      hint = paired ? '飞天与青鳞的专属同框已解锁。' : state.gallery.visited ? '寻访完成，领取灵宠青鳞。' : '让飞天出战第一关，寻找灵宠青鳞。';
    }
    const featuredGirl = featured('girl');
    const featuredPet = featured('pet');
    const themed = featuredGirl === hero && featuredPet === pet;
    target.innerHTML = '<section class="gallery-exhibit">' +
      '<div class="gallery-heading"><span>' + (themed ? '闪光宝贝 · 收藏展' : '当前主题 · 敦煌拾光') +
      '</span><h2>' + (themed ? '敦煌拾光' : '我的展厅') + '</h2></div>' +
      '<div class="gallery-stage">' + cardMarkup(featuredGirl, 'girl') + cardMarkup(featuredPet, 'pet') + '</div>' +
      '<div class="gallery-guide"><p>' + hint + '</p><button type="button" class="gallery-primary" data-action="' + action + '">' + label + '</button>' +
      (paired ? '' : '<button type="button" class="gallery-secondary" data-action="gallery-pair">查看同框条件</button>') +
      '</div></section>';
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
        ? '<button class="gallery-primary" data-action="gallery-feature-pair">设为首页双展位</button>'
        : owns(hero) ? petAction() : '<button class="gallery-primary" data-action="gallery-open-hero">开启飞天纪念卡</button>');
    } else if (reveal) {
      actions = '<p>已收入卡集 · ' + card.title + '</p><button class="gallery-primary" data-action="gallery-close">完成</button>';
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
