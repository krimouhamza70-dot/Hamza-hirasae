// اختبار قسم «خطب العلماء»: node test/khutab.js
const { chromium } = require('playwright'); const path = require('path');
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log(c ? '  ✔' : '  ✘', m); };
const base = 'file://' + path.resolve(__dirname, '../app/index.html');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 900 } });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route(/^https?:/, r => r.abort());

  await p.goto(base + '#/khutab'); await p.waitForTimeout(600);
  const cards = await p.$$eval('.khcard', x => x.length);
  ok(cards >= 100, 'قائمة الخطباء: ' + cards + ' بطاقة');
  const groups = await p.$$eval('main section.card h3', x => x.map(e => e.innerText));
  ok(['من كتب الأئمة المتقدمين', 'أئمة الحرمين الشريفين', 'كبار العلماء والمشايخ'].every(g => groups.includes(g)), 'المجموعات: ' + groups.slice(0, 4).join('، '));
  const excluded = await p.evaluate(() => IMAM.db.khutabBooks().filter(b => /الفريق العلمي|مركز حصين/.test(b.scholar)).length);
  ok(excluded === 0, 'الجهات غير المختارة مستبعدة');

  await p.fill('.ks input[name=q]', 'بر الوالدين'); await p.click('.ks button'); await p.waitForSelector('.kres h3');
  const n = await p.$$eval('.kres li', x => x.length);
  ok(n >= 5, 'البحث في العناوين: ' + n + ' نتيجة');

  const href = await p.$eval('.kres a', a => a.getAttribute('href'));
  await p.goto(base + href); await p.waitForSelector('.doc .kh-title', { timeout: 30000 });
  const doc = await p.$eval('.doc', e => ({ ayat: e.querySelectorAll('.ayah-in').length, src: e.innerText }));
  ok(doc.ayat > 0 && /طوبقت/.test(doc.src) && /على عهدة الخطيب/.test(doc.src), 'قارئ الخطبة: ' + doc.ayat + ' آية مطابقة مع بيان التحقق والمصدر');
  ok(await p.$eval('#nav a.on', a => a.dataset.r) === 'khutab', 'القائمة الجانبية تبرز «خطب العلماء»');

  // التحقق الآلي من الآيات في كل الخطب: نسبة غير المطابق صغيرة، والإحالة المصححة صحيحة فعلاً
  const v = await p.evaluate(async () => {
    let ok = 0, bad = 0, fix = 0, wrongFix = [];
    const Q = IMAM.db.quran(), N = ArNorm.norm;
    for (const bk of IMAM.db.khutabBooks().filter(b => b.group !== 'classic')) {
      await IMAM.db.loadBook(bk.id);
      for (let i = 0; i < bk.units; i++) {
        const x = IMAM.db.bookUnit(bk.id, i).x || {};
        ok += x.ok || 0; bad += (x.bad || []).length;
        (x.fix || []).forEach(f => {
          fix++;
          const m = /^(.+): (\d+)(?:-(\d+))?$/.exec(f[1]); const s = Q.surahs.find(s => s.name === m[1]);
          const txt = N(Q.ayat[s.n - 1].slice(+m[2] - 1, +(m[3] || m[2])).join(' ')).replace(/[اويى\s]/g, '');
          const head = N(f[0].split(/\*|…|\.{3}/)[0]).replace(/[اويى\s]/g, '').slice(0, 20);
          if (!txt.includes(head)) wrongFix.push(f.join(' => '));
        });
      }
    }
    return { ok, bad, fix, wrongFix: wrongFix.slice(0, 3), nWrong: wrongFix.length };
  });
  ok(v.ok > 30000 && v.bad / (v.ok + v.bad) < 0.01, 'الآيات: ' + v.ok + ' مطابقة، ' + v.bad + ' غير مطابقة (' + (100 * v.bad / (v.ok + v.bad)).toFixed(2) + '%)');
  ok(v.nWrong === 0, 'الإحالات المصححة (' + v.fix + ') كلها تطابق نص المصحف' + (v.nWrong ? ': ' + v.wrongFix.join(' | ') : ''));

  await p.goto(base + '#/library/book/kh-ibnabdulwahhab'); await p.waitForSelector('.doc .kh-title', { timeout: 30000 });
  ok((await p.$$eval('.toc li', x => x.length)) === 35, 'الخطب المنبرية لابن عبد الوهاب: 35 خطبة في الفهرس');

  await p.goto(base + '#/khutba?t=' + encodeURIComponent('بر الوالدين')); await p.waitForTimeout(400);
  await p.click('form.kform button.primary'); await p.waitForSelector('.khrel li', { timeout: 120000 });
  const rel = await p.$$eval('.khrel li', x => x.map(e => e.innerText));
  ok(rel.length >= 4 && rel.every(t => /بر|الوالد|عقوق|الأم/.test(t)), 'خطب أهل العلم في موضوع الخطبة المولدة: ' + rel.length);
  ok(await p.$eval('.khrel', e => !!e.querySelector('.no-print')), 'قائمة الخطب ذات الصلة لا تُطبع مع الخطبة');

  await p.goto(base + '#/library'); await p.waitForTimeout(500);
  ok((await p.$$eval('a[href^="#/library/book/kh-"]', x => x.length)) === 0, 'حزم الخطب لا تُكرر في جدول المكتبة');
  ok(errs.length === 0, 'لا أخطاء JavaScript' + (errs.length ? ': ' + errs.join(' | ') : ''));
  console.log(`النتيجة: ${pass} ناجح، ${fail} فاشل`); await b.close(); process.exit(fail ? 1 : 0);
})();
