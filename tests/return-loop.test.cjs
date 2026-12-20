const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('js/journey.js', 'utf8');

function createJourney() {
  const context = vm.createContext({
    CHAPTERS: [{ stages: [{ id: 'a' }, { id: 'b' }] }],
    STAGES: [{ id: 'a', num: '1-1', name: '甲' }, { id: 'b', num: '1-2', name: '乙' }, { id: 'c' }],
    state: { journey: { claimed: {} }, battle: { cleared: { a: true } } },
    todayStr: () => context.date,
    date: '2026-12-18',
    save: () => {},
    grantReward: () => ['星辉 +60', '星券 +1'],
    Battle: { selectStage: (id) => { context.selected = id; return true; } },
    go: (page) => { context.page = page; },
  });
  vm.runInContext(source + '\nthis.journey = Journey;', context);
  return context;
}

test('commission unlocks after the first chapter and pays once', () => {
  const ctx = createJourney();
  assert.equal(ctx.journey.commissionMarkup(), '');
  ctx.state.battle.cleared.b = true;
  ctx.journey.commissionMarkup();
  const target = ctx.state.journey.commission.stageId;
  assert.ok(['a', 'b'].includes(target));
  assert.equal(ctx.journey.onBattleWin('c'), '');
  assert.equal(ctx.journey.onBattleWin(target), '星辉 +60 · 星券 +1');
  assert.equal(ctx.journey.onBattleWin(target), '');
});

test('target survives new clears and refreshes on a new date', () => {
  const ctx = createJourney();
  ctx.state.battle.cleared.b = true;
  ctx.journey.commissionMarkup();
  const target = ctx.state.journey.commission.stageId;
  ctx.state.battle.cleared.c = true;
  ctx.journey.openCommission();
  assert.equal(ctx.selected, target);
  assert.equal(ctx.page, 'battle');
  ctx.journey.onBattleWin(target);
  ctx.date = '2026-12-19';
  ctx.journey.commissionMarkup();
  assert.equal(ctx.state.journey.commission.date, ctx.date);
  assert.equal(ctx.state.journey.commission.done, false);
});
