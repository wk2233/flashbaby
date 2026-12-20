const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/battle-data.js'), 'utf8'), context);
const tactics = vm.runInContext('EncounterTactics', context);
const stages = vm.runInContext('STAGES', context);

function active(stageId, unit, turn, hpRatio = 1) {
  return tactics.activeFor(stages.find((stage) => stage.id === stageId), unit, turn, hpRatio);
}

test('ordinary enemy tactics trigger on the configured turns', () => {
  assert.equal(active('c1_s2', 'candle_elder', 1), null);
  assert.equal(active('c1_s2', 'candle_elder', 2).multiplier, 1.3);
  assert.equal(active('c1_s2', 'candle_elder', 5).multiplier, 1.3);
  assert.equal(active('c2_s2', 'censor_crow', 2).pierce, 0.25);
  assert.equal(active('c3_s3', 'seal_keeper', 2).shield, 0.08);
  assert.equal(active('c4_s2', 'yokai_huashu', 1).heal, 0.06);
  assert.equal(active('c4_s2', 'yokai_huashu', 2), null);
});

test('enemy shields absorb damage and expire when depleted', () => {
  const enemy = { hp: 100, shield: 8 };
  const hit = tactics.absorbDamage(enemy, 5);
  assert.equal(hit.absorbed, 5);
  assert.equal(enemy.hp, 100);
  assert.equal(enemy.shield, 3);
  tactics.absorbDamage(enemy, 10);
  assert.equal(enemy.hp, 93);
  assert.equal(enemy.shield, 0);
});

test('boss cycle and low health triggers remain available', () => {
  assert.equal(active('c4_s4', 'boss_ronghe', 1, 0.49).multiplier, 1.35);
  assert.equal(active('c4_s4', 'boss_ronghe', 2).multiplier, 1.35);
  assert.equal(active('c4_s4', 'boss_ronghe', 1), null);
});
