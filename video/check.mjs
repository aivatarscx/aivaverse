import { chromium } from 'playwright-core';
const times = process.argv.slice(2).map(Number);
const b = await chromium.launch({ executablePath:'/usr/bin/google-chrome', args:['--no-sandbox','--headless=new','--force-color-profile=srgb'] });
const p = await b.newPage({ viewport:{width:1080,height:1920}, deviceScaleFactor:0.5 });
await p.goto('http://localhost:5173/video/stage.html?p=tiktok',{waitUntil:'networkidle'});
await p.waitForFunction(()=>window.READY===true);
for (const t of times){
  await p.evaluate(tt=>window.renderAt(tt), t);
  await p.waitForTimeout(80);
  await p.screenshot({ path:`preview/t${t.toFixed(2)}.png` });
}
await b.close(); process.exit(0);
