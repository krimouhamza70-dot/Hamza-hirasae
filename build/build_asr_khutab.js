#!/usr/bin/env node
/* خطب صوتية مفرّغة آلياً (Whisper) ← حزم «خطب العلماء» (المجموعة audio)
 *
 * المدخل: IMAM_ASR (افتراضياً /home/user/ext/asr/out/<key>/<hash>.json) من build/asr/run.py
 * لكل تسجيل: نص التفريغ مقسّماً إلى مقاطع زمنية، ورابط التسجيل على archive.org.
 *
 * التحقق من الآيات: يُبحث في النص عن كل مقطع يطابق آيات المصحف (5 كلمات فأكثر، مع التسامح في
 * أخطاء التفريغ الصغيرة)، فيُستبدل بنص المصحف حرفياً ويُكتب مرجعه ﴿…﴾ [السورة: الآية].
 * ما سوى الآيات (الأحاديث والآثار والكلام) يبقى كما فرّغه النموذج، وتُعلَّم الخطبة بأنها مفرّغة آلياً.
 *
 *   node build/build_asr_khutab.js            # يبني app/data/books/kh-asr-<key>/ ويحدّث الفهرس والبيان
 */
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const SRC = process.env.IMAM_ASR || path.join(ROOT, 'build/asr/out');
const OUT = path.join(ROOT, 'app/data/books');
const { norm } = require(path.join(ROOT, 'app/js/norm.js'));
const store = {}; global.IMAM = { reg: (k, o) => { store[k] = o; } };
require(path.join(ROOT, 'app/data/quran.js'));
const Q = store.quran;

const WHO = {
  uthaymeen: ['محمد بن صالح بن عثيمين', 'senior'], fawzan: ['صالح بن فوزان الفوزان', 'senior'], binbaz: ['عبد العزيز بن عبد الله بن باز', 'senior'],
  sudais: ['عبدالرحمن السديس', 'haram'], shuraim: ['سعود بن إبراهيم الشريم', 'haram'],
};

