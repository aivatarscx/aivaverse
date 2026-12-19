import { chromium } from 'playwright-core';
const tries = [
  ['swiftshader-angle', ['--no-sandbox','--headless=new','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']],
  ['swiftshader-only', ['--no-sandbox','--headless=new','--enable-unsafe-swiftshader']],
  ['egl', ['--no-sandbox','--headless=new','--use-gl=egl','--enable-unsafe-swiftshader']],
];
for (const [name, args] of tries) {
  try {
    const b = await chromium.launch({ executablePath:'/usr/bin/google-chrome', args });
    const p = await b.newPage();
    await p.goto('data:text/html,<canvas id=c></canvas>');
    const r = await p.evaluate(()=>{ const c=document.getElementById('c'); const gl=c.getContext('webgl2')||c.getContext('webgl'); return gl? 'OK '+gl.getParameter(gl.VERSION)+' | '+gl.getParameter(gl.RENDERER) : 'NO WEBGL'; });
    console.log(name, '->', r);
    await b.close();
    if (r.startsWith('OK')) { console.log('WINNER:', name, JSON.stringify(args)); break; }
  } catch(e) { console.log(name, '-> ERR', e.message.slice(0,80)); }
}
