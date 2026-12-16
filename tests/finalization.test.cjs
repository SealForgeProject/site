const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const base = (process.env.SITE_URL || 'http://127.0.0.1:4173/').replace(/\/?$/, '/');

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const failures = [];
  const check = (message, condition) => { if (!condition) failures.push(message); };
  try {
    for (const language of ['en', 'tr']) {
      const prefix = language === 'tr' ? 'tr/' : '';
      const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
      for (const file of ['index.html', 'details.html', 'development.html', 'usage.html', 'brand.html']) {
        const page = await context.newPage();
        await page.goto(`${base}${prefix}${file}?lang=${language}`, { waitUntil: 'networkidle' });
        const text = await page.locator('body').innerText();
        check(`${language}/${file}: repeated product-access notice`, !/product access is required|ürün erişimi gerekir|product packages require project access|ürün paketleri proje erişimi gerektir/i.test(text));
        check(`${language}/${file}: key-file wording`, !/key file|anahtar dosyas/i.test(text));
        check(`${language}/${file}: eyebrow nested in a two-column grid`, await page.locator('.guide-grid > * > .eyebrow').count() === 0);
        if (file === 'index.html') {
          const tops = await page.locator('#start .guide-grid > * > h2').evaluateAll(headings => headings.map(h => h.getBoundingClientRect().top));
          check(`${language}/index: start headings are aligned`, tops.length === 2 && Math.abs(tops[0] - tops[1]) <= 1);
          const rowsAligned = await page.locator('#screenshots .feature-row').evaluateAll(rows => rows.every(row => {
            const copy = row.querySelector('.feature-copy').getBoundingClientRect();
            const shot = row.querySelector('.feature-shot').getBoundingClientRect();
            return row.classList.contains('feature-row--reverse') ? shot.left < copy.left : copy.left < shot.left;
          }));
          check(`${language}/index: screenshot rows alternate text and image sides`, await page.locator('#screenshots .feature-row').count() === 2 && rowsAligned);
          await page.locator('#screenshots .feature-shot img').evaluateAll(items => items.forEach(i => { i.loading = 'eager'; }));
          const visibleShots = page.locator('#screenshots .feature-shot img:visible');
          await page.waitForFunction(() => [...document.querySelectorAll('#screenshots .feature-shot img')].filter(i => i.getClientRects().length).every(i => i.complete && i.naturalWidth > 0));
          check(`${language}/index: two theme-matched screenshots have descriptive alt text`, await visibleShots.count() === 2 && (await visibleShots.evaluateAll(items => items.every(i => i.complete && i.naturalWidth > 0 && i.alt.length > 15 && i.src.includes('-dark.webp')))));
          check(`${language}/index: visible screenshots open at full size`, await page.locator('#screenshots .feature-shot a:visible').evaluateAll(items => items.length === 2 && items.every(a => a.href === a.querySelector('img')?.src)));
          check(`${language}/index: screenshot captions removed`, await page.locator('#screenshots .feature-shot figcaption').count() === 0);
          const beforeUrl = page.url();
          await page.locator('#screenshots .feature-shot a:visible').first().click();
          await page.waitForFunction(() => { const d = document.querySelector('dialog.lightbox'); const i = d?.querySelector('img'); return d?.open && i?.complete && i.naturalWidth > 0; });
          const dialog = page.locator('dialog.lightbox');
          check(`${language}/index: screenshot opens in-page lightbox`, await dialog.evaluate(d => d.open) && page.url() === beforeUrl);
          check(`${language}/index: lightbox image centered directly on backdrop`, await dialog.locator('img').evaluate(img => { const r = img.getBoundingClientRect(); return Math.abs((r.left + r.right) / 2 - innerWidth / 2) < 2 && Math.abs((r.top + r.bottom) / 2 - innerHeight / 2) < 2 && !document.querySelector('.lightbox__figure, dialog.lightbox figcaption'); }));
          check(`${language}/index: lightbox keeps accessible label`, ((await dialog.getAttribute('aria-label')) || '').trim().length > 15 && await dialog.locator('img').evaluate(i => i.getAttribute('src').includes('.webp')));
          await dialog.locator('.lightbox__close').click();
          check(`${language}/index: lightbox close button closes without navigation`, !(await dialog.evaluate(d => d.open)) && page.url() === beforeUrl);
          await page.locator('#screenshots .feature-shot a:visible').first().click();
          await page.keyboard.press('Escape');
          check(`${language}/index: lightbox closes with Escape`, !(await dialog.evaluate(d => d.open)) && page.url() === beforeUrl);
          await page.locator('#theme-toggle').click();
          await page.waitForFunction(() => document.documentElement.dataset.theme === 'light' && [...document.querySelectorAll('#screenshots .feature-shot img')].filter(i => i.getClientRects().length).every(i => i.complete && i.naturalWidth > 0));
          check(`${language}/index: screenshots follow the selected light theme`, await page.locator('#screenshots .feature-shot img:visible').evaluateAll(items => items.length === 2 && items.every(i => i.src.includes('-light.webp'))));
          await page.locator('#theme-toggle').click();
        }
        if (file === 'details.html') {
          const tops = await page.locator('#security .guide-grid > * > :is(h2,h3)').evaluateAll(headings => headings.map(h => h.getBoundingClientRect().top));
          check(`${language}/details: security headings are aligned`, tops.length === 2 && Math.abs(tops[0] - tops[1]) <= 1);
        }
        if (file === 'usage.html') {
          check(`${language}/usage: current Sign button label`, (await page.locator('#sign strong').allTextContents()).includes('Sign'));
          const usageRowsAligned = await page.locator('#admin .feature-row').evaluateAll(rows => rows.every(row => {
            const copy = row.querySelector('.feature-copy').getBoundingClientRect();
            const shot = row.querySelector('.feature-shot').getBoundingClientRect();
            return row.classList.contains('feature-row--reverse') ? shot.left < copy.left : copy.left < shot.left;
          }));
          check(`${language}/usage: contextual rows alternate text and image sides`, await page.locator('#admin .feature-row').count() === 4 && usageRowsAligned);
          await page.locator('#admin .feature-shot img').evaluateAll(items => items.forEach(i => { i.loading = 'eager'; }));
          const adminShots = page.locator('#admin .feature-shot img:visible');
          await page.waitForFunction(() => [...document.querySelectorAll('#admin .feature-shot img')].filter(i => i.getClientRects().length).every(i => i.complete && i.naturalWidth > 0));
          check(`${language}/usage: four theme-matched screenshots load`, await adminShots.count() === 4 && (await adminShots.evaluateAll(items => items.every(i => i.complete && i.naturalWidth > 0 && i.alt.length > 15 && i.src.includes('-dark.webp')))));
          check(`${language}/usage: visible screenshots open at full size`, await page.locator('#admin .feature-shot a:visible').evaluateAll(items => items.length === 4 && items.every(a => a.href === a.querySelector('img')?.src)));
          check(`${language}/usage: screenshot captions and note removed`, await page.locator('#admin .feature-shot figcaption').count() === 0 && !/example data|örnek veri|selected theme|seçtiğiniz temaya/i.test(await page.locator('#admin').innerText()));
          await page.locator('#theme-toggle').click();
          await page.waitForFunction(() => document.documentElement.dataset.theme === 'light' && [...document.querySelectorAll('#admin .feature-shot img')].filter(i => i.getClientRects().length).every(i => i.complete && i.naturalWidth > 0));
          check(`${language}/usage: screenshots follow the selected light theme`, await page.locator('#admin .feature-shot img:visible').evaluateAll(items => items.length === 4 && items.every(i => i.src.includes('-light.webp'))));
          await page.locator('#theme-toggle').click();
        }
        await page.close();
      }
      await context.close();
    }
    assert.deepEqual(failures, []);
    console.log('Bilingual copy, screenshot and layout checks passed.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
