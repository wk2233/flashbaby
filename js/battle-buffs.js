const BattleBuffs = (() => {
  const selectionMs = 5000;
  const choices = Object.freeze([
    Object.freeze({ id: 'attack', name: '锋芒', effect: '全队卡牌伤害 +20%', icon: 'swords' }),
    Object.freeze({ id: 'guard', name: '坚守', effect: '获得最大生命 10% 的护盾', icon: 'shield' }),
    Object.freeze({ id: 'recover', name: '灵息', effect: '立即回复 25 点圣能', icon: 'bolt' }),
  ]);

  function roll(random = Math.random) {
    return choices[Math.floor(random() * choices.length)].id;
  }

  function remaining(deadline, now = Date.now()) {
    return Math.max(0, Math.min(selectionMs, deadline - now));
  }

  function damageMultiplier(id) {
    return id === 'attack' ? 1.2 : 1;
  }

  function apply(id, player, energyMax, grantShield) {
    if (id === 'guard') grantShield(Math.round(player.maxHp * 0.1));
    if (id === 'recover') player.energy = Math.min(energyMax, player.energy + 25);
  }

  return { selectionMs, choices, roll, remaining, damageMultiplier, apply };
})();
