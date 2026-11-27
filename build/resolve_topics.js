#!/usr/bin/env node
/*
 * محلِّل الموضوعات: يحوّل الإحالات المكتوبة في build/topics/*.js إلى نصوص فعلية
 * مأخوذة حرفياً من قاعدة البيانات، ويتحقق من كل إحالة:
 *   - الآية: يتحقق من أن نص الآية في المصحف يحتوي العبارة المرجعية.
 *   - الحديث: يبحث عن العبارة في الكتب المحددة، ويأخذ الرقم والحكم من المصدر،
 *     ويرفض أي حديث من غير الصحيحين لا يحمل حكماً بالصحة أو الحسن.
 *   - الفتوى: نص فتوى ابن باز حرفياً مع رابطها الرسمي.
 *   - مجموع الفتاوى / التفسير: مقتطف حرفي مع المجلد والصفحة / السورة والآية.
 * أي إحالة لا يمكن التحقق منها تُوقف البناء.
 */
const fs = require('fs');
const path = require('path');
const { norm, stem } = require('../app/js/norm.js');

const ROOT = path.join(__dirname, '..');
const DATA = path.join(ROOT, 'app', 'data');
const store = {};
global.IMAM = { reg: (k, v) => { store[k] = v; } };
function need(file) { require(path.join(DATA, file)); }

need('quran.js');
const Q = store.quran;
const HCOLS = ['bukhari', 'muslim', 'abudawud', 'tirmidhi', 'nasai', 'ibnmajah', 'malik', 'nawawi', 'qudsi', 'riyad', 'bulugh', 'adab'];
const H = {};
for (const c of HCOLS) {
  need(`hadith/${c}.js`);
  const p = store['hadith:' + c];
  H[c] = { meta: p.meta, items: p.items, nt: p.items.map(i => ' ' + norm(i[2]) + ' ') };
}
const man = JSON.parse(fs.readFileSync(path.join(DATA, 'manifest.json'), 'utf8'));
const FAT = [];
for (const f of man.fatwa) { need(`fatwa/${f.id}.js`); for (const r of store['fatwa:' + f.id]) FAT.push({ r, series: f.series, nt: norm(r[1]), na: norm(r[3]) }); }
const MAJ = {};
function majmu(vol) {
  if (!MAJ[vol]) { need(`majmu/${vol}.js`); MAJ[vol] = store['majmu:' + vol].map(p => ({ p: p[0], t: p[1], n: norm(p[1]) })); }
  return MAJ[vol];
}
const TAF = {};
function tafsir(ed, s) {
  const k = `tafsir:${ed}:${s}`;
  if (!store[k]) need(`tafsir/${ed}/${s}.js`);
  return store[k];
}
const TNAME = Object.fromEntries(man.tafsir.map(t => [t.id, t.name]));

const errors = [];
const report = [];
function err(topic, msg) { errors.push(`[${topic}] ${msg}`); }

function ayah(topic, spec) {
  const [ref, check] = spec;
  const m = /^(\d+):(\d+)(?:-(\d+))?$/.exec(ref);
  if (!m) { err(topic, 'إحالة آية غير صالحة ' + ref); return null; }
  const s = +m[1], a1 = +m[2], a2 = +(m[3] || m[2]);
  const sur = Q.surahs[s - 1];
  if (!sur || a2 > sur.count || a1 < 1 || a2 < a1) { err(topic, 'آية خارج النطاق ' + ref); return null; }
  const texts = Q.ayat[s - 1].slice(a1 - 1, a2);
  const nt = norm(texts.join(' '));
  if (!check || !nt.includes(norm(check))) { err(topic, `الآية ${ref} لا تحتوي «${check}» – النص: ${nt.slice(0, 90)}`); return null; }
  return { ref, s, a1, a2, sname: sur.name, texts };
}

