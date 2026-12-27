const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const base = (process.env.SITE_URL || 'http://127.0.0.1:4173/').replace(/\/?$/, '/');
const repo = path.resolve(__dirname, '..');
const live = new URL(base).protocol === 'https:';
const pages = fs.readdirSync(repo).filter(file => file.endsWith('.html')).sort();

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  let checked = 0;
  try {
    for (const language of ['en', 'tr']) {
      const prefix = language === 'tr' ? 'tr/' : '';
      const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
      if (!live) await context.route('https://img.shields.io/**', route => route.fulfill({ path: path.join(repo, 'assets/brand/email-logo.png'), contentType: 'image/png' }));
      for (const file of pages) {
        const page = await context.newPage();
        await page.goto(`${base}${prefix}${file}?lang=${language}`, { waitUntil: 'networkidle' });
        const blocks = await page.evaluate(() => ({
          code: document.querySelectorAll('pre > code').length,
          wrappers: document.querySelectorAll('.code-block').length,
          buttons: document.querySelectorAll('.code-block .copy-code').length,
          unlabeled: [...document.querySelectorAll('.copy-code')].filter(button =>
            !(button.getAttribute('aria-label') || '').trim() || button.querySelectorAll('svg').length !== 1
          ).length,
        }));
        assert.equal(blocks.wrappers, blocks.code, `${language}/${file}: every code block is wrapped for copying`);
        assert.equal(blocks.buttons, blocks.code, `${language}/${file}: every code block has a copy control`);
        assert.equal(blocks.unlabeled, 0, `${language}/${file}: copy controls have accessible names and icons`);
        if (!blocks.code) {
          await page.close();
          continue;
        }
        await page.evaluate(() => {
          window.__copiedText = null;
          Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: { writeText: async text => { window.__copiedText = text; } },
          });
        });
        for (let index = 0; index < blocks.code; index++) {
          const button = page.locator('.code-block .copy-code').nth(index);
          const code = await page.locator('.code-block pre > code').nth(index).textContent();
          assert.equal((await button.textContent()).trim(), '', `${language}/${file}: copy control is icon-only`);
          assert.equal(await button.locator('svg').count(), 1, `${language}/${file}: copy control has an icon`);
          await page.evaluate(() => { window.__copiedText = null; });
          await button.click();
          await page.waitForFunction(() => typeof window.__copiedText === 'string');
          assert.equal(await page.evaluate(() => window.__copiedText), code, `${language}/${file}: copy ${index} copies its code block`);
          assert.equal(await button.getAttribute('data-copied'), 'true', `${language}/${file}: copy ${index} shows success state`);
          assert((await button.locator('.sr-only').textContent()).trim().length > 0, `${language}/${file}: copy ${index} announces feedback`);
          checked++;
        }
        await page.close();
      }
      await context.close();
    }
    assert(checked > 0, 'copy controls must be exercised');
    console.log(`Copy-control functionality and accessibility checks passed (${checked} blocks, ${pages.length} pages, two languages).`);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
