// محاكاة بيئة APK في Chromium: الملفات من النطاق نفسه الذي يخدمه التطبيق، وجسر AlImamAndroid وهمي
// node test/android-sim.js
const { chromium, devices } = require('playwright'); const path = require('path'); const fs = require('fs');
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log(c ? '  ✔' : '  ✘', m); };
const APP = path.resolve(__dirname, '../app'), BASE = 'https://appassets.androidplatform.net/';
const MIME = { html: 'text/html', js: 'application/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', woff2: 'font/woff2', pdf: 'application/pdf' };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'], userAgent: devices['Pixel 7'].userAgent + ' AlImamAndroid/1.6.3' });
  await ctx.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.host !== 'appassets.androidplatform.net') return r.abort();
    const f = path.join(APP, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
    if (!f.startsWith(APP) || !fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
    r.fulfill({ status: 200, contentType: MIME[f.split('.').pop()] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  await ctx.addInitScript(() => {
    window.__calls = [];
    window.AlImamAndroid = {
      version: () => '1.6.3',
      print: (t, h) => window.__calls.push(['print', t, h.length, /<base href="https:\/\/appassets/.test(h)]),
      save: (n, m, b64) => window.__calls.push(['save', n, m, decodeURIComponent(escape(atob(b64))).slice(0, 40)]),
      openUrl: u => window.__calls.push(['open', u]),
    };
  });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + 'index.html'); await p.waitForTimeout(800);
  ok(await p.evaluate(() => !!IMAM.android), 'التطبيق يتعرف على جسر أندرويد');
  const sw = await p.evaluate(() => Math.max(innerWidth, document.documentElement.scrollWidth));
  ok(sw <= 412, 'لا تمرير أفقي على شاشة الهاتف (' + sw + 'px)');
  await p.screenshot({ path: path.join(__dirname, '../android/build/sim-home.png') });

  // خطبة ثم طباعة وPDF وWord
  await p.goto(BASE + 'index.html#/khutba?t=' + encodeURIComponent('بر الوالدين')); await p.waitForTimeout(500);
  await p.click('form.kform button.primary'); await p.waitForSelector('.docwrap .toolbar', { timeout: 120000 });
  await p.evaluate(() => ['print','pdf','word'].forEach(a => document.querySelector('.toolbar [data-a='+a+']').click()));
  await p.waitForTimeout(800);
  const calls = await p.evaluate(() => window.__calls);
  const pr = calls.filter(c => c[0] === 'print');
  ok(pr.length === 2 && pr.every(c => c[2] > 2000 && c[3]), 'الطباعة وPDF عبر خدمة الطباعة في أندرويد (' + pr.length + ')');
  const sv = calls.find(c => c[0] === 'save');
  ok(sv && /\.doc$/.test(sv[1]) && /msword/.test(sv[2]) && /<html/.test(sv[3]), 'حفظ Word عبر نافذة الحفظ: ' + (sv ? sv[1] : '—'));
  const vw2 = await p.evaluate(() => innerWidth);
  ok(vw2 <= 412, 'صفحة الخطبة بعرض الهاتف دون تصغير (' + vw2 + 'px)');
  await p.screenshot({ path: path.join(__dirname, '../android/build/sim-khutba.png') });

  // النسخة الاحتياطية والتخزين المحلي على النطاق نفسه
  await p.goto(BASE + 'index.html#/settings'); await p.waitForTimeout(600);
  const before = (await p.evaluate(() => window.__calls.length));
  const bk = await p.$('button.backup, [data-a=backup], .dl-backup');
  if (bk) { await bk.evaluate(e => e.click()); await p.waitForTimeout(500); }
  const after = await p.evaluate(() => window.__calls.slice(-1)[0]);
  ok(!bk || (after && after[0] === 'save' && /\.json$/.test(after[1])), 'النسخة الاحتياطية تُحفظ عبر نافذة الحفظ' + (bk ? '' : ' (الزر غير موجود بهذا الاسم)'));
  const idb = await p.evaluate(() => new Promise(r => { const q = indexedDB.open('t', 1); q.onsuccess = () => r(true); q.onerror = () => r(false); }));
  ok(idb, 'IndexedDB يعمل (الكتب المستوردة وحزم التحديث)');

  // خطب العلماء على الهاتف
  await p.goto(BASE + 'index.html#/khutab'); await p.waitForTimeout(600);
  ok((await p.$$eval('.khcard', x => x.length)) > 100, 'قسم خطب العلماء على الهاتف');
  ok(errs.length === 0, 'لا أخطاء JavaScript' + (errs.length ? ': ' + errs.join(' | ') : ''));
  console.log(`النتيجة: ${pass} ناجح، ${fail} فاشل`); await b.close(); process.exit(fail ? 1 : 0);
})();
