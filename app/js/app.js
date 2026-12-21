/* «الإمام» – الواجهة والأقسام */
(function () {
  'use strict';
  var IMAM = window.IMAM, D = IMAM.db, G = IMAM.gen, X = IMAM.exp, AI = IMAM.ai, L = IMAM.lib;
  var esc = IMAM.esc, ar = IMAM.ar, $ = IMAM.$, $$ = IMAM.$$;
  var main;

  var NAV = [
    ['home', 'الرئيسية', '⌂'], ['khutba', 'إعداد خطبة الجمعة', '✎'], ['khutab', 'خطب العلماء', '❦'], ['lessons', 'الدروس العلمية', '❖'],
    ['assistant', 'مساعد الإمام', '✦'], ['fatwas', 'الفتاوى', '⚖'], ['hadith', 'الأحاديث النبوية', '۞'],
    ['quran', 'القرآن والتفسير', '۝'], ['library', 'المكتبة والعلماء', '▤'], ['occasions', 'المواسم والمناسبات', '☾'],
    ['saved', 'المحفوظات والسجل', '★'], ['settings', 'الإعدادات', '⚙'],
  ];

  // ======================================================== عارض المستندات المشترك
  function docView(doc, opts) {
    opts = opts || {};
    var st = IMAM.store.get();
    var font = st.settings.font || 19;
    var el = IMAM.h('<div class="docwrap"></div>');
    el.innerHTML =
      '<div class="toolbar no-print">' +
      '<button data-a="copy" title="نسخ النص">نسخ</button>' +
      '<button data-a="save" title="حفظ في المحفوظات">حفظ</button>' +
      '<button data-a="fav" title="إضافة إلى المفضلة">★ مفضلة</button>' +
      '<button data-a="edit" title="تعديل النص قبل الطباعة">تعديل</button>' +
      '<button data-a="print" title="طباعة مباشرة">طباعة</button>' +
      '<button data-a="pdf" title="تصدير PDF">PDF</button>' +
      '<button data-a="word" title="تصدير Word">Word</button>' +
      '<button data-a="html" title="حفظ صفحة HTML">HTML</button>' +
      '<span class="sep"></span>' +
      '<button data-a="fplus" title="تكبير الخط">أ+</button><button data-a="fminus" title="تصغير الخط">أ−</button>' +
      '</div>' +
      (doc.notice ? '<div class="notice">' + doc.notice + '</div>' : '') +
      '<article class="doc" lang="ar"></article>';
    var art = $('.doc', el);
    art.innerHTML = doc.html;
    art.style.fontSize = font + 'px';
    var saved = doc.id ? doc : null;
    function current() { return art.innerHTML; }
    function persist(fav) {
      var s = IMAM.store.get();
      if (!saved) {
        saved = { id: IMAM.uid(), kind: doc.kind || 'doc', title: doc.title, html: current(), date: new Date().toISOString(), fav: !!fav, meta: doc.meta || {} };
        s.saved.unshift(saved);
      } else {
        var x = s.saved.find(function (y) { return y.id === saved.id; });
        if (!x) { x = saved; s.saved.unshift(x); }
        x.html = current(); x.date = new Date().toISOString(); if (fav) x.fav = true;
        saved = x;
      }
      if (IMAM.store.save()) IMAM.toast(fav ? 'أضيف إلى المفضلة' : 'تم الحفظ');
    }
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-a]'); if (!b) return;
      var a = b.dataset.a, pt = Math.round(font * 0.82);
      if (a === 'copy') IMAM.copyText(X.text(art));
      else if (a === 'save') persist(false);
      else if (a === 'fav') persist(true);
      else if (a === 'edit') {
        var on = art.getAttribute('contenteditable') !== 'true';
        art.setAttribute('contenteditable', on ? 'true' : 'false');
        b.classList.toggle('on', on); b.textContent = on ? 'إنهاء التعديل' : 'تعديل';
        if (on) { art.focus(); IMAM.toast('يمكنك الآن تعديل النص مباشرة، ثم احفظ.'); } else if (saved) persist(false);
      }
      else if (a === 'print') X.print(doc.title, current(), pt);
      else if (a === 'pdf') X.print(doc.title, current(), pt, true);
      else if (a === 'word') X.word(doc.title, current(), pt);
      else if (a === 'html') X.html(doc.title, current(), pt);
      else if (a === 'fplus' || a === 'fminus') {
        font = Math.max(13, Math.min(34, font + (a === 'fplus' ? 2 : -2)));
        art.style.fontSize = font + 'px';
        var s2 = IMAM.store.get(); s2.settings.font = font; IMAM.store.save();
      }
    });
    if (opts.history !== false && !doc.id) addHistory(doc);
    return el;
  }
  function addHistory(doc) {
    var s = IMAM.store.get();
    s.history.unshift({ id: IMAM.uid(), kind: doc.kind || 'doc', title: doc.title, html: doc.html, date: new Date().toISOString(), meta: doc.meta || {} });
    if (s.history.length > 150) s.history.length = 150;
    IMAM.store.save();
  }

  function page(title, sub) {
    main.innerHTML = '<header class="ph"><h1>' + esc(title) + '</h1>' + (sub ? '<p>' + sub + '</p>' : '') + '</header><div class="pc"></div>';
    window.scrollTo(0, 0);
    return $('.pc', main);
  }
  function progress(msg) { IMAM.busy(true, msg); }
  function done() { IMAM.busy(false); }

  // ======================================================== الرئيسية
  function vHome() {
    var M = D.manifest(), hj = IMAM.hijri();
    var hcount = M.hadith.reduce(function (a, h) { return a + h.count; }, 0);
    var fcount = M.fatwa.reduce(function (a, f) { return a + f.count; }, 0);
    var occ = upcomingOccasions().slice(0, 3);
    var c = page('الإمام', 'العلم الشرعي على منهج الكتاب والسنة');
    c.innerHTML =
      '<section class="hero"><div class="hero-in"><div class="hj">' + (hj ? esc(hj.text) : '') + '</div>' +
      '<h2>أعدّ خطبة الجمعة في دقائق</h2><p>اكتب عنوان الخطبة، ويُعدّ التطبيق خطبة كاملة بخطبتيها، بآيات من المصحف وأحاديث صحيحة موثقة المصدر والدرجة.</p>' +
      '<form class="qk"><input name="t" placeholder="مثال: بر الوالدين" aria-label="عنوان الخطبة"><button>إعداد الخطبة</button></form>' +
      '<div class="chips">' + ['التقوى وأثرها في حياة المسلم', 'بر الوالدين', 'الصلاة وأهميتها', 'خطر الغيبة والنميمة', 'التوبة والرجوع إلى الله', 'فضل يوم الجمعة', 'حقوق الجار', 'تربية الأبناء', 'الإخلاص في العمل', 'الاستعداد للآخرة'].map(function (t) { return '<a href="#/khutba?t=' + encodeURIComponent(t) + '">' + esc(t) + '</a>'; }).join('') + '</div></div></section>' +
      '<section class="stats">' +
      stat(ar('6236'), 'آية مع ' + ar(M.tafsir.length) + ' تفاسير') + stat(ar(hcount.toLocaleString('en')), 'حديثاً في ' + ar(M.hadith.length) + ' كتاباً') +
      stat(ar(fcount.toLocaleString('en')), 'فتوى للشيخ ابن باز') + stat(ar('37'), 'مجلداً من مجموع الفتاوى') + stat(ar(D.khutabCount().toLocaleString('en')), 'خطبة لأهل العلم') + stat(ar(D.topics().length), 'موضوعاً معداً للخطب والدروس') + '</section>' +
      (occ.length ? '<section class="card"><h3>مناسبات قريبة</h3><ul class="occ">' + occ.map(function (o) { return '<li><a href="#/lessons/' + o.t.id + '">' + esc(o.t.title) + '</a> <span class="muted">' + esc(o.when) + '</span> — <a href="#/khutba?topic=' + o.t.id + '">خطبة</a></li>'; }).join('') + '</ul></section>' : '') +
      '<section class="grid">' + NAV.slice(1, 11).map(function (n) { return '<a class="tile" href="#/' + n[0] + '"><span class="ic">' + n[2] + '</span><b>' + esc(n[1]) + '</b></a>'; }).join('') + '</section>' +
      '<section class="card note">يعمل التطبيق دون إنترنت بالكامل اعتماداً على المكتبة المخزنة. «الوضع الذكي» اختياري ويحتاج اتصالاً ومفتاح API من الإعدادات. التطبيق أداة مساعدة لا تغني عن الرجوع إلى أهل العلم في النوازل والمسائل الدقيقة.</section>';
    $('.qk', c).addEventListener('submit', function (e) { e.preventDefault(); var t = e.target.t.value.trim(); if (t) location.hash = '#/khutba?t=' + encodeURIComponent(t); });
  }
  function stat(n, l) { return '<div class="stat"><b>' + n + '</b><span>' + esc(l) + '</span></div>'; }

  // ======================================================== خطبة الجمعة
  function vKhutba(params) {
    var c = page('إعداد خطبة الجمعة', 'اكتب العنوان واختر المدة، ثم راجع الخطبة وعدّلها واطبعها.');
    var aiOk = AI.configured();
    c.innerHTML =
      '<form class="card kform">' +
      '<label>عنوان الخطبة<input name="t" required placeholder="مثال: التوبة والرجوع إلى الله" value="' + esc(params.t || '') + '"></label>' +
      '<div class="row"><label>مدة الإلقاء<select name="m"><option value="30">نحو ٣٠ دقيقة</option><option value="20">نحو ٢٠ دقيقة</option><option value="15">نحو ١٥ دقيقة</option><option value="10">نحو ١٠ دقائق</option></select></label>' +
      '<label>الموضوع المعدّ<select name="topic"><option value="">تلقائي بحسب العنوان</option><option value="_search">جمع آلي بالبحث في المكتبة (دون موضوع معدّ)</option>' + Object.keys(D.CATS).map(function (k) { return '<optgroup label="' + esc(D.CATS[k]) + '">' + D.topics().filter(function (t) { return t.cat === k; }).map(function (t) { return '<option value="' + t.id + '">' + esc(t.title) + '</option>'; }).join('') + '</optgroup>'; }).join('') + '</select></label>' +
      '<label>الوضع<select name="mode"><option value="local">محلي (دون إنترنت)</option><option value="ai"' + (aiOk ? '' : ' disabled') + '>ذكي (محرك ذكاء اصطناعي)' + (aiOk ? '' : ' – اضبطه في الإعدادات') + '</option></select></label></div>' +
      '<div class="row checks"><label><input type="checkbox" name="quotes" checked> أقوال العلماء الموثقة (اللجنة الدائمة، ابن باز، ابن عثيمين، الفوزان، ابن القيم)</label><label><input type="checkbox" name="ubooks" checked> الاستفادة من كتبي المستوردة</label><label><input type="checkbox" name="tafsir"> إدراج تفسير الآيات (عند الحاجة فقط)</label></div>' +
      '<div class="pts"></div>' +
      '<button class="primary">إعداد الخطبة</button></form><div class="out"></div>';
    var f = $('form', c);
    if (params.topic) f.topic.value = params.topic;
    function refreshPoints() {
      var t = chosenTopic();
      var box = $('.pts', f);
      if (!t) { box.innerHTML = f.topic.value === '_search' ? '<p class="muted">ستُجمع الآيات والأحاديث والفتاوى بالبحث في المكتبة بحسب العنوان.</p>' : '<p class="muted">لا يوجد موضوع معدّ لهذا العنوان، فستُجمع النصوص بالبحث في المكتبة.</p>'; return; }
      box.innerHTML = (partial() ? '<div class="kh-asr kh-partial">⚠ لا يوجد موضوع معدّ يطابق العنوان «' + esc(f.t.value.trim()) + '» تماماً، وأقرب موضوع إليه: <b>' + esc(t.title) + '</b>. إن لم يناسبك فاختر من «الموضوع المعدّ» موضوعاً آخر، أو «جمع آلي بالبحث في المكتبة».</div>' : '') +
        '<div class="muted">الموضوع: <b>' + esc(t.title) + '</b> — العناصر:</div>' + t.points.map(function (p, i) { return '<label class="pt"><input type="checkbox" name="pt" value="' + i + '" checked> ' + esc(p.h) + '</label>'; }).join('');
    }
    function chosenTopic() {
      if (f.topic.value === '_search') return null;
      if (f.topic.value) return D.topic(f.topic.value);
      var m = D.matchTopics(f.t.value || '');
      return m.length ? m[0].t : null;
    }
    // العنوان أخص من أقرب موضوع معدّ (لا يغطي كل كلمات موضوع العنوان)
    function partial() {
      if (f.topic.value) return false;
      var m = D.matchTopics(f.t.value || '');
      return !!(m.length && m[0].cov < m[0].n);
    }
    f.t.addEventListener('input', refreshPoints); f.topic.addEventListener('change', refreshPoints); refreshPoints();
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var title = f.t.value.trim(); if (!title) return;
      var minutes = +f.m.value;
      var t = chosenTopic();
      var pts = $$('input[name=pt]:checked', f).map(function (x) { return +x.value; });
      var out = $('.out', c);
      var start = t ? Promise.resolve(t) : (progress('جمع النصوص من المكتبة…'), G.searchTopic(title, function (i, n) { progress('تحميل كتب الحديث (' + ar(i) + '/' + ar(n) + ')…'); }));
      start.then(function (topic) {
        if (!topic.points.length) { done(); out.innerHTML = '<div class="card warn">لم يُعثر في المكتبة على نصوص كافية لهذا العنوان. جرّب عنواناً أقرب أو اختر موضوعاً معداً.</div>'; return; }
        if (f.mode.value === 'ai') return khutbaAI(title, minutes, topic, out, { userBooks: f.ubooks.checked, enrich: f.quotes.checked });
        progress('إعداد الخطبة…');
        return G.khutba({ title: title, minutes: minutes, topic: topic, points: topic.auto ? null : pts, quotes: f.quotes.checked, enrich: f.quotes.checked, userBooks: f.ubooks.checked, tafsir: f.tafsir.checked,
          onProgress: function (i, n, id) { progress('تحميل كتب أهل العلم: ' + D.libBook(id).short + ' (' + ar(i) + '/' + ar(n) + ')…'); } }).then(function (r) {
          done();
          var notice = 'الوضع المحلي: الخطبة مركّبة من نصوص موثقة مخزنة. الطول التقديري: ' + ar(r.words) + ' كلمة (نحو ' + ar(Math.max(1, r.minutes)) + ' دقيقة بإلقاء متأنٍّ).';
          if (!topic.auto && partial()) notice += '<br><b>تنبيه:</b> لا يوجد موضوع معدّ يطابق العنوان تماماً، فبُنيت الخطبة على أقرب موضوع: «' + esc(topic.title) + '». إن لم يناسب فاختر موضوعاً آخر أو «جمع آلي بالبحث في المكتبة».';
          if (topic.auto) notice += '<br><b>تنبيه:</b> لا يوجد موضوع معدّ بهذا العنوان، فجُمعت الآيات والأحاديث والفتاوى آلياً بالبحث؛ النصوص صحيحة المصدر لكن راجع مناسبتها للموضوع قبل الإلقاء.';
          if (r.scholars && r.scholars.length) notice += '<br>أقوال العلماء المدرجة: ' + r.scholars.map(esc).join('، ') + ' – كلها منقولة بنصها مع الجزء والصفحة أو الرابط؛ اختيرت آلياً بمطابقة عناوين الفتاوى لعناصر الخطبة، فراجع مناسبتها.';
          if (r.short) notice += '<br>الخطبة أقصر من المدة المطلوبة؛ يمكنك إضافة كلامك بزر «تعديل»، أو إدراج تفسير الآيات.';
          out.innerHTML = '';
          out.appendChild(docView({ kind: 'khutba', title: title, html: r.html, notice: notice, meta: { topic: topic.id, minutes: minutes } }));
          var rel = IMAM.h('<div class="khrel"></div>'); out.appendChild(rel); relatedKhutab(title, topic, rel);
          out.scrollIntoView({ behavior: 'smooth' });
        });
      }).catch(function (err) { done(); out.innerHTML = '<div class="card warn">' + esc(err.message) + '</div>'; });
    });
    if (params.t || params.topic) { if (!params.t && params.topic) f.t.value = D.topic(params.topic).title; refreshPoints(); }
  }
  function khutbaAI(title, minutes, topic, out, o) {
    var M = AI.materials(topic), pr;
    progress('جمع أقوال العلماء…');
    return (o.enrich && !topic.auto ? G.enrich(topic, topic.points, Object.assign({ perPoint: minutes >= 30 ? 2 : 1, endMax: minutes >= 30 ? 6 : 4 }, o)) : Promise.resolve({ per: {}, end: [] })).then(function (E) {
      Object.keys(E.per).forEach(function (k) { E.per[k].forEach(function (q) { M.S.push(q); }); }); E.end.forEach(function (q) { M.S.push(q); });
      M.S = M.S.filter(function (q) { return q.kind !== 'tafsir'; });
      pr = AI.khutbaPrompt(title, minutes, M);
      progress('يكتب المحرك الذكي الخطبة… قد يستغرق ذلك دقيقة أو أكثر');
      return AI.call(pr.sys, pr.user, 16000);
    }).then(function (txt) {
      done();
      var r = AI.render(txt, M);
      var html = '<h2 class="kh-title">' + esc(title) + '</h2>' + r.html;
      var notice = 'الوضع الذكي: الكلام الرابط من صياغة محرك الذكاء الاصطناعي، والآيات والأحاديث والنقول مُدرجة بنصوصها الحرفية من المكتبة الموثقة. راجع الخطبة قبل الإلقاء.' +
        (r.warnings.length ? '<br><b>تنبيهات التحقق:</b> ' + r.warnings.map(esc).join(' ') : '');
      out.innerHTML = '';
      out.appendChild(docView({ kind: 'khutba', title: title, html: html, notice: notice, meta: { topic: topic.id, minutes: minutes, ai: true } }));
    }, function (err) { done(); out.innerHTML = '<div class="card warn">تعذر الوضع الذكي: ' + esc(err.message) + '<br>يمكنك استعمال الوضع المحلي دون إنترنت.</div>'; });
  }

  // ======================================================== الدروس
  // ======================================================== خطب العلماء
  function vKhutab(params) {
    var total = D.khutabCount();
    var c = page('خطب العلماء', ar(total.toLocaleString('en')) + ' خطبة مكتوبة لـ' + ar(D.khutabBooks().length - D.khutabBooks('classic').length - D.khutabBooks('audio').length) + ' خطيباً، ومعها ' + ar(D.khutabBooks('classic').length) + ' كتب خطب ومواعظ للأئمة المتقدمين، بنصوصها كما نشرها أصحابها، مع التحقق الآلي من آياتها.');
    c.innerHTML = '<form class="card row ks"><input name="q" placeholder="ابحث في عناوين الخطب: التوبة، بر الوالدين، رمضان…" value="' + esc(params.q || '') + '"><label class="chk"><input type="checkbox" name="deep"> في نصوص الخطب أيضاً (أبطأ)</label><button class="primary">بحث</button></form><div class="kres"></div>' +
      D.KH_GROUPS.map(function (g) {
        var bs = D.khutabBooks(g[0]); if (!bs.length) return '';
        return '<section class="card"><h3>' + esc(g[1]) + '</h3><div class="khgrid">' + bs.map(function (b) {
          return '<a class="khcard" href="#/library/book/' + b.id + '"><b>' + esc(g[0] === 'classic' ? b.name : b.scholar.replace(/^الشيخ /, '')) + '</b><span class="muted">' + (g[0] === 'classic' ? esc(b.scholar) : esc(b.role || '')) + '</span><span class="n">' + ar(b.units) + (g[0] === 'classic' ? ' مقطعاً' : ' خطبة') + '</span></a>';
        }).join('') + '</div></section>';
      }).join('') +
      '<section class="card note">المصادر: خطب موقع «ملتقى الخطباء» (khutabaa.com) بأسماء أصحابها، وخطب المسجد النبوي لعام 1432هـ، وكتب الخطب والمواعظ للأئمة المتقدمين من المكتبة الشاملة. والخطب الصوتية المفرّغة آلياً من تسجيلات المشايخ المنشورة على archive.org (آياتها مطابقة للمصحف، وبقية نصها تفريغ آلي يُراجع مع التسجيل). الخطباء مختارون من قِبل مستخدم التطبيق. ' +
      'الآيات المكتوبة بإحالاتها طوبقت آلياً مع نص المصحف: المطابقة تظهر بين ﴿﴾، وما خالفت إحالته يُذكر صوابها، وما لم يتطابق يُعلَّم بـ ⚠. الأحاديث والآثار على عهدة الخطيب.</section>';
    var f = $('.ks', c), res = $('.kres', c);
    function run() {
      var q = f.q.value.trim(); if (!q) { res.innerHTML = ''; return; }
      var terms = D.terms(q);
      progress('البحث في الخطب…');
      D.loadKhutabIndex().then(function () {
        var hits = D.searchKhutab(q, { limit: 300 }).map(function (k) { return { id: k.id, i: k.i, title: k.title, who: k.who }; });
        if (!f.deep.checked) return hits;
        var ids = D.khutabBooks().map(function (b) { return b.id; });
        return D.loadBooks(ids, function (i, n) { progress('تحميل نصوص الخطب (' + ar(i) + '/' + ar(n) + ')…'); }).then(function () {
          var seen = {}; hits.forEach(function (h) { seen[h.id + '/' + h.i] = 1; });
          D.searchBooks(q, ids, { text: true, limit: 400 }).forEach(function (x) { if (seen[x.id + '/' + x.i]) return; var u = D.bookUnit(x.id, x.i); hits.push({ id: x.id, i: x.i, title: u.title, who: u.x && u.x.who || '', text: true }); });
          return hits;
        });
      }).then(function (hits) {
        done();
        res.innerHTML = '<div class="card"><h3>النتائج: ' + ar(hits.length) + '</h3>' + (hits.length ? '<ul class="links">' + hits.slice(0, 400).map(function (h) { var b = D.libBook(h.id); return '<li><a href="#/library/book/' + h.id + '/' + h.i + '">' + D.highlight(h.title, terms) + '</a> <span class="muted">– ' + esc(h.who ? 'الشيخ ' + h.who : b.scholar) + (h.text ? ' (في النص)' : '') + '</span></li>'; }).join('') + '</ul>' : '<p class="muted">لا نتائج. جرّب كلمة أخرى أو فعّل البحث في النصوص.</p>') + '</div>';
      }, fail);
    }
    f.onsubmit = function (e) { e.preventDefault(); run(); };
    if (params.q) run();
  }
  // خطب أهل العلم في موضوع خطبة مولَّدة
  function relatedKhutab(title, topic, box) {
    D.loadKhutabIndex().then(function () {
      var r = D.searchKhutab(title, { limit: 10, diverse: true });
      if (r.length < 4 && topic && topic.title && topic.title !== title) r = r.concat(D.searchKhutab(topic.title, { limit: 10, diverse: true }));
      if (r.length < 4) r = r.concat(D.searchKhutab(title, { limit: 10, diverse: true, partial: true }));
      var seen = {}; r = r.filter(function (k) { var key = k.id + '/' + k.i; if (seen[key]) return false; seen[key] = 1; return true; }).slice(0, 10);
      if (!r.length) return;
      box.innerHTML = '<section class="card no-print"><h3>خطب أهل العلم في هذا الموضوع</h3><p class="muted">للاستئناس والاستفادة؛ تُفتح بنصها كاملاً كما ألقاها أصحابها.</p><ul class="links">' + r.map(function (k) { var b = D.libBook(k.id); return '<li><a href="#/library/book/' + k.id + '/' + k.i + '">' + esc(k.title) + '</a> <span class="muted">– ' + esc(k.who ? 'الشيخ ' + k.who : b.scholar) + '</span></li>'; }).join('') + '</ul><a href="#/khutab?q=' + encodeURIComponent(title) + '">المزيد في «خطب العلماء» ←</a></section>';
    }).catch(function () {});
  }
  function vLessons(params, rest) {
    if (rest[0] && D.topic(rest[0])) {
      var t = D.topic(rest[0]);
      var c0 = page('الدروس العلمية', '<a href="#/lessons">← جميع الدروس</a>');
      progress('إعداد الدرس…');
      G.lessonFull(t, { onProgress: function (i, n, id) { progress('تحميل كتب أهل العلم: ' + D.libBook(id).short + ' (' + ar(i) + '/' + ar(n) + ')…'); } }).then(function (l) {
        done();
        c0.appendChild(docView({ kind: 'lesson', title: t.title, html: l.html, meta: { topic: t.id } }, { history: false }));
        c0.appendChild(IMAM.h('<div class="card"><a class="btn" href="#/khutba?topic=' + t.id + '">إعداد خطبة جمعة من هذا الدرس</a></div>'));
      }, function (e) { done(); c0.appendChild(docView({ kind: 'lesson', title: t.title, html: G.lesson(t).html })); console.error(e); });
      return;
    }
    var c = page('الدروس العلمية', 'دروس منظمة بأدلتها، ومولد دروس من آيات القرآن أو من حديث.');
    var html = '<div class="tabs"><button class="on" data-t="t1">الدروس حسب الأبواب</button><button data-t="t2">درس في تفسير آيات</button><button data-t="t3">درس من حديث</button></div>';
    html += '<div class="tab" id="t1">' + Object.keys(D.CATS).map(function (k) {
      var ts = D.topics().filter(function (t) { return t.cat === k; });
      return '<section class="card"><h3>' + esc(D.CATS[k]) + '</h3><ul class="links">' + ts.map(function (t) { return '<li><a href="#/lessons/' + t.id + '">' + esc(t.title) + '</a></li>'; }).join('') + '</ul></section>';
    }).join('') + '</div>';
    var Q = D.quran();
    html += '<div class="tab" id="t2" hidden><form class="card tform"><div class="row"><label>السورة<select name="s">' + Q.surahs.map(function (s) { return '<option value="' + s.n + '">' + ar(s.n) + '. ' + esc(s.name) + '</option>'; }).join('') + '</select></label>' +
      '<label>من الآية<input type="number" name="a1" min="1" value="1"></label><label>إلى الآية<input type="number" name="a2" min="1" value="5"></label></div>' +
      '<div class="row checks">' + D.tafsirList().map(function (t, i) { return '<label><input type="checkbox" name="ed" value="' + t.id + '"' + (i === 0 ? ' checked' : '') + '> ' + esc(t.name) + '</label>'; }).join('') + '</div><button class="primary">إعداد الدرس</button></form><div class="out2"></div></div>';
    html += '<div class="tab" id="t3" hidden><form class="card hform"><div class="row"><label>الكتاب<select name="c">' + D.hcols().map(function (h) { return '<option value="' + h.id + '">' + esc(h.name) + '</option>'; }).join('') + '</select></label><label>رقم الحديث<input name="n" value="1"></label></div><button class="primary">إعداد الدرس</button><p class="muted">أو ابحث عن الحديث في قسم الأحاديث ثم اضغط «درس من هذا الحديث».</p></form><div class="out3"></div></div>';
    c.innerHTML = html;
    tabs(c);
    $('.tform', c).addEventListener('submit', function (e) {
      e.preventDefault(); var f = e.target, s = +f.s.value, n = Q.surahs[s - 1].count;
      var a1 = Math.min(n, Math.max(1, +f.a1.value)), a2 = Math.min(n, Math.max(a1, +f.a2.value));
      var eds = $$('input[name=ed]:checked', f).map(function (x) { return x.value; });
      if (!eds.length) { IMAM.toast('اختر تفسيراً واحداً على الأقل', 'err'); return; }
      if (a2 - a1 > 30) { a2 = a1 + 30; IMAM.toast('حُدّد الدرس بثلاثين آية'); }
      progress('تحميل التفاسير…');
      G.tafsirLesson(s, a1, a2, eds).then(function (r) { done(); var o = $('.out2', c); o.innerHTML = ''; o.appendChild(docView({ kind: 'lesson', title: r.title, html: r.html })); }, fail);
    });
    $('.hform', c).addEventListener('submit', function (e) {
      e.preventDefault(); var f = e.target;
      progress('تحميل الحديث…');
      D.loadHadith(f.c.value).then(function () {
        var idx = D.findHadith(f.c.value, f.n.value.trim());
        if (idx < 0) { done(); IMAM.toast('لم يوجد حديث بهذا الرقم', 'err'); return; }
        return hadithLesson(D.hadithItem(f.c.value, idx), $('.out3', c));
      }).catch(fail);
    });
  }
  function hadithLesson(h, out) {
    progress('إعداد درس الحديث…');
    return G.hadithLesson(h).then(function (r) { done(); out.innerHTML = ''; out.appendChild(docView({ kind: 'lesson', title: r.title, html: r.html })); out.scrollIntoView({ behavior: 'smooth' }); }, fail);
  }
  function fail(err) { done(); IMAM.toast(err && err.message ? err.message : String(err), 'err'); console.error(err); }
  function tabs(c) {
    $$('.tabs button', c).forEach(function (b) {
      b.addEventListener('click', function () {
        $$('.tabs button', c).forEach(function (x) { x.classList.toggle('on', x === b); });
        $$('.tab', c).forEach(function (t) { t.hidden = t.id !== b.dataset.t; });
      });
    });
  }

  // ======================================================== الفتاوى
  function vFatwas(params) {
    var c = page('الفتاوى الشرعية', 'بحث في فتاوى كبار العلماء: اللجنة الدائمة، وابن باز، وابن عثيمين، والفوزان، وابن تيمية – بنصوصها ومصادرها.');
    var M = D.manifest();
    var series = M.fatwa.map(function (f) { return f.series; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
    c.innerHTML = '<form class="card sform"><div class="row"><input name="q" placeholder="ابحث بالكلمات المفتاحية، مثال: تأخير الصلاة" value="' + esc(params.q || '') + '"><button class="primary">بحث</button></div>' +
      '<div class="row"><label>المصدر / العالم<select name="who"><option value="all">جميع كتب الفتاوى</option><option value="binbaz">الشيخ ابن باز – فتاوى موقعه الرسمي (مصنفة)</option>' +
      D.libBooks('fatwa').map(function (b) { return '<option value="' + b.id + '">' + esc(b.name) + ' (' + ar(b.units) + ')</option>'; }).join('') +
      '<option value="majmu">شيخ الإسلام ابن تيمية – مجموع الفتاوى</option>' + (D.userBooks().length ? '<optgroup label="كتبي المستوردة"><option value="user">جميع الكتب المستوردة</option>' + D.userBooks().map(function (b) { return '<option value="' + b.id + '">' + esc(b.name) + '</option>'; }).join('') + '</optgroup>' : '') + '</select></label>' +
      '<label>السلسلة<select name="series"><option value="">الكل</option>' + series.map(function (s) { return '<option>' + esc(s) + '</option>'; }).join('') + '</select></label>' +
      '<label>الباب / الموضوع<select name="cat"><option value="">الكل</option>' + M.fatwaCats.map(function (x) { return '<option value="' + esc(x[0]) + '">' + esc(x[0]) + ' (' + ar(x[1]) + ')</option>'; }).join('') + '</select></label>' +
      '<label class="chk"><input type="checkbox" name="deep" checked> البحث في نص الجواب أيضاً</label></div></form>' +
      '<div class="card note">يعرض القسم نصوص الفتاوى كما هي في مصادرها المطبوعة (بالجزء والصفحة ورقم الفتوى) أو على المواقع الرسمية (بالرابط)، ولا يولّد التطبيق فتاوى. إذا اختلفت أجوبة العلماء في مسألة فاعرضها كلها، وإذا كانت المسألة تحتاج إلى فتوى خاصة بحالك فاسأل أهل العلم مباشرة.</div>' +
      '<div class="res"></div>';
    var f = $('form', c), res = $('.res', c);
    f.addEventListener('submit', function (e) { e.preventDefault(); run(); });
    f.cat.addEventListener('change', run);
    function syncWho() { f.series.disabled = f.cat.disabled = f.who.value !== 'binbaz'; }
    f.who.addEventListener('change', syncWho); f.who.value = params.who || 'all'; syncWho();
    function run() {
      var q = f.q.value.trim();
      var who = f.who.value;
      if (who === 'all' || who === 'user' || D.libBook(who)) {
        if (!q) return;
        var ids = who === 'all' ? D.FATWA_BOOKS.concat(D.userBookIds()) : who === 'user' ? D.userBookIds() : [who];
        progress('تحميل كتب الفتاوى…');
        var p0 = D.loadBooks(ids, function (i, n, id) { progress('تحميل ' + D.libBook(id).short + ' (' + ar(i) + '/' + ar(n) + ')…'); });
        if (who === 'all') p0 = p0.then(function () { return D.loadFatwas(); });
        p0.then(function () {
          done();
          var r = D.searchBooks(q, ids, { text: f.deep.checked, limit: 200 }).map(function (x) { return { b: x }; });
          if (who === 'all') r = r.concat(D.searchFatwas(q, { answers: f.deep.checked, limit: 80 }).map(function (x) { return { f: x.f, sc: x.sc }; }));
          r.sort(function (a, b) { return (b.b ? b.b.sc : b.sc) - (a.b ? a.b.sc : a.sc); });
          var terms = D.terms(q);
          res.innerHTML = '<div class="muted">النتائج: ' + ar(r.length) + '</div>' + r.slice(0, 250).map(function (x) {
            if (x.f) return '<div class="item" data-id="' + esc(x.f.id) + '"><h4>' + D.highlight(x.f.title, terms) + '</h4><p>' + D.highlight(x.f.q || x.f.a, terms, 240) + '</p><div class="src">الشيخ ابن باز – ' + esc(x.f.series) + ' (الموقع الرسمي)</div></div>';
            var u = D.bookUnit(x.b.id, x.b.i);
            return '<div class="item" data-bk="' + u.book + '/' + u.i + '"><h4>' + D.highlight(u.title, terms) + '</h4><p>' + D.highlight(u.text.replace(/\n+/g, ' '), terms, 260) + '</p><div class="src">' + esc(u.m.scholar) + ' – ' + esc(D.bookCite(u)) + (u.sec ? ' – ' + esc(u.sec) : '') + '</div></div>';
          }).join('');
        }, fail);
        return;
      }
      if (who === 'majmu') {
        if (!q) return;
        D.searchMajmu(q, null, function (i, n) { progress('البحث في مجموع الفتاوى (' + ar(i) + '/' + ar(n) + ')…'); }).then(function (r) { done(); renderMajmuResults(res, r, q); }, fail);
        return;
      }
      progress('تحميل الفتاوى…');
      D.loadFatwas(function (i, n) { progress('تحميل الفتاوى (' + ar(i) + '/' + ar(n) + ')…'); }).then(function () {
        done();
        if (!q && !f.cat.value && !f.series.value) { res.innerHTML = ''; return; }
        var r = D.searchFatwas(q, { cat: f.cat.value, series: f.series.value, answers: f.deep.checked, limit: 200 });
        var terms = D.terms(q);
        res.innerHTML = '<div class="muted">النتائج: ' + ar(r.length) + (r.length >= 200 ? '+' : '') + '</div>' + r.map(function (x) {
          return '<div class="item" data-id="' + esc(x.f.id) + '"><h4>' + D.highlight(x.f.title, terms) + '</h4><p>' + D.highlight(x.f.q || x.f.a, terms, 260) + '</p><div class="src">' + esc(x.f.series) + (x.f.cats.length ? ' – ' + x.f.cats.map(esc).join('، ') : '') + '</div></div>';
        }).join('');
      }, fail);
    }
    res.addEventListener('click', function (e) {
      var bkI = e.target.closest('.item[data-bk]');
      if (bkI) { var pr = bkI.dataset.bk.split('/'); openBookUnit(D.bookUnit(pr[0], +pr[1])); return; }
      var it = e.target.closest('.item[data-id]'); if (!it) return;
      var fw = D.fatwaById(it.dataset.id); if (!fw) return;
      openFatwa(fw, res);
    });
    if (params.q || params.cat) { if (params.cat) f.cat.value = params.cat; run(); }
  }
  function fatwaDoc(fw) {
    return '<h2 class="kh-title">' + esc(fw.title) + '</h2>' +
      '<div class="lesson-meta">الشيخ عبد العزيز بن باز رحمه الله – ' + esc(fw.series) + '</div>' +
      (fw.q ? '<h3>السؤال</h3><p>' + esc(fw.q) + '</p>' : '') +
      '<h3>الجواب</h3>' + fw.a.split(/\n+/).map(function (x) { return '<p>' + esc(x) + '</p>'; }).join('') +
      '<div class="src">المصدر: الموقع الرسمي لسماحة الشيخ ابن باز – <a href="' + esc(fw.link) + '" target="_blank" rel="noopener">' + esc(decodeURI(fw.link)) + '</a>' + (fw.audio ? ' – <a href="' + esc(fw.audio) + '" target="_blank" rel="noopener">التسجيل الصوتي</a>' : '') + '</div>' +
      (fw.cats.length ? '<div class="src">التصنيف: ' + fw.cats.map(esc).join('، ') + '</div>' : '');
  }
  function openFatwa(fw, container) {
    var box = IMAM.h('<div class="modal"><div class="modal-in"><button class="close no-print" aria-label="إغلاق">×</button></div></div>');
    $('.modal-in', box).appendChild(docView({ kind: 'fatwa', title: fw.title, html: fatwaDoc(fw) }, { history: false }));
    $('.close', box).onclick = function () { box.remove(); };
    box.addEventListener('click', function (e) { if (e.target === box) box.remove(); });
    document.body.appendChild(box);
  }
  function bookUnitDoc(u) {
    if (u.m.kind === 'khutab') return khutabDoc(u);
    var t = u.text.split(/\n+/).map(function (x) {
      var cls = /^س\s*\d*\s*:/.test(x) ? ' class="q"' : /^ج\s*\d*\s*:/.test(x) ? ' class="a"' : '';
      return '<p' + cls + '>' + esc(x) + '</p>';
    }).join('');
    return '<h2 class="kh-title">' + esc(u.title) + '</h2><div class="lesson-meta">' + esc(u.m.scholar) + (u.sec ? ' – ' + esc(u.sec) : '') + '</div>' + t +
      '<div class="src">المصدر: ' + esc(u.m.name) + '، ' + esc(D.bookCite(u).replace(u.m.short, '').trim()) + ' – ' + esc(u.m.edition) + '. النص من المكتبة الشاملة عبر مشروع OpenITI.</div>';
  }
  // نص خطبة: الآيات المطابقة للمصحف بين ﴿﴾، والتنبيه على ما لم يطابق أو خالفت إحالته
  function khutabDoc(u) {
    var x = u.x || {}, bad = x.bad || [], fix = x.fix || [], m = u.m, classic = m.group === 'classic';
    var notes = [];
    function mark(h) {
      h = h.replace(/﴿([^﴾]*)﴾/g, '<span class="ayah-in">﴿$1﴾</span>');
      h = h.replace(/〔([^〕]*)〕/g, '<span class="hd-ref">〔$1〕</span>');
      bad.forEach(function (b) { var e = esc(b); if (e && h.indexOf(e) >= 0) { notes.push('unv'); h = h.replace(e, '<span class="unv" title="لم تتطابق آلياً مع نص المصحف">' + e + '</span><sup class="unv-n">⚠</sup>'); } });
      fix.forEach(function (f) { var e = esc(f[0]); var k = h.indexOf(e); if (e && k >= 0) { var close = h.indexOf(']', k); if (close > 0) h = h.slice(0, close + 1) + ' <span class="fixref">[الصواب: ' + esc(f[1]) + ']</span>' + h.slice(close + 1); } });
      return h;
    }
    var t = u.text.split(/\n+/).map(function (line) {
      if (/^عناصر الخطبة\s*:/.test(line)) return '<div class="kh-elems"><b>عناصر الخطبة:</b> ' + esc(line.replace(/^عناصر الخطبة\s*:\s*/, '')) + '</div>';
      if (/^(الخطبة الأولى|الخطبة الثانية)\s*:?\s*$/.test(line)) return '<h3>' + esc(line.replace(/:$/, '')) + '</h3>';
      return '<p>' + mark(esc(line)) + '</p>';
    }).join('');
    var who = x.who ? 'الشيخ ' + x.who : m.scholar;
    if (x.asr) {
      var mins = Math.round((x.dur || 0) / 60);
      return '<h2 class="kh-title">' + esc(u.title) + '</h2><div class="lesson-meta">' + esc(who) + (mins ? ' – تسجيل صوتي ' + ar(mins) + ' دقيقة' : '') + '</div>' +
        '<div class="kh-asr no-print">⚠ <b>مفرّغة آلياً من تسجيل صوتي</b>: الآيات طوبقت مع نص المصحف وكُتبت بنصه (' + ar(x.ayat || 0) + ' موضعاً)، أما بقية الكلام والأحاديث فكما فرّغها البرنامج، وقد يقع فيها خطأ في كلمة أو تحريف في اسم. ' + (x.hadith ? 'والأحاديث التي عُرف موضعها في دواوين السنة أُشير بعدها إلى موضعها ودرجتها 〔…〕 (' + ar(x.hadith) + ' موضعاً). ' : '') + 'راجع التسجيل قبل النقل أو الإلقاء.' +
        (x.file ? ' <a href="' + esc(x.file) + '" target="_blank" rel="noopener">استمع إلى التسجيل</a>' : '') + '</div>' + t +
        '<div class="src">المصدر: تسجيل صوتي للشيخ منشور على archive.org' + (x.src ? ' – <a href="' + esc(x.src) + '" target="_blank" rel="noopener">صفحة المجموعة</a>' : '') + '. التفريغ آلي (Whisper)، بلا مراجعة بشرية.</div>';
    }
    var check = classic ? '' : '<div class="src">التحقق الآلي من الآيات: ' + (x.ok ? 'طوبقت ' + ar(x.ok) + ' آية مع نص المصحف' : 'لم تُعلَّم الآيات بإحالات في هذا النص') + (fix.length ? '، وصُحِّحت إحالة ' + ar(fix.length) : '') + (bad.length ? '، و<b>' + ar(bad.length) + '</b> لم تتطابق آلياً (معلَّمة بـ ⚠؛ راجعها في المصحف)' : '') + '. الأحاديث والآثار في الخطبة على عهدة الخطيب كما نشرها، فتحقق من درجتها قبل الإلقاء.</div>';
    var src = classic ? 'المصدر: ' + esc(m.name) + ' – ' + esc(m.scholar) + ' – ' + esc(m.edition) + '. النص من المكتبة الشاملة.' :
      x.src === 'nabawi' ? 'المصدر: خطب المسجد النبوي – ' + esc(u.sec) + ' (موقع مكتبة المسجد النبوي الشريف، عبر المكتبة الشاملة).' :
      'المصدر: موقع ملتقى الخطباء' + (x.u ? ' – <a href="' + esc(x.u) + '" target="_blank" rel="noopener">رابط الخطبة</a>' : '') + '.';
    return '<h2 class="kh-title">' + esc(u.title) + '</h2><div class="lesson-meta">' + esc(who) + (m.role ? ' – ' + esc(m.role) : '') + (u.sec && !x.who && x.src !== 'nabawi' ? ' – ' + esc(u.sec) : '') + '</div>' + t + check + '<div class="src">' + src + '</div>';
  }
  function openBookUnit(u) {
    var box = IMAM.h('<div class="modal"><div class="modal-in"><button class="close no-print" aria-label="إغلاق">×</button></div></div>');
    $('.modal-in', box).appendChild(docView({ kind: 'fatwa', title: u.title.slice(0, 90), html: bookUnitDoc(u) }, { history: false }));
    $('.modal-in', box).appendChild(IMAM.h('<div class="card no-print"><a class="btn" href="#/library/book/' + u.book + '/' + u.i + '">فتح في قارئ الكتاب</a></div>'));
    $('.close', box).onclick = function () { box.remove(); };
    box.addEventListener('click', function (e) { if (e.target === box || e.target.closest('a[href^="#/"]')) box.remove(); });
    document.body.appendChild(box);
  }
  function renderMajmuResults(res, r, q) {
    var terms = D.terms(q);
    res.innerHTML = '<div class="muted">النتائج في مجموع الفتاوى: ' + ar(r.length) + '</div>' + r.map(function (x) {
      var t = IMAM.data['majmu:' + x.vol][x.k][1];
      return '<div class="item" data-mj="' + x.vol + '/' + x.page + '"><h4>' + esc(D.volName(x.vol)) + '، صفحة ' + ar(x.page) + '</h4><p>' + D.highlight(t, terms, 320) + '</p></div>';
    }).join('');
    res.onclick = function (e) { var it = e.target.closest('[data-mj]'); if (it) location.hash = '#/library/majmu/' + it.dataset.mj; };
  }

  // ======================================================== الأحاديث
  function vHadith(params, rest) {
    var c = page('الأحاديث النبوية', 'بحث في دواوين السنة مع المصدر ورقم الحديث ودرجته.');
    var cols = D.hcols();
    c.innerHTML = '<form class="card sform"><div class="row"><input name="q" placeholder="ابحث بكلمات من الحديث، مثال: فضل الصدقة" value="' + esc(params.q || '') + '"><button class="primary">بحث</button></div>' +
      '<div class="row"><label>الكتاب<select name="c"><option value="">جميع الكتب</option>' + cols.map(function (h) { return '<option value="' + h.id + '">' + esc(h.name) + ' (' + ar(h.count) + ')</option>'; }).join('') + '</select></label>' +
      '<label>الدرجة<select name="g"><option value="">كل الدرجات</option><option value="strong">الصحيح والحسن فقط</option><option value="s">الصحيح فقط</option><option value="d">الضعيف والمردود (للتحقق)</option></select></label>' +
      '<label>أو انتقل إلى رقم<input name="n" placeholder="رقم الحديث"></label></div></form>' +
      '<div class="card note">الأولوية للصحيحين، وتُعرض أحكام المحدثين على أحاديث السنن كما وردت في المصدر (وأولها حكم الشيخ الألباني). ترقيم مسلم: محمد فؤاد عبد الباقي. الأحاديث الضعيفة تظهر بعلامة حمراء ولا يستعملها مولد الخطب.</div><div class="res"></div>';
    var f = $('form', c), res = $('.res', c);
    if (rest[0]) f.c.value = rest[0];
    f.addEventListener('submit', function (e) { e.preventDefault(); run(); });
    function run() {
      var q = f.q.value.trim(), num = f.n.value.trim(), col = f.c.value;
      var list = col ? [col] : cols.map(function (h) { return h.id; });
      progress('تحميل كتب الحديث…');
      D.loadAllHadith(list, function (i, n) { progress('تحميل كتب الحديث (' + ar(i) + '/' + ar(n) + ')…'); }).then(function () {
        done();
        if (num && col) {
          var idx = D.findHadith(col, num);
          res.innerHTML = idx < 0 ? '<div class="card warn">لا يوجد حديث بهذا الرقم.</div>' : hadithCard(D.hadithItem(col, idx), []);
          return;
        }
        if (!q) { if (col) browse(col); return; }
        var gs = { strong: new Set(['s', 'h']), s: new Set(['s']), d: new Set(['d']) }[f.g.value];
        var r = D.searchHadith(q, { cols: list, grades: gs, limit: 150 });
        if (f.g.value === 'strong' || f.g.value === 's') r = r.filter(function (x) { return true; });
        var terms = D.terms(q);
        res.innerHTML = '<div class="muted">النتائج: ' + ar(r.length) + (r.length >= 150 ? '+' : '') + '</div>' + r.map(function (x) { return hadithCard(D.hadithItem(x.c, x.idx), terms, true); }).join('');
      }, fail);
    }
    function browse(col) {
      var p = IMAM.data['hadith:' + col];
      res.innerHTML = '<div class="card"><h3>' + esc(p.meta.name) + '</h3><div class="muted">' + esc(p.meta.author) + ' – ' + esc(p.meta.numbering) + '</div><ul class="links cols">' +
        p.meta.books.map(function (b, i) { return '<li><a href="#" data-book="' + i + '">' + esc(b) + '</a></li>'; }).join('') + '</ul></div>';
      res.onclick = function (e) {
        var a = e.target.closest('[data-book]');
        if (a) { e.preventDefault(); var bi = +a.dataset.book; var items = []; p.items.forEach(function (it, i) { if (it[3] === bi) items.push(i); });
          res.innerHTML = '<div class="card"><a href="#" class="back">← فهرس الكتب</a><h3>' + esc(p.meta.books[bi]) + '</h3></div>' + items.slice(0, 400).map(function (i) { return hadithCard(D.hadithItem(col, i), []); }).join('') + (items.length > 400 ? '<div class="muted">عُرض أول ٤٠٠ حديث؛ استعمل البحث أو الانتقال إلى رقم.</div>' : '');
          return; }
        if (e.target.closest('.back')) { e.preventDefault(); browse(col); return; }
        hadithActions(e, res);
      };
    }
    res.addEventListener('click', function (e) { if (!res.onclick) hadithActions(e, res); });
    if (params.q || rest[0]) run();
  }
  function hadithCard(h, terms, short) {
    var gi = (h.c === 'bukhari' || h.c === 'muslim') ? D.GRADE.s : (D.GRADE[h.g] || D.GRADE.u);
    var gt = (h.c === 'bukhari' || h.c === 'muslim') ? 'صحيح' : h.gt;
    var text = short && h.text.length > 900 ? D.highlight(h.text, terms, 900) : D.highlight(h.text, terms);
    return '<div class="item hd" data-c="' + h.c + '" data-i="' + h.idx + '"><div class="hd-h"><b>' + esc(h.col) + '</b> – رقم ' + ar(h.dn || h.n) + ' <span class="badge ' + gi.c + '">' + esc(gt) + '</span> <span class="muted">' + esc(h.book) + '</span></div>' +
      '<p class="htext">' + text + '</p>' +
      (h.gall && h.gall.length > 1 ? '<div class="src">أحكام أخرى: ' + h.gall.slice(1).map(function (g) { return esc(g[0]) + ': ' + esc(g[1]); }).join('، ') + '</div>' : '') +
      '<div class="acts no-print"><button data-h="copy">نسخ مع المصدر</button><button data-h="similar">أحاديث مشابهة</button><button data-h="sharh">شروح وفتاوى مرتبطة</button><button data-h="lesson">درس من هذا الحديث</button></div><div class="extra"></div></div>';
  }
  function hadithActions(e, res) {
    var b = e.target.closest('button[data-h]'); if (!b) return;
    var card = b.closest('.hd'), h = D.hadithItem(card.dataset.c, +card.dataset.i), ex = $('.extra', card);
    var a = b.dataset.h;
    if (a === 'copy') IMAM.copyText(G.trimIsnad(h.text) + '\n[' + D.itemSourceLine(h) + (h.c !== 'bukhari' && h.c !== 'muslim' ? ' الحكم: ' + h.gt : '') + ']');
    else if (a === 'lesson') { var o = IMAM.h('<div></div>'); card.after(o); hadithLesson(h, o); }
    else if (a === 'similar') {
      var key = D.terms(G.trimIsnad(h.text)).filter(function (w) { return w.length > 3; });
      // أطول الكلمات المميزة
      key.sort(function (x, y) { return y.length - x.length; }); key = key.slice(0, 3);
      progress('البحث عن أحاديث مشابهة…');
      D.loadAllHadith(['bukhari', 'muslim', 'riyad', 'abudawud', 'tirmidhi', 'nasai', 'ibnmajah']).then(function () {
        done();
        var r = D.searchHadith(key.join(' '), { limit: 12 }).filter(function (x) { return !(x.c === h.c && x.idx === h.idx); }).slice(0, 8);
        if (!r.length) r = D.searchHadith(key.slice(0, 2).join(' '), { limit: 10 }).filter(function (x) { return !(x.c === h.c && x.idx === h.idx); }).slice(0, 6);
        ex.innerHTML = '<h4>أحاديث مشابهة (بالألفاظ المشتركة: ' + esc(key.join('، ')) + ')</h4>' + (r.length ? r.map(function (x) { return hadithCard(D.hadithItem(x.c, x.idx), key, true); }).join('') : '<p class="muted">لا توجد نتائج.</p>');
      }, fail);
    } else if (a === 'sharh') {
      progress('البحث في الفتاوى…');
      D.loadFatwas().then(function () {
        done();
        var key = D.terms(G.trimIsnad(h.text)).filter(function (w) { return w.length > 3; }).slice(2, 6).join(' ');
        var r = D.searchFatwas(key, { limit: 6, answers: true });
        ex.innerHTML = '<h4>فتاوى وشروح للشيخ ابن باز تتضمن ألفاظ الحديث</h4>' + (r.length ? r.map(function (x) { return '<div class="item mini" data-id="' + esc(x.f.id) + '"><b>' + esc(x.f.title) + '</b><p>' + esc(D.excerpt(D.stripFatwaIntro(x.f.a), 220)) + '</p></div>'; }).join('') : '<p class="muted">لم يُعثر على فتوى مرتبطة. يُرجع إلى شروح الحديث المعتمدة.</p>') + '<p class="muted">الربط آلي بالألفاظ، فتحقق من المطابقة.</p>';
        $$('.mini', ex).forEach(function (m) { m.onclick = function () { openFatwa(D.fatwaById(m.dataset.id)); }; });
      }, fail);
    }
  }

  // ======================================================== القرآن والتفسير
  function vQuran(params, rest) {
    var Q = D.quran();
    if (rest[0]) return surahView(+rest[0], +(rest[1] || 0));
    var c = page('القرآن الكريم والتفسير', 'نص المصحف برواية حفص، مع التفاسير المعتمدة والبحث في الآيات.');
    c.innerHTML = '<form class="card sform"><div class="row"><input name="q" placeholder="ابحث في آيات القرآن" value="' + esc(params.q || '') + '"><button class="primary">بحث</button></div></form><div class="res"></div>' +
      '<div class="card"><h3>فهرس السور</h3><ul class="links surahs">' + Q.surahs.map(function (s) { return '<li><a href="#/quran/' + s.n + '">' + ar(s.n) + '. ' + esc(s.name) + ' <span class="muted">' + esc(s.rev) + ' – ' + ar(s.count) + ' آية</span></a></li>'; }).join('') + '</ul></div>' +
      '<div class="card note">' + esc(Q.source) + '. يُنصح عند الطباعة الدقيقة للآيات بمراجعة مصحف المدينة النبوية.</div>';
    var f = $('form', c), res = $('.res', c);
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var q = f.q.value.trim(); if (!q) return;
      var r = D.searchQuran(q, 300), terms = D.terms(q);
      res.innerHTML = '<div class="muted">عدد الآيات: ' + ar(r.length) + '</div>' + r.map(function (x) {
        return '<div class="item"><span class="qt">' + D.highlight(D.ayah(x.s, x.a), terms) + '</span> <a class="ref" href="#/quran/' + x.s + '/' + x.a + '">' + esc(D.ayahRef(x.s, x.a)) + '</a></div>';
      }).join('');
    });
    if (params.q) f.dispatchEvent(new Event('submit'));
  }
  function surahView(s, focus) {
    var Q = D.quran(), S = Q.surahs[s - 1];
    var c = page('سورة ' + S.name, S.rev + ' – ' + ar(S.count) + ' آية – <a href="#/quran">← فهرس السور</a>');
    var ed = localStorageGet('imam.tafsir') || 'saadi';
    c.innerHTML = '<div class="card row"><label>التفسير<select class="ed">' + D.tafsirList().map(function (t) { return '<option value="' + t.id + '"' + (t.id === ed ? ' selected' : '') + (t.surahs.indexOf(s) < 0 ? ' disabled' : '') + '>' + esc(t.name) + (t.surahs.indexOf(s) < 0 ? ' (غير متاح لهذه السورة)' : '') + '</option>'; }).join('') + '</select></label>' +
      (s > 1 ? '<a class="btn" href="#/quran/' + (s - 1) + '">السورة السابقة</a>' : '') + (s < 114 ? '<a class="btn" href="#/quran/' + (s + 1) + '">السورة التالية</a>' : '') + '</div>' +
      (s !== 1 && s !== 9 ? '<div class="basmala qt">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</div>' : '') +
      '<div class="ayat">' + Q.ayat[s - 1].map(function (a, i) { return '<div class="ay" id="a' + (i + 1) + '"><span class="qt">' + esc(a) + ' <span class="an">﴿' + ar(i + 1) + '﴾</span></span><div class="acts no-print"><button data-t="' + (i + 1) + '">التفسير</button><button data-copy="' + (i + 1) + '">نسخ</button></div><div class="tf"></div></div>'; }).join('') + '</div>';
    var sel = $('.ed', c);
    sel.addEventListener('change', function () { try { localStorage.setItem('imam.tafsir', sel.value); } catch (e) { } $$('.tf', c).forEach(function (x) { x.innerHTML = ''; }); });
    c.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.copy) { var a = +b.dataset.copy; IMAM.copyText('﴿' + D.ayah(s, a) + '﴾ ' + D.ayahRef(s, a)); return; }
      if (!b.dataset.t) return;
      var a2 = +b.dataset.t, box = $('#a' + a2 + ' .tf', c);
      if (box.innerHTML) { box.innerHTML = ''; return; }
      box.innerHTML = '<span class="muted">جارٍ التحميل…</span>';
      D.tafsirFor(sel.value, s, a2).then(function (t) {
        var info = D.tafsirList().find(function (x) { return x.id === sel.value; });
        box.innerHTML = t ? '<div class="tafsir"><b>' + esc(info.name) + '</b>' + t.split(/\n+/).map(function (x) { return '<p>' + esc(x) + '</p>'; }).join('') + '</div>' : '<span class="muted">لا يوجد تفسير لهذه الآية في هذا الكتاب.</span>';
      });
    });
    if (focus) setTimeout(function () { var el = $('#a' + focus, c); if (el) { el.classList.add('focus'); el.scrollIntoView({ block: 'center' }); } }, 50);
  }
  function localStorageGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }

  // ======================================================== المكتبة
  function libRow(b) { return '<tr><td><a href="#/library/book/' + b.id + '">' + esc(b.name) + '</a></td><td>' + esc(b.scholar) + '</td><td>' + ar(b.units) + ' وحدة' + (b.vols > 1 ? ' في ' + ar(b.vols) + ' ' + (b.volLabel === 'الدرس' ? 'درساً' : b.volLabel === 'الشرح' ? 'شرحاً' : 'جزءاً') : '') + '<div class="muted">' + esc(b.edition) + '</div></td></tr>'; }
  function vLibrary(params, rest) {
    if (rest[0] === 'majmu') return majmuView(rest[1], +(rest[2] || 1));
    if (rest[0] === 'book' && D.libBook(rest[1])) return bookView(rest[1], rest[2] === undefined ? -1 : +rest[2]);
    if (rest[0] === 'import') return importView();
    if (rest[0] === 'binbaz-books') return listView('كتب الشيخ ابن باز', 'فهرس كتبه على موقعه الرسمي مع روابط ملفات PDF (تتطلب الإنترنت للفتح).', D.manifest().binbazBooks.map(function (b) { return '<li><a href="' + esc(b.link) + '" target="_blank" rel="noopener">' + esc(b.title) + '</a>' + (b.pdf.length ? ' <span class="muted">– ' + b.pdf.slice(0, 40).map(function (p, i) { return '<a href="' + esc(encodeURI(p)) + '" target="_blank" rel="noopener">PDF ' + ar(i + 1) + '</a>'; }).join(' ') + '</span>' : '') + '</li>'; }));
    if (rest[0] === 'uthaymeen-books') return listView('مؤلفات الشيخ ابن عثيمين', 'فهرس الصفحات على موقعه الرسمي binothaimeen.net (تتطلب الإنترنت للفتح).', D.manifest().uthaymeenBooks.map(function (b) { return '<li><a href="' + esc(b.link) + '" target="_blank" rel="noopener">' + esc(b.title) + '</a></li>'; }));
    var c = page('المكتبة والعلماء', 'ما هو متاح نصياً في هذه النسخة وما ليس متاحاً، مع المصادر والتراخيص.');
    var ub = D.userBooks();
    c.innerHTML = '<section class="card"><h3>كتبي المستوردة</h3><p class="muted">أضف كتبك (PDF، Word، EPUB، نص، HTML، ملفات الشاملة) لتصبح مراجع يُبحث فيها ويُقتبس منها في الخطب والإجابات مع ذكر الكتاب والصفحة.</p>' +
      '<a class="btn primary-btn" href="#/library/import">＋ استيراد كتاب</a>' +
      (ub.length ? '<table class="tbl ub"><tr><th>الكتاب</th><th>المؤلف</th><th>المحتوى</th><th></th></tr>' + ub.map(function (b) { return '<tr><td><a href="#/library/book/' + b.id + '">' + esc(b.name) + '</a></td><td>' + esc(b.scholar) + '</td><td>' + ar(b.units) + ' وحدة – ' + esc(b.format) + (b.hasPages ? ' – بأرقام الصفحات' : '') + '</td><td><button class="delbook" data-id="' + b.id + '">حذف</button></td></tr>'; }).join('') + '</table>' : '<p class="muted">لا توجد كتب مستوردة بعد.</p>') + '</section>' +
      D.LIB_CATS.map(function (c) { var bs = D.libBooks().filter(function (b) { return b.cat === c[0]; }); return bs.length ? '<section class="card"><h3>' + c[1] + '</h3><p class="muted">' + c[2] + '</p><table class="tbl"><tr><th>الكتاب</th><th>المؤلف</th><th>المحتوى</th></tr>' + bs.map(libRow).join('') + '</table></section>' : ''; }).join('') +
      '<section class="card"><h3>كتب الفتاوى والكتب العلمية</h3><table class="tbl"><tr><th>الكتاب</th><th>المؤلف</th><th>المحتوى</th></tr>' +
      D.libBooks().filter(function (b) { return !b.cat; }).map(function (b) { return '<tr><td><a href="#/library/book/' + b.id + '">' + esc(b.name) + '</a></td><td>' + esc(b.scholar) + '</td><td>' + ar(b.units) + (b.kind === 'fatwa' ? ' فتوى/وحدة' : ' فصلاً') + (b.vols > 1 ? ' في ' + ar(b.vols) + ' جزءاً' : '') + '<div class="muted">' + esc(b.edition) + '</div></td></tr>'; }).join('') +
      '<tr><td><a href="#/library/majmu">مجموع الفتاوى</a></td><td>شيخ الإسلام ابن تيمية</td><td>37 مجلداً</td></tr></table></section>' + '<section class="card"><h3>المراجع</h3><table class="tbl"><tr><th>المرجع</th><th>الوصف</th><th>الحالة</th></tr>' + L.refs.map(function (r) {
      var a = L.AVAIL[r.avail];
      return '<tr><td>' + (r.go ? '<a href="#/' + r.go + '">' + esc(r.t) + '</a>' : esc(r.t)) + '</td><td>' + esc(r.d) + (r.site ? ' <a href="' + r.site + '" target="_blank" rel="noopener">الموقع</a>' : '') + '</td><td><span class="av ' + a[1] + '">' + a[0] + '</span></td></tr>';
    }).join('') + '</table></section>' +
      '<section class="card"><h3>العلماء</h3><div class="scholars">' + L.scholars.map(function (s) {
        return '<div class="sch"><h4>' + esc(s.name) + '</h4><div class="muted">' + esc(s.dates) + (s.site ? ' – <a href="' + s.site + '" target="_blank" rel="noopener">الموقع الرسمي</a>' : '') + '</div>' +
          (s.works.length ? '<div><b>من مؤلفاته:</b> ' + s.works.map(esc).join('، ') + '</div>' : '') +
          '<ul>' + s.inApp.map(function (x) { var a = L.AVAIL[x.avail]; return '<li><span class="av ' + a[1] + '">' + a[0] + '</span> ' + (x.go ? '<a href="#/' + x.go + '">' + esc(x.t) + '</a>' : esc(x.t)) + '</li>'; }).join('') + '</ul></div>';
      }).join('') + '</div></section>' +
      '<section class="card"><h3>مصادر البيانات وتراخيصها</h3><ul>' +
      '<li>نص القرآن: مشروع Tanzil (tanzil.net) عبر مستودع fawazahmed0/quran-api.</li>' +
      '<li>الكتب التسعة والأربعون: مستودع fawazahmed0/hadith-api (المصدر sunnah.com وغيره)، ومعه أحكام المحدثين.</li>' +
      '<li>رياض الصالحين، بلوغ المرام، الأدب المفرد: مستودع elmasri-tayeb/hadith-json.</li>' +
      '<li>التفاسير: مستودع spa5k/tafsir_api.</li>' +
      '<li>خطب العلماء: موقع ملتقى الخطباء (khutabaa.com) عبر مستودع rn0x/khutbahs-api، وخطب المسجد النبوي 1432هـ وكتب الخطب المتقدمة من المكتبة الشاملة – انظر قسم <a href="#/khutab">خطب العلماء</a>.</li>' +
      '<li>فتاوى الشيخ ابن باز وفهرس كتبه: مستودع rn0x/binbaz_database المأخوذ من binbaz.org.sa.</li>' +
      '<li>مجموع الفتاوى: مستودع hernanda-git/majmu_al_fatawa (kutub.io) – ترخيص CC-BY-4.0.</li>' +
      '<li>فتاوى اللجنة الدائمة، ومجموع فتاوى ابن باز وابن عثيمين والفوزان، وكتب ابن عبد الوهاب وابن القيم وعمدة الأحكام: نصوص المكتبة الشاملة عبر مشروع OpenITI (github.com/OpenITI) – للاستعمال غير التجاري.</li>' +
      '<li>الخطوط: Amiri وNoto Naskh Arabic وTajawal – ترخيص SIL OFL.</li>' +
      '<li>تاريخ بناء المكتبة: ' + esc(D.manifest().built) + '</li></ul></section>';
    $$('.delbook', c).forEach(function (b) { b.onclick = function () { var m = D.libBook(b.dataset.id); if (confirm('حذف «' + m.name + '» من الكتب المستوردة؟')) IMAM.imp.remove(m.id).then(function () { IMAM.toast('حُذف الكتاب'); vLibrary({}, []); }); }; });
  }
  function bookView(id, idx) {
    var m = D.libBook(id);
    var kh = m.kind === 'khutab';
    var c = page(m.name, esc(m.scholar) + (kh ? (m.role ? ' – ' + esc(m.role) : '') + ' – ' + ar(m.units) + (m.group === 'classic' ? ' مقطعاً' : ' خطبة') + ' – <a href="#/khutab">← خطب العلماء</a>' : ' – ' + esc(m.edition) + ' – <a href="#/library">← المكتبة</a>'));
    progress('تحميل الكتاب…');
    D.loadBook(id, function (i, n) { progress('تحميل الكتاب (' + ar(i) + '/' + ar(n) + ')…'); }).then(function (b) {
      done();
      c.innerHTML = '<form class="card row bs"><input name="q" placeholder="بحث في هذا الكتاب"><label class="chk"><input type="checkbox" name="deep" checked> في النص أيضاً</label><button class="primary">بحث</button></form><div class="res"></div><div class="reader"></div><div class="card toc"></div>';
      var reader = $('.reader', c), resEl = $('.res', c);
      function show(i) {
        i = Math.max(0, Math.min(b.rows.length - 1, i));
        var u = D.bookUnit(id, i);
        reader.innerHTML = '<div class="card row"><a class="btn" href="#/library/book/' + id + '/' + Math.max(0, i - 1) + '">السابق</a><span class="muted">' + ar(i + 1) + ' / ' + ar(b.rows.length) + ' – ' + esc(D.bookCite(u)) + '</span><a class="btn" href="#/library/book/' + id + '/' + (i + 1) + '">التالي</a></div>';
        reader.appendChild(docView({ kind: 'book', title: u.title.slice(0, 90), html: bookUnitDoc(u) }, { history: false }));
      }
      // الفهرس
      var byTitle = m.kind === 'book' || kh;
      var toc = b.rows.map(function (r, i) { return [i, byTitle ? r[0] : r[5], r[2], r[3], kh && r[7] && r[7].who ? r[7].who : '']; });
      var seen = {}, items = [];
      toc.forEach(function (t) { var k = t[1] || ''; if (!k || ((kh ? m.id === 'kh-abuubaid' : m.kind !== 'book') && seen[k])) return; seen[k] = 1; items.push(t); });
      $('.toc', c).innerHTML = '<h3>' + (kh && m.group !== 'classic' ? 'الخطب (' + ar(items.length) + ')' : 'الفهرس') + '</h3><ul class="links' + (kh ? ' cols' : '') + '">' + items.slice(0, 3000).map(function (t) { return '<li><a href="#/library/book/' + id + '/' + t[0] + '">' + esc(String(t[1]).slice(0, 90)) + '</a> <span class="muted">' + (kh ? (t[4] ? esc(t[4]) : '') : (m.vols > 1 ? ar(t[2]) + '/' : 'ص') + ar(t[3])) + '</span></li>'; }).join('') + '</ul>';
      if (idx >= 0) show(idx); else if (m.kind === 'book' || (kh && m.group === 'classic')) show(0);
      $('.bs', c).onsubmit = function (e) {
        e.preventDefault(); var q = this.q.value.trim(); if (!q) return;
        var r = D.searchBooks(q, [id], { text: this.deep.checked, limit: 150 }), terms = D.terms(q);
        resEl.innerHTML = '<div class="muted">النتائج: ' + ar(r.length) + '</div>' + r.map(function (x) { var u = D.bookUnit(id, x.i); return '<div class="item" data-bk="' + id + '/' + x.i + '"><h4>' + D.highlight(u.title, terms) + '</h4><p>' + D.highlight(u.text.replace(/\n+/g, ' '), terms, 240) + '</p><div class="src">' + esc(D.bookCite(u)) + '</div></div>'; }).join('');
        resEl.onclick = function (ev) { var it = ev.target.closest('[data-bk]'); if (it) location.hash = '#/library/book/' + it.dataset.bk; };
      };
    }, fail);
  }
  function importView() {
    var c = page('استيراد كتاب', 'يُحفظ الكتاب على هذا الجهاز فقط، ويصبح مرجعاً في البحث والخطب والمساعد. <a href="#/library">← المكتبة</a>');
    c.innerHTML = '<form class="card impf">' +
      '<label>الملف<input type="file" name="file" accept=".txt,.md,.html,.htm,.xhtml,.docx,.epub,.pdf,.json" required></label>' +
      '<p class="muted">الصيغ: PDF (النصية لا المصورة)، Word (docx)، EPUB، TXT/Markdown، HTML، ملفات المكتبة الشاملة بصيغة OpenITI، وJSON. تُكتشف العناوين (باب، فصل، المبحث، #…) وعلامات الصفحات مثل [ص 12] تلقائياً.</p>' +
      '<div class="row"><label>نوع الكتاب<select name="kind"><option value="book">كتاب علمي</option><option value="fatwa">كتاب فتاوى (أسئلة وأجوبة)</option></select></label>' +
      '<label>علامة الصفحة في النص مثل [ص 12] تأتي<select name="pagepos"><option value="end">في نهاية الصفحة (طريقة المكتبة الشاملة)</option><option value="start">في بداية الصفحة</option></select></label></div>' +
      '<button class="primary">قراءة الملف</button></form><div class="prev"></div>';
    var f = $('.impf', c), prev = $('.prev', c), parsed = null;
    f.onsubmit = function (e) {
      e.preventDefault(); var file = f.file.files[0]; if (!file) return;
      progress('قراءة الملف…');
      IMAM.imp.readFile(file, { qa: f.kind.value === 'fatwa', pageAtStart: f.pagepos.value === 'start' }, function (i, n) { progress('استخراج النص: صفحة ' + ar(i) + ' من ' + ar(n) + '…'); }).then(function (r) {
        done(); parsed = r;
        if (!r.units.length) { prev.innerHTML = '<div class="card warn">لم يُستخرج نص من الملف. إن كان PDF مصوراً (صور صفحات) فلا يمكن قراءته دون تعرف ضوئي على الحروف.</div>'; return; }
        var chars = r.units.reduce(function (a, u) { return a + u.t.length; }, 0);
        prev.innerHTML = '<form class="card savef"><h3>معاينة: ' + ar(r.units.length) + ' وحدة، ' + ar(chars.toLocaleString('en')) + ' حرفاً – ' + esc(r.format) + (r.hasPages ? ' – أرقام الصفحات مكتشفة' : ' – دون أرقام صفحات (يُحال بالمقطع)') + '</h3>' +
          (r.empty ? '<div class="warn card">' + ar(r.empty) + ' صفحة بلا نص (قد تكون مصورة).</div>' : '') +
          (r.format === 'PDF' ? '<div class="note card">' + (r.reversedFixed ? 'كان النص العربي في هذا الملف مخزناً بترتيب معكوس فصُحِّح تلقائياً. ' : '') + 'نصوص PDF العربية قد يختل فيها ترتيب الكلمات بحسب طريقة إنتاج الملف؛ تحقق من المعاينة أدناه قبل الحفظ.</div>' : '') +
          '<div class="row"><label>عنوان الكتاب<input name="name" required value="' + esc(r.title || '') + '"></label><label>المؤلف / العالم<input name="author" required value="' + esc(r.author || '') + '" placeholder="مثال: الشيخ صالح الفوزان"></label></div>' +
          '<label>بيانات الطبعة (اختياري)<input name="edition" placeholder="الناشر، رقم الطبعة، سنة النشر"></label>' +
          '<div class="pv">' + r.units.slice(0, 6).map(function (u) { return '<div class="item"><h4>' + esc(u.title) + (u.p ? ' <span class="muted">ص' + ar(u.p) + '</span>' : '') + '</h4><p>' + esc(u.t.slice(0, 300)) + (u.t.length > 300 ? ' …' : '') + '</p></div>'; }).join('') + '</div>' +
          '<button class="primary">حفظ الكتاب في المكتبة</button></form>';
        $('.savef', prev).onsubmit = function (ev) {
          ev.preventDefault(); var g = ev.target;
          progress('حفظ الكتاب…');
          IMAM.imp.save({ name: g.name.value.trim(), author: g.author.value.trim(), edition: g.edition.value.trim(), kind: f.kind.value, format: parsed.format, hasPages: parsed.hasPages }, parsed.units).then(function (m) {
            done(); IMAM.toast('حُفظ الكتاب «' + m.name + '»'); location.hash = '#/library/book/' + m.id;
          }, fail);
        };
      }, function (err) { done(); prev.innerHTML = '<div class="card warn">تعذرت قراءة الملف: ' + esc(err.message || String(err)) + '</div>'; });
    };
  }
  function listView(title, sub, items) { var c = page(title, sub + ' <a href="#/library">← المكتبة</a>'); c.innerHTML = '<div class="card"><ul class="links">' + items.join('') + '</ul></div>'; }
  function majmuView(vol, pg) {
    var meta = D.majmuMeta();
    vol = vol || '01';
    var c = page('مجموع الفتاوى – ' + D.volName(vol), esc(meta.author) + ' – ' + esc(meta.compiler) + ' – <a href="#/library">← المكتبة</a>');
    progress('تحميل المجلد…');
    D.loadMajmu(vol).then(function (pages) {
      done();
      pg = Math.max(1, Math.min(pages.length, pg));
      var p = pages[pg - 1];
      c.innerHTML = '<div class="card row"><label>المجلد<select class="vol">' + meta.vols.map(function (v) { return '<option value="' + v.id + '"' + (v.id === vol ? ' selected' : '') + '>' + esc(D.volName(v.id)) + ' (' + ar(v.pages) + ' ص)</option>'; }).join('') + '</select></label>' +
        '<label>الصفحة<input type="number" class="pg" min="1" max="' + pages.length + '" value="' + pg + '"></label>' +
        '<a class="btn" href="#/library/majmu/' + vol + '/' + Math.max(1, pg - 1) + '">السابقة</a><a class="btn" href="#/library/majmu/' + vol + '/' + Math.min(pages.length, pg + 1) + '">التالية</a>' +
        '<form class="ms"><input name="q" placeholder="بحث في هذا المجلد"><button>بحث</button></form></div><div class="res"></div>';
      var docHtml = '<h2 class="kh-title">مجموع الفتاوى ' + ar(parseInt(vol, 10) || 0) + '/' + ar(pg) + '</h2>' + p[1].split(/\n+/).map(function (x) { return '<p>' + esc(x) + '</p>'; }).join('') + (p[2] ? '<div class="note">' + esc(p[2]) + '</div>' : '') +
        '<div class="src">مجموع الفتاوى لشيخ الإسلام ابن تيمية، ' + esc(D.volName(vol)) + '، الصفحة ' + ar(pg) + '. ' + esc(meta.note) + '</div>';
      c.appendChild(docView({ kind: 'book', title: 'مجموع الفتاوى ' + vol + '-' + pg, html: docHtml }, { history: false }));
      $('.vol', c).onchange = function () { location.hash = '#/library/majmu/' + this.value + '/1'; };
      $('.pg', c).onchange = function () { location.hash = '#/library/majmu/' + vol + '/' + this.value; };
      $('.ms', c).onsubmit = function (e) { e.preventDefault(); var q = this.q.value.trim(); if (!q) return; D.searchMajmu(q, [vol]).then(function (r) { renderMajmuResults($('.res', c), r, q); }); };
    }, fail);
  }

  // ======================================================== المساعد
  function vAssistant(params) {
    var c = page('مساعد الإمام', 'اسأل بالعربية، فيجيب المساعد بإجابة منظمة مستندة إلى المكتبة الموثقة.');
    var aiOk = AI.configured();
    c.innerHTML = '<form class="card aform"><textarea name="q" rows="2" placeholder="مثال: ما حكم تأخير الصلاة؟ — ما الدليل على وجوب بر الوالدين؟ — أريد خطبة عن الموت — اجمع لي الأحاديث الصحيحة في فضل الصدقة">' + esc(params.q || '') + '</textarea>' +
      '<div class="row"><label>الوضع<select name="mode"><option value="local">محلي: استرجاع من المصادر الموثقة (دون إنترنت)</option><option value="ai"' + (aiOk ? '' : ' disabled') + '>ذكي: صياغة بالذكاء الاصطناعي مقيدة بالمصادر' + (aiOk ? '' : ' (اضبطه في الإعدادات)') + '</option></select></label><button class="primary">اسأل</button></div>' +
      '<div class="chips">' + ['ما حكم تأخير الصلاة؟', 'ما شروط صحة الزكاة؟', 'ما الدليل على وجوب بر الوالدين؟', 'أريد خطبة عن الموت', 'أريد درساً عن صفة الوضوء', 'اجمع لي الأحاديث الصحيحة في فضل الصدقة'].map(function (q) { return '<a href="#" data-q="' + esc(q) + '">' + esc(q) + '</a>'; }).join('') + '</div></form>' +
      '<div class="card note">الوضع المحلي لا يستعمل ذكاءً اصطناعياً: يسترجع النصوص الموثقة الأقرب إلى سؤالك ويرتبها، ولا يقدم اجتهاداً على أنه فتوى. في النوازل والمسائل الدقيقة يُرجع إلى أهل العلم.</div><div class="out"></div>';
    var f = $('form', c), out = $('.out', c);
    $$('.chips a', c).forEach(function (a) { a.onclick = function (e) { e.preventDefault(); f.q.value = a.dataset.q; ask(); }; });
    f.addEventListener('submit', function (e) { e.preventDefault(); ask(); });
    function ask() {
      var q = f.q.value.trim(); if (!q) return;
      var nq = window.ArNorm.norm(q);
      var subj = q.replace(/^(أريد|اريد|اكتب|أعد|اعد|اعطني|أعطني)\s+(لي\s+)?/, '').replace(/^(خطبة|خطبه|درسا|درساً|درس)\s+(عن|في|حول)\s+/, '').replace(/[؟?]/g, '').trim();
      if (/خطب/.test(nq) && /(اريد|اكتب|اعد|خطبه عن|خطبه في)/.test(nq)) { location.hash = '#/khutba?t=' + encodeURIComponent(subj); return; }
      if (/درس/.test(nq) && /(اريد|اعد|درسا|درس عن|درس في)/.test(nq)) {
        var m = D.matchTopics(subj);
        if (m.length) { location.hash = '#/lessons/' + m[0].t.id; return; }
      }
      if (/(اجمع|الاحاديث)/.test(nq)) {
        var hq = subj.replace(/^(اجمع\s+(لي\s+)?)?(ال)?احاديث\s+(ال)?صحيحه?\s*(في|عن)?\s*/, '').trim() || subj;
        location.hash = '#/hadith?q=' + encodeURIComponent(hq); setTimeout(function () { var g = $('select[name=g]'); if (g) { g.value = 'strong'; $('form.sform').dispatchEvent(new Event('submit')); } }, 60); return;
      }
      answer(q, f.mode.value === 'ai', out);
    }
    if (params.q) ask();
  }
  function retrieve(q) {
    var topics = D.matchTopics(q).slice(0, 2).map(function (x) { return x.t; });
    return D.loadAllHadith(['bukhari', 'muslim', 'riyad', 'abudawud', 'tirmidhi', 'nasai', 'ibnmajah'], function (i, n) { progress('تحميل المصادر (' + ar(i) + '/' + ar(n) + ')…'); })
      .then(function () { return D.loadFatwas(); })
      .then(function () { return D.loadBooks(D.FATWA_BOOKS.concat(D.userBookIds()), function (i, n, id) { progress('تحميل كتب الفتاوى: ' + D.libBook(id).short + ' (' + ar(i) + '/' + ar(n) + ')…'); }); })
      .then(function () {
        var ayat = D.searchQuran(q, 5).map(function (r) { return G.ayahFromDB(r.s, r.a); });
        var hs = D.searchHadith(q, { limit: 40, grades: new Set(['s', 'h']) }).map(function (r) { return D.hadithItem(r.c, r.idx); }).filter(function (h) { return h.text.length < 1600; }).slice(0, 5)
          .map(function (h) { return { text: G.trimIsnad(h.text), src: [{ c: h.c, name: h.col, dn: h.dn, g: h.g, gt: h.gt }] }; });
        var fs = D.searchFatwas(q, { limit: 4 }).map(function (r) { var a = D.stripFatwaIntro(r.f.a); return { kind: 'fatwa', scholar: 'الشيخ عبد العزيز بن باز رحمه الله', id: r.f.id, title: r.f.title, series: r.f.series, link: r.f.link, text: D.excerpt(a, 700), partial: a.length > 700, full: a }; });
        // أقرب جواب من كل جهة إفتاء (لإظهار أقوال العلماء ومواضع الاتفاق والاختلاف)
        var bq = [], seenB = {};
        D.searchBooks(q, D.FATWA_BOOKS.concat(D.userBookIds()), { limit: 80 }).forEach(function (x) {
          var grp = x.id.indexOf('uthaymeen') === 0 ? 'uthaymeen' : x.id;
          if (seenB[grp] >= (grp === 'lajna' ? 2 : 1)) return;
          seenB[grp] = (seenB[grp] || 0) + 1;
          bq.push(D.bookQuote(D.bookUnit(x.id, x.i), 700));
        });
        return { topics: topics, ayat: ayat, hadith: hs, fatwas: fs, books: bq };
      });
  }
  function answer(q, useAI, out) {
    progress('البحث في المصادر…');
    retrieve(q).then(function (R) {
      // نصوص الموضوعات المعدة مقدمة على نتائج البحث الآلي
      var tA = [], tH = [], tQ = [];
      R.topics.forEach(function (t) { t.points.forEach(function (p) { tA = tA.concat(p.ayat); tH = tH.concat(p.hadith); tQ = tQ.concat(p.quotes); }); tQ = tQ.concat(t.quotes || []); });
      var M = { Q: dedupe(tA.slice(0, 5).concat(R.ayat), function (a) { return a.ref; }).slice(0, 7), H: dedupe(tH.slice(0, 5).concat(R.hadith), function (h) { return h.src[0].c + h.src[0].dn; }).slice(0, 8), S: R.fatwas.slice(0, 2).concat(R.books, tQ, R.fatwas.slice(2)).slice(0, 9) };
      if (useAI) {
        var pr = AI.answerPrompt(q, M, R.topics.length ? 'ملخص الموضوع المعد: ' + R.topics[0].intro : '');
        progress('يصوغ المحرك الذكي الإجابة…');
        return AI.call(pr.sys, pr.user, 8000).then(function (txt) {
          done(); var r = AI.render(txt, M);
          show('<h2 class="kh-title">' + esc(q) + '</h2>' + r.html + sourcesList(M), 'الوضع الذكي: الصياغة من المحرك، والنصوص الشرعية مُدرجة حرفياً من المكتبة.' + (r.warnings.length ? '<br><b>تنبيهات:</b> ' + r.warnings.map(esc).join(' ') : ''));
        });
      }
      done();
      var h = ['<h2 class="kh-title">' + esc(q) + '</h2>'];
      h.push('<h3>١. الجواب</h3>');
      if (R.fatwas[0]) {
        h.push('<p>أقرب ما في المكتبة إلى سؤالك فتوى الشيخ ابن باز رحمه الله بعنوان «' + esc(R.fatwas[0].title) + '»، ونصها:</p>');
        h.push(G.quoteHTML(R.fatwas[0]));
      } else h.push('<p>لم يُعثر في الفتاوى المخزنة على فتوى مطابقة لسؤالك.</p>');
      if (R.topics[0]) h.push('<p><b>من الدرس المعدّ «' + esc(R.topics[0].title) + '»:</b> ' + esc(R.topics[0].intro) + ' <a href="#/lessons/' + R.topics[0].id + '">فتح الدرس كاملاً</a></p>');
      h.push('<h3>٢. الأدلة من القرآن</h3>' + (M.Q.length ? M.Q.map(function (a) { return G.ayahHTML(a); }).join('') : '<p class="muted">لم تُسترجع آيات مطابقة.</p>'));
      h.push('<h3>٣. الأدلة من السنة</h3>' + (M.H.length ? M.H.map(function (x) { return G.hadithHTML(x); }).join('') : '<p class="muted">لم تُسترجع أحاديث صحيحة مطابقة.</p>'));
      var others = M.S.filter(function (x) { return x !== R.fatwas[0]; });
      h.push('<h3>٤. أقوال العلماء</h3>' + (others.length ? '<p class="muted">أقرب ما وُجد في فتاوى اللجنة الدائمة وابن باز وابن عثيمين والفوزان بحسب ألفاظ السؤال:</p>' + others.map(function (x) { return G.quoteHTML(x); }).join('') : '<p class="muted">لا توجد أقوال إضافية مسترجعة.</p>'));
      h.push(sourcesList(M));
      var khilaf = [];
      R.topics.forEach(function (t) { [t.intro].concat(t.points.map(function (p) { return p.body.join(' '); })).forEach(function (s) { s.split(/[.؛]/).forEach(function (x) { if (/خلاف|اختلف/.test(x)) khilaf.push(x.trim()); }); }); });
      var who = {}; M.S.forEach(function (x) { who[x.scholar] = 1; });
      if (Object.keys(who).length > 1) khilaf.push('عُرضت أعلاه أقوال ' + Object.keys(who).length + ' جهات إفتاء/علماء؛ قارن بين أجوبتهم، فإن اختلفت فالمسألة محل اجتهاد ونظر');
      h.push('<h3>٦. التنبيه إلى الخلاف</h3>' + (khilaf.length ? '<ul>' + khilaf.slice(0, 4).map(function (x) { return '<li>' + esc(x) + '.</li>'; }).join('') + '</ul>' : '<p>لم تتضمن المصادر المسترجعة إشارة صريحة إلى خلاف في هذه المسألة، وهذا لا يعني انتفاءه؛ فإن كانت المسألة دقيقة أو نازلة فيُرجع إلى أهل العلم.</p>'));
      h.push('<div class="note">هذه إجابة استرجاعية: النصوص منقولة حرفياً من مصادرها، والربط بينها وبين السؤال آلي بالبحث في الألفاظ، فتحقق من مطابقتها.</div>');
      show(h.join(''), 'الوضع المحلي: استرجاع من المصادر الموثقة دون ذكاء اصطناعي.');
    }).catch(function (err) { done(); out.innerHTML = '<div class="card warn">' + esc(err.message) + '</div>'; });
    function show(html, notice) { out.innerHTML = ''; out.appendChild(docView({ kind: 'answer', title: q, html: html, notice: notice })); out.scrollIntoView({ behavior: 'smooth' }); }
  }
  function dedupe(arr, key) { var seen = {}; return arr.filter(function (x) { var k = key(x); if (seen[k]) return false; seen[k] = 1; return true; }); }
  function sourcesList(M) {
    var items = [];
    M.Q.forEach(function (a) { items.push('القرآن الكريم، سورة ' + a.sname + ' ' + a.a1 + (a.a2 !== a.a1 ? '–' + a.a2 : '')); });
    M.H.forEach(function (h) { items.push(D.hadithSourceLine(h.src, h.via)); });
    M.S.forEach(function (q) { items.push(q.kind === 'book' ? q.scholar + ': ' + q.cite : q.kind === 'fatwa' ? 'فتاوى ابن باز – ' + q.series + ': «' + q.title + '» ' + q.link : q.kind === 'majmu' ? 'مجموع الفتاوى ' + q.vol + '/' + q.page : q.book + ' – ' + q.sname + ' ' + q.ref); });
    return '<h3>٥. المصادر والمراجع</h3><ol class="srcs">' + items.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>';
  }

  // ======================================================== المواسم
  function upcomingOccasions() {
    var hj = IMAM.hijri(); if (!hj) return [];
    var out = [];
    D.topics().filter(function (t) { return t.season; }).forEach(function (t) {
      var s = t.season, m = s.m, d = s.d, hit = false;
      if (!d) hit = m.indexOf(hj.m) >= 0;
      else if (m.length === 1) hit = hj.m === m[0] && hj.d >= d[0] && hj.d <= d[1];
      else hit = (hj.m === m[0] && hj.d >= d[0] && hj.d <= d[1]) || (hj.m === m[1] && hj.d >= (d[2] || 1) && hj.d <= (d[3] || 30));
      if (hit) out.push({ t: t, when: 'موسمها الآن أو قريباً' });
    });
    return out;
  }
  function vOccasions() {
    var hj = IMAM.hijri();
    var c = page('المواسم والمناسبات الإسلامية', 'التاريخ الهجري اليوم: ' + (hj ? esc(hj.text) + ' (تقويم أم القرى)' : 'غير متاح'));
    var up = upcomingOccasions();
    var occ = D.topics().filter(function (t) { return t.cat === 'occasions'; });
    c.innerHTML = (up.length ? '<div class="card"><h3>مناسبات هذه الأيام</h3><ul class="links">' + up.map(function (o) { return '<li><a href="#/lessons/' + o.t.id + '">' + esc(o.t.title) + '</a></li>'; }).join('') + '</ul></div>' : '') +
      '<div class="occgrid">' + occ.map(function (t) { return '<div class="card occ-card"><h3>' + esc(t.title) + '</h3><p>' + esc(t.intro.slice(0, 220)) + '…</p><a class="btn" href="#/lessons/' + t.id + '">الدرس والأحكام</a> <a class="btn" href="#/khutba?topic=' + t.id + '">خطبة جمعة</a></div>'; }).join('') + '</div>' +
      '<div class="card note">التقويم الهجري محسوب حسابياً (أم القرى) وقد يختلف يوماً عن رؤية الهلال المعتمدة في بلدك.</div>';
  }

  // ======================================================== المحفوظات
  function vSaved() {
    var c = page('المحفوظات والسجل', 'المفضلة، والمحفوظات، وسجل الخطب والدروس السابقة – يمكن فتحها وإعادة تحريرها.');
    function render() {
      var s = IMAM.store.get();
      var KIND = { khutba: 'خطبة', lesson: 'درس', answer: 'إجابة', fatwa: 'فتوى', book: 'كتاب', doc: 'مستند' };
      function row(x, list) { return '<li data-id="' + x.id + '" data-list="' + list + '"><a href="#" class="open">' + (x.fav ? '★ ' : '') + esc(x.title) + '</a> <span class="muted">' + esc(KIND[x.kind] || '') + ' – ' + new Date(x.date).toLocaleString('ar') + '</span> <button class="del">حذف</button></li>'; }
      var favs = s.saved.filter(function (x) { return x.fav; });
      c.innerHTML = '<div class="tabs"><button class="on" data-t="s1">المفضلة (' + ar(favs.length) + ')</button><button data-t="s2">المحفوظات (' + ar(s.saved.length) + ')</button><button data-t="s3">السجل (' + ar(s.history.length) + ')</button></div>' +
        '<div class="tab card" id="s1"><ul class="saved">' + (favs.map(function (x) { return row(x, 'saved'); }).join('') || '<li class="muted">لا شيء بعد.</li>') + '</ul></div>' +
        '<div class="tab card" id="s2" hidden><ul class="saved">' + (s.saved.map(function (x) { return row(x, 'saved'); }).join('') || '<li class="muted">لا شيء بعد.</li>') + '</ul></div>' +
        '<div class="tab card" id="s3" hidden><ul class="saved">' + (s.history.map(function (x) { return row(x, 'history'); }).join('') || '<li class="muted">لا شيء بعد.</li>') + '</ul>' + (s.history.length ? '<button class="clear">مسح السجل</button>' : '') + '</div><div class="out"></div>';
      tabs(c);
    }
    render();
    c.addEventListener('click', function (e) {
      var li = e.target.closest('li[data-id]'), s = IMAM.store.get();
      if (e.target.classList.contains('clear')) { if (confirm('مسح السجل كاملاً؟')) { s.history = []; IMAM.store.save(); render(); } return; }
      if (!li) return;
      var list = s[li.dataset.list], x = list.find(function (y) { return y.id === li.dataset.id; });
      if (e.target.classList.contains('del')) { if (confirm('حذف «' + x.title + '»؟')) { list.splice(list.indexOf(x), 1); IMAM.store.save(); render(); } return; }
      if (e.target.classList.contains('open')) {
        e.preventDefault();
        var out = $('.out', c); out.innerHTML = '';
        var d = li.dataset.list === 'saved' ? x : { kind: x.kind, title: x.title, html: x.html, meta: x.meta };
        out.appendChild(docView(d, { history: false }));
        out.scrollIntoView({ behavior: 'smooth' });
      }
    });
  }

  // ======================================================== الإعدادات
  function vSettings() {
    var s = IMAM.store.get(), ai = s.settings.ai;
    var c = page('الإعدادات', 'الوضع الذكي، والنسخ الاحتياطي، وتحديث المكتبة.');
    c.innerHTML =
      '<form class="card aiform"><h3>الوضع الذكي (اختياري)</h3><p class="muted">يعمل التطبيق كاملاً دونه. عند ضبطه يُرسَل عنوان الخطبة أو السؤال مع النصوص الموثقة المختارة إلى الخدمة التي تحددها، ويُحفظ المفتاح على هذا الجهاز فقط.</p>' +
      '<div class="row"><label>المزوّد<select name="provider"><option value="anthropic">Anthropic (Claude API)</option><option value="openai">خدمة متوافقة مع OpenAI (Chat Completions)</option></select></label>' +
      '<label>النموذج<input name="model" value="' + esc(ai.model) + '"></label></div>' +
      '<div class="row"><label>مفتاح API<input name="key" type="password" value="' + esc(ai.key) + '" autocomplete="off"></label><label>عنوان الخدمة (اختياري)<input name="endpoint" placeholder="يُترك فارغاً للعنوان الافتراضي" value="' + esc(ai.endpoint) + '"></label></div>' +
      '<div class="row"><button class="primary">حفظ</button><button type="button" class="test">اختبار الاتصال</button><button type="button" class="clearkey">حذف المفتاح</button></div></form>' +
      '<div class="card"><h3>النسخ الاحتياطي والاسترجاع</h3><p class="muted">يشمل المحفوظات والسجل والإعدادات والكتب المستوردة (دون مفتاح API).</p><div class="row"><button class="backup">تنزيل نسخة احتياطية</button><label class="btn">استرجاع من ملف<input type="file" class="restore" accept=".json" hidden></label></div></div>' +
      '<div class="card"><h3>الإصدار والتحديثات</h3><p>الإصدار الحالي: <b>' + esc(window.IMAM_VERSION || '') + '</b></p>' +
      '<p class="muted">يتحقق التطبيق تلقائياً عند فتحه من أيقونته من وجود إصدار أحدث، فإن وُجد سألك قبل تنزيله، ثم ينزّل الملفات المتغيرة فقط (لا المثبّت كاملاً) ويتحقق من سلامتها ويثبّتها. لا شيء يُنزَّل دون موافقتك، ولا يحتاج صلاحيات المسؤول.</p>' +
      '<div class="row"><button class="chkver">التحقق الآن من وجود إصدار أحدث</button></div><div class="verlog muted"></div></div>' +
      '<div class="card"><h3>تحديث المكتبة الشرعية</h3><p class="muted">عند الاتصال بالإنترنت يمكن تنزيل حزم بيانات محدثة أو إضافية (مثل فتاوى علماء آخرين) من عنوان التحديث، فتُخزن محلياً وتُقدَّم على البيانات المرفقة. يجب أن يحتوي العنوان على ملف manifest.json يسرد الحزم.</p>' +
      '<div class="row"><label>عنوان التحديث<input class="uurl" value="' + esc(s.settings.updateUrl) + '"></label><button class="upd">التحقق من التحديثات</button><button class="updclear">إزالة الحزم المحدثة</button></div><div class="updlog muted"></div></div>' +
      '<div class="card"><h3>حول التطبيق</h3><p>«الإمام» – العلم الشرعي على منهج الكتاب والسنة. الإصدار ' + esc(window.IMAM_VERSION || '') + '. أداة مساعدة للإمام والخطيب وطالب العلم، لا تغني عن الرجوع إلى أهل العلم.</p><p><a href="#/library">مصادر البيانات وتراخيصها</a> – <a href="guide.html" target="_blank">دليل الاستعمال</a></p></div>';
    var f = $('.aiform', c);
    f.provider.value = ai.provider;
    f.provider.onchange = function () { if (f.provider.value === 'anthropic' && !/^claude/.test(f.model.value)) f.model.value = 'claude-opus-5-5'; };
    f.onsubmit = function (e) { e.preventDefault(); Object.assign(s.settings.ai, { provider: f.provider.value, model: f.model.value.trim(), key: f.key.value.trim(), endpoint: f.endpoint.value.trim() }); IMAM.store.save(); IMAM.toast('حُفظت الإعدادات'); };
    $('.clearkey', c).onclick = function () { s.settings.ai.key = ''; f.key.value = ''; IMAM.store.save(); IMAM.toast('حُذف المفتاح'); };
    $('.test', c).onclick = function () {
      f.onsubmit(new Event('submit'));
      progress('اختبار الاتصال…');
      AI.call('أجب بكلمة واحدة.', 'قل: تم', 50).then(function (t) { done(); IMAM.toast('الاتصال ناجح: ' + t.slice(0, 40)); }, function (err) { done(); IMAM.toast(err.message, 'err'); });
    };
    $('.backup', c).onclick = function () {
      var copy = JSON.parse(JSON.stringify(IMAM.store.get())); copy.settings.ai.key = '';
      IMAM.imp.exportAll().then(function (books) {
        IMAM.download('الإمام-نسخة-احتياطية-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify({ app: 'imam', version: 2, data: copy, userBooks: books }), 'application/json');
      });
    };
    $('.restore', c).onchange = function () {
      var file = this.files[0]; if (!file) return;
      file.text().then(function (t) {
        var j = JSON.parse(t);
        if (j.app !== 'imam' || !j.data) throw new Error('الملف ليس نسخة احتياطية للتطبيق');
        var key = IMAM.store.get().settings.ai.key;
        j.data.settings = j.data.settings || {}; j.data.settings.ai = Object.assign({}, j.data.settings.ai || {}, { key: key });
        IMAM.store.replace(j.data);
        return (j.userBooks ? IMAM.imp.importAll(j.userBooks) : Promise.resolve()).then(function () { IMAM.toast('تم الاسترجاع'); vSettings(); });
      }).catch(function (e) { IMAM.toast('تعذر الاسترجاع: ' + e.message, 'err'); });
    };
    $('.upd', c).onclick = function () { s.settings.updateUrl = $('.uurl', c).value.trim(); IMAM.store.save(); checkUpdates(s.settings.updateUrl, $('.updlog', c)); };
    $('.chkver', c).onclick = function () {
      var log = $('.verlog', c);
      if (!navigator.onLine) { log.textContent = 'لا يوجد اتصال بالإنترنت.'; return; }
      log.textContent = 'جارٍ التحقق…';
      fetch(s.settings.updateUrl.replace(/\/+$/, '') + '/latest.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('لا توجد معلومات تحديث منشورة (' + r.status + ')'); return r.json(); }).then(function (j) {
        var cmp = verCmp(j.version, window.IMAM_VERSION || '0');
        if (cmp <= 0) { log.textContent = 'أنت على أحدث إصدار (' + (window.IMAM_VERSION || '') + ').'; return; }
        log.innerHTML = 'يتوفر الإصدار <b>' + esc(j.version) + '</b>' + (j.size ? ' (نحو ' + (j.size / 1048576).toFixed(1) + ' ميغابايت)' : '') + '.<br>' + esc(j.notes || '') +
          (IMAM.android ? '<br>نزّل ملف APK الجديد من صفحة المشروع على GitHub (مجلد dist) وثبّته فوق الحالي؛ تبقى محفوظاتك.' : '<br>أغلق نافذة التطبيق ثم افتحه من أيقونته على سطح المكتب، فيعرض عليك تثبيت التحديث.');
      }).catch(function (e) { log.textContent = 'تعذر التحقق: ' + e.message; });
    };
    $('.updclear', c).onclick = function () { IMAM.packClear().then(function () { IMAM.toast('أزيلت الحزم المحدثة؛ أعد تشغيل التطبيق'); }); };
  }
  function verCmp(a, b) {
    var x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
    for (var i = 0; i < Math.max(x.length, y.length); i++) { var d = (x[i] || 0) - (y[i] || 0); if (d) return d > 0 ? 1 : -1; }
    return 0;
  }
  function checkUpdates(base, log) {
    if (!navigator.onLine) { log.textContent = 'لا يوجد اتصال بالإنترنت.'; return; }
    base = base.replace(/\/+$/, '');
    log.textContent = 'جارٍ التحقق…';
    fetch(base + '/manifest.json', { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('لا توجد تحديثات منشورة على هذا العنوان (' + r.status + ')'); return r.json(); }).then(function (m) {
      var files = (m.files || []).filter(function (x) { return /^data\/[\w\-\/]+\.js$/.test(x.path); });
      if (!files.length) { log.textContent = 'لا توجد حزم جديدة.'; return; }
      log.textContent = 'تنزيل ' + files.length + ' حزمة…';
      return files.reduce(function (p, x, i) {
        return p.then(function () { return fetch(base + '/' + x.path).then(function (r) { if (!r.ok) throw new Error(x.path); return r.text(); }); })
          .then(function (txt) { if (!/^\s*IMAM\.reg\(/.test(txt)) throw new Error('حزمة غير صالحة: ' + x.path); return IMAM.packPut(x.path, txt); })
          .then(function () { log.textContent = 'تم ' + (i + 1) + '/' + files.length; });
      }, Promise.resolve()).then(function () { log.textContent = 'اكتمل التحديث (' + (m.version || '') + '). أعد تشغيل التطبيق لاستعمال الحزم الجديدة.'; });
    }).catch(function (e) { log.textContent = 'تعذر التحديث: ' + e.message; });
  }

  // ======================================================== التوجيه
  var ROUTES = { home: vHome, khutba: vKhutba, khutab: vKhutab, lessons: vLessons, fatwas: vFatwas, hadith: vHadith, quran: vQuran, library: vLibrary, assistant: vAssistant, occasions: vOccasions, saved: vSaved, settings: vSettings };
  function route() {
    var h = location.hash.replace(/^#\/?/, '') || 'home';
    var qi = h.indexOf('?'), qs = qi >= 0 ? h.slice(qi + 1) : '', path = (qi >= 0 ? h.slice(0, qi) : h).split('/');
    var params = {};
    qs.split('&').forEach(function (kv) { if (!kv) return; var p = kv.split('='); params[decodeURIComponent(p[0])] = decodeURIComponent((p[1] || '').replace(/\+/g, ' ')); });
    var name = ROUTES[path[0]] ? path[0] : 'home';
    var navName = name === 'library' && path[1] === 'book' && /^kh-/.test(path[2] || '') ? 'khutab' : name;
    $$('#nav a').forEach(function (a) { a.classList.toggle('on', a.dataset.r === navName); });
    document.body.classList.remove('menu-open');
    try { ROUTES[name](params, path.slice(1)); } catch (e) { console.error(e); main.innerHTML = '<div class="card warn">حدث خطأ: ' + esc(e.message) + '</div>'; }
  }

  function boot() {
    main = $('#main');
    $('#nav').innerHTML = NAV.map(function (n) { return '<a href="#/' + n[0] + '" data-r="' + n[0] + '"><span class="ic">' + n[2] + '</span>' + esc(n[1]) + '</a>'; }).join('');
    $('#menu').onclick = function () { document.body.classList.toggle('menu-open'); };
    window.addEventListener('hashchange', route);
    D.refreshUserBooks().then(route, route);
  }
  if (!IMAM.data.manifest || !IMAM.data.quran || !IMAM.data.topics) {
    document.addEventListener('DOMContentLoaded', function () { document.getElementById('main').innerHTML = '<div class="card warn">تعذر تحميل ملفات المكتبة الأساسية. تأكد من سلامة مجلد data.</div>'; });
  } else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
