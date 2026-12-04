#!/usr/bin/env node
/*
 * بناء «خطب العلماء»: حزمة لكل خطيب (نوع khutab) في app/data/books/kh-…، وفهرس عناوين جامع data/khutab/index.js
 *
 * المصادر:
 *  - خطب «ملتقى الخطباء» (khutabaa.com) عبر مستودع rn0x/khutbahs-api: ملفات khutbahs_details/*.json
 *    (IMAM_KHUTAB=مجلد ملفات JSON)
 *  - «خطب المسجد النبوي – 1432هـ» من المكتبة الشاملة (RAW19/37823.bok.json) تُضم إلى خطب أئمتها
 *  - الكتب المتقدمة (أبو عبيد، ابن عبد الوهاب، ابن الجوزي) تُبنى في build_books.py بالنوع نفسه
 *
 * التحقق من الآيات: كل آية مكتوبة بصيغة (نص الآية)[السورة: رقم] تُطابق بنص المصحف في data/quran.js؛
 * المطابِقة تُعرض بين القوسين ﴿﴾، وغير المطابِقة تُسجَّل في x.bad ليُنبَّه عليها عند العرض. نص الخطيب لا يُغيَّر.
 *
 * node build/build_khutab.js
 */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.resolve(__dirname, '..');
const SRC = process.env.IMAM_KHUTAB || '/home/user/ext/kh/details';
const RAW19 = process.env.IMAM_RAW19 || '/home/user/ext/oiti/RAW19';
const OUT = path.join(ROOT, 'app/data/books');
const { norm } = require(path.join(ROOT, 'app/js/norm.js'));
const store = {}; global.IMAM = { reg: (k, o) => { store[k] = o; } };
require(path.join(ROOT, 'app/data/quran.js'));
const Q = store.quran;

// ---------------------------------------------------------------- اختيار الخطباء (اختيار المستخدم)
const CFG = require('./khutab-authors.json');
const EXCLUDE = new Set(CFG.exclude), GROUP = {};
for (const g of ['haram', 'senior']) for (const [k, label] of CFG[g]) GROUP[k] = { g, label };
const PICKED = new Set(CFG.picked);
function key(n) {
  n = n.replace(/^(الشيخ|السيد|د\.?|أ\.د|أ)\s+/, '').replace(/^(الشيخ|السيد|د\.?|أ\.د|أ)\s+/, '');
  return n.replace(/عبد ال/g, 'عبدال').replace(/ابراهيم/g, 'إبراهيم').replace(/\s+/g, ' ').trim();
}
const ORG = /الفريق العلمي|مركز حصين|الإدارة العلمية/;

// ---------------------------------------------------------------- التحقق من الآيات
const SUR = {};
Q.surahs.forEach(s => { SUR[norm(s.name)] = s.n; SUR[norm(s.name).replace(/^ال/, '')] = s.n; });
Object.assign(SUR, { [norm('الإسراء')]: 17, [norm('بني إسرائيل')]: 17, [norm('براءة')]: 9, [norm('غافر')]: 40, [norm('المؤمن')]: 40, [norm('فصلت')]: 41, [norm('السجدة')]: 32, [norm('محمد')]: 47, [norm('القتال')]: 47, [norm('الإنسان')]: 76, [norm('الدهر')]: 76, [norm('التغابن')]: 64, [norm('المجادلة')]: 58, [norm('الممتحنة')]: 60 });
const toInt = s => +String(s).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
const loose = s => norm(s).replace(/ت(?= |$)/g, 'ه').replace(/[اويى\s]/g, '');
function surahNo(name) { const n = norm(name).replace(/^سوره\s+/, ''); return SUR[n] || SUR[n.replace(/^ال/, '')] || 0; }
const pieces = text => text.split(/\.{3,}|…|\*|\s-\s|\s–\s|\(\d+\)/).map(x => x.trim()).filter(x => norm(x).split(' ').length >= 2);
function verify(text, s, a, b) {
  const ay = Q.ayat[s - 1]; if (!ay || a < 1 || a > ay.length) return null;
  b = Math.min(Math.max(b || a, a), ay.length);
  const win = ay.slice(Math.max(0, a - 2), Math.min(ay.length, b + 3)).join(' ');
  const W = norm(win), L = loose(win), P = pieces(text);
  if (!P.length) return null;
  return P.every(p => W.includes(norm(p)) || L.includes(loose(p)));
}
// البحث عن الآية في المصحف كله عند خطأ الإحالة
const QL = Q.ayat.map(ay => { let off = 0; const starts = []; const str = ay.map(x => { starts.push(off); const l = loose(x); off += l.length; return l; }).join(''); return { str, starts }; });
function locate(text) {
  const P = pieces(text); if (!P.length) return null;
  const first = loose(P[0]); if (first.length < 12) return null;
  for (let s = 0; s < 114; s++) {
    const at = QL[s].str.indexOf(first); if (at < 0) continue;
    if (!P.every(p => QL[s].str.includes(loose(p)))) continue;
    const st = QL[s].starts; let a = 0; while (a + 1 < st.length && st[a + 1] <= at) a++;
    const endAt = at + loose(P.join('')).length - 1; let b = a; while (b + 1 < st.length && st[b + 1] <= endAt) b++;
    return Q.surahs[s].name + ': ' + (a + 1) + (b > a ? '-' + (b + 1) : '');
  }
  return null;
}
// (نص)[سورة: رقم] أو ﴿نص﴾ [سورة: رقم - رقم]
const AYA = /([(﴿{])([^()﴿﴾{}]{4,1500}?)([)﴾}])\s*\[\s*(?:سورة\s+)?([^\[\]:：0-9٠-٩]{2,25}?)\s*[:：]\s*([0-9٠-٩]+)(?:\s*[-–،,]\s*([0-9٠-٩]+))?\s*\]/g;
function checkAyat(t) {
  let ok = 0; const bad = [], fix = [];
  const out = t.replace(AYA, (m, o, body, c, sname, a, b) => {
    const s = surahNo(sname); if (!s) return m;
    const r = verify(body, s, toInt(a), b ? toInt(b) : 0);
    if (r === null) return m;
    if (r) { ok++; return '﴿' + body.trim() + '﴾ [' + sname.trim() + ': ' + a + (b ? '-' + b : '') + ']'; }
    const at = locate(body);
    if (at) { ok++; fix.push([body.trim().slice(0, 80), at]); return '﴿' + body.trim() + '﴾ [' + sname.trim() + ': ' + a + (b ? '-' + b : '') + ']'; }
    bad.push(body.trim().slice(0, 80)); return m;
  });
  return { text: out, ok, bad, fix };
}

