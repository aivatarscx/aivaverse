/**
 * Records the footage for the AivaVerse advertisement.
 *
 * Different brief from record-demo.mjs: an ad needs tight, deliberate shots cut
 * to a voiceover, not a leisurely walkthrough. Each scene is captured into its
 * own frame folder at a duration derived from the VO line it sits under.
 *
 *   node record-ad.mjs
 *
 * Runs Chrome on the Xvfb display with software GL, same as the demo recorder.
 */

import { chromium } from 'playwright-core';
import { mkdirSync, rmSync, copyFileSync, readFileSync } from 'node:fs';
import path from 'node:path';

const W = 1600;
const H = 1000;
const FPS = 30;
const DISPLAY = ':99';
const BASE = 'http://localhost:5173';
const OUT = 'demo/ad';

/* Scene durations, derived from the voiceover cues (see scripts/ad-timeline.mjs).
   The picture is cut to the voice, never the reverse. */
const SCENES = JSON.parse(readFileSync(path.join(OUT, 'vo', 'cues.json'), 'utf8'));
const DUR = {};
{
  // Cue times chosen so each line lands after its visual has settled.
  const starts = { '01': 1.0, '02': 7.6, '03': 11.3, '04': 19.0, '05': 29.0, '06': 35.8 };
  const END = 40.5;
  const ids = Object.keys(starts);
  ids.forEach((id, i) => {
    const next = i + 1 < ids.length ? starts[ids[i + 1]] : END;
    DUR[id] = +(next - starts[id]).toFixed(3);
  });
  console.log('scene durations:', DUR);
}

rmSync(path.join(OUT, 'shots'), { recursive: true, force: true });

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: false,
  env: { ...process.env, DISPLAY, LIBGL_ALWAYS_SOFTWARE: '1' },
  args: [
    '--no-sandbox', '--ignore-gpu-blocklist', '--enable-gpu-rasterization',
    `--window-size=${W},${H}`, '--hide-scrollbars',
    '--autoplay-policy=no-user-gesture-required', '--use-fake-ui-for-media-stream',
  ],
});
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, permissions: ['microphone'] });
const page = await ctx.newPage();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Capture a shot for `sec` seconds into shots/<name>/ as a numbered sequence. */
async function shot(name, sec) {
  const dir = path.join(OUT, 'shots', name);
  mkdirSync(dir, { recursive: true });
  const first = path.join(dir, 'f0000.png');
  await page.screenshot({ path: first });
  const n = Math.max(1, Math.round(sec * FPS));
  for (let i = 1; i < n; i++) copyFileSync(first, path.join(dir, `f${String(i).padStart(4, '0')}.png`));
  console.log(`  ${name.padEnd(14)} ${n} frames (${sec}s)`);
  return n;
}

console.log('\nAivaVerse ad — capturing');

/* ---------------- enter the world ---------------- */
await page.goto(BASE, { waitUntil: 'networkidle' });
await sleep(3500);
await page.getByRole('button', { name: /Enter Demo World/i }).first().click();
await sleep(6000);

/* Scene 1 — the hook: a town where agents just wander. */
await shot('s1', DUR['01']);

/* Scene 2 — the twist: start the guided tour so agents begin to approach. */
await page.getByRole('button', { name: /Guided tour/i }).first().click();
await sleep(5200);            // scenes 1-2 of the tour: intro + agent card
await shot('s2', DUR['02']);

/* Scene 3 — the reveal: the café meeting, speech bubbles, interests shared. */
await sleep(4200);            // into scenes 3-5: approach + conversation
await shot('s3', DUR['03']);

/* Scene 5 — the payoff: the discovery notification and the report.
   (Captured before scene 4 because the tour is already running.) */
await sleep(9800);            // scenes 6-10: friendship, opportunity, report
await shot('s5a', 3.2);
await page.keyboard.press('Escape');
await sleep(1200);
await page.getByRole('button', { name: /Reports/i }).first().click().catch(() => {});
await sleep(2000);
await shot('s5b', DUR['05'] - 3.2);
await page.keyboard.press('Escape');
await sleep(1500);

/* Scene 4 — the feature: the voice call, the picker, a switch, a turn. */
await page.getByRole('button', { name: /Voice call/i }).first().click();
await sleep(3200);
await shot('s4a', 3.0);                       // the call sheet, greeting
await page.getByText('Lin', { exact: true }).first().click();
await sleep(2600);
await shot('s4b', 3.2);                       // switched to Mandarin
const input = page.locator('.sheet input').last();
await input.fill('who did you meet today?');
await input.press('Enter');
await sleep(3000);
await shot('s4c', DUR['04'] - 3.0 - 3.2);     // the spoken turn
await page.keyboard.press('Escape');
await sleep(1500);

/* Scene 6 — the call to action: a clean wide shot of the town. */
await page.getByRole('button', { name: /Stop following/i }).first().click().catch(() => {});
await sleep(1500);
await shot('s6', DUR['06']);

console.log('\ncaptured. next: scripts/ad-build.sh');
await ctx.close();
await browser.close();
