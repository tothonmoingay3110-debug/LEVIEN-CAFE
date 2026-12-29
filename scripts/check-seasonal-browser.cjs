const { chromium } = require('D:/codexdata/.codex/tmp/levien-browser-check/node_modules/playwright');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

// Browser-only fixtures: no theme changes or test records are written to production.
const base = process.env.LEVIEN_UI_BASE_URL || 'http://localhost:3315';
const production = 'https://leviencafe.com';
const requestedThemes = (process.env.LEVIEN_THEMES || 'christmas,new-year,valentines,easter,independence-day,halloween,thanksgiving').split(',');
const themes = ['default', ...requestedThemes.filter(theme => theme !== 'default')];
const widths = (process.env.LEVIEN_WIDTHS || '375,390,1440').split(',').map(Number);
const output = process.env.LEVIEN_SEASONAL_OUTPUT || 'D:/codexdata/levien-migration-checks/seasonal-refresh';

(async () => {
  fs.mkdirSync(output, { recursive: true });
  const catalog = await fetch(production + '/api/catalog').then(r => r.json());
  assert.ok(Array.isArray(catalog) && catalog[3].length > 100);
  assert.equal(catalog[0].online_ordering_enabled, false, 'Production must remain Closed');
  const cache = new Map();
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const report = [];
  const originalAppearance = new Map();
  try {
    for (const theme of themes) for (const width of widths) {
      const context = await browser.newContext({ viewport: { width, height: 960 }, reducedMotion: 'reduce' });
      const errors = [], writes = [];
      const page = await context.newPage();
      page.on('pageerror', e => errors.push(e.message));
      await page.route('**/api/**', async route => {
        const request = route.request();
        const url = new URL(request.url());
        if (request.method() !== 'GET') {
          if (!['/api/web-engagement', '/api/promotions/events'].includes(url.pathname)) writes.push(url.pathname);
          return route.fulfill({ status: 200, json: { recorded: true } });
        }
        if (url.pathname === '/api/catalog') {
          const fixture = structuredClone(catalog);
          fixture[0].holiday_theme = theme;
          return route.fulfill({ status: 200, json: fixture });
        }
        const key = url.pathname + url.search;
        if (!cache.has(key)) cache.set(key, fetch(production + key).then(async r => ({ status: r.status, body: Buffer.from(await r.arrayBuffer()), contentType: r.headers.get('content-type') || 'application/json' })));
        return route.fulfill(await cache.get(key));
      });
      try {
        for (const pathname of ['/', '/menu']) {
          await page.goto(base + pathname, { waitUntil: 'networkidle', timeout: 60000 });
          await page.waitForFunction(t => document.documentElement.dataset.holidayTheme === t, theme);
          await page.locator('.productCard').first().waitFor();
          const state = await page.evaluate(() => {
            const photos = [...document.querySelectorAll('.productImage > .normalizedProductImage')];
            const imageState = photos.map(el => ({ fit: el.tagName === 'svg' ? el.getAttribute('preserveAspectRatio') : getComputedStyle(el).objectFit, filter: getComputedStyle(el).filter }));
            const accents = [...document.querySelectorAll('.seasonalAccent')];
            const hero = document.querySelector('.heroSlider:not(.fullAdvertisement)');
            const visual = hero?.querySelector('.heroVisual');
            const h = hero?.getBoundingClientRect(), v = visual?.getBoundingClientRect();
            return {
              appearance: Object.fromEntries(['body','.announcement','.siteHeader','.heroSlider','.heroCopy h1','.heroCopy h1 em','.productCard','.productImage','.productBody','.productMeta strong','.menuHero','.siteFooter'].map(selector => {
                const element = document.querySelector(selector);
                if (!element) return [selector, null];
                const css = getComputedStyle(element);
                return [selector, Object.fromEntries(['backgroundColor','backgroundImage','color','borderTopColor','borderRightColor','borderBottomColor','borderLeftColor'].map(key => [key,css[key]]))];
              })),
              stageErrors: [...document.querySelectorAll('.productCard .productImage, .heroSlider:not(.fullAdvertisement) .visualHalo')].filter(el => {
                const theme = document.documentElement.dataset.holidayTheme;
                const bg = getComputedStyle(el, el.matches('.productImage') ? '::before' : null).backgroundImage;
                return theme === 'default' ? bg.includes('/generated/seasonal/') : !bg.includes('/generated/seasonal/' + theme + '.svg');
              }).length,
              clippedProducts: photos.filter(el => {
                const r = el.getBoundingClientRect(), frame = el.parentElement.getBoundingClientRect();
                return !r.width || !r.height || r.top < frame.top - 1 || r.bottom > frame.bottom + 1 || r.left < frame.left - 1 || r.right > frame.right + 1;
              }).length,
              ornamentsOnPhotos: accents.some(el => !!el.closest('.productImage')),
              clippedHero: !!(h && v && (v.bottom > h.bottom + 1 || v.right > h.right + 1 || v.left < h.left - 1)),
              overflow: document.documentElement.scrollWidth > innerWidth + 2,
              overflowElements: [...document.querySelectorAll('main *,header *')].filter(el => {
                const r = el.getBoundingClientRect();
                return r.width && r.right > innerWidth + 2 && !el.closest('.categoryTabs');
              }).slice(0, 8).map(el => ({ tag: el.tagName, className: String(el.className), right: Math.round(el.getBoundingClientRect().right) })),
              banner: !!document.querySelector('.holidayShowcase'),
              broken: [...document.images].filter(i => i.complete && !i.naturalWidth).length,
              accentCount: accents.length,
              badDecor: accents.some(el => getComputedStyle(el).pointerEvents !== 'none' || el.getAttribute('aria-hidden') !== 'true'),
              orderingButtons: document.querySelectorAll('.quickAdd,.productAddButton,.orderButton').length,
              photoCount: photos.length,
              changedPhotos: imageState.some(el => !['contain', 'xMidYMid meet'].includes(el.fit) || el.filter !== 'none'),
              emptyCardSpace: Math.max(...[...document.querySelectorAll('.productBody')].map(el => {
                const last = [...el.children].filter(child => !child.classList.contains('seasonalAccent')).at(-1);
                return last ? el.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom : 0;
              })),
              searchVisible: !!document.querySelector('.headerSearch input')?.getClientRects().length,
            };
          });
          const { appearance, ...summary } = state;
          const appearanceKey = `${width}:${pathname}`;
          if (theme === 'default') originalAppearance.set(appearanceKey, appearance);
          else assert.deepEqual(appearance, originalAppearance.get(appearanceKey), `${theme}/${width}${pathname}: original site palette or backgrounds changed`);
          assert.equal(state.stageErrors, 0, 'Missing seasonal stage');
          assert.equal(state.clippedProducts, 0, 'Clipped product image');
          assert.equal(state.ornamentsOnPhotos, false, 'Ornaments must stay outside product photos');
          console.log(JSON.stringify({ theme, width, pathname, paletteMatchesOriginal: true, ...summary }));
          await page.screenshot({ path: path.join(output, `${theme}-${width}-inspection.png`), fullPage: false });
          assert.equal(state.overflow, false, `${theme}/${width}${pathname}: overflow`);
          assert.equal(state.clippedHero, false, `${theme}/${width}${pathname}: hero image clipped`);
          assert.equal(state.banner, false);
          assert.equal(state.broken, 0);
          assert.equal(state.badDecor, false);
          assert.equal(state.orderingButtons, 0);
          assert.equal(state.changedPhotos, false, 'Product photo fit or filter changed');
          assert.equal(state.searchVisible, true);
          if (width <= 700) assert.ok(state.emptyCardSpace <= 24, 'Mobile card has excess empty space');
          assert.equal(state.accentCount > 0, theme !== 'default');
          const slug = pathname === '/' ? 'home' : 'menu';
          await page.screenshot({ path: path.join(output, `${theme}-${width}-${slug}.png`), fullPage: false });
          if (pathname === '/') {
            await page.locator('#best-sellers').evaluate(el => {
              const header = document.querySelector('.siteHeader');
              window.scrollTo({ top: scrollY + el.getBoundingClientRect().top - (header?.getBoundingClientRect().height || 0) - 24, behavior: 'instant' });
            });
            await page.screenshot({ path: path.join(output, `${theme}-${width}-cards.png`), fullPage: false });
          }
          if (pathname === '/menu' && theme === 'christmas' && width === 390) {
            await page.locator('.headerSearch input').fill('Egg Foam');
            await page.waitForTimeout(300);
            const names = await page.locator('.productCard h3').allTextContents();
            assert.ok(names.length > 0 && names.every(name => /egg foam/i.test(name)), 'Mobile search must still filter products');
            await page.locator('.headerSearch input').fill('');
            await page.waitForTimeout(300);
            assert.equal(await page.locator('.productCard').count(), catalog[3].length);
          }
          report.push({ theme, width, pathname, ...state });
        }
        assert.deepEqual(errors, [], 'Browser runtime errors');
        assert.deepEqual(writes, [], 'Unexpected write request');
      } finally {
        await page.unrouteAll({ behavior: 'ignoreErrors' });
        await context.close();
      }
    }
  } finally {
    await browser.close();
    fs.writeFileSync(path.join(output, 'report.json'), JSON.stringify(report, null, 2));
  }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