// يحذف الإسناد ويبدأ المتن من الصحابي (على مستوى الكلمات بعد التطبيع)
const CHAIN = new Set(['حدثنا', 'حدثني', 'اخبرنا', 'اخبرني', 'انبانا', 'عن', 'ان', 'سمعت', 'حدثه', 'سمع']);
function trimIsnad(t, from) {
  if (from) {
    const i = locate(t, from);
    if (i >= 0) return '... ' + t.slice(i).trim();
  }
  const parts = t.split(/(\s+)/);
  const toks = [];
  let pos = 0;
  for (const w of parts) { if (/\S/.test(w)) toks.push({ s: pos, n: norm(w) }); pos += w.length; }
  let p = -1;
  for (let i = 0; i < toks.length; i++) {
    const n = toks[i].n;
    if (n === 'النبي' || n === 'لنبي' || (n === 'رسول' && toks[i + 1] && toks[i + 1].n === 'الله') || /^رضي?$/.test(n) || n === 'رضى') { p = i; break; }
  }
  if (p < 0) return t;
  let j = -1;
  for (let i = p - 1; i >= 0; i--) if (CHAIN.has(toks[i].n)) { j = i; break; }
  if (j < 0) return t;
  if (toks[j].n !== 'عن') {
    for (let i = j - 1; i >= Math.max(0, j - 8); i--) { if (toks[i].n === 'عن') { j = i; break; } if (/^(حدثنا|حدثني|اخبرنا|اخبرني)$/.test(toks[i].n)) break; }
  }
  let out = t.slice(toks[j].s).trim();
  if (toks[j].n === 'ان') out = 'عن' + out.slice(out.indexOf(' ')) ;
  // حذف تعليقات المصنف بعد المتن في الترمذي
  out = out.replace(/\s*قَالَ أَبُو عِيسَى[\s\S]*$/, '');
  return out;
}
// يحدد موضع عبارة (بعد التطبيع) داخل النص الأصلي المشكول
function locate(t, phrase) {
  const target = norm(phrase);
  const words = t.split(/(\s+)/);
  let acc = '';
  const starts = [];
  let pos = 0;
  for (const w of words) { starts.push(pos); pos += w.length; }
  for (let i = 0; i < words.length; i++) {
    if (!/\S/.test(words[i])) continue;
    acc = norm(t.slice(starts[i], starts[i] + 400));
    if (acc.startsWith(target)) return starts[i];
  }
  return -1;
}
function cutAt(t, phrase) {
  const target = norm(phrase);
  // نبحث عن أقصر بادئة تحتوي العبارة
  const words = t.split(/(\s+)/);
  let s = '';
  for (const w of words) { s += w; if (norm(s).includes(target)) return s.trim(); }
  return t;
}

const STRONG = new Set(['s', 'h']);
function hadith(topic, spec) {
  const cols = spec.c || ['bukhari', 'muslim'];
  const q = ' ' + norm(spec.q) + ' ';
  const found = [];
  for (const c of cols) {
    const col = H[c];
    if (!col) { err(topic, 'كتاب غير معروف ' + c); continue; }
    let idx = -1;
    for (let i = 0; i < col.nt.length; i++) if (col.nt[i].includes(q)) { idx = i; break; }
    if (idx < 0) continue;
    const it = col.items[idx];
    found.push({ c, name: col.meta.name, n: it[0], dn: it[1], g: it[4], gt: it[5], text: it[2], book: col.meta.books[it[3]] || '' });
  }
  if (!found.length) { err(topic, `لم يُعثر على الحديث «${spec.q}» في ${cols.join(',')}`); return null; }
  const prim = found[0];
  const ok = found.some(f => f.c === 'bukhari' || f.c === 'muslim' || STRONG.has(f.g));
  if (!ok) { err(topic, `الحديث «${spec.q}» ليس في الصحيحين ولم يُحكم له بالصحة أو الحسن: ${found.map(f => f.name + ' ' + f.dn + ' ' + f.gt).join('، ')}`); return null; }
  let text = trimIsnad(prim.text, spec.from);
  let via = '';
  if (!spec.from && !spec.noRiyad) {
    const rq = q;
    for (const rc of ['riyad', 'nawawi']) {
      if (cols.includes(rc)) break;
      const k = H[rc].nt.findIndex(x => x.includes(rq));
      if (k >= 0) {
        const rt = H[rc].items[k][2];
        let rt2 = rt.replace(/\s+/g, ' ').trim().replace(/^ال[^\s:]{2,12}\s*:\s*/, '').replace(/^و\s?عن/, 'عن');
        if (rt2.length < 1400 && /^عن\s/.test(rt2) && !/^عنه/.test(rt2)) { text = rt2; via = H[rc].meta.name; }
        break;
      }
    }
  }
  if (spec.to) text = cutAt(text, spec.to) + ' ...';
  const both = found.some(f => f.c === 'bukhari') && found.some(f => f.c === 'muslim');
  return { q: spec.q, text, via, both, src: found.map(f => ({ c: f.c, name: f.name, n: f.n, dn: f.dn, g: f.g, gt: f.gt, book: f.book })), note: spec.note || '' };
}

