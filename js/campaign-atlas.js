/* Chapter atlas and stage briefing. Data and actions come from Battle. */
const CampaignAtlas = (() => {
  const points = [{ x: 12, y: 48 }, { x: 37, y: 28 }, { x: 63, y: 48 }, { x: 87, y: 28 }];
  const icon = (name) => '<img class="atlas-icon" src="assets/gamref/campaign/' + name + '.webp" alt="">';
  const progress = (value, max) => '<span class="atlas-meter" role="img" aria-label="' + value + ' / ' + max +
    '"><i style="--fill:' + (max ? value / max * 100 : 0) + '%"></i></span>';

  function render(root, ctx) {
    const { chapters, chapter, stage, save, summary, unlockedStage, unlockedChapter,
      stars, complete, capacity, team, repeatReward, chapterStars, starClaims } = ctx;
    const cleared = !!save.cleared[stage.id];
    const open = unlockedStage(stage.id);
    const rating = stage.rating || BATTLE.rating;
    const field = CampaignRules.forStage(stage);
    const reward = cleared ? repeatReward(stage) : stage.reward;
    const chapterClears = chapter.stages.filter((s) => save.cleared[s.id]).length;
    const tabs = chapters.map((ch, index) => {
      const count = ch.stages.filter((s) => save.cleared[s.id]).length;
      const locked = !unlockedChapter(index);
      return '<button type="button" class="atlas-tab' + (ch === chapter ? ' is-active' : '') +
        (locked ? ' is-locked' : '') + '" data-action="battle-chapter" data-chapter="' + ch.id +
        '" aria-pressed="' + (ch === chapter) + '"><span class="atlas-tab-num">' + ch.roman +
        '</span><b>' + ch.name + '</b><small>' + (locked ? '可预览' : count + '/' + ch.stages.length) + '</small></button>';
    }).join('');
    const lines = chapter.stages.slice(0, -1).map((s, i) => {
      const a = points[i], b = points[i + 1];
      return '<path class="atlas-route ' + (save.cleared[s.id] ? 'is-done' :
        unlockedStage(chapter.stages[i + 1].id) ? 'is-open' : 'is-locked') +
        '" d="M ' + a.x * 10 + ' ' + a.y * 4 + ' L ' + b.x * 10 + ' ' + b.y * 4 + '"/>';
    }).join('');
    const nodes = chapter.stages.map((s, i) => {
      const p = points[i], isOpen = unlockedStage(s.id), done = !!save.cleared[s.id];
      const unit = ENEMY_UNITS[(s.enemies.find((e) => ENEMY_UNITS[e.unit].isBoss) || s.enemies[0]).unit];
      return '<button type="button" class="atlas-node' + (stage === s ? ' is-selected' : '') +
        (isOpen ? '' : ' is-locked') + (done ? ' is-done' : '') + (s.isBossStage ? ' is-boss' : '') +
        '" style="--x:' + p.x + '%;--y:' + p.y + '%" data-action="battle-select-node" data-stage="' +
        s.id + '" aria-pressed="' + (stage === s) + '"><span class="atlas-node-art"><img src="' +
        unit.img + '" alt=""><i>' + (done ? '✓' : isOpen ? '✦' : '锁') +
        '</i></span><span class="atlas-node-label"><small>' + s.num + (s.isBossStage ? ' · 首领' : '') +
        '</small><b>' + s.name + '</b><em>' + (done ? '★'.repeat(stars(s.id)) + '☆'.repeat(3 - stars(s.id)) :
        isOpen ? '可挑战' : '未解锁') + '</em></span></button>';
    }).join('');
    const foes = stage.enemies.map((e) => {
      const u = ENEMY_UNITS[e.unit];
      return '<li>' + u.name + ' · ' + ELEMENTS[u.el].name + ' · 攻击 ' + e.atk + '</li>';
    }).join('');
    const minis = team(capacity(stage)).map((a) =>
      '<img src="' + a.card.img + '" alt="' + a.card.name + '">').join('');
    const canClaimStars = CHAPTER_STAR_REWARDS.some((tier) => chapterStars >= tier.stars && !starClaims[tier.stars]);
    const supply = '<div class="atlas-supply">' +
      '<button type="button" class="atlas-stars-open">★ ' + chapterStars + '/12 星级宝箱' +
      (canClaimStars ? ' · 可领取' : '') + '</button>' +
      (complete(chapter) ? (save.claimed[chapter.id] ? '<span>章节补给已领取</span>' :
        '<button type="button" data-action="battle-claim-chapter" data-chapter="' + chapter.id + '">领取章节补给</button>') : '') + '</div>';
    root.innerHTML =
      '<div class="campaign-atlas" data-chapter="' + chapter.id + '" data-stage-index="' + (chapter.stages.indexOf(stage) + 1) +
      '" style="--chapter-color:' + chapter.color + '">' +
      '<header class="atlas-header"><div class="atlas-heading"><span>星域远征</span><h2>' + chapter.name +
      '</h2></div><div class="atlas-overall"><div><b>' + summary.cleared + ' / ' + summary.total +
      ' 关</b><small>全星域 · ' + summary.stars + ' / ' + summary.maxStars + ' 星</small>' +
      progress(summary.stars, summary.maxStars) + '</div></div></header>' +
      '<nav class="atlas-chapters" aria-label="选择章节">' + tabs + '</nav>' +
      '<section class="atlas-map" aria-label="章节星图"><div class="atlas-map-heading"><b>章节星图</b>' +
      '<span>' + chapterClears + ' / ' + chapter.stages.length + ' 已通关</span></div>' +
      '<div class="atlas-map-area"><svg viewBox="0 0 1000 400" preserveAspectRatio="none" aria-hidden="true">' +
      lines + '</svg>' + nodes + '</div>' + supply + '</section>' +
      '<section class="atlas-brief"><div class="atlas-brief-title"><div><small>关卡 ' + stage.num +
      (stage.isBossStage ? ' · 首领' : '') + '</small><h3>' + stage.name + '</h3></div>' +
      '<button type="button" class="atlas-details-open">详情</button></div>' +
      '<div class="atlas-rule"><b>场地</b><span>' + (field ? field.name : '普通场地') + '</span></div>' +
      '<div class="atlas-reward"><b>' + (cleared ? '复刷奖励' : '首通奖励') + '</b><span>钻石 +' + reward.gems +
      ' · 星辉 +' + reward.starlight + (!cleared && stage.firstBonus?.tickets ? ' · 星券 +' + stage.firstBonus.tickets : '') +
      '</span></div></section>' +
      '<footer class="atlas-actions"><button type="button" class="atlas-challenge" data-action="battle-stage" data-stage="' +
      stage.id + '"' + (open ? '' : ' disabled') + '>' + (open ? cleared ? '再次挑战' : '开始挑战' : '尚未解锁') +
      '</button></footer>' +
      '<dialog class="atlas-dialog" aria-label="关卡详情"><div class="atlas-dialog-head"><h3>' + stage.name +
      ' · 关卡详情</h3><form method="dialog"><button type="submit" aria-label="关闭详情">关闭</button></form></div>' +
      '<p>' + stage.lore + '</p><h4>战术建议</h4><p>' + STAGE_TIPS[stage.id] + '</p><h4>场地规则</h4><p>' + (field ? field.name + ' · ' + field.description : '普通场地') +
      '</p>' + (stage.tactic ? '<h4>首领机制</h4><p>' + stage.tactic.hint + '</p>' : '') +
      (stage.encounterTactics || []).map((tactic) => '<h4>敌方机制 · ' + tactic.name + '</h4><p>' + tactic.hint + '</p>').join('') +
      '<h4>敌方情报</h4><ul>' + foes + '</ul><h4>我方上限 ' + capacity(stage) +
      '</h4><div class="atlas-team">' + minis + '</div><h4>星级条件</h4><p>★ 胜利 · ★ 生命 ≥ ' +
      Math.round(rating.hpRatio * 100) + '% · ★ ' + rating.turns + ' 回合内</p></dialog>' +
      '<dialog class="atlas-dialog atlas-stars-dialog" aria-label="章节星级宝箱"><div class="atlas-dialog-head"><h3>章节星级宝箱</h3>' +
      '<form method="dialog"><button type="submit">关闭</button></form></div><p>当前 ' + chapterStars + '/12 星</p>' +
      CHAPTER_STAR_REWARDS.map((tier) => '<p>★ ' + tier.stars + ' · 星辉 ×' + tier.reward.starlight +
        ' · 星券 ×' + tier.reward.tickets + (starClaims[tier.stars] ? ' · 已领取' :
          chapterStars >= tier.stars ? ' · 可领取' : ' · 未达成') + '</p>').join('') +
      '<button type="button" data-action="battle-claim-stars" data-chapter="' + chapter.id + '"' +
      (canClaimStars ? '' : ' disabled') + '>领取已达成奖励</button></dialog></div>';
    const dialog = root.querySelector('.atlas-dialog');
    root.querySelector('.atlas-details-open').addEventListener('click', () => dialog.showModal());
    dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
    const starsDialog = root.querySelector('.atlas-stars-dialog');
    root.querySelector('.atlas-stars-open').addEventListener('click', () => starsDialog.showModal());
    starsDialog.addEventListener('click', (event) => { if (event.target === starsDialog) starsDialog.close(); });
  }

  return { render };
})();
