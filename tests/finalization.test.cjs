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
  const failures = [];
  const check = (message, condition) => { if (!condition) failures.push(message); };
  const waitForLightbox = page => page.waitForFunction(() => {
    const dialog = document.querySelector('dialog.lightbox');
    const image = dialog?.querySelector('img');
    return dialog?.open && image?.complete && image.naturalWidth > 0;
  });
  const waitForLightboxClose = page => page.waitForFunction(() => {
    const dialog = document.querySelector('dialog.lightbox');
    return !dialog?.open && document.body.style.overflow === '' && document.activeElement?.matches('.feature-shot a');
  });
  try {
    for (const language of ['en', 'tr']) {
      const prefix = language === 'tr' ? 'tr/' : '';
      const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
      if (!live) await context.route('https://img.shields.io/**', route => route.fulfill({ path: path.join(repo, 'assets/brand/email-logo.png'), contentType: 'image/png' }));
      for (const file of pages) {
        const page = await context.newPage();
        await page.goto(`${base}${prefix}${file}?lang=${language}`, { waitUntil: 'networkidle' });
        await page.evaluate(() => { document.querySelectorAll('.feature-shot img').forEach(image => { image.loading = 'eager'; }); });
        if (await page.locator('.feature-shot a:visible').count() === 0) {
          await page.close();
          continue;
        }
        await page.waitForFunction(() => [...document.querySelectorAll('.feature-shot img')]
          .filter(image => image.getClientRects().length)
          .every(image => image.complete && image.naturalWidth > 0));

        const dialog = page.locator('dialog.lightbox');
        const beforeUrl = page.url();
        await page.locator('.feature-shot a:visible').first().click();
        await waitForLightbox(page);
        check(`${language}/${file}: screenshot opens in-page lightbox`, await dialog.evaluate(item => item.open) && page.url() === beforeUrl);
        check(`${language}/${file}: lightbox has accessible label`, ((await dialog.getAttribute('aria-label')) || '').trim().length > 15);
        check(`${language}/${file}: lightbox close control has accessible label`, ((await dialog.locator('.lightbox__close').getAttribute('aria-label')) || '').trim().length > 0);
        check(`${language}/${file}: focus moves into the lightbox`, await dialog.evaluate(item => item.contains(document.activeElement)));
        check(`${language}/${file}: background scroll is locked`, await page.evaluate(() => document.body.style.overflow === 'hidden'));
        await dialog.locator('.lightbox__close').click();
        await waitForLightboxClose(page);
        check(`${language}/${file}: lightbox closes without navigating`, !(await dialog.evaluate(item => item.open)) && page.url() === beforeUrl);
        check(`${language}/${file}: focus returns to the screenshot link`, await page.evaluate(() => document.activeElement?.matches('.feature-shot a')));
        check(`${language}/${file}: background scroll is restored`, await page.evaluate(() => document.body.style.overflow === ''));

        await page.locator('.feature-shot a:visible').first().click();
        await waitForLightbox(page);
        await page.keyboard.press('Escape');
        await waitForLightboxClose(page);
        check(`${language}/${file}: lightbox closes with Escape`, !(await dialog.evaluate(item => item.open)) && page.url() === beforeUrl);

        await page.locator('#theme-toggle').click();
        await page.waitForFunction(() => document.documentElement.dataset.theme === 'light' && [...document.querySelectorAll('.feature-shot img')]
          .filter(image => image.getClientRects().length)
          .every(image => image.complete && image.naturalWidth > 0));
        check(`${language}/${file}: visible screenshots follow the selected light theme`, await page.locator('.feature-shot img:visible').evaluateAll(images =>
          images.length > 0 && images.every(image => image.src.includes('-light.webp'))
        ));
        await page.locator('.feature-shot a:visible').first().click();
        await waitForLightbox(page);
        check(`${language}/${file}: lightbox opens the selected theme image`, await page.locator('dialog.lightbox img').evaluate(image => image.src.includes('-light.webp')));
        await page.keyboard.press('Escape');
        await waitForLightboxClose(page);
        check(`${language}/${file}: Escape closes the light-theme lightbox`, !(await dialog.evaluate(item => item.open)));
        await page.locator('#theme-toggle').click();
        await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark' && [...document.querySelectorAll('.feature-shot img')]
          .filter(image => image.getClientRects().length)
          .every(image => image.complete && image.naturalWidth > 0));
        check(`${language}/${file}: visible screenshots follow the selected dark theme`, await page.locator('.feature-shot img:visible').evaluateAll(images =>
          images.length > 0 && images.every(image => image.src.includes('-dark.webp'))
        ));
        await page.close();
      }
      await context.close();
    }
    assert.deepEqual(failures, []);
    console.log('Lightbox, Escape, theme-following and accessibility interaction checks passed.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
