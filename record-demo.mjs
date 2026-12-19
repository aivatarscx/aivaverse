/**
 * Records the AivaVerse product demo as a video.
 *
 * The app is a WebGL app, so the recording runs Chrome on a virtual display
 * (Xvfb + llvmpipe) with software OpenGL — the same code path a user's browser
 * takes, just rendered in software.
 *
 *   node record-demo.mjs            # -> demo/ (mp4 + frames)
 *
 * Every frame is grabbed from a real running browser; nothing is mocked.
 */

import { chromium } from 'playwright-core';
import { mkdirSync, rmSync, writeFileSync, copyFileSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import path from 'node:path';

const OUT = path.resolve('demo');
const FRAMES = path.join(OUT, 'frames');
const W = 1600;
const H = 1000;
const FPS = 30;
const DISPLAY = process.env.DISPLAY_NUM || ':99';
const BASE = process.env.BASE || 'http://localhost:5173';

rmSync(OUT, { recursive: true, force: true });
mkdirSync(FRAMES, { recursive: true });

/* ------------------------------------------------------------------ */
/* virtual display                                                    */
/* ------------------------------------------------------------------ */

function hasXvfb() {
  return spawnSync('which', ['Xvfb']).status === 0;
}

async function startDisplay() {
  if (!hasXvfb()) {
    console.log('! Xvfb not found — falling back to headless (the 3D scene needs GL)');
    return null;
  }
  const p = spawn('Xvfb', [DISPLAY, '-screen', `0`, `${W}x${H}x24`, '-nolisten', 'tcp'], {
    stdio: 'ignore',
    detached: true,
  });
  p.unref();
  await new Promise((r) => setTimeout(r, 2500));
  console.log(`  display ${DISPLAY} up`);
  return p;
}

/* ------------------------------------------------------------------ */
/* capture                                                            */
/* ------------------------------------------------------------------ */

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: false,
  env: { ...process.env, DISPLAY, LIBGL_ALWAYS_SOFTWARE: '1' },
  args: [
    '--no-sandbox',
    '--ignore-gpu-blocklist',
    '--enable-gpu-rasterization',
    `--window-size=${W},${H}`,
    '--hide-scrollbars',
    '--autoplay-policy=no-user-gesture-required',
    '--use-fake-ui-for-media-stream',
  ],
});

const ctx = await browser.newContext({
  viewport: { width: W, height: H },
  deviceScaleFactor: 1,
  permissions: ['microphone'],
});
const page = await ctx.newPage();

let frameNo = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Grab a PNG frame (for ffmpeg) at the current moment. */
async function grab(label = '') {
  const file = path.join(FRAMES, `f${String(frameNo).padStart(4, '0')}.png`);
  await page.screenshot({ path: file });
  frameNo++;
  if (label) console.log(`  frame ${frameNo}  ${label}`);
  return file;
}

/**
 * Hold a still for `ms`.
 *
 * Software rendering makes a screenshot slow (~0.5-2s each), so waiting on the
 * clock would capture only one or two frames. Instead we take the shot once
 * and duplicate it for the requested duration — that keeps the on-screen
 * pacing exact, which is what matters for a voiceover track.
 */
async function hold(ms, label) {
  const shot = path.join(FRAMES, `f${String(frameNo).padStart(4, '0')}.png`);
  await page.screenshot({ path: shot });
  frameNo++;
  const n = Math.max(1, Math.round((ms / 1000) * FPS));
  for (let i = 1; i < n; i++) {
    const dup = path.join(FRAMES, `f${String(frameNo).padStart(4, '0')}.png`);
    copyFileSync(shot, dup);
    frameNo++;
  }
  if (label) console.log(`  ${n} frames  ${label}`);
}

console.log('\nAivaVerse demo recording');
await startDisplay();

/* ---- 1. Welcome ---- */
await page.goto(BASE, { waitUntil: 'networkidle' });
await sleep(3000);
await hold(3400, 'welcome');

/* ---- 2. Enter the world ---- */
await page.getByRole('button', { name: /Enter Demo World/i }).first().click();
await sleep(5000);
await hold(6600, 'the 3D town');

/* ---- 3. Look around: orbit the camera ---- */
const canvas = page.locator('canvas').first();
const box = await canvas.boundingBox();
if (box) {
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  for (let i = 0; i < 24; i++) {
    await page.mouse.move(cx + Math.sin(i / 5) * 210, cy - 40 + i * 1.5);
    await sleep(120);
    await hold(90, '');
  }
  await page.mouse.up();
}
await sleep(1200);

/* ---- 4. Follow my agent ---- */
await page.getByRole('button', { name: /Follow my agent/i }).first().click();
await sleep(3500);
await hold(2400, 'following the agent');

/* ---- 5. Live activity feed ---- */
await page.getByRole('button', { name: /Live activity/i }).first().click().catch(() => {});
await sleep(1500);
await hold(1800, 'live activity');
await page.keyboard.press('Escape');
await sleep(800);

/* ---- 6. The voice call — the new feature ---- */
await page.getByRole('button', { name: /Voice call/i }).first().click();
await sleep(4000);
await hold(4800, 'voice call opens');

/* pick a voice and show the language switching */
for (const voice of ['Mateo', 'Lin', 'Camille']) {
  await page.getByText(voice, { exact: true }).first().click();
  await sleep(3000);
  await hold(2600, `voice → ${voice}`);
}

/* type a question, get a spoken answer */
const input = page.locator('.sheet input').last();
await input.fill('who did you meet today?');
await input.press('Enter');
await sleep(4000);
await hold(5000, 'a turn in the call');

await sleep(1200);
await page.keyboard.press('Escape');
await sleep(1500);

/* ---- 7. The guided 10-scene tour ---- */
await page.getByRole('button', { name: /Guided tour/i }).first().click();
await sleep(2500);
for (let scene = 0; scene < 10; scene++) {
  await sleep(2600);
  await hold(900, `guided scene ${scene + 1}/10`);
}

/* ---- 8. Reports ---- */
await page.getByRole('button', { name: /Reports/i }).first().click().catch(() => {});
await sleep(2200);
await hold(3600, 'reports');
await page.keyboard.press('Escape');
await sleep(1200);

/* ---- 9. Friends ---- */
await page.getByRole('button', { name: /Friends/i }).first().click().catch(() => {});
await sleep(2200);
await hold(1800, 'friends');
await page.keyboard.press('Escape');
await sleep(1200);

/* ---- 10. End on the world ---- */
await sleep(1500);
await hold(3400, 'end card');

console.log(`\n${frameNo} frames captured`);

/* Build the mp4 from the frames with the system ffmpeg — full control over
   pacing, title cards and the closing beat. */
await ctx.close();
await browser.close();

writeFileSync(path.join(OUT, 'meta.txt'), `${frameNo} frames @ ${FPS}fps\n`);
console.log('done — run scripts/make-video.sh next');
