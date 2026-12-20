const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const context = vm.createContext({});
for (const file of ['js/battle-data.js', 'js/campaign-rules.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
}
const rules = vm.runInContext('CampaignRules', context);
const stages = vm.runInContext('STAGES', context);

function session(chapterId, turn = 1) {
  return { stage: { chapterId }, turn, player: { hp: 500, maxHp: 500, shield: 0, energy: 50 } };
}

test('all sixteen stages have chapter rules', () => {
  assert.equal(stages.length, 16);
  assert.equal(new Set(Array.from(stages, (stage) => stage.id)).size, 16);
  for (const stage of stages) assert.ok(rules.forStage(stage), stage.id);
});

test('dawn restores energy on even turns without exceeding the cap', () => {
  const s = session('ch1');
  assert.equal(rules.turnStart(s), '');
  s.turn = 2;
  s.player.energy = 97;
  assert.match(rules.turnStart(s), /\+3/);
  assert.equal(s.player.energy, 100);
});

test('moon tide is absorbed by shields before health', () => {
  const s = session('ch2', 2);
  s.player.shield = 8;
  assert.equal(rules.afterEnemies(s).blocked, 8);
  assert.equal(s.player.shield, 0);
  assert.equal(s.player.hp, 493);
  s.turn = 3;
  assert.equal(rules.afterEnemies(s), null);
});

test('weakness resonance only rewards successful hits', () => {
  const s = session('ch3');
  assert.equal(rules.weaknessBonus(s, false), 0);
  assert.equal(rules.weaknessBonus(s, true), 4);
  s.player.energy = 99;
  assert.equal(rules.weaknessBonus(s, true), 1);
  assert.equal(s.player.energy, 100);
});

test('magma strengthens enemies every third turn', () => {
  assert.equal(rules.enemyMultiplier(session('ch4', 2)), 1);
  assert.equal(rules.enemyMultiplier(session('ch4', 3)), 1.15);
  assert.equal(rules.enemyMultiplier(session('ch4', 6)), 1.15);
  assert.equal(rules.enemyMultiplier(session('ch2', 3)), 1);
});
