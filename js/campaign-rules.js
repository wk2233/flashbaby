/* Chapter effects shared by the map, briefing and battle simulation. */
const CampaignRules = (() => {
  const rules = {
    ch1: { name: '晨钟回响', description: '偶数回合开始时回复 8 点圣能。', icon: '✧' },
    ch2: { name: '晦月寒潮', description: '偶数回合敌方行动结束后，寒潮造成最大生命 3% 的伤害，护盾可抵挡。', icon: '☾' },
    ch3: { name: '七印共鸣', description: '己方卡牌每次行动命中克制目标时，额外回复 4 点圣能。', icon: '◇' },
    ch4: { name: '熔脉爆发', description: '每逢第 3、6、9…回合，敌方攻击提高 15%。', icon: '♨' },
  };

  function forStage(stage) {
    return rules[stage.chapterId] || null;
  }

  function turnStart(session) {
    if (session.stage.chapterId !== 'ch1' || session.turn % 2 !== 0) return '';
    const player = session.player;
    const gained = Math.min(8, BATTLE.energyMax - player.energy);
    player.energy += gained;
    return '晨钟回响 · 圣能 +' + gained;
  }

  function afterEnemies(session) {
    if (session.stage.chapterId !== 'ch2' || session.turn % 2 !== 0) return null;
    const player = session.player;
    const damage = Math.max(1, Math.round(player.maxHp * 0.03));
    const blocked = Math.min(player.shield, damage);
    player.shield -= blocked;
    player.hp = Math.max(0, player.hp - (damage - blocked));
    return { damage, blocked, message: '晦月寒潮 · 伤害 ' + (damage - blocked) + (blocked ? '，护盾抵挡 ' + blocked : '') };
  }

  function weaknessBonus(session, hitWeakness) {
    if (session.stage.chapterId !== 'ch3' || !hitWeakness) return 0;
    const gained = Math.min(4, BATTLE.energyMax - session.player.energy);
    session.player.energy += gained;
    return gained;
  }

  function enemyMultiplier(session) {
    return session.stage.chapterId === 'ch4' && session.turn % 3 === 0 ? 1.15 : 1;
  }

  return { forStage, turnStart, afterEnemies, weaknessBonus, enemyMultiplier };
})();