// ------------------------------------------------------------ كلمات المصحف وفهرس الثلاثيات
const K = w => norm(w).replace(/[^\u0621-\u064A]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
const QW = []; // [norm, surah, ayah, original]
Q.ayat.forEach((ay, s) => ay.forEach((txt, a) => txt.split(/\s+/).forEach(w => { const k = K(w); if (k) QW.push([k, s + 1, a + 1, w]); })));
const TRI = new Map();
for (let i = 0; i + 2 < QW.length; i++) { const t = QW[i][0] + ' ' + QW[i + 1][0] + ' ' + QW[i + 2][0]; let l = TRI.get(t); if (!l) TRI.set(t, l = []); if (l.length < 400) l.push(i); }

function lev(a, b) {
  if (a === b) return 0; const m = a.length, n = b.length; if (!m || !n) return m || n;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
  return prev[n];
}
const sim = (a, b) => a === b || (Math.min(a.length, b.length) >= 3 && lev(a, b) <= (Math.max(a.length, b.length) >= 6 ? 2 : 1));

// يمدّ المطابقة من موضع t في النص وq في المصحف؛ يسمح بكلمة زائدة أو ناقصة متفرقة
function extend(T, t, q) {
  let i = t, j = q, hit = 0, miss = 0, lastI = t, lastJ = q;
  while (i < T.length && j < QW.length && miss <= 2) {
    if (j > q && (QW[j][2] !== QW[j - 1][2] || QW[j][1] !== QW[j - 1][1])) { // حدّ آية: لا يُعبر إلا بمطابقة أول ثلاث كلمات منها
      let ok = 0; for (let k = 0; k < 3; k++) if (T[i + k] && QW[j + k] && sim(T[i + k], QW[j + k][0])) ok++;
      if (ok < 3) break;
    }
    if (sim(T[i], QW[j][0])) { hit++; miss = 0; i++; j++; lastI = i; lastJ = j; continue; }
    if (i + 1 < T.length && sim(T[i + 1], QW[j][0])) { i++; miss++; continue; }          // كلمة زائدة في التفريغ
    if (j + 1 < QW.length && sim(T[i], QW[j + 1][0])) { j++; miss++; continue; }         // كلمة سقطت من التفريغ
    i++; j++; miss++;                                                                       // كلمة محرّفة
  }
  return { ti: t, te: lastI, qi: q, qe: lastJ, hit };
}
// إن انتهت المطابقة بكلمة أو كلمتين من آية تالية فهي غالباً من كلام الخطيب («يا أيها…»)؛ تُحذف
function trimTail(T, r) {
  const lastAy = QW[r.qe - 1][2], lastS = QW[r.qe - 1][1];
  let n = 0; for (let j = r.qe - 1; j >= r.qi && QW[j][2] === lastAy && QW[j][1] === lastS; j--) n++;
  if (n < 3 && r.qe - n > r.qi && (QW[r.qe - n - 1][2] !== lastAy)) {
    // نقص n كلمة من المصحف ومثلها تقريباً من النص
    let cut = 0; while (cut < n && r.te > r.ti && sim(T[r.te - 1], QW[r.qe - 1][0])) { r.te--; r.qe--; r.hit--; cut++; }
    if (cut < n) { r.qe -= (n - cut); r.te -= (n - cut); r.hit -= (n - cut); }
  }
}
// أذكار مشهورة توافق ألفاظ آيات وليست اقتباساً منها
const DHIKR = ['له الملك وله الحمد وهو علي كل شيء قدير', 'وهو علي كل شيء قدير', 'الحمد لله رب العالمين', 'سبحان ربك رب العزه عما يصفون وسلام علي المرسلين والحمد لله رب العالمين'].map(x => x.split(' ').map(K).join(' '));
function occurrences(qi, qe) {
  const seq = QW.slice(qi, qe).map(x => x[0]), c = TRI.get(seq.slice(0, 3).join(' ')) || [];
  return c.filter(q => seq.every((w, k) => QW[q + k] && QW[q + k][0] === w)).length;
}
function isDhikr(r) {
  if (r.qe - r.qi < 7 && occurrences(r.qi, r.qe) > 1) return true; // عبارة قصيرة متكررة في المصحف: لا يُجزم بمرجعها
  const t = QW.slice(r.qi, r.qe).map(x => x[0]).join(' '); return DHIKR.some(d => d === t || (d.length > 25 && d.includes(t))); }
function findAyat(T) {
  const found = []; let t = 0;
  while (t + 2 < T.length) {
    const c = TRI.get(T[t] + ' ' + T[t + 1] + ' ' + T[t + 2]);
    let best = null;
    if (c) for (const q of c) { const r = extend(T, t, q); if (!best || r.hit > best.hit) best = r; }
    if (best) trimTail(T, best);
    if (best && best.hit >= 5 && best.hit >= 0.75 * (best.te - best.ti) && !isDhikr(best)) {
      // مدّ إلى الوراء كلمة أو كلمتين إن كان أول الآية محرّفاً في التفريغ
      while (best.ti > 0 && best.qi > 0 && QW[best.qi - 1][2] === QW[best.qi][2] && sim(T[best.ti - 1], QW[best.qi - 1][0]) && !(found.length && found[found.length - 1].te > best.ti - 1)) { best.ti--; best.qi--; }
      found.push(best); t = best.te;
    } else t++;
  }
  return found;
}
function ref(qi, qe) {
  const a = QW[qi], b = QW[qe - 1], name = Q.surahs[a[1] - 1].name;
  return a[1] === b[1] ? (a[2] === b[2] ? `[${name}: ${a[2]}]` : `[${name}: ${a[2]}–${b[2]}]`) : `[${name}: ${a[2]} – ${Q.surahs[b[1] - 1].name}: ${b[2]}]`;
}

// ------------------------------------------------------------ الأحاديث: موضع الحديث في دواوين السنة (للإحالة فقط؛ لا يُغيَّر لفظ التفريغ)
const HCOLS = ['bukhari', 'muslim', 'abudawud', 'tirmidhi', 'nasai', 'ibnmajah', 'malik', 'adab', 'qudsi'];
const HW = [], HMETA = []; // HW: [norm, hadithIdx]
for (const c of HCOLS) {
  const st = {}; global.IMAM.reg = (k, o) => { st[k] = o; }; require(path.join(ROOT, 'app/data/hadith', c + '.js'));
  const pk = st['hadith:' + c];
  for (const it of pk.items) {
    const hi = HMETA.length; HMETA.push([c, pk.meta.name, it[1], it[4], it[5]]);
    for (const w of String(it[2]).split(/\s+/)) { const k = K(w); if (k) HW.push([k, hi]); }
  }
}
global.IMAM.reg = (k, o) => { store[k] = o; };
const HTRI = new Map();
for (let i = 0; i + 2 < HW.length; i++) { if (HW[i][1] !== HW[i + 2][1]) continue; const t = HW[i][0] + ' ' + HW[i + 1][0] + ' ' + HW[i + 2][0]; let l = HTRI.get(t); if (!l) HTRI.set(t, l = []); if (l.length < 60) l.push(i); }
const GR = { s: 'صحيح', h: 'حسن', d: 'ضعيف', i: '', u: '' };
function findHadith(T, skip) {
  const found = []; let t = 0;
  while (t + 2 < T.length) {
    if (skip[t]) { t++; continue; }
    const c = HTRI.get(T[t] + ' ' + T[t + 1] + ' ' + T[t + 2]);
    let best = null;
    if (c) for (const q of c) {
      let i = t, j = q, hit = 0, miss = 0, last = t; const hi = HW[q][1];
      while (i < T.length && j < HW.length && HW[j][1] === hi && miss <= 2 && !skip[i]) {
        if (sim(T[i], HW[j][0])) { hit++; miss = 0; i++; j++; last = i; continue; }
        if (i + 1 < T.length && sim(T[i + 1], HW[j][0])) { i++; miss++; continue; }
        if (j + 1 < HW.length && sim(T[i], HW[j + 1][0])) { j++; miss++; continue; }
        i++; j++; miss++;
      }
      const rank = HCOLS.indexOf(HMETA[hi][0]);
      if (!best || hit > best.hit || (hit === best.hit && rank < best.rank)) best = { ti: t, te: last, hit, hi, rank };
    }
    let rare = 0;
    if (best) for (let k = best.ti; k + 2 < best.te; k++) { const l = HTRI.get(T[k] + ' ' + T[k + 1] + ' ' + T[k + 2]); if (l && l.length <= 4) rare++; }
    if (best && best.hit >= 8 && rare >= 3 && best.hit >= 0.75 * (best.te - best.ti)) { found.push(best); t = best.te; } else t++;
  }
  return found;
}
function hadithNote(h) {
  const m = HMETA[h.hi], g = (m[0] === 'bukhari' || m[0] === 'muslim') ? 'صحيح' : (m[4] || GR[m[3]] || '');
  return '〔الحديث في: ' + m[1] + ' (' + m[2] + ')' + (g ? ' – ' + g : '') + '〕';
}

// ------------------------------------------------------------ تنظيف التفريغ
function segments(segs) {
  const out = [];
  for (const s of segs) {
    const t = s[2].replace(/\s+/g, ' ').trim(); if (!t) continue;
    if (out.length && out[out.length - 1][2] === t) continue; // تكرار متتالٍ (هلوسة النموذج)
    out.push([s[0], s[1], t]);
  }
  return out;
}
// فقرات: فاصل زمني طويل أو عبارات الانتقال المعروفة في الخطب
const BREAK = /^(أما بعد|أيها الناس|أيها المسلمون|عباد الله|أيها المؤمنون|أيها الإخوة|الحمد لله|واعلموا|فاتقوا الله|ثم اعلموا|اللهم)/;
function build(rec) {
  const segs = segments(rec.segs);
  const toks = [], segOf = [];
  segs.forEach((s, si) => s[2].split(' ').forEach(w => { toks.push(w); segOf.push(si); }));
  const T = toks.map(K);
  const ay = findAyat(T);
  // نص الخطبة مع استبدال الآيات
  const parts = []; let p = 0, verified = 0;
  const brk = new Set([0]);
  for (let i = 1; i < toks.length; i++) {
    const a = segs[segOf[i - 1]], b = segs[segOf[i]];
    if (segOf[i] !== segOf[i - 1] && (b[0] - a[1] > 1.6 || BREAK.test(b[2]))) brk.add(i);
  }
  const skip = new Array(T.length).fill(false); ay.forEach(a => { for (let k = a.ti; k < a.te; k++) skip[k] = true; });
  const hd = findHadith(T, skip), hEnd = new Map(hd.map(h => [h.te - 1, h]));
  const words = []; let nh = 0;
  for (let i = 0; i < toks.length;) {
    const m = ay.find(x => x.ti === i);
    if (m) {
      words.push({ w: '﴿' + QW.slice(m.qi, m.qe).map(x => x[3]).join(' ') + '﴾ ' + ref(m.qi, m.qe), brk: brk.has(i) });
      verified++; i = m.te; continue;
    }
    const h = hEnd.get(i); if (h) nh++;
    words.push({ w: toks[i] + (h ? ' ' + hadithNote(h) : ''), brk: brk.has(i) && i > 0 }); i++;
  }
  let text = '';
  for (const x of words) text += (x.brk ? '\n' : (text ? ' ' : '')) + x.w;
  text = text.replace(/\n{2,}/g, '\n').trim();
  return { text, verified, hadith: nh };
}

function titleOf(rec, text) {
  let n = rec.name.replace(/\.mp3$/i, '').replace(/^\d+\s*[-_.]\s*/, '').replace(/[_]+/g, ' ').trim();
  if (/^[\d\s\-().a-z]*$/i.test(n)) { // اسم الملف تاريخ أو رقم: العنوان من أول الكلام بعد «أما بعد»
    const m = text.replace(/﴿[^﴾]*﴾\s*\[[^\]]*\]/g, ' … ').match(/أما بعد[^\n]{0,8}?\s+(.{20,90}?)(?:\s|$)/);
    const start = m ? m[1] : text.split(/\s+/).slice(8, 18).join(' ');
    const date = /^\d{1,2}-\d{1,2}-14\d\d$/.test(n) ? ' (' + n + 'هـ)' : '';
    n = start.split(/\s+/).slice(0, 9).join(' ') + '…' + date;
  }
  return n.replace(/^\((.*)\)$/, '﴿$1﴾');
}

