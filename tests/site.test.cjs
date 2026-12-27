// Exercise the actual static pages over HTTP/HTTPS; no screenshot or app backend is needed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { chromium } = require('playwright');
const base = (process.env.SITE_URL || 'http://127.0.0.1:4173/').replace(/\/?$/, '/');
const output = process.env.SITE_EVIDENCE || path.resolve('site-evidence');
const repo = path.resolve(__dirname, '..');
const live = new URL(base).protocol === 'https:';
const pages = {
  'index.html': ['how', 'start'],
  'usage.html': ['install', 'start', 'sign', 'automation', 'troubleshooting'],
  'integrations.html': ['cli', 'setup', 'sign', 'msbuild', 'ci', 'troubleshooting'],
  'details.html': ['architecture', 'security', 'integration', 'deployment'],
  'development.html': ['source', 'build', 'contribute'],
  'brand.html': ['social', 'downloads'],
};
const maintained = Object.keys(pages);
const footerOnly = new Set(['brand.html']);
const navigation = maintained.filter(file => !footerOnly.has(file));
const report = { base, screenshots: false, cases: [] };
const rgb = value => value.match(/[\d.]+/g).slice(0, 3).map(Number);
const lum = values => values.map(v => v / 255).map(v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
const contrast = (a, b) => { const [low, high] = [lum(rgb(a)), lum(rgb(b))].sort((a, b) => a - b); return (high + .05) / (low + .05); };
fs.mkdirSync(output, { recursive: true });
(async () => {
  const expectedFiles = [...maintained].sort();
  assert.deepEqual(fs.readdirSync(repo).filter(file => file.endsWith('.html')).sort(), expectedFiles, 'English maintained pages');
  assert.deepEqual(fs.readdirSync(path.join(repo, 'tr')).filter(file => file.endsWith('.html')).sort(), expectedFiles, 'Turkish maintained pages');
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    for (const language of ['en', 'tr']) for (const [file, sections] of Object.entries(pages)) for (const width of [320, 390, 768, 1440, 1920]) for (const theme of ['dark', 'light']) {
      const prefix = language === 'tr' ? 'tr/' : '';
      const context = await browser.newContext({ locale: language === 'tr' ? 'tr-TR' : 'en-US', viewport: { width, height: 1000 }, reducedMotion: 'reduce' });
      if (!live) await context.route('https://img.shields.io/**', route => route.fulfill({ path: path.join(repo, 'assets/brand/email-logo.png'), contentType: 'image/png' }));
      await context.addInitScript(theme => { if (window.top === window) localStorage.setItem('sealforge.theme', theme); }, theme);
      const page = await context.newPage(), errors = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`); });
      assert.equal((await page.goto(base + prefix + file + '?lang=' + language, { waitUntil: 'networkidle' })).status(), 200);
      await page.evaluate(async () => { document.querySelectorAll('img,iframe').forEach(i => i.loading = 'eager'); await document.fonts.ready; });
      await page.waitForFunction(() => [...document.images].every(i => i.complete && i.naturalWidth > 0));
      const d = await page.evaluate(() => {
        const body = getComputedStyle(document.body), brand = document.querySelector('.brand');
        const visible = [...brand.querySelectorAll('img')].filter(i => getComputedStyle(i).display !== 'none');
        const muted = document.createElement('span'); muted.style.color = 'var(--muted)'; document.body.append(muted); const secondary = getComputedStyle(muted).color; muted.remove();
        const button = document.querySelector('.btn--primary');
        return {
          theme: document.documentElement.dataset.theme, lang: document.documentElement.lang,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          headerOverflow: document.querySelector('.header-inner').scrollWidth - document.querySelector('.header-inner').clientWidth,
          h1: document.querySelectorAll('h1').length,
          nav: [...document.querySelectorAll('.nav a')].map(a => new URL(a.href).pathname.split('/').pop()),
          active: [...document.querySelectorAll('.nav a[aria-current="page"]')].map(a => new URL(a.href).pathname.split('/').pop()),
          activeTargetsCurrent: [...document.querySelectorAll('.nav a[aria-current="page"]')].every(a => new URL(a.href).pathname === new URL(location.href).pathname),
          navFits: [...document.querySelectorAll('.nav a')].every(a => { const r = a.getBoundingClientRect(); return r.width > 0 && r.x >= 0 && r.right <= innerWidth; }),
          menu: { burger: getComputedStyle(document.querySelector('.nav-toggle-label')).display !== 'none', nav: document.querySelector('.nav').getBoundingClientRect().width > 0 },
          brandSources: visible.map(i => i.getAttribute('src')),
          fonts: [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family),
          ids: [...document.querySelectorAll('[id]')].map(e => e.id),
          deadAnchors: [...document.querySelectorAll('a[href^="#"]')].map(a => a.hash.slice(1)).filter(id => !document.getElementById(id)),
          images: [...document.images].every(i => i.complete && i.naturalWidth > 0 && i.hasAttribute('alt')),
          retiredMarkup: !!document.querySelector('[data-i18n],#lang-select,.capture'),
          pairs: [[body.color, body.backgroundColor], [secondary, body.backgroundColor], ...(button ? [[getComputedStyle(button).color, getComputedStyle(button).backgroundColor]] : [])],
        };
      });
      assert.deepEqual(d.nav, navigation, `${file}: primary navigation destinations and order`);
      assert.deepEqual(d.active, footerOnly.has(file) ? [] : [file], `${file}: active primary destination`);
      assert(d.activeTargetsCurrent, `${file}: active navigation link targets the current page`);
      assert.equal(d.theme, theme); assert.equal(d.lang, language); assert.equal(d.h1, 1);
      assert.equal(d.overflow, 0, `${file}/${width}/${theme}`); assert(d.headerOverflow <= 1, `${file}: header must fit`);
      const collapsed = width <= 900;
      assert.equal(d.menu.burger, collapsed, `${file}/${width}: burger belongs to the compact header`);
      assert.equal(d.menu.nav, !collapsed, `${file}/${width}: primary menu visibility`);
      if (collapsed) {
        await page.locator('.nav-toggle-label').click();
        const open = await page.evaluate(() => { const nav = document.querySelector('.nav'); return { visible: getComputedStyle(nav).display !== 'none', fits: [...nav.querySelectorAll('a')].every(a => { const r = a.getBoundingClientRect(); return r.width > 0 && r.x >= 0 && r.right <= innerWidth; }), overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth }; });
        assert(open.visible && open.fits && open.overflow === 0, `${file}/${width}: expanded menu must stay inside the viewport`);
        await page.locator('.nav-toggle-label').click();
        assert.equal(await page.isChecked('.nav-toggle'), false, `${file}/${width}: burger closes the menu`);
      } else assert(d.navFits, `${file}: header must fit`);
      await page.locator('.language-switch > summary').click();
      const languageFits = await page.evaluate(() => { const links = [...document.querySelectorAll('.language-menu a')]; return links.every(a => { const r = a.getBoundingClientRect(); return r.width > 0 && r.x >= 0 && r.right <= innerWidth; }) && document.documentElement.scrollWidth === document.documentElement.clientWidth; });
      assert(languageFits, `${file}/${width}: language menu must stay inside the viewport`);
      await page.locator('.language-switch > summary').click();
      assert(sections.every(id => d.ids.includes(id)), `${file}: required content sections`);
      assert.equal(d.ids.length, new Set(d.ids).size); assert.deepEqual(d.deadAnchors, []);
      assert.deepEqual(d.brandSources, [`${prefix ? '../' : ''}assets/brand/head-on-${theme}.svg`]);
      assert(d.fonts.some(f => f.includes('Manrope')) && d.fonts.some(f => f.includes('Inter')));
      assert(d.images && !d.retiredMarkup);
      const ratios = d.pairs.map(([a, b]) => contrast(a, b)); assert(ratios.every(r => r >= 4.5), JSON.stringify(ratios));
      await page.locator('#theme-toggle').click(); assert.equal(await page.getAttribute('html', 'data-theme'), theme === 'dark' ? 'light' : 'dark');
      assert.equal(await page.locator('#theme-toggle').getAttribute('aria-label'), language === 'tr' ? (theme === 'dark' ? 'Koyu temaya geç' : 'Açık temaya geç') : `Switch to ${theme} theme`);
      assert.deepEqual(errors, []);
      report.cases.push({ file, language, width, theme, overflow: 0, minimumContrast: Math.min(...ratios), errors });
      await context.close();
    }
    const context = await browser.newContext();
    if (!live) await context.route('https://img.shields.io/**', route => route.fulfill({ path: path.join(repo, 'assets/brand/email-logo.png'), contentType: 'image/png' }));
    const page = await context.newPage();
    await page.goto(base + 'index.html'); await page.locator('#theme-toggle').click();
    for (const file of maintained) { await page.goto(base + file); assert.equal(await page.getAttribute('html', 'data-theme'), 'light'); }
    await page.reload(); assert.equal(await page.getAttribute('html', 'data-theme'), 'light'); await context.close();
    const nojs = await browser.newContext({ javaScriptEnabled: false });
    if (!live) await nojs.route('https://img.shields.io/**', route => route.fulfill({ path: path.join(repo, 'assets/brand/email-logo.png'), contentType: 'image/png' }));
    for (const prefix of ['', 'tr/']) for (const file of maintained) {
      const p = await nojs.newPage(); assert.equal((await p.goto(base + prefix + file)).status(), 200);
      assert((await p.locator('h1').innerText()).trim()); assert.equal(await p.locator('.nav a').count(), navigation.length);
      assert.equal(await p.locator('#theme-toggle').isVisible(), false); assert.equal(await p.getAttribute('html', 'lang'), prefix ? 'tr' : 'en'); await p.close();
    }
    const mobile = await nojs.newPage(); await mobile.setViewportSize({ width: 390, height: 800 }); await mobile.goto(base + 'index.html');
    assert.equal(await mobile.locator('.nav').isVisible(), false); await mobile.locator('.nav-toggle-label').click(); assert.equal(await mobile.locator('.nav').isVisible(), true); await mobile.close();
    await nojs.close();
    const blocked = await browser.newContext(); await blocked.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Blocked', 'SecurityError'); } }));
    if (!live) await blocked.route('https://img.shields.io/**', route => route.fulfill({ path: path.join(repo, 'assets/brand/email-logo.png'), contentType: 'image/png' }));
    const p = await blocked.newPage(); await p.goto(base + 'index.html'); await p.locator('#theme-toggle').click(); assert.equal(await p.getAttribute('html', 'data-theme'), 'light'); await blocked.close();
    const links = new Set(), probe = await browser.newPage();
    if (!live) await probe.route('https://img.shields.io/**', route => route.fulfill({ path: path.join(repo, 'assets/brand/email-logo.png'), contentType: 'image/png' }));
    for (const prefix of ['', 'tr/']) for (const file of maintained) {
      await probe.goto(base + prefix + file + '?lang=' + (prefix ? 'tr' : 'en'));
      for (const href of await probe.locator('a[href]').evaluateAll(a => a.map(x => x.href))) {
        if (!href.startsWith(base) || links.has(href)) continue;
        links.add(href); const target = new URL(href), r = await probe.request.get(target.href.split('#')[0]); assert.equal(r.status(), 200, href);
        if (target.hash) assert((await r.text()).includes(`id="${target.hash.slice(1)}"`), href);
      }
    }
    const catalogue = JSON.parse(fs.readFileSync(path.join(repo, 'assets/downloads/sealforge-downloads.json')));
    for (const [name, info] of Object.entries(catalogue.files)) { const r = await probe.request.get(base + 'assets/downloads/' + name); assert.equal(r.status(), 200); const data = await r.body(); assert.equal(data.length, info.bytes); assert.equal(crypto.createHash('sha256').update(data).digest('hex'), info.sha256); }
    for (const retired of ['assets/css/style.css', 'concepts/', 'concepts/round-11/', 'assets/downloads/sealforge-brand-kit-workshop.zip', 'assets/downloads/sealforge-editable-sources.zip']) assert.equal((await probe.request.get(base + retired)).status(), 404, retired);
    const sitemap = fs.readFileSync(path.join(repo, 'sitemap.xml'), 'utf8');
    const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
    const expectedLocations = new Set(maintained.flatMap(file => {
      const en = file === 'index.html' ? 'https://getsealforge.com/' : `https://getsealforge.com/${file}`;
      const tr = file === 'index.html' ? 'https://getsealforge.com/tr/' : `https://getsealforge.com/tr/${file}`;
      return [en, tr];
    }));
    assert.equal(locs.length, expectedLocations.size, 'sitemap lists every maintained page once per language');
    assert.deepEqual([...locs].sort(), [...expectedLocations].sort(), 'sitemap covers all maintained pages');
    for (const loc of locs) {
      const rel = loc.replace('https://getsealforge.com/', '');
      const file = rel === '' ? 'index.html' : rel.endsWith('/') ? rel + 'index.html' : rel;
      const res = await probe.request.get(base + file);
      assert.equal(res.status(), 200, loc);
      assert((await res.text()).includes(`rel="canonical" href="${loc}"`), `${loc}: canonical must match the sitemap`);
    }
    assert(fs.readFileSync(path.join(repo, 'robots.txt'), 'utf8').includes('Sitemap: https://getsealforge.com/sitemap.xml'));
    await probe.close(); report.checkedLocalLinks = links.size; report.persistence = true; report.noJavaScript = true; report.blockedStorage = true; report.downloads = Object.keys(catalogue.files).length;
    assert.equal(report.cases.length, Object.keys(pages).length * 2 * 5 * 2);
    fs.writeFileSync(path.join(output, 'site-report.json'), JSON.stringify(report, null, 2));
    console.log(JSON.stringify({ passed: report.cases.length, links: links.size, downloads: report.downloads, retiredRoutes: 404, noJavaScript: true, blockedStorage: true, screenshots: false }));
  } finally { await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