function excerpt(text, at, max) {
  max = max || 520;
  let start = 0;
  if (at > 0) {
    const pre = text.slice(0, at);
    const b = Math.max(pre.lastIndexOf('.'), pre.lastIndexOf('\n'), pre.lastIndexOf('؛'));
    start = b >= 0 && at - b < 260 ? b + 1 : Math.max(0, at - 60);
  }
  let s = text.slice(start);
  if (s.length > max) {
    let cut = s.slice(0, max);
    const b = Math.max(cut.lastIndexOf('.'), cut.lastIndexOf('؛'), cut.lastIndexOf('،'));
    cut = b > max * 0.5 ? cut.slice(0, b + 1) : cut;
    s = cut + ' ...';
  }
  return { text: (start > 0 ? '... ' : '') + s.trim(), cut: start > 0 || s.endsWith('...') };
}
function stripFatwaIntro(a) {
  let s = a.replace(/^\s*الجواب\s*:\s*/, '');
  const m = /^(بسم الله الرحمن الرحيم[،,.]?\s*)?(الحمد لله[^.]{0,160}?(أما بعد|وبعد)\s*[:،.]?)/.exec(s);
  if (m && m.index === 0) s = s.slice(m[0].length);
  return s.trim();
}
function fatwa(topic, spec) {
  let hit = null;
  if (spec.id) hit = FAT.find(f => f.r[0] === spec.id);
  else {
    const ws = norm(spec.q).split(' ').map(stem);
    hit = FAT.find(f => { const tk = new Set(f.nt.split(' ').map(stem)); return ws.every(w => tk.has(w)) && (!spec.a || f.na.includes(norm(spec.a))); });
  }
  if (!hit) { err(topic, 'لم يُعثر على فتوى ' + JSON.stringify(spec)); return null; }
  const ans = stripFatwaIntro(hit.r[3]);
  let at = 0;
  if (spec.a) { const i = locate(ans, spec.a); if (i > 0) at = i; }
  const ex = excerpt(ans, at, spec.max || 600);
  return { kind: 'fatwa', scholar: 'الشيخ عبد العزيز بن باز رحمه الله', id: hit.r[0], title: hit.r[1], series: hit.series, link: hit.r[4], text: ex.text, partial: ex.cut };
}
function majmuQ(topic, spec) {
  const vols = spec.vol ? [spec.vol] : man.books.find(b => b.id === 'majmu').vols.map(v => v.id);
  const q = norm(spec.q);
  for (const v of vols) {
    const pages = majmu(v);
    for (const p of pages) {
      if (p.n.includes(q)) {
        const i = locate(p.t, spec.q);
        const ex = excerpt(p.t, i, spec.max || 520);
        return { kind: 'majmu', scholar: 'شيخ الإسلام ابن تيمية رحمه الله', vol: v, page: p.p, text: ex.text, partial: ex.cut };
      }
    }
  }
  err(topic, 'لم يُعثر في مجموع الفتاوى على «' + spec.q + '»');
  return null;
}
function tafsirQ(topic, spec) {
  const ed = spec.ed || 'saadi';
  const [s, a] = spec.ref.split(':').map(Number);
  let pack;
  try { pack = tafsir(ed, s); } catch (e) { err(topic, 'لا يوجد تفسير ' + ed + ' للسورة ' + s); return null; }
  const idx = pack.m[a];
  if (idx === undefined) { err(topic, 'لا يوجد تفسير للآية ' + spec.ref); return null; }
  const t = pack.t[idx];
  let at = 0;
  if (!spec.q) { const mm = new RegExp('\\{\\s*' + a + '\\s*[}ـ\\-–]').exec(t); if (mm) at = mm.index; }
  if (spec.q) { at = locate(t, spec.q); if (at < 0) { err(topic, `تفسير ${ed} ${spec.ref} لا يحتوي «${spec.q}»`); return null; } }
  const ex = excerpt(t, at, spec.max || 520);
  const who = { saadi: 'الشيخ عبد الرحمن السعدي رحمه الله', ibnkathir: 'الحافظ ابن كثير رحمه الله', uthaymeen: 'الشيخ محمد بن صالح العثيمين رحمه الله', mukhtasar: 'المختصر في التفسير' }[ed];
  return { kind: 'tafsir', scholar: who, ed, book: TNAME[ed], ref: spec.ref, sname: Q.surahs[s - 1].name, text: ex.text, partial: ex.cut };
}
function quote(topic, spec) {
  if (spec.fatwa || spec.id) return fatwa(topic, spec.fatwa || spec);
  if (spec.majmu) return majmuQ(topic, spec.majmu);
  if (spec.tafsir) return tafsirQ(topic, spec.tafsir);
  err(topic, 'نوع نقل غير معروف ' + JSON.stringify(spec));
  return null;
}

function resolveList(topic, list, fn) { return (list || []).map(x => fn(topic, x)).filter(Boolean); }

