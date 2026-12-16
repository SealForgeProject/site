const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const base = (process.env.SITE_URL || 'http://127.0.0.1:4173/').replace(/\/?$/, '/');
const menus = {
  en: ['Overview', 'Usage', 'Technical', 'Development'],
  tr: ['Genel bakış', 'Kullanım', 'Teknik', 'Geliştirme']
};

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
        const footer = await page.locator('.site-footer').innerText();
        check(`${language}/${file}: single footer slogan`, footer.includes(language === 'tr' ? 'Kodu imzalayın, anahtar sizde kalsın.' : 'Sign code, keep your keys.') && !/Your keys\. Your signature|Anahtarınız\. İmzanız|Your infrastructure\. Your keys|Altyapınız\. Anahtarınız|signed with care|özenle imzalı/i.test(footer));
        for (const profile of ['https://github.com/SealForgeProject', 'https://www.linkedin.com/company/SealForgeProject', 'https://www.youtube.com/@SealForgeProject']) {
          check(`${language}/${file}: profile ${profile}`, await page.locator(`.site-footer a[href="${profile}"][rel~="me"]`).count() === 1);
        }
        check(`${language}/${file}: menu starts with user destinations`, JSON.stringify(await page.locator('.nav a').allTextContents()) === JSON.stringify(menus[language]));
        if (file === 'index.html') {
          const text = await page.locator('#screenshots').innerText();
          check(`${language}/index: screenshot section has no explanatory note`, !/example data|örnek veri|selected theme|seçtiğiniz temaya|full size|tam boyut/i.test(text));
          check(`${language}/index: quick start present`, await page.locator('#quickstart .flow li').count() === 3);
        }
        if (file === 'details.html') {
          const artifacts = await page.locator('#artifacts').innerText();
          check(`${language}/details: removed NuGet whole-package detail`, !/bir bütün olarak|processed as a whole|repackaged|yeniden paketlenmez/i.test(artifacts));
          check(`${language}/details: Docker install placeholder`, /Docker/i.test(await page.locator('#deployment').innerText()));
        }
        if (file === 'development.html' || file === 'usage.html') {
          const list = file === 'development.html' ? '#contribute h2 + .integration-flow' : '#start h3 + .integration-flow';
          const gap = await page.locator(list).evaluate(items => items.getBoundingClientRect().top - items.previousElementSibling.getBoundingClientRect().bottom);
          check(`${language}/${file}: first list clears its heading`, gap >= 16);
        }
        if (file === 'brand.html') {
          check(`${language}/brand: three social profile files`, await page.locator('#social .profile-card').count() === 3 && await page.locator('#social img').count() === 3);
          check(`${language}/brand: social profiles linked`, await page.locator('#social a[rel~="me"]').count() === 3);
        }
        if (file === 'usage.html' || file === 'development.html') {
          const blocks = await page.evaluate(() => ({
            code: document.querySelectorAll('pre > code').length,
            wrappers: document.querySelectorAll('.code-block').length,
            buttons: document.querySelectorAll('.code-block .copy-code').length,
          }));
          check(`${language}/${file}: every code block has a copy control`, blocks.code > 0 && blocks.wrappers === blocks.code && blocks.buttons === blocks.code);
        }
        if (file === 'development.html') {
          check(`${language}/development: GitHub organisation linked`, await page.locator('main a[href="https://github.com/SealForgeProject"]').count() === 1);
        }
        if (file === 'usage.html') {
          const labels = await page.locator('#admin strong, #sign strong').allTextContents();
          check(`${language}/usage: current Clients menu`, labels.includes('Clients') && !labels.includes('API Clients'));
          check(`${language}/usage: no parenthesized English labels`, language !== 'tr' || labels.every(label => !/\([^)]*[A-Za-z][^)]*\)/.test(label)));
          const gap = await page.locator('#troubleshooting .doc-table + .guide-grid').evaluate(grid => grid.getBoundingClientRect().top - grid.previousElementSibling.getBoundingClientRect().bottom);
          check(`${language}/usage: space after status table`, gap >= 32);
          const groups = await page.locator('#troubleshooting [data-status-group]').evaluateAll(items => items.map(item => item.dataset.statusGroup));
          check(`${language}/usage: statuses grouped by action`, ['ready', 'progress', 'attention', 'closed'].every(group => groups.includes(group)));
          const statuses = await page.locator('.status-table code').allTextContents();
          check(`${language}/usage: exact API status values`, ['ReadyForDownload', 'Created', 'Queued', 'Processing', 'PendingApproval', 'AwaitingPin', 'BlockedByTokenState', 'Failed', 'Cancelled', 'Rejected', 'Expired'].every(value => statuses.includes(value)));
        }
        await page.close();
      }
      await context.close();
    }
    const copyContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
    try {
      for (const [language, prefix, copyAria, copiedLabel] of [['en', '', 'Copy code', 'Copied'], ['tr', 'tr/', 'Kodu kopyala', 'Kopyalandı']]) {
        const page = await copyContext.newPage();
        await page.goto(`${base}${prefix}usage.html?lang=${language}`, { waitUntil: 'networkidle' });
        await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { window.__copiedText = text; } } }));
        const button = page.locator('#install .copy-code').first();
        check(`${language}/usage: icon-only copy control`, (await button.textContent()).trim() === '' && await button.locator('svg').count() === 1 && await button.getAttribute('aria-label') === copyAria);
        await button.click();
        const copied = await page.evaluate(() => window.__copiedText);
        check(`${language}/usage: install command copied exactly`, copied === 'sudo bash -c "$(curl -fsSL https://getsealforge.com/install)"');
        check(`${language}/usage: copy feedback`, await button.getAttribute('data-copied') === 'true' && (await button.locator('.sr-only').textContent()) === copiedLabel);
        await page.close();
      }
    } finally { await copyContext.close(); }
    assert.deepEqual(failures, []);
    console.log('Structure, wording, menu, status-group, quick-start, copy-control and footer checks passed.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
