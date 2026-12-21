// اختبارات وظيفية شاملة لتطبيق «الإمام» – تُشغَّل بـ: node test/functional.js
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs');
const OUT = process.env.OUT || '/tmp/imam-test';
fs.mkdirSync(OUT, { recursive: true });
const ArNormT = require('../app/js/norm.js').norm;
let pass = 0, failN = 0;
function ok(c, msg) { if (c) { pass++; console.log('  ✔', msg); } else { failN++; console.log('  ✘', msg); } }
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
  // محاكاة العمل دون إنترنت: منع كل طلب غير file://
  await ctx.route(/^https?:/, r => r.abort());
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  const url = 'file://' + path.resolve(__dirname, '../app/index.html');
  const go = async (h) => { await p.goto(url + '#/' + h); await p.waitForTimeout(300); };
  const idle = async () => { await p.waitForFunction(() => document.getElementById('busy').hidden, null, { timeout: 120000 }); };

  console.log('1) توليد خطبة الجمعة (بر الوالدين، ٢٠ دقيقة)');
  await go('khutba?t=' + encodeURIComponent('بر الوالدين'));
  await p.click('form.kform button.primary'); await idle();
  await p.waitForSelector('.doc');
  const k = await p.evaluate(() => {
    const d = document.querySelector('.doc');
    return { text: d.innerText, ayat: d.querySelectorAll('.ayah').length, hadith: d.querySelectorAll('.hadith').length, quotes: d.querySelectorAll('.quote').length, parts: [...d.querySelectorAll('.kh-part')].map(x => x.innerText), notice: document.querySelector('.notice').innerText, refs: [...d.querySelectorAll('[data-ref]')].map(x => x.dataset.ref) };
  });
  ok(k.parts.length === 2 && k.parts[0].includes('الأولى') && k.parts[1].includes('الثانية'), 'خطبتان: أولى وثانية');
  ok(k.text.includes('إنَّ الحمدَ لله'), 'افتتاح بخطبة الحاجة');
  ok(k.ayat >= 6 && k.hadith >= 4, 'آيات (' + k.ayat + ') وأحاديث (' + k.hadith + ')');
  ok(k.text.includes('أقول قولي هذا'), 'ختام الخطبة الأولى بالاستغفار');
  ok(ArNormT(k.text).includes('ان الله وملايكته يصلون علي النبي') || ArNormT(k.text).includes('ان الله وملاكته يصلون علي النبي'), 'آية الصلاة على النبي في الثانية');
  const words = k.text.split(/\s+/).length;
  ok(words > 1800 && words < 4200, 'طول مناسب لنحو ٣٠ دقيقة: ' + words + ' كلمة');
  fs.writeFileSync(OUT + '/khutba-birr.txt', k.text);
  await p.screenshot({ path: OUT + '/khutba.png', fullPage: false });

  console.log('2) صحة الاستشهادات: مطابقة كل آية وحديث للمصدر');
  const check = await p.evaluate(async () => {
    const D = IMAM.db, norm = ArNorm.norm, bad = [];
    let nA = 0, nH = 0;
    for (const el of document.querySelectorAll('.doc .ayah')) {
      const [s, r] = el.dataset.ref.slice(2).split(':'); const [a1, a2] = r.split('-').map(Number);
      const expect = norm(D.quran().ayat[s - 1].slice(a1 - 1, a2 || a1).join(' '));
      const got = norm(el.querySelector('.qt').innerText.replace(/\([٠-٩]+\)/g, ''));
      nA++; if (got !== expect) bad.push('آية ' + el.dataset.ref);
    }
    for (const el of document.querySelectorAll('.doc .hadith')) {
      const refs = el.dataset.ref.slice(2).split(',');
      const ht = norm(el.querySelector('.ht').innerText).replace(/^…\s*/, '').slice(0, 60);
      let found = false;
      for (const r of refs) {
        const [c, dn] = r.split(':'); await D.loadHadith(c);
        const idx = D.findHadith(c, dn); if (idx < 0) continue;
        const h = D.hadithItem(c, idx);
        if (c !== 'bukhari' && c !== 'muslim' && !(h.g === 's' || h.g === 'h')) { bad.push('حديث ضعيف ' + r); continue; }
        found = true;
      }
      // النص المعروض يجب أن يوجد حرفياً في أحد المصادر (الكتاب الأصلي أو رياض الصالحين)
      await D.loadHadith('riyad');
      const pool = refs.map(r => { const [c, dn] = r.split(':'); const i = D.findHadith(c, dn); return i < 0 ? '' : norm(D.hadithItem(c, i).text); }).join(' ') + ' ' + IMAM.data['hadith:riyad'].items.map(x => norm(x[2])).join(' ');
      nH++;
      if (!found) bad.push('مصدر غير موجود ' + el.dataset.ref);
      else if (!pool.includes(ht.slice(0, 50))) bad.push('نص لا يطابق المصدر ' + el.dataset.ref);
    }
    return { nA, nH, bad };
  });
  ok(check.bad.length === 0, 'تحقق ' + check.nA + ' آية و' + check.nH + ' حديثاً' + (check.bad.length ? ' – مشكلات: ' + check.bad.join('؛ ') : ''));

  console.log('3) جميع موضوعات الخطب: تُولَّد دون أخطاء وبنصوص موثقة');
  const all = await p.evaluate(async () => {
    const res = []; for (const t of IMAM.db.topics()) { for (const m of [20, 10]) { const r = await IMAM.gen.khutba({ title: t.title, minutes: m, topic: t }); res.push([t.id, m, r.words]); } }
    return res;
  });
  ok(all.length === 2 * (await p.evaluate(() => IMAM.db.topics().length)), 'وُلِّدت ' + all.length + ' خطبة (كل موضوع بمدتين)');
  const shortOnes = all.filter(x => x[1] === 10).map(x => x[2]); const longOnes = all.filter(x => x[1] === 20).map(x => x[2]);
  ok(Math.max(...shortOnes) <= Math.max(...longOnes), 'الخطب القصيرة أقصر: متوسط ١٠د=' + Math.round(shortOnes.reduce((a, b) => a + b) / shortOnes.length) + ' / ٢٠د=' + Math.round(longOnes.reduce((a, b) => a + b) / longOnes.length) + ' كلمة');

  console.log('3ب) مناسبة أقوال العلماء لموضوع الخطبة (خطبة الموت)');
  const rel = await p.evaluate(async () => {
    const t = IMAM.db.topic('akhira'), map = IMAM.ENRICH.akhira, N = ArNorm.norm;
    const r = await IMAM.gen.khutba({ title: 'الموت والاستعداد له', minutes: 30, topic: t, quotes: true });
    const d = document.createElement('div'); d.innerHTML = r.html;
    const heads = [...d.querySelectorAll('.quote[data-ref^="B:"], .quote[data-ref^="F:"]')].map(x => { const qs = x.querySelectorAll('.qq'); return qs.length > 1 ? qs[0].innerText : x.querySelector('.src').innerText; });
    const fromTopic = (t.quotes || []).length + t.points.reduce((a, p) => a + p.quotes.length, 0);
    const bad = heads.slice(0).filter(h => map.ex.some(k => IMAM.db.hasPhrase(N(h), k)));
    const onTopic = heads.filter(h => map.eq.some(k => IMAM.db.hasPhrase(N(h), k))).length;
    return { n: heads.length, bad, onTopic, fromTopic };
  });
  ok(rel.n >= 5, 'خطبة الموت فيها ' + rel.n + ' نقلاً عن العلماء');
  ok(rel.bad.length === 0, 'لا نقول عن الميراث والوصية وأحكام الجنائز' + (rel.bad.length ? ': ' + rel.bad.join(' | ') : ''));
  ok(rel.onTopic >= rel.n - rel.fromTopic - 1, 'النقول المختارة آلياً كلها من صميم الموضوع (' + rel.onTopic + '/' + rel.n + ')');

  console.log('4) خطبة بعنوان غير معد مسبقاً (جمع آلي)');
  await go('khutba?t=' + encodeURIComponent('أحكام الميراث')); await p.reload(); await p.waitForTimeout(500);
  await p.click('form.kform button.primary'); await idle();
  await p.waitForSelector('.doc', { timeout: 60000 });
  const auto = await p.evaluate(() => ({ n: document.querySelector('.notice').innerText, h: document.querySelectorAll('.doc .hadith .badge.g-d').length, a: document.querySelectorAll('.doc .ayah').length, hd: document.querySelectorAll('.doc .hadith').length }));
  ok(/تنبيه/.test(auto.n), 'يظهر تنبيه الجمع الآلي');
  ok(auto.h === 0 && auto.a > 0 && auto.hd > 0, 'لا أحاديث ضعيفة، آيات: ' + auto.a + '، أحاديث: ' + auto.hd);

  console.log('5) البحث في الأحاديث والقرآن والفتاوى');
  await go('hadith?q=' + encodeURIComponent('انما الاعمال بالنيات')); await idle();
  await p.waitForSelector('.res .hd');
  const h1 = await p.$eval('.res .hd .hd-h', e => e.innerText);
  ok(/صحيح البخاري/.test(h1) && /١\b|رقم ١ /.test(h1 + ' '), 'أول نتيجة: ' + h1.replace(/\s+/g, ' ').slice(0, 60));
  await p.selectOption('select[name=g]', 'd'); await p.fill('input[name=q]', 'الصلاه'); await p.click('form.sform button'); await idle();
  const weak = await p.$$eval('.res .hd .badge', bs => bs.map(b => b.className));
  ok(weak.length > 0 && weak.every(c => c.includes('g-d')), 'تصفية الضعيف للتحقق تعمل (' + weak.length + ')');
  await go('quran?q=' + encodeURIComponent('كتب عليكم الصيام'));
  const qr = await p.$eval('.res', e => e.innerText);
  ok(/البقرة: ١٨٣/.test(qr), 'البحث القرآني يجد البقرة ١٨٣');
  await go('fatwas?who=binbaz&q=' + encodeURIComponent('تأخير الصلاة')); await idle();
  const fr = await p.$$eval('.res .item h4', x => x.map(e => e.innerText));
  ok(fr.length > 3 && fr.some(t => /تأخير الصلاة|الصلاة/.test(t)), 'البحث في الفتاوى: ' + fr.length + ' نتيجة، أولها: ' + fr[0]);
  await p.click('.res .item'); await p.waitForSelector('.modal .doc');
  const fdoc = await p.$eval('.modal .doc', e => e.innerText);
  ok(/binbaz\.org\.sa/.test(fdoc) && /الجواب/.test(fdoc), 'عرض الفتوى مع رابطها الأصلي');
  await p.click('.modal .close');
  await p.selectOption('select[name=who]', 'majmu'); await p.fill('input[name=q]', 'العبادة هي اسم جامع'); await p.click('form.sform button'); await idle();
  const mj = await p.$eval('.res', e => e.innerText);
  ok(/المجلد ١٠/.test(mj), 'البحث في مجموع الفتاوى يجد المجلد ١٠');

  console.log('5ب) فتاوى كبار العلماء من الكتب المطبوعة');
  await go('fatwas'); await p.selectOption('select[name=who]', 'lajna'); await p.fill('input[name=q]', 'زيارة القبور'); await p.click('form.sform button'); await idle();
  const lj = await p.$$eval('.res .item .src', x => x.map(e => e.innerText));
  ok(lj.length > 3 && /فتاوى اللجنة الدائمة \(ج[٠-٩]+ ص[٠-٩]+/.test(lj[0]) && /فتوى رقم/.test(lj.join(' ')), 'فتاوى اللجنة الدائمة بالجزء والصفحة ورقم الفتوى: ' + lj[0]);
  await p.click('.res .item[data-bk]'); await p.waitForSelector('.modal .doc');
  ok(/ج\s*[0-9]*\s*:/.test(await p.$eval('.modal .doc', e => e.innerText)), 'عرض نص الفتوى بسؤالها وجوابها');
  await p.click('.modal .close');
  await p.selectOption('select[name=who]', 'all'); await p.fill('input[name=q]', 'تأخير الصلاة'); await p.click('form.sform button'); await idle();
  const allSrc = await p.$$eval('.res .item .src', x => x.map(e => e.innerText).join(' | '));
  const kinds = ['اللجنة الدائمة', 'العثيمين', 'ابن باز'].filter(k => allSrc.includes(k));
  ok(kinds.length === 3, 'البحث في جميع الكتب يجمع أقوال: ' + kinds.join('، '));
  await go('library/book/tawhid/2'); await idle();
  const tw = await p.$eval('main', e => e.innerText);
  ok(/من حقق التوحيد دخل الجنة بغير حساب/.test(tw) && /إن إبراهيم كان أمة/.test(tw), 'قارئ كتاب التوحيد يعرض الباب كاملاً');
  await go('library/book/zad'); await idle();
  ok(/زاد المعاد/.test(await p.$eval('main', e => e.innerText)), 'زاد المعاد متاح في المكتبة');

  console.log('6) الدروس');
  await go('lessons/wudu'); await idle(); await p.waitForSelector('.doc');
  const ld = await p.$eval('.doc', e => e.innerText);
  ['المقدمة', 'أهداف الدرس', 'العناصر الرئيسية', 'الأدلة', 'الشرح المبسط', 'فوائد عملية', 'الخاتمة', 'أسئلة للمراجعة'].forEach(s => ok(ld.includes(s), 'الدرس يتضمن: ' + s));
  ['خطة الدرس المقترحة', 'من أقوال العلماء في هذا العنصر', 'مسائل وأحكام من فتاوى العلماء'].forEach(s => ok(ld.includes(s), 'الدرس الثري يتضمن: ' + s));
  ok(ld.split(/\s+/).length > 2000, 'الدرس ثري: ' + ld.split(/\s+/).length + ' كلمة');
  await go('lessons'); await p.click('button[data-t=t2]'); await p.selectOption('select[name=s]', '103'); await p.fill('input[name=a1]', '1'); await p.fill('input[name=a2]', '3'); await p.click('.tform button.primary'); await idle();
  const tl = await p.$eval('.out2 .doc', e => e.innerText);
  ok(/العصر/.test(tl) && /تيسير الكريم الرحمن/.test(tl), 'درس تفسير سورة العصر بتفسير السعدي');

  console.log('7) المساعد');
  await go('assistant'); await p.fill('textarea[name=q]', 'ما حكم تأخير الصلاة؟'); await p.click('.aform button.primary'); await idle();
  await p.waitForSelector('.out .doc');
  const as = await p.$eval('.out .doc', e => e.innerText);
  ok(/اللجنة الدائمة/.test(as) && /العثيمين/.test(as), 'أقوال العلماء تشمل اللجنة الدائمة وابن عثيمين');
  ['الجواب', 'الأدلة من القرآن', 'الأدلة من السنة', 'أقوال العلماء', 'المصادر والمراجع', 'التنبيه إلى الخلاف'].forEach(s => ok(as.includes(s), 'الإجابة تتضمن: ' + s));
  await go('assistant'); await p.fill('textarea[name=q]', 'أريد خطبة عن الموت'); await p.click('.aform button.primary'); await p.waitForTimeout(500);
  ok(/khutba\?t=/.test(p.url()), 'طلب الخطبة يحوَّل إلى مولد الخطب');

  console.log('8) الحفظ والسجل والطباعة والتصدير');
  await go('lessons/tawba');
  await p.click('.toolbar [data-a=fav]');
  await p.click('.toolbar [data-a=edit]'); await p.evaluate(() => { const d = document.querySelector('.doc'); d.querySelector('p').textContent = 'نص معدَّل للاختبار'; });
  await p.click('.toolbar [data-a=edit]');
  const [dl] = await Promise.all([p.waitForEvent('download'), p.click('.toolbar [data-a=word]')]);
  const wp = OUT + '/' + dl.suggestedFilename(); await dl.saveAs(wp);
  const wtxt = fs.readFileSync(wp, 'utf8');
  ok(/urn:schemas-microsoft-com:office:word/.test(wtxt) && /نص معدَّل للاختبار/.test(wtxt) && /dir="rtl"/.test(wtxt), 'تصدير Word يحمل التعديل والاتجاه RTL (' + dl.suggestedFilename() + ')');
  const pdfHTML = await p.evaluate(() => IMAM.exp.fullHTML('اختبار', document.querySelector('.doc').innerHTML, 16));
  const pp = await ctx.newPage(); await pp.setContent(pdfHTML.replace(/<base[^>]+>/, '<base href="file://' + path.resolve(__dirname, '../app') + '/">'));
  await pp.waitForTimeout(500);
  await pp.pdf({ path: OUT + '/lesson-a4.pdf', format: 'A4', printBackground: true });
  ok(fs.statSync(OUT + '/lesson-a4.pdf').size > 20000, 'إخراج PDF بمقاس A4 من قالب الطباعة');
  await pp.close();
  await go('saved');
  const sv = await p.$eval('main', e => e.innerText);
  ok(/التوبة والرجوع إلى الله/.test(sv), 'المحفوظ يظهر في المفضلة');
  await p.click('#s1 .open'); await p.waitForSelector('.out .doc');
  ok((await p.$eval('.out .doc', e => e.innerText)).includes('نص معدَّل للاختبار'), 'إعادة فتح المحفوظ بتعديلاته');
  ok(/بر الوالدين/.test(await p.$eval('#s3', e => e.innerText)), 'الخطب السابقة في السجل');
  const [bk] = await Promise.all([p.waitForEvent('download'), (async () => { await go('settings'); await p.click('.backup'); })()]);
  const bp = OUT + '/backup.json'; await bk.saveAs(bp);
  const bj = JSON.parse(fs.readFileSync(bp, 'utf8'));
  ok(bj.app === 'imam' && bj.data.saved.length >= 1, 'النسخة الاحتياطية تحتوي المحفوظات');
  await p.evaluate(() => { IMAM.store.get().saved = []; IMAM.store.save(); });
  await p.setInputFiles('.restore', bp); await p.waitForTimeout(500);
  ok(await p.evaluate(() => IMAM.store.get().saved.length >= 1), 'الاسترجاع من النسخة الاحتياطية');

  console.log('9) العمل دون إنترنت');
  ok(errs.length === 0, 'لا أخطاء JavaScript أثناء كل الاختبارات (كل الطلبات الشبكية ممنوعة)' + (errs.length ? ': ' + errs.join(' | ') : ''));
  console.log(`\nالنتيجة: ${pass} ناجح، ${failN} فاشل`);
  await b.close();
  process.exit(failN ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
