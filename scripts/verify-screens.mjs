#!/usr/bin/env node
// Standard screen verification: build must exist (dist/), then capture the
// main screens at phone-landscape 915x412 into shots-verify/.
// Usage: npm run build && npm run verify:screens
// Requires playwright-core (dev tool): npm i -D playwright-core
// and a Chromium headless shell (Playwright cache or CHROME_PATH env).
import { spawn, execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'shots-verify');
const dist = path.join(root, 'dist');
if (!fs.existsSync(path.join(dist, 'index.html'))) {
  console.error('dist/ not found — run `npm run build` first.');
  process.exit(1);
}

let chromium;
try {
  ({ chromium } = await import('playwright-core'));
} catch {
  const candidates = [
    path.join(root, '..', 'phone-test', 'node_modules', 'playwright-core', 'index.mjs'),
    process.env.PLAYWRIGHT_CORE,
  ].filter(Boolean);
  let loaded = false;
  for (const c of candidates) {
    if (fs.existsSync(c)) { ({ chromium } = await import(c)); loaded = true; break; }
  }
  if (!loaded) {
    console.error('playwright-core not found. Install: npm i -D playwright-core');
    process.exit(1);
  }
}

fs.mkdirSync(outDir, { recursive: true });
// Seed a test-mode save so verification starts at the home screen.
const save = execSync('npx tsx scripts/gen-test-save.ts', { cwd: root, encoding: 'utf8' }).trim().split('\n').pop();

const PORT = 8941 + Math.floor(Math.random() * 200);
const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', dist]);
for (let i = 0; i < 30; i++) {
  try { const r = await fetch(`http://localhost:${PORT}/`); if (r.ok) break; } catch { /* retry */ }
  await new Promise((r) => setTimeout(r, 500));
}
const exe = process.env.CHROME_PATH
  || process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1148/chrome-linux/headless_shell';
const browser = await chromium.launch({ executablePath: exe, args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 915, height: 412 } });
await page.addInitScript((s) => { localStorage.setItem('office_idle_war_rooms_v3', s); }, save);

const errs = [];
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
page.on('pageerror', (e) => errs.push('PAGEERR ' + String(e).slice(0, 160)));

const shot = async (n) => { await page.screenshot({ path: path.join(outDir, n + '.png') }); console.log('shot', n); };
const clickText = async (reSrc) => page.evaluate((src) => {
  const re = new RegExp(src, 'i');
  const els = [...document.querySelectorAll('button')].filter((e) => e.offsetParent !== null);
  const el = els.find((e) => re.test((e.textContent || '').trim()));
  if (el) { el.click(); return (el.textContent || '').trim().slice(0, 40); }
  return null;
}, reSrc);

await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle', timeout: 60000 });
await page.waitForTimeout(3000); await shot('01-start');
for (let i = 0; i < 6; i++) {
  const c = await clickText('^(CHƠI|Tiếp tục|Hoàn thành|Bỏ qua|Skip|Đóng|OK|Tiếp)$');
  await page.waitForTimeout(1000);
  if (!c) break;
}
// Pixi rooms paint slowly in headless (atlas + rigs on SwiftShader);
// wait until the rooms canvas has actually painted (screenshot grows).
for (let i = 0; i < 10; i++) {
  await page.waitForTimeout(3000);
  const buf = await page.screenshot();
  if (buf.length > 90000) break;
}
await shot('02-home');
await clickText('Chiến Dịch'); await page.waitForTimeout(1800); await shot('03-campaign-map');
await page.mouse.click(85, 320); await page.waitForTimeout(1200); await shot('04-stage-detail');
await clickText('CHỌN ĐỘI HÌNH'); await page.waitForTimeout(2500); await shot('05-battle-prep');
await clickText('Bắt Đầu Đánh');
await page.waitForTimeout(6000); await shot('06-battle');
await page.waitForTimeout(9000); await shot('07-battle-late');

const realErrs = errs.filter((e) => !/ERR_TUNNEL|ERR_CONNECTION|ERR_INSUFFICIENT/.test(e));
console.log('console errors (real):', realErrs.slice(0, 10));
await browser.close();
srv.kill();
if (realErrs.length) { console.error('VERIFY FAILED: page errors present'); process.exit(1); }
console.log('VERIFY PASSED: screens captured in shots-verify/');
