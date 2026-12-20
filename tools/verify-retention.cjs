/* Browser regression for the first session and daily return loop. */
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const baseURL = process.env.BASE_URL || 'http://localhost:8000/';

async function winBattle(page) {
  if (await page.locator('[data-action="battle-skip-dialogue"]').isVisible()) {
    await page.locator('[data-action="battle-skip-dialogue"]').click();
  }
  const speed = page.locator('[data-action="battle-speed"]');
  const before = await speed.innerText();
  await speed.click();
  assert.notEqual(await speed.innerText(), before);
  await page.locator('[data-action="battle-orb"]').click();
  await page.locator('[data-action="battle-buff"]').first().click();
  await page.locator('.bt-result').waitFor({ timeout: 45000 });
  assert.match(await page.locator('.bt-result-heading').innerText(), /关卡通关/);
  for (const button of await page.locator('.bt-result-actions button').all()) {
    const rect = await button.boundingBox();
    assert.ok(rect && rect.x >= 0 && rect.x + rect.width <= 320 && rect.y + rect.height <= 568);
  }
}

async function main() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-proxy-server'],
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}),
  });
  try {
    const page = await browser.newPage({ viewport: { width: 320, height: 568 }, reducedMotion: 'reduce' });
    const errors = [];
    const failedRequests = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => { if (response.status() >= 400) failedRequests.push(response.url()); });
    await page.goto(baseURL);
    await page.locator('#boot-loader').waitFor({ state: 'detached' });
    assert.equal(await page.locator('.museum-hero .primary').innerText(), '开始寻光奇遇');
    await page.locator('.explore-home-secondary [data-action="gallery-open-hero"]').click();
    await page.locator('[data-action="gallery-flip"]').click();
    assert.ok(await page.evaluate(() => state.owned.beauty_feitian));
    await page.locator('dialog[open] [data-action="gallery-visit"]').click();
    await winBattle(page);
    assert.ok(await page.evaluate(() => state.battle.cleared.c1_s1 && state.gallery.visited));
    assert.equal(await page.locator('[data-action="battle-next-stage"]').count(), 1);
    await page.locator('[data-action="battle-gallery-reward"]').click();
    await page.locator('[data-action="gallery-flip"]').click();
    await page.locator('dialog[open] .gallery-primary').click();
    assert.ok(await page.evaluate(() => state.owned.pet_qinglin));
    assert.equal(await page.locator('.explore-home-secondary [data-action="journey-first-win"]').innerText(), '领取首胜奖励');
    await page.locator('.explore-home-secondary [data-action="journey-first-win"]').click();
    assert.ok(await page.evaluate(() => state.journey.claimed.firstWin && ownedCount() >= 3));
    await page.locator('.explore-home-secondary [data-action="journey-continue"]').click();
    assert.equal(await page.locator('.atlas-challenge').getAttribute('data-stage'), 'c1_s2');
    await page.locator('.tab[data-page="home"]').click();
    await page.reload();
    await page.locator('#boot-loader').waitFor({ state: 'detached' });
    assert.ok(await page.evaluate(() => state.owned.beauty_feitian && state.owned.pet_qinglin));

    // Model a returning player who cleared the first chapter before this release.
    await page.evaluate(() => {
      for (const stage of CHAPTERS[0].stages) {
        state.battle.cleared[stage.id] = true;
        state.battle.stars[stage.id] = 3;
      }
      delete state.battle.starClaims;
      state.signin = { last: '2025-01-01', day: 3 };
      save();
    });
    await page.reload();
    await page.locator('#boot-loader').waitFor({ state: 'detached' });
    assert.equal(await page.evaluate(() => signinState().todayDay), 4);
    const before = await page.evaluate(() => [state.starlight, state.tickets]);
    await page.locator('.tab[data-page="battle"]').click();
    await page.locator('.atlas-tab[data-chapter="ch1"]').click();
    await page.locator('.atlas-stars-open').click();
    await page.locator('[data-action="battle-claim-stars"]').click();
    assert.deepEqual(await page.evaluate(() => [state.starlight, state.tickets]), [before[0] + 280, before[1] + 4]);
    await page.locator('.atlas-stars-open').click();
    assert.ok(await page.locator('[data-action="battle-claim-stars"]').isDisabled());
    await page.locator('.atlas-stars-dialog form button').click();

    await page.locator('.tab[data-page="home"]').click();
    await page.locator('.tab[data-page="task"]').click();
    await page.locator('[data-action="task-section"][data-section="goals"]').click();
    assert.ok(await page.locator('#journey-goals .journey-commission').isVisible());
    const target = await page.evaluate(() => state.journey.commission.stageId);
    await page.locator('#journey-goals [data-action="journey-commission"]').click();
    assert.equal(await page.locator('.atlas-challenge').getAttribute('data-stage'), target);
    // Use a trained returning-player team for the commission, keeping the battle flow real.
    await page.evaluate(() => {
      for (const id of Object.keys(state.owned)) Object.assign(state.owned[id], { level: 50, star: 5 });
      save();
    });
    await page.locator('.atlas-challenge').click();
    assert.equal(await page.evaluate(() => Battle._screen()), 'fight');
    const ticketsBefore = await page.evaluate(() => state.tickets);
    await winBattle(page);
    assert.equal(await page.evaluate(() => state.journey.commission.done), true);
    assert.equal(await page.evaluate(() => state.tickets), ticketsBefore + 1);
    await page.reload();
    await page.locator('#boot-loader').waitFor({ state: 'detached' });
    await page.locator('.tab[data-page="task"]').click();
    await page.locator('[data-action="task-section"][data-section="goals"]').click();
    assert.ok(await page.locator('#journey-goals [data-action="journey-commission"]').isDisabled());
    assert.deepEqual(errors, []);
    assert.deepEqual(failedRequests, []);
    console.log('PASS fresh onboarding, first victory, pet collection, legacy stars, cumulative sign-in, daily commission, reload');
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