// خطبة الجمعة تبدأ بالحمد وفيها «أما بعد»؛ ما سواها (دروس ومحاضرات في المجموعة نفسها) يُستبعد
function isKhutba(r) {
  const w = r.segs.map(s => s[2]).join(' ').split(/\s+/);
  const ok = /الحمد لله|الحمد الله/.test(w.slice(0, 60).join(' ')) && /أما بعد|اما بعد/.test(w.slice(0, 400).join(' '));
  if (!ok) { console.log('  ليست خطبة جمعة (تُستبعد):', r.k, r.name); return false; }
  // جودة التفريغ: نسبة الكلمات المعروفة في مفردات الخطب المكتوبة (التسجيل الرديء يُنتج كلمات مشوّهة)
  const ks = w.map(K).filter(Boolean), q = ks.filter(x => VOCAB().has(x)).length / ks.length;
  if (q < 0.9) { console.log('  تفريغ رديء (' + Math.round(q * 100) + '% كلمات معروفة) يُستبعد:', r.k, r.name); return false; }
  return true;
}
let _V;
function VOCAB() {
  if (_V) return _V;
  _V = new Set(QW.map(x => x[0]));
  for (const d of fs.readdirSync(OUT).filter(d => /^kh-[0-9a-f]{8}$|^kh-misc$/.test(d)))
    for (const f of fs.readdirSync(path.join(OUT, d)).filter(f => /^\d+\.js$/.test(f))) {
      const st = {}; global.IMAM.reg = (k, o) => { st[k] = o; }; require(path.join(OUT, d, f));
      Object.values(st)[0].forEach(r => r[1].split(/\s+/).forEach(x => { const k = K(x); if (k) _V.add(k); }));
    }
  return _V;
}
// ------------------------------------------------------------ البناء
const keys = fs.existsSync(SRC) ? fs.readdirSync(SRC).filter(k => WHO[k]) : [];
const store2 = {};
function w(file, k, obj) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, 'IMAM.reg(' + JSON.stringify(k) + ',' + JSON.stringify(obj) + ');'); return fs.statSync(file).size; }
const man = JSON.parse(fs.readFileSync(path.join(ROOT, 'app/data/manifest.json'), 'utf8'));
man.libbooks = man.libbooks.filter(b => !/^kh-asr-/.test(b.id));
let total = 0, totalAy = 0;
for (const k of keys) {
  const recs = fs.readdirSync(path.join(SRC, k)).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(path.join(SRC, k, f), 'utf8')))
    .filter(r => r.segs && r.segs.length > 20).filter(isKhutba).sort((a, b) => a.name.localeCompare(b.name, 'ar'));
  if (!recs.length) continue;
  const rows = recs.map(r => {
    const b = build(r); totalAy += b.verified;
    return [titleOf(r, b.text), b.text, 1, 0, 0, '', '', { who: WHO[k][0], asr: 1, src: r.src, file: r.file_url, dur: Math.round(r.dur), ayat: b.verified, hadith: b.hadith }];
  });
  const id = 'kh-asr-' + k, size = w(path.join(OUT, id, '0.js'), 'book:' + id + ':0', rows);
  w(path.join(OUT, id, 'toc.js'), 'booktoc:' + id, rows.map((r, i) => [i, r[0], 1, 0]));
  man.libbooks.push({ id, kind: 'khutab', group: 'audio', name: 'خطب صوتية مفرّغة – الشيخ ' + WHO[k][0], scholar: 'الشيخ ' + WHO[k][0], short: 'خطب الشيخ ' + WHO[k][0] + ' الصوتية',
    edition: 'تفريغ آلي (Whisper) لتسجيلات منشورة على archive.org، الآيات مطابقة للمصحف، وغيرها كما فُرّغ', parts: 1, units: rows.length, size, vols: 1, src: 'archive.org', label: WHO[k][1] });
  total += rows.length;
  console.log(id.padEnd(18), rows.length, 'خطبة', Math.round(size / 1024) + 'KB');
}
// فهرس عناوين الخطب الجامع (يبنيه build_khutab.js؛ تُضاف إليه هذه الخطب، فشغّل هذا بعده)
const IDX = path.join(ROOT, 'app/data/khutab/index.js');
const idxStore = {}; global.IMAM.reg = (k, o) => { idxStore[k] = o; }; require(IDX);
const idx = idxStore.khutabIndex.filter(r => !/^kh-asr-/.test(r[0]));
for (const b of man.libbooks.filter(b => /^kh-asr-/.test(b.id))) { const st = {}; global.IMAM.reg = (k, o) => { st[k] = o; }; require(path.join(OUT, b.id, 'toc.js')); st['booktoc:' + b.id].forEach(t => idx.push([b.id, t[0], t[1], ''])); }
w(IDX, 'khutabIndex', idx);
fs.writeFileSync(path.join(ROOT, 'app/data/manifest.json'), JSON.stringify(man));
w(path.join(ROOT, 'app/data/manifest.js'), 'manifest', man);
console.log('المجموع', total, 'خطبة؛ آيات مطابقة للمصحف:', totalAy);
if (require.main !== module) module.exports = { build, findAyat };
