// اختبارات الإصدار 1.6.0: الشروح والدروس المفرغة، والخطب الصوتية المفرّغة آلياً
// node test/durus.js
const { chromium } = require('playwright'); const path = require('path');
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log(c ? '  ✔' : '  ✘', m); };
const URL = 'file://' + path.resolve(__dirname, '../app/index.html');
(async () => {
  const b = await chromium.launch(); const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const go = async h => { await p.goto(URL + '#/' + h); await p.waitForTimeout(500); };
  const man = await (async () => { await go('home'); return p.evaluate(() => IMAM.db.manifest().libbooks); })();
  const ids = ['sharh-tawhid-taysir', 'sharh-tawhid-fathmajid', 'sharh-tawhid-saadi', 'sharh-tawhid-duwaish', 'fawzan-usul', 'uthaymeen-wasitiyya', 'abbad-jibril', 'saadi-durra', 'badr-tadhkira', 'ibnabilizz-tahawiyya', 'uthaymeen-riyad', 'uthaymeen-arbain', 'binbaz-ifham', 'uthaymeen-bulugh', 'uthaymeen-muqaddima', 'jibrin-umda', 'humaid-durus', 'shuraim-durus', 'abbad-durus', 'uthaymeen-zad-audio', 'shinqiti-zad'];
  ok(ids.every(id => man.some(x => x.id === id)), 'الكتب الـ21 المختارة في البيان');

  await go('library');
  const hs = await p.$$eval('section.card h3', x => x.map(y => y.textContent));
  ok(hs.includes('شروح كتب العقيدة والحديث') && hs.includes('الدروس والمحاضرات المفرغة من الصوت'), 'قسما الشروح والدروس في المكتبة');
  ok((await p.$$eval('section.card', s => { const c = s.find(x => /الدروس والمحاضرات المفرغة/.test(x.textContent)); return c ? c.querySelectorAll('tr').length - 1 : 0; })) === 6, 'ست سلاسل دروس مفرغة');

  await go('library/book/humaid-durus/10'); await p.waitForTimeout(1500);
  ok(/الدرس ٢ ص|الدرس [٠-٩]+ ص/.test(await p.textContent('main')), 'الإحالة برقم الدرس في الدروس المفرغة');
  await go('library/book/sharh-tawhid-taysir'); await p.waitForTimeout(1500);
  const toc = await p.evaluate(() => IMAM.load('booktoc:sharh-tawhid-taysir', 'data/books/sharh-tawhid-taysir/toc.js').then(t => t.map(x => x[1])));
  ok(toc.length > 100 && toc.every(t => /[\u0621-\u064A]/.test(t)), 'فهرس تيسير العزيز الحميد بعناوين عربية (' + toc.length + ')');
  ok(toc.some(t => /^باب /.test(t)), 'فهرس تيسير العزيز الحميد بأبواب كتاب التوحيد');

  await go('lessons/kitab-tawhid'); await p.waitForSelector('.doc', { timeout: 240000 }); await p.waitForTimeout(3000);
  const t = await p.textContent('.doc');
  const sh = ['تيسير العزيز الحميد', 'فتح المجيد', 'القول السديد للسعدي', 'التوضيح المفيد للدويش'].filter(n => t.includes(n));
  ok(sh.length >= 3, 'درس كتاب التوحيد يقتبس من شروحه (' + sh.join('، ') + ')');

  // خطبة صوتية مفرّغة
  const asr = man.filter(x => /^kh-asr-/.test(x.id));
  if (asr.length) {
    await go('library/book/' + asr[0].id + '/0'); await p.waitForTimeout(2000);
    ok(await p.$('.kh-asr') !== null, 'تنبيه «مفرّغة آلياً» على الخطبة الصوتية');
    ok((await p.$$('.doc .ayah-in')).length > 0, 'الآيات المطابقة للمصحف معلّمة في الخطبة الصوتية');
    ok(/archive\.org/.test(await p.innerHTML('.doc')), 'رابط التسجيل الأصلي');
    await go('khutab'); await p.waitForTimeout(800);
    ok(/خطب صوتية مفرّغة آلياً/.test(await p.textContent('main')), 'مجموعة الخطب الصوتية في قسم خطب العلماء');
  } else console.log('  – لا خطب صوتية مبنية بعد');
  // مطابقة العنوان بالموضوع: الكلمات العامة («خطر») لا تكفي وحدها
  const mt = await p.evaluate(() => ['خطر الزنا', 'خطر التدخين', 'خطر الغيبة'].map(t => (IMAM.db.matchTopics(t)[0] || { t: { id: '-' } }).t.id));
  ok(mt[0] === 'zina' && mt[1] === '-' && mt[2] === 'lisan', 'مطابقة الموضوع: خطر الزنا ← zina، خطر التدخين ← بحث، خطر الغيبة ← lisan (' + mt.join('، ') + ')');
  const pairs = { 'النفاق': 'nifaq', 'يوم القيامة': 'qiyama', 'آخر الزمان': 'fitan', 'ذكر الله': 'dhikr', 'التوكل على الله': 'tawakkul', 'صيام عاشوراء': 'ashura', 'الغش في الامتحانات': 'ghish', 'زكاة الفطر': 'eid-fitr', 'خطر المخدرات': 'khamr', 'حرمة الدماء': 'dima', 'غلاء المهور': 'zawaj', 'بر الوالدين': 'birr', 'حقوق المرأة': 'mara', 'الطلاق': 'talaq', 'الإسراء والمعراج': 'isra', 'شهر رجب': 'rajab', 'بدع شهر رجب': 'rajab', 'ليلة النصف من شعبان': 'shaban', 'الاستعداد لرمضان': 'ramadan', 'فضل الصلاة على النبي': 'salawat', 'صفة صلاة النبي': 'sifat-salah', 'حقوق الطفل': 'tifl', 'حقوق الأطفال في الإسلام': 'tifl', 'حقوق الأولاد': 'tifl', 'الرحمة بالأطفال': 'tifl', 'تربية الأبناء': 'abna', 'حقوق اليتيم': 'yatim' };
  const got = await p.evaluate(pairs => Object.keys(pairs).map(t => [t, (IMAM.db.matchTopics(t)[0] || { t: { id: '-' } }).t.id]), pairs);
  const wrong = got.filter(([t, id]) => pairs[t] !== id);
  ok(wrong.length === 0, 'مطابقة ' + got.length + ' عنواناً شائعاً بمواضيعها (كلمات كاملة لا أجزاء كلمات)' + (wrong.length ? ': ' + wrong.map(x => x.join('←')).join('، ') : ''));
  // العنوان الأخص من أقرب موضوع: يظهر تنبيه في النموذج
  await go('khutba?t=' + encodeURIComponent('فضل قراءة سورة الكهف يوم الجمعة')); await p.reload(); await p.waitForTimeout(500);
  const pw = await p.$eval('.pts', e => e.innerText);
  await go('khutba?t=' + encodeURIComponent('شهر رجب')); await p.reload(); await p.waitForTimeout(500);
  const pw2 = await p.$eval('.pts', e => e.innerText);
  ok(/لا يوجد موضوع معدّ يطابق العنوان/.test(pw) && !/لا يوجد موضوع معدّ يطابق العنوان/.test(pw2) && /شهر رجب/.test(pw2), 'تنبيه العنوان الأخص من الموضوع يظهر عند الحاجة فقط');
  const st = await p.evaluate(async () => { const x = await IMAM.gen.searchTopic('خطر الخمر'); return x.points.map(p => p.ayat.map(a => a.texts.join(' ')).concat(p.hadith.map(h => h.text)).join(' ')).join(' '); });
  ok(/الْخَمْرِ|الْخَمْرُ|الخمر/.test(st) && !/خطر على قلب/.test(st.replace(/[\u064B-\u0652]/g, '')), 'البحث الآلي يبحث بموضوع العنوان («الخمر») لا بكلمة «خطر»');
  ok(errs.length === 0, 'لا أخطاء JavaScript' + (errs.length ? ': ' + errs.join(' | ') : ''));
  console.log(`النتيجة: ${pass} ناجح، ${fail} فاشل`); await b.close(); process.exit(fail ? 1 : 0);
})();
