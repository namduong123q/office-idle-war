#!/usr/bin/env node
// Evidence shots for the ×1/×10/MAX room-upgrade fix (Chu chốt 4/12/2026).
// Seeds deterministic saves (Security room lv8) and captures the upgrade bar
// at phone-landscape 915x412 in four states, asserting the DOM text of the
// upgrade button each time. The ×10 scenario also clicks through and verifies
// the saved state (level + cash deducted) end to end.
// Usage: npm run build && node scripts/shot-room-upgrade.mjs [x1|x10|max|broke|all]
import { spawn, execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'evidence', 'upgrade-batch-2026-12-04');
fs.mkdirSync(outDir, { recursive: true });
const only = process.argv[2] || 'all';

let chromium;
try {
  ({ chromium } = await import('playwright-core'));
} catch {
  const c = path.join(root, '..', 'phone-test', 'node_modules', 'playwright-core', 'index.mjs');
  ({ chromium } = await import(c));
}

const baseSave = JSON.parse(
  execSync('npx tsx scripts/gen-test-save.ts', { cwd: root, encoding: 'utf8' }).trim().split('\n').pop()
);

// Security per-level costs from lv8: 34,39,46,53,61,71,83,96,111…
// ×10 with $232 buys 4 levels ($172); MAX with $500 buys 8 levels ($483).
const SEC_IDX = baseSave.rooms.findIndex((r) => r.id === 'security');
function makeSave({ cash, batch }) {
  const st = JSON.parse(JSON.stringify(baseSave));
  const now = Date.now();
  st.cash = cash;
  st.upgradeBatch = batch;
  st.activeRoomIndex = SEC_IDX;
  st.language = 'vi';
  st.tutorialStep = 3;
  st.rooms[SEC_IDX].level = 8;
  st.rooms[SEC_IDX].storedCash = 0;
  st.rooms[SEC_IDX].unlocked = true;
  const g = st.branches.global;
  g.cash = cash;
  g.lastSeenAt = now;
  const gIdx = g.rooms.findIndex((r) => r.id === 'security');
  g.rooms[gIdx].level = 8;
  g.rooms[gIdx].storedCash = 0;
  g.rooms[gIdx].unlocked = true;
  return JSON.stringify(st);
}

const PORT = 8941 + Math.floor(Math.random() * 200);
const srv = spawn('python3', ['-m', 'http.server', String(PORT), '--directory', path.join(root, 'dist')]);
for (let i = 0; i < 30; i++) {
  try { const r = await fetch(`http://localhost:${PORT}/`); if (r.ok) break; } catch { /* retry */ }
  await new Promise((r) => setTimeout(r, 500));
}
const exe = process.env.CHROME_PATH
  || process.env.HOME + '/.cache/ms-playwright/chromium_headless_shell-1148/chrome-linux/headless_shell';
const browser = await chromium.launch({ executablePath: exe, args: ['--autoplay-policy=no-user-gesture-required'] });

