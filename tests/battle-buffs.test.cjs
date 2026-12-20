const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/battle-buffs.js'), 'utf8'), context);
const buffs = vm.runInContext('BattleBuffs', context);

test('random recommendation covers all three choices', () => {
  assert.equal(buffs.roll(() => 0), 'attack');
  assert.equal(buffs.roll(() => 0.5), 'guard');
  assert.equal(buffs.roll(() => 0.999), 'recover');
});

test('selection lasts five real-time seconds and clamps at zero', () => {
  assert.equal(buffs.selectionMs, 5000);
  assert.equal(buffs.remaining(6000, 1000), 5000);
  assert.equal(buffs.remaining(6000, 4500), 1500);
  assert.equal(buffs.remaining(6000, 7000), 0);
});

test('buffs apply their stated effects and respect the energy cap', () => {
  const player = { maxHp: 154, energy: 90 };
  let shield = 0;
  const grant = (amount) => { shield += amount; };
  buffs.apply('guard', player, 100, grant);
  buffs.apply('recover', player, 100, grant);
  assert.equal(shield, 15);
  assert.equal(player.energy, 100);
  assert.equal(buffs.damageMultiplier('attack'), 1.2);
  assert.equal(buffs.damageMultiplier('guard'), 1);
});
