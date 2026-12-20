const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function createCampaign() {
  const context = vm.createContext({
    document: { readyState: 'loading', addEventListener() {} },
    state: { battle: { cleared: {}, stars: {}, claimed: {}, starClaims: {}, history: [] } },
    grantReward: (reward) => [JSON.stringify(reward)],
    save() {},
    refreshAll() {},
    toast() {},
  });
  for (const file of ['js/battle-data.js', 'js/battle-buffs.js', 'js/battle.js']) {
    const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
    vm.runInContext(source, context, { filename: file });
  }
  return context;
}

test('each stage has a tactical hint and each chapter has attainable reward tiers', () => {
  const context = createCampaign();
  const stages = vm.runInContext('STAGES', context);
  const tips = vm.runInContext('STAGE_TIPS', context);
  const tiers = vm.runInContext('CHAPTER_STAR_REWARDS', context);
  assert.equal(stages.length, 16);
  for (const stage of stages) assert.ok(tips[stage.id], stage.id);
  assert.deepEqual(Array.from(tiers, (tier) => tier.stars), [6, 9, 12]);
  assert.equal(stages.find((stage) => stage.id === 'c1_s4').rating.turns, 3);
});

test('chapter star rewards can be claimed once using historical stars', () => {
  const context = createCampaign();
  const rewards = [];
  context.grantReward = (reward) => { rewards.push(reward); return ['reward']; };
  for (let i = 1; i <= 4; i++) {
    context.state.battle.cleared['c1_s' + i] = true;
    context.state.battle.stars['c1_s' + i] = 3;
  }
  const battle = vm.runInContext('Battle', context);
  battle.init();
  battle.onAction('battle-claim-stars', { dataset: { chapter: 'ch1' } });
  assert.equal(rewards.length, 3);
  battle.onAction('battle-claim-stars', { dataset: { chapter: 'ch1' } });
  assert.equal(rewards.length, 3);
  assert.equal(battle.selectStage('c2_s1'), true);
  assert.equal(battle.selectStage('c2_s2'), false);
});

test('lobby preview follows the next stage and uses the battle team rules', () => {
  const context = createCampaign();
  context.CARD_MAP = {
    n_xiaoman: { id: 'n_xiaoman' },
    r_boy_qiyue: { id: 'r_boy_qiyue' },
    r_yingxue: { id: 'r_yingxue' }
  };
  context.cardPower = () => 1;
  context.state.owned = {};
  context.state.mainDeck = [];
  const battle = vm.runInContext('Battle', context);
  let preview = battle.lobbyPreview();
  assert.equal(preview.stage.id, 'c1_s1');
  assert.equal(preview.slots, 1);
  assert.equal(preview.trial, true);
  context.state.battle.cleared.c1_s1 = true;
  context.state.battle.stars.c1_s1 = 2;
  context.state.owned = { r_yingxue: { star: 2, level: 3 }, n_xiaoman: { star: 1, level: 1 } };
  context.state.mainDeck = ['r_yingxue'];
  preview = battle.lobbyPreview();
  assert.equal(preview.stage.id, 'c1_s2');
  assert.equal(preview.slots, 2);
  assert.equal(preview.trial, false);
  assert.deepEqual(Array.from(preview.team, (member) => member.card.id), ['r_yingxue', 'n_xiaoman']);
});