// ---------------------------------------------------------------- تنظيف نص الخطبة
function clean(raw) {
  const L = raw.replace(/\r/g, '').split('\n').map(x => x.replace(/[ ​]/g, ' ').replace(/[ \t]+/g, ' ').trim());
  const out = []; let i = 0;
  while (i < L.length) {
    const x = L[i];
    if (!x) { i++; continue; }
    if (x === 'عناصر الخطبة') { let j = i + 1; while (j < L.length && !L[j]) j++; if (j < L.length) out.push('عناصر الخطبة: ' + L[j]); i = j + 1; continue; }
    if (x === 'اقتباس') { let j = i + 1; while (j < L.length && !L[j]) j++; i = j + 1; continue; } // مقتطف مكرر من الخطبة
    out.push(x); i++;
  }
  return out.join('\n');
}

// ---------------------------------------------------------------- القراءة والتجميع
const files = fs.readdirSync(SRC).filter(f => f.endsWith('.json'));
const by = new Map(); const seen = new Set(); const counts = {};
const recs = [];
for (const f of files) {
  const d = JSON.parse(fs.readFileSync(path.join(SRC, f), 'utf8'));
  if (seen.has(d.id)) continue; seen.add(d.id);
  const a = d.author || {}; const name = [a.first_name, a.last_name].filter(Boolean).join(' ').trim();
  const k = key(name || ''); if (!k) continue;
  counts[k] = (counts[k] || 0) + 1;
  recs.push({ d, k, prefix: a.name_prefix || '' });
}
let skipped = 0;
for (const r of recs) {
  const k = r.k;
  const take = !EXCLUDE.has(k) && !ORG.test(k) && (PICKED.has(k) || counts[k] < 5);
  if (!take) { skipped++; continue; }
  const bookKey = PICKED.has(k) ? k : '__misc';
  if (!by.has(bookKey)) by.set(bookKey, []);
  const t = clean(r.d.rawContent || '');
  if (t.length < 400) continue;
  const cats = (r.d.mainCategories || []).map(c => c.name).concat((r.d.subCategories || []).map(c => c.name));
  by.get(bookKey).push({ title: (r.d.title || '').replace(/\s+/g, ' ').trim(), t, cats, url: r.d.url || '', who: k, prefix: r.prefix });
}

// خطب المسجد النبوي 1432هـ من الشاملة
const NAB = { 'علي الحذيفي': 'علي عبدالرحمن الحذيفي', 'صلاح البدير': 'صلاح بن محمد البدير', 'حسين آل الشيخ': 'حسين بن عبدالعزيز آل الشيخ', 'عبد المحسن القاسم': 'عبدالمحسن بن محمد القاسم' };
let nab = 0;
try {
  const bj = JSON.parse(fs.readFileSync(path.join(RAW19, '37823.bok.json'), 'utf8'));
  for (const x of bj.b37823) {
    const lines = (x.nass || '').replace(/\r/g, '\n').split('\n').map(s => s.trim()).filter(Boolean);
    const m = /^خطبة المسجد النبوي\s*-\s*(.+?)\s*-\s*(.+)\s*-\s*الشيخ\s+(.+)$/.exec(lines[0] || '');
    if (!m) continue;
    const who = NAB[m[3].trim()]; if (!who || !PICKED.has(who)) continue;
    const arr = by.get(who) || []; by.set(who, arr);
    const title = m[2].replace(/\s+/g, ' ').trim();
    if (arr.some(u => norm(u.title) === norm(title))) continue; // موجودة في المصدر الآخر
    arr.push({ title, t: lines.slice(1).join('\n'), cats: [], date: m[1].trim(), url: '', who, nabawi: true }); nab++;
  }
} catch (e) { console.warn('خطب المسجد النبوي غير متاحة:', e.message); }

