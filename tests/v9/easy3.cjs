/*
 * VERNISSAGE × FORMIQ EASY 3.0 — сайт со встроенным конструктором (только EASY, без STUDIO PRO):
 *   главная → «3D-конструктор» → фрейм EASY 3.0 → смена вида мебели → «Конструктор на весь экран» (проект переезжает)
 *   → «На сайт салона» (возврат, проект сохранён) → полноэкранный режим внутри фрейма → казахская версия (язык во фрейме).
 * Запуск:  node tests/v9/easy3.cjs <URL сайта> [chromium,webkit]     SHOTS=/папка — снимки каждого шага
 * Размеры: компьютер 1440×900, iPad 820×1180 и iPhone 390×844 (касание). Код выхода 1 при проваленной проверке.
 */
const pw = require('playwright');
const path = require('path');
const BASE = (process.argv[2] || 'http://127.0.0.1:4321/vernissage2.0/').replace(/\/?$/, '/');
const ENGINES = (process.argv[3] || 'chromium,webkit').split(',');
const SHOTS = process.env.SHOTS || '';
const rows = []; let failed = 0;
const ok = (c, n, i = '') => { rows.push(`${c ? '✓' : '✗'} ${n}${i ? ' — ' + i : ''}`); if (!c) failed++; return c; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const same = (a, b) => { const x = new URL(a), y = new URL(b); return x.origin === y.origin && x.pathname === y.pathname; };
const SIZES = [[1440, 900, 'ПК'], [820, 1180, 'iPad'], [390, 844, 'iPhone']];

async function run(engine, w, h, label) {
  const E = (s) => `[${engine} ${label} ${w}] ${s}`;
  const opts = engine === 'chromium' ? { executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'] } : {};
  const browser = await pw[engine].launch(opts);
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 1000 });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/vercel\.live|_vercel|feedback|favicon|ERR_TUNNEL_CONNECTION_FAILED|status of 403/i.test(m.text() + (m.location()?.url || ''))) errs.push(m.text().slice(0, 140)); });
  const shot = async (n) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `${engine}-${label}-${n}.png`) }).catch(() => {}); };
  try {
    // 1. главная → конструктор
    await p.goto(BASE, { waitUntil: 'load' }); await sleep(1200);
    ok(!!(await p.locator('h1').first().innerText()), E('главная открылась'));
    await shot('1-home');
    const toBuilder = async () => { const ls = p.locator('a[href$="create-3d/"]'); const n = await ls.count(); for (let i = 0; i < n; i++) { const l = ls.nth(i); if (await l.isVisible()) return l; } const l = ls.last(); await l.scrollIntoViewIfNeeded(); return l; };
    const link = await toBuilder();
    await Promise.all([p.waitForURL(/create-3d\/$/, { timeout: 20000 }), link.click()]);
    ok(true, E('главная → «3D-конструктор»'), p.url().replace(BASE, '/'));
    // 2. фрейм EASY 3.0
    const fl = p.frameLocator('#c3-frame');
    await fl.locator('.e2').waitFor({ timeout: 60000 }); await sleep(2500);
    const inside = await fl.locator('body').innerText();
    const rails = await fl.locator('[data-rail-btn]').count();
    ok(rails >= 4, E('фрейм: EASY 3.0 с боковыми панелями'), `панелей ${rails}`);
    ok(!/STUDIO|Professional|PRO-режим|Вход для сотрудников|Войти/.test(inside) && (await fl.locator('[data-mode], .e2-mode').count()) === 0, E('фрейм: STUDIO PRO нет, входа и регистрации нет'));
    ok((await fl.locator('.e2-brand').count()) === 0 || !(await fl.locator('.e2-brand').isVisible()), E('фрейм: логотип и язык не дублируют шапку сайта'));
    await shot('2-frame');
    // 3. своё изменение: шкаф
    await fl.getByRole('button', { name: /^Шкафы$/ }).first().click(); await sleep(2000);
    ok((await fl.locator('.e2[data-type="wardrobe"]').count()) === 1, E('фрейм: выбран шкаф'));
    // 4. «на весь экран» с сайта: проект переезжает
    let full = p.locator('[data-full]:visible').first();
    if (!(await full.count())) { await p.locator('[data-menu-open]').click(); await sleep(500); full = p.locator('[data-full]:visible').first(); }
    await Promise.all([p.waitForURL((u) => !u.href.startsWith(BASE) || u.origin !== new URL(BASE).origin, { timeout: 25000 }), full.click()]);
    await p.locator('.e2').waitFor({ timeout: 60000 }); await sleep(2500);
    const u = new URL(p.url());
    ok(u.searchParams.get('embed') === null && !(await p.evaluate(() => document.documentElement.dataset.embed)), E('полный экран: конструктор открыт отдельно, без встраивания'), u.origin + u.pathname);
    ok((await p.locator('.e2[data-type="wardrobe"]').count()) === 1, E('полный экран: проект перенесён (шкаф)'));
    ok(/STUDIO|Вход для сотрудников/.test(await p.locator('body').innerText()) === false, E('полный экран: STUDIO PRO нет'));
    await shot('3-full');
    // 5. «На сайт салона» — возврат, проект остаётся
    const back = p.locator('a.brand-home').first();
    ok(await back.isVisible(), E('полный экран: «На сайт салона» есть'));
    await Promise.all([p.waitForURL((x) => same(x.href, BASE), { timeout: 25000 }), back.click()]);
    ok(same(p.url(), BASE), E('возврат на сайт'), p.url().replace(BASE, '/'));
    // 6. снова конструктор: проект сохранился
    await sleep(1000);
    const link2 = await toBuilder();
    await Promise.all([p.waitForURL(/create-3d\/$/, { timeout: 20000 }), link2.click()]);
    await fl.locator('.e2').waitFor({ timeout: 60000 }); await sleep(2500);
    ok((await fl.locator('.e2[data-type="wardrobe"]').count()) === 1, E('снова конструктор: проект сохранился'));
    // 7. полноэкранный режим внутри фрейма
    const fb = fl.locator('[data-fullscreen]').first();
    if (await fb.isVisible().catch(() => false)) {
      await fb.click(); await sleep(900);
      ok((await fl.locator('.e2[data-full]').count()) === 1, E('фрейм: полноэкранный режим включается'));
      await shot('4-frame-full');
      await fb.click().catch(() => {}); await sleep(600);
      ok((await fl.locator('.e2[data-full]').count()) === 0, E('фрейм: выход из полноэкранного режима'));
    } else ok(false, E('фрейм: кнопка «Во весь экран» не найдена'));
    // 8. казахский: язык сайта → язык фрейма
    await p.goto(BASE + 'kk/create-3d/?start=kitchen', { waitUntil: 'load' });
    await fl.locator('.e2').waitFor({ timeout: 60000 }); await sleep(2500);
    const src = await p.$eval('#c3-frame', (f) => f.src);
    const kk = await fl.locator('body').innerText();
    ok(/lang=kk/.test(src) && (await fl.locator('html').getAttribute('lang').catch(() => null)) !== 'ru', E('казахская версия: фрейм открыт на казахском'), kk.slice(0, 40).replace(/\n/g, ' '));
    await shot('5-kk');
    // 9. русская версия по ссылке категории с планировкой
    await p.goto(BASE + 'create-3d/?start=kitchen&layout=island&finish=walnut', { waitUntil: 'load' });
    await fl.locator('.e2').waitFor({ timeout: 60000 }); await sleep(2500);
    ok((await fl.locator('.e2[data-type="kitchen"]').count()) === 1, E('ссылка из каталога: кухня с выбранной планировкой'));
    ok(errs.length === 0, E('ошибок JavaScript и консоли нет'), errs.slice(0, 2).join(' | '));
  } catch (e) { ok(false, E('путь прерван'), String(e.message).split('\n')[0]); await shot('error'); }
  await browser.close();
}
(async () => {
  console.log('EASY 3.0 на сайте:', BASE);
  for (const engine of ENGINES) for (const [w, h, label] of SIZES) await run(engine, w, h, label);
  console.log(rows.join('\n')); console.log(`\nИтог: ${rows.length - failed}/${rows.length}`);
  process.exit(failed ? 1 : 0);
})();
