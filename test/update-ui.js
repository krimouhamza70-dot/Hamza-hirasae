// اختبار زر «التحقق من وجود إصدار أحدث» بمحاكاة استجابة GitHub: node test/update-ui.js
const { chromium } = require('playwright'); const path = require('path');
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log(c ? '  ✔' : '  ✘', m); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext();
  const cur = require('../app/version.json').version, nx = cur.replace(/\d+$/, n => +n + 1), re = v => v.replace(/\./g, '\\.');
  let latest = { version: nx, zip: 'app-' + nx + '.zip', sha256: 'x', size: 2097152, min: '1.3.0', notes: 'إصلاحات وتحسينات' };
  await ctx.route(/raw\.githubusercontent\.com\/.*\/updates\/latest\.json/, r => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(latest) }));
  const p = await ctx.newPage(); const url = 'file://' + path.resolve(__dirname, '../app/index.html');
  await p.goto(url + '#/settings'); await p.waitForTimeout(300);
  ok(new RegExp('الإصدار الحالي: ' + re(cur)).test(await p.$eval('main', e => e.innerText)), 'يعرض الإصدار الحالي');
  await p.click('.chkver'); await p.waitForFunction(() => !/جارٍ/.test(document.querySelector('.verlog').innerText));
  const t1 = await p.$eval('.verlog', e => e.innerText);
  ok(new RegExp('يتوفر الإصدار ' + re(nx)).test(t1) && /2\.0 ميغابايت/.test(t1) && /إصلاحات/.test(t1), 'يكتشف الإصدار الأحدث: ' + t1.split('\n')[0]);
  latest = { version: cur, zip: '', sha256: '', size: 0, min: '1.3.0', notes: '' };
  await p.click('.chkver'); await p.waitForFunction(() => !/جارٍ/.test(document.querySelector('.verlog').innerText));
  ok(/أحدث إصدار/.test(await p.$eval('.verlog', e => e.innerText)), 'يبلغ أنه على أحدث إصدار');
  console.log(`النتيجة: ${pass} ناجح، ${fail} فاشل`); await b.close(); process.exit(fail ? 1 : 0);
})();