const topicsDir = path.join(__dirname, 'topics');
const all = [];
for (const f of fs.readdirSync(topicsDir).filter(f => f.endsWith('.js')).sort()) {
  for (const t of require(path.join(topicsDir, f))) all.push(t);
}
const ids = new Set();
const out = all.map(t => {
  if (ids.has(t.id)) err(t.id, 'معرّف مكرر');
  ids.add(t.id);
  const r = Object.assign({}, t);
  r.points = (t.points || []).map(p => Object.assign({}, p, {
    ayat: resolveList(t.id, p.ayat, ayah),
    hadith: resolveList(t.id, p.hadith, hadith),
    quotes: resolveList(t.id, p.quotes, quote),
  }));
  r.duaAyat = resolveList(t.id, t.duaAyat, ayah);
  r.duaHadith = resolveList(t.id, t.duaHadith, hadith);
  r.quotes = resolveList(t.id, t.quotes, quote);
  return r;
});

// عناصر الخطبة الثابتة (خطبة الحاجة والخاتمة)
const fixedSpec = {
  id: '_fixed',
  haja: { q: 'ان الحمد لله نستعينه', c: ['abudawud', 'nasai', 'ibnmajah', 'tirmidhi'] },
  khayr: { q: 'فان خير الحديث كتاب الله', c: ['muslim'] },
  ayatHaja: [['3:102', 'اتقوا الله حق تقاته'], ['4:1', 'اتقوا ربكم الذي خلقكم من نفس واحده'], ['33:70-71', 'وقولوا قولا سديدا']],
  salat: ['33:56', 'ان الله وملائكته يصلون علي النبي'],
  adl: ['16:90', 'ان الله يامر بالعدل والاحسان'],
  duaAyat: [['2:201', 'ربنا اتنا في الدنيا حسنه'], ['59:10', 'ربنا اغفر لنا ولاخواننا'], ['3:8', 'ربنا لا تزغ قلوبنا'], ['25:74', 'ربنا هب لنا من ازواجنا'], ['7:23', 'ربنا ظلمنا انفسنا']],
  duaHadith: [{ q: 'اللهم اصلح لي ديني الذي هو عصمه امري', c: ['muslim'] }, { q: 'اللهم اني اسالك الهدي والتقي', c: ['muslim'] }],
  salatIbrahimiyya: { q: 'كما باركت علي ابراهيم وعلي ال ابراهيم انك حميد مجيد', c: ['bukhari'], from: 'اللهم صل علي محمد', to: 'كما باركت علي ابراهيم وعلي ال ابراهيم انك حميد مجيد', noRiyad: true },
  haja2: { q: 'ان الحمد لله نحمده ونستعينه', c: ['muslim'] },
};
const fixed = {
  haja: hadith('_fixed', fixedSpec.haja),
  khayr: hadith('_fixed', fixedSpec.khayr),
  ayatHaja: resolveList('_fixed', fixedSpec.ayatHaja, ayah),
  salat: ayah('_fixed', fixedSpec.salat),
  adl: ayah('_fixed', fixedSpec.adl),
  duaAyat: resolveList('_fixed', fixedSpec.duaAyat, ayah),
  duaHadith: resolveList('_fixed', fixedSpec.duaHadith, hadith),
  salat2: hadith('_fixed', fixedSpec.salatIbrahimiyya),
  haja2: hadith('_fixed', fixedSpec.haja2),
};

// تقرير للمراجعة البشرية
const lines = [];
for (const t of out) {
  lines.push(`\n## ${t.title} (${t.id})`);
  for (const p of t.points) {
    for (const a of p.ayat) lines.push(`  آية ${a.sname} ${a.a1}${a.a2 !== a.a1 ? '-' + a.a2 : ''}: ${a.texts.join(' ').slice(0, 80)}`);
    for (const h of p.hadith) lines.push(`  حديث [${h.src.map(s => s.name + ' ' + s.dn + ' ' + s.gt).join(' | ')}]${h.via ? ' {' + h.via + '}' : ''}: ${h.text.slice(0, 160)}`);
    for (const q of p.quotes) lines.push(`  نقل ${q.kind} ${q.title || (q.vol ? q.vol + '/' + q.page : q.ref)}: ${q.text.slice(0, 140)}`);
  }
  for (const q of t.quotes) lines.push(`  نقل ${q.kind} ${q.title || (q.vol ? q.vol + '/' + q.page : q.ref)}: ${q.text.slice(0, 140)}`);
}
fs.writeFileSync(path.join(__dirname, 'topics-report.txt'), lines.join('\n'));
if (errors.length) {
  console.error('أخطاء التحقق (' + errors.length + '):\n' + errors.join('\n'));
  if (!process.argv.includes('--force')) process.exit(1);
}
fs.writeFileSync(path.join(DATA, 'topics.js'), 'IMAM.reg("topics",' + JSON.stringify({ topics: out, fixed }) + ');');
console.log('topics:', out.length, 'errors:', errors.length);
