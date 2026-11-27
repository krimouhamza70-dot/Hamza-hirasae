const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  const url = 'file://' + path.resolve(__dirname, '../app/index.html');
  const routes = ['home','khutba','lessons','lessons/birr','fatwas','hadith','quran','quran/2/183','library','library/majmu/03/129','assistant','occasions','saved','settings'];
  for (const r of routes) {
    await p.goto(url + '#/' + r); await p.waitForTimeout(r.includes('majmu') ? 1500 : 400);
    const t = await p.$eval('main', m => m.innerText.slice(0, 80).replace(/\s+/g,' '));
    console.log(r.padEnd(22), '|', t);
  }
  await p.goto(url + '#/home'); await p.waitForTimeout(300);
  await p.screenshot({ path: process.argv[2] || '/tmp/claude-0/home.png' });
  console.log('ERRORS:', errs.length ? errs.join('\n') : 'none');
  await b.close();
})();
