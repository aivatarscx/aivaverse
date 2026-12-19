import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';

const platform = process.argv.includes('--platform') ? process.argv[process.argv.indexOf('--platform')+1] : 'tiktok';
const fps = Number(process.argv.includes('--fps') ? process.argv[process.argv.indexOf('--fps')+1] : 30);
const outDir = process.argv.includes('--out') ? process.argv[process.argv.indexOf('--out')+1] : `frames/${platform}`;
const preview = process.argv.includes('--preview');
const scale = Number(process.argv.includes('--scale') ? process.argv[process.argv.indexOf('--scale')+1] : 1.5);
const fromT = Number(process.argv.includes('--from') ? process.argv[process.argv.indexOf('--from')+1] : 0);
const toT = Number(process.argv.includes('--to') ? process.argv[process.argv.indexOf('--to')+1] : -1);

const browser = await chromium.launch({
  executablePath: '/usr/bin/google-chrome',
  args: ['--no-sandbox','--headless=new','--force-color-profile=srgb',
         '--font-render-hinting=none','--disable-lcd-text','--hide-scrollbars'],
});
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: scale });
page.on('pageerror', e => console.error('PAGEERROR', e.message.slice(0,160)));

const url = `http://localhost:5173/video/stage.html?p=${platform}`;
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.READY === true, null, { timeout: 30000 });
const total = await page.evaluate(() => window.TOTAL);
console.log(`platform=${platform} total=${total}s fps=${fps} scale=${scale}`);

fs.mkdirSync(outDir, { recursive: true });

if (preview) {
  const shots = [0.9, 2.6, 5.6, 9.8, 14.0, 17.2, 20.9, 26.0, 29.0, total - 0.4];
  for (const t of shots) {
    await page.evaluate((tt) => window.renderAt(tt), t);
    await page.waitForTimeout(120);
    await page.screenshot({ path: `preview/${platform}-${t.toFixed(1)}.png` });
  }
  console.log('preview frames written');
} else {
  const n = toT > 0 ? Math.round(toT * fps) : Math.round(total * fps);
  const start = Math.round(fromT * fps);
  const t0 = Date.now();
  for (let i = start; i < n; i++) {
    await page.evaluate((tt) => window.renderAt(tt), i / fps);
    await page.screenshot({ path: path.join(outDir, `f${String(i).padStart(5,'0')}.jpg`), type: 'jpeg', quality: 95 });
    if (i % 60 === 0) process.stdout.write(`\r  frame ${i}/${n}  ${((Date.now()-t0)/1000).toFixed(0)}s`);
  }
  console.log(`\r  ${n-start} frames in ${((Date.now()-t0)/1000).toFixed(0)}s`);
}
await browser.close();
