/**
 * Stage 1 "definition of done" walkthrough in a real browser at 375×812.
 * Usage (API on :4000 and web on :5173 running, DB freshly seeded):
 *   node e2e/dod.cjs [outputDir]
 * Prints PASS/FAIL per item and saves screenshots.
 *
 * Note: OpenStreetMap tile requests are answered with a blank tile so the
 * run works offline / behind a firewall; they are excluded from nothing else.
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.env.BASE_URL || 'http://localhost:5173';
const API = process.env.API_URL || 'http://localhost:4000/api';
const OUT = process.argv[2] || path.join(__dirname, '..', 'e2e-output');
fs.mkdirSync(OUT, { recursive: true });
const PASSWORD = 'Goodie2026!';
const BLANK_TILE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP4+OPLfwAJXAPXd2CkYwAAAABJRU5ErkJggg==', 'base64');

const results = [];
const consoleErrors = [];
const expectedNetwork = []; // business 4xx responses we trigger on purpose (e.g. the race loser's 409)
let allow409 = false;
const record = (name, ok, note = '') => { results.push({ name, ok, note }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${note ? ' — ' + note : ''}`); };

const ammanNow = () => {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Amman', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
  return { h: +p.find((x) => x.type === 'hour').value, m: +p.find((x) => x.type === 'minute').value };
};
const hhmm = (mins) => `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;

async function newPhone(browser, lang = 'ar') {
  const ctx = await browser.newContext({ viewport: { width: 375, height: 812 }, locale: lang === 'ar' ? 'ar-JO' : 'en-GB', timezoneId: 'Asia/Amman' });
  await ctx.addInitScript((l) => { try { localStorage.setItem('goodie.lang', l); } catch {} }, lang);
  await ctx.route(/tile\.openstreetmap\.org|basemaps\.cartocdn\.com/, (r) => r.fulfill({ status: 200, contentType: 'image/png', body: BLANK_TILE }));
  const page = await ctx.newPage();
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const line = `[${lang}] ${page.url()} :: ${m.text()}`;
    if (allow409 && /status of 409/.test(m.text())) expectedNetwork.push(line); else consoleErrors.push(line);
  });
  page.on('pageerror', (e) => consoleErrors.push(`[${lang}] ${page.url()} :: ${e}`));
  return page;
}

async function login(page, phone) {
  await page.goto(`${BASE}/login`);
  await page.fill('input[name=phone]', phone);
  await page.fill('input[name=password]', PASSWORD);
  await page.click('button[type=submit]');
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
}

async function overflowCheck(page, label) {
  const r = await page.evaluate(() => {
    const w = document.documentElement.clientWidth;
    const wide = [...document.querySelectorAll('body *')].filter((el) => {
      const b = el.getBoundingClientRect();
      if (!b.width || el.closest('.leaflet-container')) return false;
      // ignore anything inside a horizontal scroller (e.g. the category chip row)
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        if (['auto', 'scroll', 'hidden'].includes(getComputedStyle(p).overflowX)) return false;
      }
      return b.right > w + 1 || b.left < -1;
    }).slice(0, 3).map((el) => `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 40)}`);
    return { scrollW: document.documentElement.scrollWidth, w, wide, dir: document.documentElement.dir };
  });
  return { ok: r.scrollW <= r.w && r.wide.length === 0, ...r, label };
}

(async () => {
  const browser = await chromium.launch();
  const stamp = String(Date.now()).slice(-6);
  const vendorPhone = `079${stamp}9`.slice(0, 10);
  const vendorName = `Test Bakery ${stamp}`;
  const vendorNameAr = `مخبز التجربة ${stamp}`;

  // ── 1. Vendor signs up → admin approves → vendor posts a bag ───────────────
  let bagTitle = `كيس اختبار ${stamp}`;
  try {
    const v = await newPhone(browser, 'ar');
    await v.goto(`${BASE}/signup`);
    await v.click('[data-testid=role-VENDOR]');
    await v.fill('input[name=name]', 'سامر الخطيب');
    await v.fill('input[name=phone]', vendorPhone);
    await v.fill('input[name=email]', `owner${stamp}@example.com`);
    await v.fill('input[name=password]', PASSWORD);
    await v.click('button[type=submit]');
    await v.waitForURL('**/vendor');
    await v.fill('input[name=businessNameAr]', vendorNameAr);
    await v.fill('input[name=businessName]', vendorName);
    await v.selectOption('select[name=neighbourhood]', 'ABDOUN');
    await v.fill('input[name=address]', 'شارع القاهرة، دوار عبدون');
    // New shops must place the map pin themselves.
    await v.locator('.leaflet-container').first().click();
    await v.screenshot({ path: `${OUT}/01-vendor-onboarding-ar.png`, fullPage: true });
    await v.click('[data-testid=submit-shop]');
    await v.waitForSelector('[data-testid=check-status]');
    await v.screenshot({ path: `${OUT}/02-vendor-pending-ar.png` });

    const a = await newPhone(browser, 'ar');
    await login(a, '0790000000');
    await a.waitForURL('**/admin');
    const card = a.locator('[data-testid=admin-vendor]', { hasText: vendorNameAr });
    await card.waitFor();
    await a.screenshot({ path: `${OUT}/03-admin-pending-ar.png` });
    await card.locator('[data-testid=open-review]').click();
    await a.waitForSelector('[data-testid=review-name]');
    await a.screenshot({ path: `${OUT}/03b-admin-review-ar.png`, fullPage: true });
    await a.click('[data-testid=review-approve]');
    await a.waitForSelector('[data-testid=review-suspend]');

    await v.click('[data-testid=check-status]');
    await v.waitForSelector('[data-testid=post-now]');
    // Quick add ("Post surplus now")
    await v.click('[data-testid=post-now]');
    await v.waitForSelector('[data-testid=quick-post]');
    await v.screenshot({ path: `${OUT}/04-vendor-quickadd-ar.png` });
    await v.click('[data-testid=quick-post]');
    await v.waitForSelector('[data-testid=vendor-bag]');

    // Full form: a bag whose pickup window is happening today, so it can be collected today.
    const { h, m } = ammanNow();
    const nowMin = h * 60 + m;
    if (nowMin > 23 * 60 + 15) throw new Error('Too close to midnight in Amman for a same-day pickup test; re-run after 00:00');
    await v.goto(`${BASE}/vendor/bags/new`);
    await v.fill('input[name=titleAr]', bagTitle);
    await v.fill('input[name=titleEn]', `Test Bag ${stamp}`);
    await v.fill('input[name=originalValue]', '8.000');
    await v.fill('input[name=price]', '5.000'); // > 50% — should be rejected
    await v.click('[data-testid=save-bag]');
    const priceErr = await v.getByText('50٪').first().isVisible();
    await v.fill('input[name=price]', '3.500');
    await v.setInputFiles('[data-testid=file-bag]', require('path').join(__dirname, '..', 'web', 'public', 'icon-512.png'));
    await v.waitForSelector('img[src*="/api/uploads/files/bag-"]');
    await v.fill('input[name=quantity]', '2');
    await v.fill('input[name=from]', hhmm(Math.max(0, nowMin - 30)));
    await v.fill('input[name=to]', hhmm(Math.min(23 * 60 + 59, nowMin + 120)));
    await v.screenshot({ path: `${OUT}/05-vendor-bagform-ar.png`, fullPage: true });
    await v.click('[data-testid=save-bag]');
    await v.waitForURL('**/vendor');
    await v.locator('[data-testid=vendor-bag]', { hasText: bagTitle }).waitFor();
    await v.screenshot({ path: `${OUT}/06-vendor-mybags-ar.png`, fullPage: true });
    record('1. New vendor signs up, admin approves, vendor posts a bag', true, `quick-add + full form; 50% price rule shown in form: ${priceErr}`);
    global.vendorPage = v;
  } catch (e) { record('1. New vendor signs up, admin approves, vendor posts a bag', false, String(e).slice(0, 300)); }

  // ── 2. Customer sees it on map + list, reserves, gets a code ───────────────
  let code = null;
  try {
    const c = await newPhone(browser, 'ar');
    await login(c, '0781000001');
    await c.goto(`${BASE}/explore?hood=ABDOUN`);
    const card = c.locator('[data-testid=bag-card]', { hasText: bagTitle });
    await card.waitFor();
    await c.screenshot({ path: `${OUT}/07-customer-list-ar.png` });
    await c.click('[data-testid=view-map]');
    await c.locator(`.leaflet-marker-icon[title="${vendorNameAr}"] .goodie-pin`).click();
    const mapBag = c.locator('[data-testid=map-bag]', { hasText: bagTitle });
    await mapBag.waitFor();
    await c.screenshot({ path: `${OUT}/08-customer-map-ar.png` });
    await mapBag.click();
    await c.waitForURL('**/bags/**');
    await c.screenshot({ path: `${OUT}/09-bag-detail-ar.png` });
    await c.click('[data-testid=reserve]');
    await c.waitForURL('**/orders/**');
    code = (await c.locator('[data-testid=pickup-code]').textContent()).trim();
    const qr = await c.locator('img[alt*="' + code + '"]').count();
    await c.screenshot({ path: `${OUT}/10-confirmation-ar.png`, fullPage: true });
    record('2. Customer sees the bag on map and list, reserves it, gets a code', /^\d{4}$/.test(code) && qr === 1, `code ${code}, QR rendered: ${qr === 1}`);
    global.customerPage = c;
  } catch (e) { record('2. Customer sees the bag on map and list, reserves it, gets a code', false, String(e).slice(0, 300)); }

  // ── 3. Two customers reserving the last bag at once → only one succeeds ───
  try {
    // Make a 1-quantity bag via the API (as the new vendor) so both customers race for it.
    const tok = (await (await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ phone: vendorPhone, password: PASSWORD }) })).json()).token;
    const start = new Date(Date.now() + 3 * 3600e3).toISOString(); const end = new Date(Date.now() + 5 * 3600e3).toISOString();
    const bag = (await (await fetch(`${API}/vendor/bags`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${tok}` },
      body: JSON.stringify({ titleAr: 'آخر كيس', titleEn: 'Last bag', originalValue: 6000, price: 2500, quantity: 1, pickupStart: start, pickupEnd: end }) })).json()).bag;
    const p1 = await newPhone(browser, 'ar'); const p2 = await newPhone(browser, 'en');
    await login(p1, '0781000001'); await login(p2, '0771000002');
    await Promise.all([p1.goto(`${BASE}/bags/${bag.id}`), p2.goto(`${BASE}/bags/${bag.id}`)]);
    await Promise.all([p1.waitForSelector('[data-testid=reserve]:not([disabled])'), p2.waitForSelector('[data-testid=reserve]:not([disabled])')]);
    allow409 = true;
    await Promise.all([p1.click('[data-testid=reserve]'), p2.click('[data-testid=reserve]')]);
    await Promise.all([p1, p2].map((p) => p.waitForFunction(() => location.pathname.startsWith('/orders/') || !!document.querySelector('[role=alert]'))));
    allow409 = false;
    const won = [p1, p2].filter((p) => new URL(p.url()).pathname.startsWith('/orders/')).length;
    const loser = [p1, p2].find((p) => !new URL(p.url()).pathname.startsWith('/orders/'));
    const msg = loser ? await loser.locator('[role=alert]').first().textContent() : '';
    if (loser) await loser.screenshot({ path: `${OUT}/11-race-loser.png` });
    const left = (await (await fetch(`${API}/bags/${bag.id}`)).json()).bag.quantityLeft;
    record('3. Two customers reserving the last bag at once → only one succeeds', won === 1 && left === 0, `winners: ${won}, loser saw: "${msg?.trim()}", quantityLeft: ${left} (also covered by 6 API race tests)`);
  } catch (e) { record('3. Two customers reserving the last bag at once → only one succeeds', false, String(e).slice(0, 300)); }

  // ── 4. Vendor enters the code → order becomes COLLECTED ────────────────────
  try {
    const v = global.vendorPage;
    await v.goto(`${BASE}/vendor/pickups`);
    await v.fill('[data-testid=code-input]', code);
    await v.click('[data-testid=find-code]');
    await v.waitForSelector('[data-testid=found-order]');
    await v.screenshot({ path: `${OUT}/12-pickups-found-ar.png` });
    await v.click('[data-testid=mark-collected]');
    await v.waitForSelector('[data-testid=found-order]', { state: 'detached' });
    await v.screenshot({ path: `${OUT}/13-pickups-after-ar.png` });
    const c = global.customerPage;
    await c.goto(`${BASE}/orders`);
    const row = c.locator('[data-testid=order-row]', { hasText: bagTitle });
    await row.waitFor();
    const status = await row.textContent();
    await c.screenshot({ path: `${OUT}/14-my-orders-ar.png` });
    await row.click();
    await c.waitForSelector('[data-testid=rate-order]');
    await c.click('[data-testid=star-5]');
    await c.fill('textarea', 'خبز طازج وسعر ممتاز');
    await c.click('[data-testid=submit-rating]');
    await c.waitForSelector('[data-testid=rate-order]', { state: 'detached' });
    await c.screenshot({ path: `${OUT}/15-rated-ar.png`, fullPage: true });
    record('4. Vendor enters the code → order becomes COLLECTED', status.includes('تم الاستلام'), 'customer "My orders" shows تم الاستلام (Collected); customer then rated it 5★');
  } catch (e) { record('4. Vendor enters the code → order becomes COLLECTED', false, String(e).slice(0, 300)); }

  // ── 5 + 6. Every screen in Arabic RTL and English at 375px ────────────────
  const sweep = [];
  try {
    const anyBag = (await (await fetch(`${API}/bags`)).json()).bags[0];
    const roles = [
      { phone: null, pages: ['/', '/explore', '/explore?view=map', `/bags/${anyBag.id}`, `/shops/${anyBag.vendorId}`, '/login', '/signup', '/how-it-works', '/partners', '/faq', '/terms', '/privacy'] },
      { phone: '0781000001', pages: ['/orders', '/explore?hood=DABOUQ&cat=HOTEL'] },
      { phone: '0791000001', pages: ['/vendor', '/vendor/bags/new', '/vendor/pickups', '/vendor/profile'] },
      { phone: '0790000000', pages: ['/admin', '/admin?tab=APPROVED', `/admin/vendors/${anyBag.vendorId}`] },
    ];
    for (const lang of ['ar', 'en']) {
      for (const r of roles) {
        const p = await newPhone(browser, lang);
        if (r.phone) await login(p, r.phone);
        for (const pg of r.pages) {
          await p.goto(`${BASE}${pg}`, { waitUntil: 'networkidle' });
          await p.waitForTimeout(400);
          const res = await overflowCheck(p, `${lang} ${pg}`);
          res.dirOk = res.dir === (lang === 'ar' ? 'rtl' : 'ltr');
          sweep.push(res);
          await p.screenshot({ path: `${OUT}/sweep-${lang}-${pg.replace(/[^a-z0-9]+/gi, '_') || 'home'}.png` });
        }
        await p.context().close();
      }
    }
    // Empty state screenshot (no hotel in Dabouq) captured above.
    const ar = sweep.filter((s) => s.label.startsWith('ar'));
    const bad = sweep.filter((s) => !s.ok || !s.dirOk);
    record('5. Full app works in Arabic RTL with no broken layouts', ar.every((s) => s.ok && s.dirOk), `${ar.length} Arabic screens, dir=rtl on all; problems: ${JSON.stringify(bad.filter((s) => s.label.startsWith('ar')))}`);
    record('6. Works on a 375px-wide phone screen', bad.length === 0, `${sweep.length} screens (ar+en) without horizontal overflow; problems: ${JSON.stringify(bad)}`);
  } catch (e) { record('5/6. RTL + 375px sweep', false, String(e).slice(0, 300)); }

  // ── 7. No console errors; API returns clear error messages ─────────────────
  const r1 = await (await fetch(`${API}/orders`, { method: 'POST' })).json();
  const r2 = await (await fetch(`${API}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ phone: '123', password: '' }) })).json();
  const clear = r1.error?.code === 'UNAUTHORIZED' && r2.error?.code === 'VALIDATION_ERROR' && !!r2.error.message;
  record('7. No console errors; API returns clear error messages', consoleErrors.length === 0 && clear,
    `console errors: ${consoleErrors.length} (plus ${expectedNetwork.length} expected 409 network log from the race loser)${consoleErrors.length ? ' → ' + consoleErrors.slice(0, 5).join(' | ') : ''}; sample API error: ${JSON.stringify(r2.error)}`);

  fs.writeFileSync(`${OUT}/results.json`, JSON.stringify({ results, sweep, consoleErrors, expectedNetwork }, null, 2));
  await browser.close();
  process.exit(results.every((r) => r.ok) ? 0 : 1);
})();
