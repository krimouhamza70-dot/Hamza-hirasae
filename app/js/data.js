/* «الإمام» – طبقة الوصول إلى البيانات ومحرك البحث (منفصلة عن الواجهة) */
(function () {
  'use strict';
  var IMAM = window.IMAM;
  var norm = window.ArNorm.norm, stem = window.ArNorm.stem;
  var D = IMAM.db = {};

  D.manifest = function () { return IMAM.data.manifest; };
  D.quran = function () { return IMAM.data.quran; };
  D.topics = function () { return IMAM.data.topics.topics; };
  D.fixed = function () { return IMAM.data.topics.fixed; };
  D.topic = function (id) { return D.topics().find(function (t) { return t.id === id; }); };

  D.CATS = {
    aqida: 'العقيدة والتوحيد', ibadat: 'فقه العبادات', muamalat: 'فقه المعاملات', akhlaq: 'الأخلاق والآداب',
    quran: 'التفسير وعلوم القرآن', hadith: 'الحديث النبوي', occasions: 'المواسم والمناسبات',
  };
  D.SHORT = { bukhari: 'البخاري', muslim: 'مسلم', abudawud: 'أبو داود', tirmidhi: 'الترمذي', nasai: 'النسائي', ibnmajah: 'ابن ماجه', malik: 'مالك في الموطأ', nawawi: 'النووي في الأربعين', qudsi: 'الأربعون القدسية', riyad: 'رياض الصالحين', bulugh: 'بلوغ المرام', adab: 'البخاري في الأدب المفرد' };
  D.GRADE = { s: { t: 'صحيح', c: 'g-s' }, h: { t: 'حسن', c: 'g-h' }, i: { t: 'حكم على الإسناد', c: 'g-i' }, d: { t: 'ضعيف/مردود', c: 'g-d' }, u: { t: 'لم يذكر حكم', c: 'g-u' } };

  // ---------------- أدوات البحث
  var STOP = new Set('ما حكم في من على علي عن الى الي إلى هل او أو و ثم ان إن أن كان التي الذي الذين هو هي هذا هذه ذلك كيف لماذا متى اين أين يا مع بين عند كل قد لا لم لن بل حتى اريد أريد اجمع لي عن حول الدليل دليل شروط صفة فضل'.split(' ').map(norm));
  D.terms = function (q) {
    return norm(q).split(' ').filter(function (w) { return w.length > 1 && !STOP.has(w); }).map(stem).filter(function (w) { return w.length > 1; });
  };
  // مطابقة: كل المصطلحات موجودة (مع السماح بالسوابق)
  function score(nt, terms) {
    var s = 0;
    for (var i = 0; i < terms.length; i++) {
      var k = nt.indexOf(terms[i]);
      if (k < 0) return 0;
      s += 10;
      if (k === 0 || nt.charCodeAt(k - 1) === 32) s += 3;
    }
    return s;
  }
  D.score = score;
  D.hasPhrase = function (nt, phrase) {
    var ph = norm(phrase).replace(/^ال/, '');
    if (!ph) return false;
    var re = new RegExp('(^|\\s)(و|ف|ب|ل|ك)?(ال|لل)?' + ph.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(\\s|$|ه|ها|هم|هما|ين|ات)');
    return re.test(nt);
  };
  D.highlight = function (text, terms, max) {
    var esc = IMAM.esc;
    if (max && text.length > max) {
      // ابحث عن أول موضع لأحد المصطلحات وخذ مقتطفاً حوله
      var n = norm(text.slice(0, 20000));
      var pos = -1;
      for (var i = 0; i < terms.length && pos < 0; i++) pos = n.indexOf(terms[i]);
      var approx = pos < 0 ? 0 : Math.max(0, Math.floor(pos * text.length / Math.max(1, n.length)) - 80);
      text = (approx > 0 ? '… ' : '') + text.slice(approx, approx + max) + (approx + max < text.length ? ' …' : '');
    }
    var out = esc(text);
    if (!terms.length) return out;
    // تمييز الكلمات التي يحتوي تطبيعها أحد المصطلحات
    return out.replace(/[^\s<>&;،.:؛"«»()\[\]{}]+/g, function (w) {
      var nw = norm(w);
      for (var i = 0; i < terms.length; i++) if (nw.indexOf(terms[i]) >= 0 && terms[i].length > 1) return '<mark>' + w + '</mark>';
      return w;
    });
  };

  // ---------------- القرآن
  var qNorm = null;
  D.quranNorm = function () {
    if (qNorm) return qNorm;
    var Q = D.quran(); qNorm = [];
    Q.ayat.forEach(function (s, i) { s.forEach(function (a, j) { qNorm.push({ s: i + 1, a: j + 1, n: norm(a) }); }); });
    return qNorm;
  };
  D.searchQuran = function (q, limit) {
    var terms = D.terms(q); if (!terms.length) return [];
    var res = [];
    D.quranNorm().forEach(function (x) { var sc = score(x.n, terms); if (sc) res.push({ s: x.s, a: x.a, sc: sc }); });
    res.sort(function (a, b) { return b.sc - a.sc; });
    return res.slice(0, limit || 200);
  };
  D.ayah = function (s, a) { return D.quran().ayat[s - 1][a - 1]; };
  D.sname = function (s) { return D.quran().surahs[s - 1].name; };
  D.ayahRef = function (s, a1, a2) { return '[' + D.sname(s) + ': ' + IMAM.ar(a1) + (a2 && a2 !== a1 ? '–' + IMAM.ar(a2) : '') + ']'; };
  D.ayatText = function (s, a1, a2) {
    var out = [];
    for (var a = a1; a <= (a2 || a1); a++) out.push(D.ayah(s, a) + ' (' + IMAM.ar(a) + ')');
    return out.join(' ');
  };

  // ---------------- التفسير
  D.tafsirList = function () { return D.manifest().tafsir; };
  D.loadTafsir = function (ed, s) { return IMAM.load('tafsir:' + ed + ':' + s, 'data/tafsir/' + ed + '/' + s + '.js'); };
  D.tafsirFor = function (ed, s, a) {
    return D.loadTafsir(ed, s).then(function (p) { var i = p.m[a]; return i === undefined ? null : p.t[i]; }, function () { return null; });
  };

  // ---------------- الحديث
  D.hcols = function () { return D.manifest().hadith; };
  var hNorm = {};
  D.loadHadith = function (c) {
    return IMAM.load('hadith:' + c, 'data/hadith/' + c + '.js').then(function (p) {
      if (!hNorm[c]) hNorm[c] = p.items.map(function (it) { return norm(it[2]); });
      return p;
    });
  };
  D.loadAllHadith = function (cols, onProgress) {
    cols = cols || D.hcols().map(function (h) { return h.id; });
    var i = 0;
    return cols.reduce(function (p, c) {
      return p.then(function () { if (onProgress) onProgress(++i, cols.length, c); return D.loadHadith(c); }).then(IMAM.nextFrame);
    }, Promise.resolve());
  };
  D.hadithItem = function (c, idx) {
    var p = IMAM.data['hadith:' + c], it = p.items[idx];
    return { c: c, idx: idx, n: it[0], dn: it[1], text: it[2], book: p.meta.books[it[3]] || '', g: it[4], gt: it[5], gall: it[6], col: p.meta.name };
  };
  D.findHadith = function (c, dn) {
    var p = IMAM.data['hadith:' + c]; if (!p) return -1;
    for (var i = 0; i < p.items.length; i++) if (p.items[i][1] === String(dn)) return i;
    return -1;
  };
  // البحث في الأحاديث: opts = {cols, grades:Set, limit}
  D.searchHadith = function (q, opts) {
    opts = opts || {};
    var terms = D.terms(q); if (!terms.length) return [];
    var cols = opts.cols || Object.keys(hNorm);
    var res = [];
    var prio = { bukhari: 6, muslim: 5, riyad: 3, abudawud: 2, tirmidhi: 2, nasai: 2, ibnmajah: 1, malik: 1, nawawi: 3, bulugh: 1, adab: 0, qudsi: 1 };
    cols.forEach(function (c) {
      var arr = hNorm[c]; if (!arr) return;
      var items = IMAM.data['hadith:' + c].items;
      for (var i = 0; i < arr.length; i++) {
        var sc = score(arr[i], terms);
        if (!sc) continue;
        var g = items[i][4];
        if (opts.grades && !opts.grades.has(g)) continue;
        res.push({ c: c, idx: i, sc: sc + (prio[c] || 0) + (g === 's' ? 2 : 0) - Math.min(4, arr[i].length / 1500) });
      }
    });
    res.sort(function (a, b) { return b.sc - a.sc; });
    return res.slice(0, opts.limit || 300);
  };
  D.isStrong = function (h) { return h.c === 'bukhari' || h.c === 'muslim' || h.g === 's' || h.g === 'h'; };

  // صياغة مصدر الحديث للعرض والطباعة
  D.hadithSourceLine = function (src, via) {
    // src: [{c,name,dn,g,gt}]
    var b = src.find(function (x) { return x.c === 'bukhari'; }), m = src.find(function (x) { return x.c === 'muslim'; });
    var parts = [];
    if (b && m) parts.push('متفق عليه: رواه البخاري (' + IMAM.ar(b.dn) + ') ومسلم (' + IMAM.ar(m.dn) + ')');
    else if (b) parts.push('رواه البخاري (' + IMAM.ar(b.dn) + ')');
    else if (m) parts.push('رواه مسلم (' + IMAM.ar(m.dn) + ')');
    var others = src.filter(function (x) { return x.c !== 'bukhari' && x.c !== 'muslim'; });
    var BOOKS = { riyad: 'النووي في رياض الصالحين', bulugh: 'ابن حجر في بلوغ المرام', nawawi: 'النووي في الأربعين', qudsi: 'الأربعين القدسية' };
    if (!b && !m && others.length && BOOKS[others[0].c]) return 'أورده ' + BOOKS[others[0].c] + ' (رقم ' + IMAM.ar(others[0].dn) + ' في هذه النسخة)، وتخريجه مذكور في نصه.';
    if (others.length) {
      var o = others.map(function (x) { return (D.SHORT[x.c] || x.name) + ' (' + IMAM.ar(x.dn) + ')'; }).join('، ');
      parts.push((b || m ? 'وأخرجه ' : 'رواه ') + o);
      var gx = others[0].gt;
      if (gx && !b && !m) parts.push('الحكم: ' + gx);
    }
    if (via) parts.push('واللفظ المنقول من ' + via);
    return parts.join('، ') + '.';
  };
  D.itemSourceLine = function (h) {
    return D.hadithSourceLine([{ c: h.c, name: h.col, dn: h.dn, g: h.g, gt: h.gt }]);
  };

  // ---------------- الفتاوى
  var fat = null;
  D.loadFatwas = function (onProgress) {
    if (fat) return Promise.resolve(fat);
    var list = D.manifest().fatwa, i = 0, rows = [];
    return list.reduce(function (p, f) {
      return p.then(function () { if (onProgress) onProgress(++i, list.length); return IMAM.load('fatwa:' + f.id, 'data/fatwa/' + f.id + '.js'); })
        .then(function (arr) {
          arr.forEach(function (r) { rows.push({ id: r[0], title: r[1], q: r[2], a: r[3], link: r[4], cats: r[5], audio: r[6], series: f.series, scholar: f.scholar, nt: norm(r[1]), nq: null, na: null }); });
        }).then(IMAM.nextFrame);
    }, Promise.resolve()).then(function () { fat = rows; return rows; });
  };
  D.fatwaById = function (id) { return fat && fat.find(function (f) { return f.id === id; }); };
  D.searchFatwas = function (q, opts) {
    opts = opts || {};
    var terms = D.terms(q);
    var res = [];
    fat.forEach(function (f) {
      if (opts.cat && f.cats.indexOf(opts.cat) < 0) return;
      if (opts.series && f.series !== opts.series) return;
      if (!terms.length) { if (opts.cat || opts.series) res.push({ f: f, sc: 1 }); return; }
      var sc = score(f.nt, terms) * 3;
      if (!sc && opts.deep !== false) {
        if (f.nq === null) { f.nq = norm(f.q); }
        sc = score(f.nq, terms) * 2;
        if (!sc && opts.answers) { if (f.na === null) f.na = norm(f.a); sc = score(f.na, terms); }
      }
      if (sc) res.push({ f: f, sc: sc - f.title.length / 200 });
    });
    res.sort(function (a, b) { return b.sc - a.sc; });
    return res.slice(0, opts.limit || 300);
  };
  D.stripFatwaIntro = function (a) {
    var s = a.replace(/^\s*الجواب\s*:\s*/, '');
    var m = /^(بسم الله الرحمن الرحيم[،,.]?\s*)?(الحمد لله[^.]{0,160}?(أما بعد|وبعد)\s*[:،.]?)/.exec(s);
    if (m && m.index === 0) s = s.slice(m[0].length);
    return s.trim();
  };
  D.excerpt = function (t, max) {
    max = max || 450;
    if (t.length <= max) return t;
    var c = t.slice(0, max), b = Math.max(c.lastIndexOf('.'), c.lastIndexOf('؛'), c.lastIndexOf('،'), c.lastIndexOf('؟'));
    return (b > max * 0.5 ? c.slice(0, b + 1) : c) + ' …';
  };

  // ---------------- كتب الفتاوى والكتب العلمية (OpenITI)
  // بلا نوع: كتب المكتبة دون حزم الخطب (لها قسمها «خطب العلماء»)
  D.LIB_CATS = [['sharh', 'شروح كتب العقيدة والحديث', 'شروح العلماء لمتون العقيدة والحديث، كاملة بترقيم المطبوع.'], ['durus', 'الدروس والمحاضرات المفرغة من الصوت', 'دروس ألقاها المشايخ مسجّلة صوتياً، ونُشرت نصاً مكتوباً كاملاً (أغلبها بتفريغ موقع الشبكة الإسلامية)، ورقم الجزء فيها رقم الدرس.']];
  D.libBooks = function (kind) { return (D.manifest().libbooks || []).filter(function (b) { return kind ? b.kind === kind : b.kind !== 'khutab'; }); };

  // ---------------- خطب العلماء: حزمة لكل خطيب + فهرس عناوين جامع
  D.KH_GROUPS = [['classic', 'من كتب الأئمة المتقدمين'], ['haram', 'أئمة الحرمين الشريفين'], ['senior', 'كبار العلماء والمشايخ'], ['other', 'خطباء ومشايخ آخرون'], ['misc', 'خطب متفرقة'], ['audio', 'خطب صوتية مفرّغة آلياً']];
  D.khutabBooks = function (group) { return D.libBooks('khutab').filter(function (b) { return !group || (b.group || 'other') === group; }); };
  D.khutabCount = function () { return D.khutabBooks().filter(function (b) { return b.group !== 'classic'; }).reduce(function (a, b) { return a + b.units; }, 0); };
  var khIdx = null;
  D.loadKhutabIndex = function () {
    if (khIdx) return Promise.resolve(khIdx);
    return IMAM.load('khutabIndex', 'data/khutab/index.js').then(function (rows) { khIdx = rows.map(function (r) { return { id: r[0], i: r[1], title: r[2], who: r[3], nt: norm(r[2]) }; }); return khIdx; });
  };
  // خطب العلماء ذات الصلة بعنوان: مطابقة كل الكلمات أولاً، ثم أكثرها
  D.searchKhutab = function (q, opts) {
    opts = opts || {};
    var terms = D.terms(q); if (!terms.length || !khIdx) return [];
    var res = [];
    khIdx.forEach(function (k) {
      var sc = score(k.nt, terms);
      if (!sc && opts.partial && terms.length > 1) { var hit = terms.filter(function (t) { return k.nt.indexOf(t) >= 0; }).length; if (hit >= Math.ceil(terms.length * 0.6)) sc = hit * 5; }
      if (sc) res.push({ k: k, sc: sc - k.nt.length / 200 });
    });
    res.sort(function (a, b) { return b.sc - a.sc; });
    var per = {}, out = [];
    res.forEach(function (r) { if (opts.diverse && (per[r.k.id] = (per[r.k.id] || 0) + 1) > 2) return; out.push(r.k); });
    return out.slice(0, opts.limit || 200);
  };
  var userBooks = [];
  D.userBooks = function () { return userBooks; };
  D.refreshUserBooks = function () { return IMAM.imp ? IMAM.imp.list().then(function (l) { userBooks = l; delete bk.__none; Object.keys(bk).forEach(function (k) { if (k.indexOf('u-') === 0 && !l.some(function (m) { return m.id === k; })) delete bk[k]; }); return l; }) : Promise.resolve([]); };
  D.libBook = function (id) { return (D.manifest().libbooks || []).concat(userBooks).find(function (b) { return b.id === id; }); };
  D.userBookIds = function () { return userBooks.map(function (b) { return b.id; }); };
  var bk = {};
  D.loadBook = function (id, onProgress) {
    if (bk[id]) return Promise.resolve(bk[id]);
    var m = D.libBook(id), rows = [], i = 0;
    if (m && m.user) return IMAM.imp.rows(id).then(function (r) { bk[id] = { m: m, rows: r, nt: r.map(function (x) { return norm(x[0]); }), nx: null }; return bk[id]; });
    var seq = [];
    for (var k = 0; k < m.parts; k++) seq.push(k);
    return seq.reduce(function (p, k) {
      return p.then(function () { if (onProgress) onProgress(++i, m.parts); return IMAM.load('book:' + id + ':' + k, 'data/books/' + id + '/' + k + '.js'); })
        .then(function (arr) { arr.forEach(function (r) { rows.push(r); }); }).then(IMAM.nextFrame);
    }, Promise.resolve()).then(function () {
      bk[id] = { m: m, rows: rows, nt: rows.map(function (r) { return norm(r[0]); }), nx: null };
      return bk[id];
    });
  };
  D.loadBooks = function (ids, onProgress) {
    var i = 0;
    return ids.reduce(function (p, id) { return p.then(function () { if (onProgress) onProgress(++i, ids.length, id); return D.loadBook(id); }); }, Promise.resolve());
  };
  D.bookUnit = function (id, i) {
    var b = bk[id], r = b.rows[i];
    return { book: id, i: i, title: r[0], text: r[1], v: r[2], p: r[3], pe: r[4], sec: r[5], no: r[6], x: r[7] || null, m: b.m };
  };
  // البحث في العناوين (الأسئلة) أولاً ثم في النص
  D.searchBooks = function (q, ids, opts) {
    opts = opts || {};
    var terms = D.terms(q); if (!terms.length) return [];
    var res = [];
    ids.forEach(function (id) {
      var b = bk[id]; if (!b) return;
      if (opts.text && !b.nx) b.nx = b.rows.map(function (r) { return norm(r[1]); });
      for (var i = 0; i < b.rows.length; i++) {
        var sc = score(b.nt[i], terms) * 3;
        if (!sc && opts.text) sc = score(b.nx[i], terms);
        if (sc) res.push({ id: id, i: i, sc: sc - b.nt[i].length / 300 });
      }
    });
    res.sort(function (a, b) { return b.sc - a.sc; });
    return res.slice(0, opts.limit || 300);
  };
  D.bookCite = function (u) {
    var m = u.m, loc;
    if (m.kind === 'khutab' && m.group !== 'classic') return 'خطبة «' + u.title + '» – ' + (u.x && u.x.who ? 'الشيخ ' + u.x.who : m.scholar);
    if (!u.p) loc = 'المقطع ' + IMAM.ar(u.i + 1);
    else { loc = m.vols > 1 ? (m.volLabel ? m.volLabel + ' ' : 'ج') + IMAM.ar(u.v) + ' ص' + IMAM.ar(u.p) : 'ص' + IMAM.ar(u.p); if (u.pe && u.pe !== u.p) loc += '–' + IMAM.ar(u.pe); }
    return (m.user ? '«' + m.short + '» – ' + m.scholar : m.short) + ' (' + loc + ')' + (u.no ? '، فتوى رقم (' + IMAM.ar(u.no) + ')' : '');
  };
  D.bookQuote = function (u, max) {
    max = max || 700;
    var t = u.text, question = '', ans = t;
    if (u.m.kind === 'fatwa') {
      var QR = /(?:^|\n)\s*(?:س\s*\d*|سؤال|السؤال)\s*[:：]\s*([\s\S]*?)(?=\n\s*(?:ج\s*\d*|الجواب|جواب)\s*[:：])/;
      var qm = QR.exec(t), jm = /(?:^|\n)\s*(?:ج\s*\d*|الجواب|جواب)\s*[:：]\s*/.exec(t), fa = /فأجاب[^:\n]{0,40}:\s*/.exec(t);
      var tq = /^\(?\d*\)?\s*سئل/.test(u.title) ? u.title.replace(/^\(?\d+\)?\s*/, '').replace(/^سئل[^:]{0,60}:\s*/, '') : '';
      if (qm && jm) { question = qm[1]; ans = t.slice(jm.index + jm[0].length); }
      else if (fa && fa.index < 900) { question = (tq + ' ' + t.slice(0, fa.index)).trim(); ans = t.slice(fa.index + fa[0].length); }
      else if (jm) { question = tq || t.slice(0, jm.index); ans = t.slice(jm.index + jm[0].length); }
      else { question = tq; }
      ans = ans.replace(/\n\s*(وبالله التوفيق[\s\S]*)$/, '');
    }
    if (!question && u.m.kind === 'fatwa' && /[؟?]\s*$/.test(u.title) && !/^مقطع|^صفحة/.test(u.title)) question = u.title.replace(/^\(?\d+\)?\s*/, '');
    ans = D.stripFatwaIntro(ans);
    question = question.replace(/\s+/g, ' ').trim().replace(/^س\s*\d+\s*[:：]\s*/, '').replace(/^سئل[^:：]{0,80}[:：]\s*/, '');
    if (question.length > 260) question = question.slice(0, 250) + ' …';
    ans = ans.replace(/\n+/g, ' ').trim();
    return { kind: 'book', book: u.book, i: u.i, scholar: u.m.scholar, user: !!u.m.user, bookName: u.m.name, title: u.title, question: question, cite: D.bookCite(u), edition: u.m.edition, text: D.excerpt(ans, max), partial: ans.length > max };
  };
  // كتب ابن القيم في أعمال القلوب والسلوك (زاد المعاد أغلبه سيرة وفقه فيُستعمل في الدروس فقط)
  D.SCHOLAR_BOOKS = ['dawa', 'wabil', 'ibnbadis-tafsir', 'rajab-lataif', 'rajab-jami', 'rajab-qubur', 'rajab-takhwif', 'rajab-maghfira', 'rajab-kurba', 'dhahabi-kabair', 'nawawi-adhkar', 'nawawi-bustan', 'nawawi-tibyan', 'ibnkathir-nihaya', 'ibnkathir-fadail', 'hajar-khisal', 'hamad-tawba'];
  D.LESSON_BOOKS = D.SCHOLAR_BOOKS.concat(['zad', 'nawawi-muslim', 'hajar-fath', 'rajab-fath', 'ibnkathir-qisas', 'afifi-tawhid', 'ghunayman-minhaj', 'dhahabi-uluww',
    // شروح ودروس 1.6.0 (دون شرحي الزاد الكبيرين؛ يُبحث فيهما من صفحتيهما)
    'sharh-tawhid-taysir', 'sharh-tawhid-fathmajid', 'sharh-tawhid-saadi', 'sharh-tawhid-duwaish', 'fawzan-usul', 'uthaymeen-wasitiyya', 'abbad-jibril', 'saadi-durra', 'badr-tadhkira',
    'ibnabilizz-tahawiyya', 'uthaymeen-riyad', 'uthaymeen-arbain', 'binbaz-ifham', 'uthaymeen-bulugh', 'uthaymeen-muqaddima', 'jibrin-umda', 'humaid-durus', 'shuraim-durus', 'abbad-durus']);
  D.FATWA_BOOKS = ['lajna', 'binbaz-majmu', 'uthaymeen-majmu', 'uthaymeen-nur', 'uthaymeen-arkan', 'fawzan-majmu', 'mibrahim-fatawa', 'jibrin-fatawa', 'durar-saniyya'];

  // ---------------- مجموع الفتاوى
  D.majmuMeta = function () { return D.manifest().books.find(function (b) { return b.id === 'majmu'; }); };
  var mNorm = {};
  D.loadMajmu = function (vol) {
    return IMAM.load('majmu:' + vol, 'data/majmu/' + vol + '.js').then(function (p) {
      if (!mNorm[vol]) mNorm[vol] = p.map(function (x) { return norm(x[1]); });
      return p;
    });
  };
  D.searchMajmu = function (q, vols, onProgress, limit) {
    var terms = D.terms(q); if (!terms.length) return Promise.resolve([]);
    vols = vols || D.majmuMeta().vols.map(function (v) { return v.id; });
    var res = [], i = 0;
    return vols.reduce(function (p, v) {
      return p.then(function () { if (onProgress) onProgress(++i, vols.length); return D.loadMajmu(v); }).then(function (pages) {
        mNorm[v].forEach(function (n, k) { var sc = score(n, terms); if (sc) res.push({ vol: v, page: pages[k][0], k: k, sc: sc }); });
      }).then(IMAM.nextFrame);
    }, Promise.resolve()).then(function () { res.sort(function (a, b) { return b.sc - a.sc; }); return res.slice(0, limit || 200); });
  };
  D.volName = function (v) { return v === '00_muqaddimah' ? 'المقدمة' : v === '03_supplement' ? 'ملحق المجلد ٣' : 'المجلد ' + IMAM.ar(parseInt(v, 10)); };

  // ---------------- مطابقة عنوان بموضوع من قاعدة المعرفة
  // كلمات عامة تتكرر في العناوين ولا تدل على الموضوع وحدها («خطر الزنا» ليس «خطر الغيبة»)
  var GENERIC = new Set('خطر خطوره اخطار اهميه احكام حكم اداب ادب فضل فضائل منزله مكانه حقوق حق وجوب فوائد ثمرات ثمره عقوبه عقوبات تحذير التحذير الحث حث اسباب علاج اثار اثر اثره بيان معني حقيقه دروس عبر وسائل طرق كيفيه ضوابط شروط صور انواع اقسام مفهوم الاسلام المسلم المسلمين حياه المجتمع الامه واجب اهم الله يوم ايام شهر عظيم عظمه كبير خطبه درس كلمه موعظه ذكري حب استعداد الاستعداد استقبال وداع وقفات وقفه تاملات نصايح نصيحه توجيهات رسايل رساله'.split(' ').map(function (w) { return stem(norm(w)); }));
  var isGeneric = function (w) { return GENERIC.has(w) || GENERIC.has(stem(w)); };
  // العنوان بعد حذف الكلمات العامة (للبحث الآلي): «خطر الزنا» ← «الزنا»
  D.subject = function (title) {
    var ws = String(title || '').split(/\s+/).filter(function (w) { var n = norm(w); return n && !STOP.has(n) && !isGeneric(stem(n)); });
    return ws.length ? ws.join(' ') : title;
  };
  // هل يحتوي النص الكلمةَ نفسها (لا جزءاً من كلمة أخرى: «الزنا» لا تطابق «الزناد»)
  D.hasWords = function (text, q) {
    var terms = D.terms(q); if (!terms.length) return true;
    var toks = {}; norm(text).split(' ').forEach(function (w) { toks[stem(w)] = 1; toks[w] = 1; });
    return terms.every(function (t) { return toks[t] || toks[t.replace(/ي$/, 'ا')] || toks[t.replace(/ا$/, 'ي')]; });
  };
  // مطابقة بالكلمة كاملة (لا جزء كلمة: «النفاق» ليست «الإنفاق»، و«آخر» ليست «الأواخر»)
  // حرف جر أو عطف ملتصق بلا «ال»: «لرمضان» = «رمضان»، «وصبر» = «صبر»
  var bare = function (w) { return w.length > 4 ? w.replace(/^[وفبلك]/, '') : w; };
  var same = function (a, b) { a = a.replace(/ي$/, 'ا'); b = b.replace(/ي$/, 'ا'); return a === b || bare(a) === b || a === bare(b); };
  var hasTok = function (arr, w) { for (var i = 0; i < arr.length; i++) if (same(arr[i], w)) return true; return false; };
  // تسلسل كلمات العبارة كما هي (بلا حذف حروف المعاني) للمطابقة المتتابعة
  var seqOf = function (q) { return norm(q).split(' ').filter(Boolean).map(stem); };
  var inSeq = function (hay, k) {
    for (var i = 0; i + k.length <= hay.length; i++) { var ok = true; for (var j = 0; j < k.length && ok; j++) ok = same(hay[i + j], k[j]); if (ok) return true; }
    return false;
  };
  var topicIdx = null;
  function idxTopics() {
    if (topicIdx) return topicIdx;
    topicIdx = D.topics().map(function (t) {
      return { t: t, nTitle: norm(t.title), title: D.terms(t.title), kw: (t.kw || []).map(function (k) { return D.terms(k); }).filter(function (k) { return k.length; }),
        seq: (t.kw || []).map(seqOf).filter(function (k) { return k.length > 1; }) };
    });
    return topicIdx;
  }
  D.matchTopics = function (title) {
    var terms = D.terms(title), nt = norm(title), out = [];
    var tw = function (x, w) { // درجة الكلمة في الموضوع: العنوان + أقوى كلمة مفتاحية (لا تُجمع المكررات)
      var k = 0; x.kw.forEach(function (kk) { k = Math.max(k, kk.length === 1 && same(kk[0], w) ? 10 : hasTok(kk, w) ? 4 : 0); });
      return (hasTok(x.title, w) ? 12 : 0) + k;
    };
    // الكلمة النادرة (تخص موضوعاً واحداً) أدل من الكلمة المشتركة بين مواضيع كثيرة
    var df = terms.map(function (w) { return idxTopics().filter(function (x) { return tw(x, w) >= 10; }).length; });
    var subj = terms.filter(function (w) { return !isGeneric(w); });
    // الكلمة مغطاة بعبارة مفتاحية وردت كلها في العنوان (لا بورودها ضمن عبارة لا صلة لها بالعنوان)
    var tseq = seqOf(title);
    var kwPhrase = function (x, w) { return x.seq.some(function (k) { return hasTok(k, w) && inSeq(tseq, k); }); };
    idxTopics().forEach(function (x) {
      var sc = 0, real = 0, cov = 0;
      if (x.nTitle === nt) { sc += 100; real += 100; }
      terms.forEach(function (w, i) {
        var r = tw(x, w), s = r * (df[i] <= 1 ? 1 : 3 / (df[i] + 2));
        sc += s; if (!isGeneric(w)) { real += r; if (r >= 10 || kwPhrase(x, w)) cov++; }
      });
      // عبارة مفتاحية من كلمتين فأكثر وردت كاملة في العنوان
      x.seq.forEach(function (k) { if (inSeq(tseq, k) && k.some(function (w) { return !isGeneric(w) && !STOP.has(w); })) { sc += 8; real += 8; } });
      // cov: كم كلمة من موضوع العنوان يغطيها هذا الموضوع؛ n: عدد كلمات موضوع العنوان
      if (real >= 10) out.push({ t: x.t, sc: sc, cov: x.nTitle === nt ? subj.length : cov, n: subj.length });
    });
    // الموضوع الذي يغطي كلمات العنوان كلها أولى من موضوع يطابق بعضها بقوة («بدع شهر رجب» ← رجب لا البدع عامة)
    out.sort(function (a, b) { return (b.cov - a.cov) || (b.sc - a.sc); });
    return out;
  };
})();