// ---------------------------------------------------------------- الكتابة
function w(file, k, obj) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, 'IMAM.reg(' + JSON.stringify(k) + ',' + JSON.stringify(obj) + ');');
  return fs.statSync(file).size;
}
const manPath = path.join(ROOT, 'app/data/manifest.json');
const man = JSON.parse(fs.readFileSync(manPath, 'utf8'));
// إزالة حزم الخطب السابقة
for (const b of (man.libbooks || []).filter(b => b.id.startsWith('kh-'))) fs.rmSync(path.join(OUT, b.id), { recursive: true, force: true });
man.libbooks = (man.libbooks || []).filter(b => !b.id.startsWith('kh-') || b.group === 'classic');
const index = []; let totOk = 0, totBad = 0, totFix = 0, totK = 0;
const order = [...by.keys()].sort((a, b) => {
  const ga = GROUP[a] ? (GROUP[a].g === 'haram' ? 0 : 1) : a === '__misc' ? 3 : 2, gb = GROUP[b] ? (GROUP[b].g === 'haram' ? 0 : 1) : b === '__misc' ? 3 : 2;
  return ga - gb || by.get(b).length - by.get(a).length;
});
for (const k of order) {
  const list = by.get(k); if (!list.length) continue;
  const misc = k === '__misc';
  const id = 'kh-' + (misc ? 'misc' : crypto.createHash('sha1').update(k).digest('hex').slice(0, 8));
  list.sort((a, b) => a.title.localeCompare(b.title, 'ar'));
  const rows = list.map(u => {
    const c = checkAyat(u.t); totOk += c.ok; totBad += c.bad.length; totFix += c.fix.length;
    const x = { u: u.url, ok: c.ok }; if (c.bad.length) x.bad = c.bad; if (c.fix.length) x.fix = c.fix; if (u.nabawi) x.src = 'nabawi'; if (misc) x.who = u.who;
    return [u.title, c.text, 1, 0, 0, misc ? u.who : (u.date ? 'المسجد النبوي – ' + u.date : u.cats.slice(0, 2).join('، ')), '', x];
  });
  const parts = []; let cur = [], size = 0;
  for (const r of rows) { cur.push(r); size += r[1].length * 2; if (size > 4e6) { parts.push(cur); cur = []; size = 0; } }
  if (cur.length) parts.push(cur);
  let total = 0;
  parts.forEach((p, i) => { total += w(path.join(OUT, id, i + '.js'), 'book:' + id + ':' + i, p); });
  w(path.join(OUT, id, 'toc.js'), 'booktoc:' + id, rows.map((r, i) => [i, r[0], 1, 0]));
  const g = misc ? 'misc' : GROUP[k] ? GROUP[k].g : 'other';
  const sch = misc ? 'خطباء متعددون' : 'الشيخ ' + k;
  man.libbooks.push({ id, kind: 'khutab', group: g, name: misc ? 'خطب متفرقة لخطباء آخرين' : 'خطب ' + sch, scholar: sch, short: misc ? 'خطب متفرقة' : 'خطب ' + k,
    role: GROUP[k] ? GROUP[k].label : '', edition: 'نصوص الخطب كما نشرها أصحابها في موقع ملتقى الخطباء (khutabaa.com)' + (list.some(u => u.nabawi) ? '، ومعها خطب المسجد النبوي لعام 1432هـ من المكتبة الشاملة' : ''),
    parts: parts.length, units: rows.length, size: total, vols: 1, src: 'khutabaa.com عبر github.com/rn0x/khutbahs-api' });
  rows.forEach((r, i) => index.push([id, i, r[0], misc ? r[7].who : '']));
  totK += rows.length;
  console.log(id.padEnd(12), String(rows.length).padStart(4), (total / 1024 | 0) + 'KB', misc ? '(متفرقة)' : k);
}
// ترتيب الكتب: غير الخطب كما هي، ثم الخطب
w(path.join(ROOT, 'app/data/khutab/index.js'), 'khutabIndex', index);
fs.writeFileSync(manPath, JSON.stringify(man));
w(path.join(ROOT, 'app/data/manifest.js'), 'manifest', man);
console.log(`\nالخطب: ${totK} (منها ${nab} من خطب المسجد النبوي) لـ ${order.length} حزمة؛ استُبعد ${skipped}. الآيات المطابقة للمصحف: ${totOk} (منها ${totFix} بإحالة مصححة)، غير المطابقة: ${totBad}`);
