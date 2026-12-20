/* Optional browser check. Start the game server before running this file. */
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

const baseURL = process.env.BASE_URL || 'http://localhost:8000/';
const sizes = [[320, 568], [375, 667], [390, 844], [430, 932]];
const safeArea = ':root{--safe-top:44px;--safe-bottom:34px;--p-left:16px;--p-right:16px}';

async function main() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-proxy-server'],
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {})
  });
  try {
    for (const [width, height] of sizes) {
      const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      try {
        await page.goto(baseURL);
        await page.locator('#boot-loader').waitFor({ state: 'detached' });
        await page.addStyleTag({ content: safeArea });
        await page.locator('.tab[data-page="battle"]').click();

        for (let chapter = 1; chapter <= 4; chapter++) {
          await page.locator('.atlas-tab[data-chapter="ch' + chapter + '"]').click();
          for (let stage = 1; stage <= 4; stage++) {
            await page.locator('.atlas-node[data-stage="c' + chapter + '_s' + stage + '"]').click();
            const fits = await page.evaluate(() => {
              const pages = document.querySelector('#pages');
              const action = document.querySelector('.atlas-challenge').getBoundingClientRect();
              const nav = document.querySelector('.tabbar').getBoundingClientRect();
              return pages.scrollHeight <= pages.clientHeight + 1 && action.top >= 0 && action.bottom <= nav.top + 1;
            });
            assert.ok(fits, 'Atlas overflow at ' + chapter + '-' + stage);
          }
        }

        const problems = await page.evaluate(() => {
          const ids = Object.keys(CARD_MAP).slice(0, 5);
          for (const id of ids) state.owned[id] = { star: 1, level: 1, count: 1, dupes: 0, awake: 0 };
          state.mainDeck = ids;
          for (const stage of STAGES) state.battle.cleared[stage.id] = true;
          go('battle');
          const issues = [];
          const rect = selector => {
            const r = document.querySelector(selector).getBoundingClientRect();
            return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
          };
          for (const stage of STAGES) {
            Battle.onAction('battle-stage', { dataset: { stage: stage.id } });
            if (Battle._screen() === 'dialogue') Battle.onAction('battle-skip-dialogue', {});
            for (const phase of ['ready', 'selecting']) {
              if (phase === 'selecting') Battle.onAction('battle-orb', {});
              const dock = rect('.bt-player-dock');
              const orb = rect('.bt-orb');
              const chess = rect('.bt-chessboard');
              const badTactics = phase === 'selecting' &&
                (rect('.bt-buff-picker').top < chess.top - 2 || rect('.bt-buff-picker').bottom > chess.bottom + 2);
              const picker = phase === 'selecting' ? rect('.bt-buff-picker') : null;
              if ((phase === 'ready' && (dock.bottom > innerHeight - 34 || orb.bottom > innerHeight - 34 ||
                  dock.left < 0 || dock.right > innerWidth)) ||
                  (picker && (picker.top < 44 || picker.bottom > innerHeight - 34)) ||
                  badTactics) issues.push(stage.id + ' ' + phase);
            }
            Battle.onAction('battle-quit', {});
          }
          return issues;
        });
        assert.deepEqual(problems, [], 'Battle overflow at ' + width + 'x' + height);
        assert.deepEqual(errors, []);
        console.log('PASS ' + width + 'x' + height);
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