let failures = 0;
const check = (name, cond, extra = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${extra ? ` — ${extra}` : ''}`);
  if (!cond) failures++;
};

async function openScenario(saveJson) {
  const ctx = await browser.newContext({ viewport: { width: 915, height: 412 } });
  const page = await ctx.newPage();
  await page.addInitScript((s) => { localStorage.setItem('office_idle_war_rooms_v3', s); }, saveJson);
  let ready = false;
  for (let attempt = 0; attempt < 3 && !ready; attempt++) {
    try {
      await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'commit', timeout: 45000 });
    } catch { /* fall through to selector wait / retry */ }
    await page.waitForTimeout(2500);
    for (let i = 0; i < 6; i++) {
      const c = await page.evaluate(() => {
        const els = [...document.querySelectorAll('button')].filter((e) => e.offsetParent !== null);
        const el = els.find((e) => /^(CHƠI|Tiếp tục|Hoàn thành|Bỏ qua|Skip|Đóng|OK|Tiếp)$/i.test((e.textContent || '').trim()));
        if (el) { el.click(); return true; }
        return false;
      }).catch(() => false);
      await page.waitForTimeout(800);
      if (!c) break;
    }
    ready = await page.waitForSelector('[data-testid="room-upgrade-btn"]', { timeout: 15000 }).then(() => true).catch(() => false);
    if (!ready) console.log(`retry openScenario attempt ${attempt + 1}`);
  }
  if (!ready) throw new Error('upgrade button never appeared');
  await page.waitForTimeout(1200);
  return { ctx, page };
}

async function readUpgrade(page) {
  return page.evaluate(() => {
    const span = document.querySelector('[data-testid="room-upgrade-btn"]');
    const btn = span?.closest('button');
    const reason = document.querySelector('[data-testid="upgrade-blocked-reason"]');
    const batchBtns = [...document.querySelectorAll('button[data-batch]')].map((b) => ({
      batch: b.getAttribute('data-batch'),
      title: b.getAttribute('title'),
      active: b.className.includes('bg-[#FFB703]'),
    }));
    return {
      text: (span?.textContent || '').replace(/\s+/g, ' ').trim(),
      disabled: btn ? btn.disabled : null,
      reason: reason ? reason.textContent.trim() : '',
      batchBtns,
    };
  });
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(outDir, name + '.png') });
  await page.screenshot({ path: path.join(outDir, name + '-bar.png'), clip: { x: 0, y: 258, width: 915, height: 104 } });
  console.log('shot', name);
}

if (only === 'all' || only === 'x1') {
  const { ctx, page } = await openScenario(makeSave({ cash: 5000, batch: 1 }));
  const u = await readUpgrade(page);
  console.log('[×1]', JSON.stringify(u));
  check('×1 shows $34 and Cấp 8 → 9 (+1)', u.text.includes('$34') && u.text.includes('Cấp 8 → 9') && u.text.includes('(+1)'), u.text);
  check('×1 button enabled', u.disabled === false);
  await shot(page, '01-x1');
  await ctx.close();
}

if (only === 'all' || only === 'x10') {
  const { ctx, page } = await openScenario(makeSave({ cash: 232, batch: 10 }));
  const u = await readUpgrade(page);
  console.log('[×10]', JSON.stringify(u));
  check('×10 partial shows $172 and Cấp 8 → 12 (+4)', u.text.includes('$172') && u.text.includes('Cấp 8 → 12') && u.text.includes('(+4)'), u.text);
  check('×10 partial button enabled (not locked for full 10)', u.disabled === false);
  await shot(page, '02-x10-partial');
  await page.evaluate(() => document.querySelector('[data-testid="room-upgrade-btn"]')?.closest('button')?.click());
  await page.waitForTimeout(1500);
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('office_idle_war_rooms_v3')));
  const secRoom = saved.rooms.find((r) => r.id === 'security');
  console.log('[×10 after click] roomLevel=', secRoom.level, 'cash=', saved.cash);
  check('×10 click-through: room 8 → 12', secRoom.level === 12, `level=${secRoom.level}`);
  check('×10 click-through: cash 232 → 60 (deducted exactly $172)', saved.cash === 60, `cash=${saved.cash}`);
  const u2 = await readUpgrade(page);
  console.log('[×10 after]', JSON.stringify(u2));
  check('after purchase: next level $61 unaffordable, reason Thiếu $1', u2.disabled === true && u2.reason.includes('Thiếu $1'), `${u2.text} | ${u2.reason}`);
  await shot(page, '03-x10-after-buy');
  await ctx.close();
}

if (only === 'all' || only === 'max') {
  const { ctx, page } = await openScenario(makeSave({ cash: 500, batch: 'MAX' }));
  const u = await readUpgrade(page);
  console.log('[MAX]', JSON.stringify(u));
  check('MAX shows $483 and Cấp 8 → 16 (+8)', u.text.includes('$483') && u.text.includes('Cấp 8 → 16') && u.text.includes('(+8)'), u.text);
  check('MAX button enabled', u.disabled === false);
  await shot(page, '04-max');
  await ctx.close();
}

if (only === 'all' || only === 'broke') {
  const { ctx, page } = await openScenario(makeSave({ cash: 20, batch: 10 }));
  const u = await readUpgrade(page);
  console.log('[broke]', JSON.stringify(u));
  check('broke: button disabled', u.disabled === true);
  check('broke: reason Thiếu $14 (next level $34)', u.reason.includes('Thiếu $14'), u.reason);
  check('broke: shows next-level price $34 and target Cấp 8 → 9', u.text.includes('$34') && u.text.includes('Cấp 8 → 9'), u.text);
  await shot(page, '05-insufficient');
  await ctx.close();
}

await browser.close();
srv.kill();
if (failures > 0) { console.error(`SHOT VERIFY FAILED: ${failures} failure(s)`); process.exit(1); }
console.log('SHOT VERIFY PASSED: ×1/×10/MAX/insufficient captured at 915x412.');
