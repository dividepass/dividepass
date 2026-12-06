/* Smoke test temporário da home mobile (não versionar).
 * Sobe com: npm run dev -- --port 5174
 * Roda com: node tmp-qa-home.cjs
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE_URL = process.env.QA_BASE_URL || 'http://127.0.0.1:5174';
const cfg = {};
fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8').split(/\r?\n/).forEach((line) => {
  const m = line.match(/^\s*([^#=]+)=(.*)$/);
  if (m) cfg[m[1].trim()] = m[2].trim();
});
const BASE = cfg.VITE_SUPABASE_URL;
const ANON = cfg.VITE_SUPABASE_ANON_KEY;
const REF = new URL(BASE).hostname.split('.')[0];
const SESSION_KEY = `sb-${REF}-auth-token`;

const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok });
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}${detail ? ` - ${detail}` : ''}`);
};

(async () => {
  const login = await fetch(`${BASE}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: ANON, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: cfg.QA_EMAIL || process.env.QA_EMAIL,
      password: cfg.QA_PASSWORD || process.env.QA_PASSWORD,
    }),
  });
  const body = await login.json().catch(() => ({}));
  if (!body.access_token) {
    console.error('sem sessao da conta QA:', login.status);
    process.exit(1);
  }

  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const erros = [];
  page.on('pageerror', (e) => erros.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });

  await page.addInitScript(([key, value]) => {
    window.localStorage.setItem(key, value);
    window.sessionStorage.setItem('dp_push_gate_skipped', '1');
  }, [SESSION_KEY, JSON.stringify({
    access_token: body.access_token,
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    refresh_token: body.refresh_token,
    user: body.user,
  })]);

  await page.route('**/rest/v1/users**', async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    const res = await route.fetch();
    const json = await res.json().catch(() => null);
    const remendar = (u) => (u && typeof u === 'object'
      ? { ...u, onboarding_completed_at: u.onboarding_completed_at || '2026-01-01T00:00:00Z', avatar_url: u.avatar_url || '/avatars/avatar-03.svg' }
      : u);
    const out = Array.isArray(json) ? json.map(remendar) : remendar(json);
    return route.fulfill({
      status: res.status(),
      contentType: 'application/json',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: JSON.stringify(out),
    });
  });

  await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1800);

  check('abre em /dashboard (nao foi para /onboarding)', !page.url().includes('/onboarding'), page.url());

  const bottomNav = page.locator('.dp-bottom-nav');
  check('barra inferior existe no mobile', (await bottomNav.count()) === 1, `count=${await bottomNav.count()}`);
  check('barra inferior visivel', (await bottomNav.isVisible().catch(() => false)), '');

  const navItems = await page.locator('.dp-bottom-nav-item').allInnerTexts().catch(() => []);
  check('barra inferior tem 5 itens com nome',
    navItems.length === 5 && navItems.every((t) => t.trim().length > 0),
    navItems.join(' | '));

  const credLink = page.locator('header a[href="/dashboard/credentials"]');
  check('credenciais acessiveis no header mobile', (await credLink.count()) === 1, '');

  check('categorias na home', (await page.locator('.home-categories').count()) === 1, '');
  check('atalhos na home', (await page.locator('.quick-shortcuts').count()) === 1, '');
  check('secao meus grupos na home', (await page.locator('.mgs').count()) === 1, '');

  const overflow = await page.evaluate(() => ({
    doc: document.documentElement.scrollWidth,
    win: window.innerWidth,
  }));
  check('sem rolagem horizontal no mobile', overflow.doc <= overflow.win + 1,
    `doc=${overflow.doc} win=${overflow.win}`);

  fs.mkdirSync(path.join(__dirname, '..', 'qa-out'), { recursive: true });
  await page.screenshot({ path: path.join(__dirname, '..', 'qa-out', 'home-mobile.png'), fullPage: true });

  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.waitForTimeout(700);
  const navDesktop = await bottomNav.isVisible().catch(() => false);
  check('barra inferior some no desktop', !navDesktop, '');
  const sidebar = page.locator('aside');
  check('menu lateral permanece no desktop', (await sidebar.count()) === 1 && (await sidebar.isVisible()), '');

  check('sem erro de JS no console', erros.length === 0, erros.slice(0, 3).join(' | '));

  await browser.close();
  const falhou = results.filter((r) => !r.ok);
  console.log(`\n${results.length - falhou.length}/${results.length} checks OK`);
  process.exit(falhou.length ? 1 : 0);
})().catch((e) => {
  console.error('erro no smoke:', e);
  process.exit(1);
});
