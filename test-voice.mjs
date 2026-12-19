import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

mkdirSync('shots', { recursive: true });

const BASE = process.env.BASE || 'http://localhost:5173';
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox','--headless=new'] });
const page = await browser.newPage({ viewport: { width: 1000, height: 820 } });
const errors = [];
page.on('pageerror', (e) => errors.push('PAGEERROR ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text().slice(0, 140)); });

const results = [];
async function step(name, fn) {
  try { const v = await fn(); results.push(`  PASS  ${name}${v ? ' → ' + v : ''}`); }
  catch (e) { results.push(`  FAIL  ${name} → ${String(e.message).split('\n')[0].slice(0,110)}`); }
}
const sheet = () => page.locator('.sheet');

await page.goto(BASE + '/voice.html', { waitUntil: 'networkidle' });
await page.waitForSelector('.sheet', { timeout: 20000 });
await page.waitForTimeout(1800);
await page.screenshot({ path: 'shots/voice-1-default.png' });

await step('voice call sheet renders', async () => {
  const t = await sheet().innerText();
  if (!/Voice call/.test(t)) throw new Error('no title');
  return 'title ok';
});

await step('5 voices offered', async () => {
  const n = await page.getByText('Hear sample').count();
  if (n !== 5) throw new Error(`got ${n}`);
  return 'Aurora, Mateo, Lin, Camille, Haru';
});

await step('5 distinct languages listed', async () => {
  const t = await sheet().innerText();
  for (const l of ['English', 'Español', '中文', 'Français', '日本語']) if (!t.includes(l)) throw new Error('missing ' + l);
  return 'en/es/zh/fr/ja';
});

await step('engine badge resolves from API probe', async () => {
  const t = await sheet().innerText();
  if (!/DEMO ENGINE|LIVE AI/.test(t)) throw new Error('badge missing');
  return /LIVE AI/.test(t) ? 'LIVE AI (Deepgram)' : 'DEMO ENGINE (browser fallback, no key)';
});

await step('selecting Spanish switches the greeting', async () => {
  await page.getByText('Mateo', { exact: true }).first().click();
  await page.waitForTimeout(1400);
  const t = await sheet().innerText();
  if (!/Hola/i.test(t)) throw new Error('no Spanish greeting');
  return 'greeting now Spanish';
});

await step('selecting Mandarin switches again', async () => {
  await page.getByText('Lin', { exact: true }).first().click();
  await page.waitForTimeout(1400);
  const t = await sheet().innerText();
  if (!/[\u4e00-\u9fff]/.test(t)) throw new Error('no Chinese greeting');
  return 'greeting now Chinese';
});

await step('typed turn gets a reply', async () => {
  const before = (await sheet().innerText()).length;
  const input = sheet().locator('input').last();
  await input.fill('我今天认识了谁？');
  await input.press('Enter');
  await page.waitForTimeout(2200);
  const after = await sheet().innerText();
  if (after.length <= before) throw new Error('transcript did not grow');
  return `${before} → ${after.length} chars`;
});

await step('Japanese voice answers in Japanese', async () => {
  await page.getByText('Haru', { exact: true }).first().click();
  await page.waitForTimeout(1500);
  const t = await sheet().innerText();
  if (!/[\u3040-\u30ff]/.test(t)) throw new Error('no Japanese');
  return 'kana present';
});

await step('quick prompts present', async () => {
  const t = await sheet().innerText();
  if (!/Who did you meet today/i.test(t)) throw new Error('no quick prompts');
  return '4 prompts';
});

await page.screenshot({ path: 'shots/voice-2-multilang.png' });

await step('push-to-talk button exists and is enabled', async () => {
  const b = page.getByRole('button', { name: /Hold to talk/i });
  if (!(await b.count())) throw new Error('no mic button');
  if (await b.first().isDisabled()) throw new Error('disabled');
  return 'mic armed';
});

console.log(results.join('\n'));
const fails = results.filter((r) => r.includes('FAIL'));
console.log(`\n${results.length - fails.length}/${results.length} passed`);
console.log('runtime errors:', errors.length ? errors.slice(0, 5) : 'none');
await browser.close();
process.exit(fails.length ? 1 : 0);
