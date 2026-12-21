/* «الإمام» – مولد الخطب والدروس (الوضع المحلي)
 * القاعدة: كل آية وحديث ونقل يُعرض بنصه الحرفي من قاعدة البيانات مع مصدره.
 * الكلام الرابط والتذكيري من إعداد التطبيق ولا يُنسب إلى أحد. */
(function () {
  'use strict';
  var IMAM = window.IMAM, D = IMAM.db, esc = IMAM.esc, ar = IMAM.ar;
  var norm = window.ArNorm.norm;
  var G = IMAM.gen = {};

  // ---------------- كتل العرض
  G.ayahHTML = function (a, lead) {
    var parts = a.texts.map(function (t, i) { return esc(t) + ' <span class="an">\u2068(' + ar(a.a1 + i) + ')\u2069</span>'; }).join(' ');
    return '<div class="blk ayah" data-ref="Q:' + a.ref + '">' + (lead ? '<span class="lead">' + esc(lead) + '</span> ' : '') +
      '<span class="qt">﴿' + parts + '﴾</span> <span class="ref">[' + esc(a.sname) + ': ' + ar(a.a1) + (a.a2 !== a.a1 ? '–' + ar(a.a2) : '') + ']</span></div>';
  };
  G.ayahFromDB = function (s, a1, a2) {
    var Q = D.quran(); a2 = a2 || a1;
    return { ref: s + ':' + a1 + (a2 !== a1 ? '-' + a2 : ''), s: s, a1: a1, a2: a2, sname: Q.surahs[s - 1].name, texts: Q.ayat[s - 1].slice(a1 - 1, a2) };
  };
  function gradeBadge(src) {
    var strong = src.some(function (x) { return x.c === 'bukhari' || x.c === 'muslim'; });
    var g = strong ? 's' : src[0].g;
    var info = D.GRADE[g] || D.GRADE.u;
    return '<span class="badge ' + info.c + '">' + (strong ? 'صحيح' : esc(src[0].gt)) + '</span>';
  }
  G.hadithHTML = function (h, lead) {
    var t = h.text.replace(/^\.\.\.\s*/, '… ').replace(/\s*\.\.\.$/, ' …');
    return '<div class="blk hadith" data-ref="H:' + h.src.map(function (x) { return x.c + ':' + x.dn; }).join(',') + '">' + (lead ? '<span class="lead">' + esc(lead) + '</span> ' : '') +
      '<span class="ht">' + esc(t) + '</span><div class="src">' + gradeBadge(h.src) + ' ' + esc(D.hadithSourceLine(h.src, h.via)) + '</div></div>';
  };
  G.quoteHTML = function (q) {
    var src;
    if (q.kind === 'fatwa') src = 'فتاوى الشيخ ابن باز – ' + esc(q.series) + '، فتوى: «' + esc(q.title) + '» – الموقع الرسمي: <a href="' + esc(q.link) + '" target="_blank" rel="noopener">binbaz.org.sa</a>';
    else if (q.kind === 'book') {
      var sec = (q.title || '').replace(/\s*\(تابع\)\s*$/, '').trim();
      src = esc(q.cite) + (sec && !q.question && sec.length < 120 ? '، باب: «' + esc(sec) + '»' : '') + ' – <a href="#/library/book/' + esc(q.book) + '/' + q.i + '">فتح النص كاملاً</a>';
    }
    else if (q.kind === 'majmu') src = esc('مجموع الفتاوى لابن تيمية (' + ar(parseInt(q.vol, 10)) + '/' + ar(q.page) + ')');
    else src = esc(q.book + '، تفسير سورة ' + q.sname + '، الآية ' + ar(q.ref.split(':')[1]));
    var ref = q.kind === 'book' ? 'B:' + q.book + ':' + q.i : q.kind === 'fatwa' ? 'F:' + q.id : q.kind === 'majmu' ? 'M:' + q.vol + '/' + q.page : 'T:' + q.ed + ':' + q.ref;
    var isLajna = /^(اللجنة|علماء|جمعية)/.test(q.scholar || '');
    var lead, body;
    if (q.question && q.kind !== 'tafsir') {
      lead = (isLajna ? (/^علماء/.test(q.scholar) ? 'وسُئل ' : 'سُئلت ') + esc(q.scholar) : 'سُئل ' + esc(q.scholar)) + ':';
      body = '<span class="qq">«' + esc(q.question) + '»</span> <span class="lead">' + (isLajna ? 'فأجابت:' : 'فأجاب:') + '</span> <span class="qq">«' + esc(q.text) + '»</span>';
    } else {
      lead = isLajna ? 'وجاء في فتاوى ' + esc(q.scholar) + ':' : (q.user ? 'وجاء في كتاب «' + esc(q.bookName) + '» لـ' + esc(q.scholar) + ':' : 'قال ' + esc(q.scholar) + ':');
      body = '<span class="qq">«' + esc(q.text) + '»</span>';
    }
    return '<div class="blk quote" data-ref="' + esc(ref) + '"><span class="lead">' + lead + '</span> ' + body +
      '<div class="src">' + src + (q.partial ? ' (مقتطف)' : '') + '</div></div>';
  };
  function p(t) { return '<p>' + esc(t) + '</p>'; }
  function words(html) { return html.replace(/<[^>]+>/g, ' ').split(/\s+/).filter(Boolean).length; }
  G.words = words;
  var ORD = ['أولاً', 'ثانياً', 'ثالثاً', 'رابعاً', 'خامساً', 'سادساً', 'سابعاً', 'ثامناً'];

  // مقتطف من التفسير عند موضع الآية
  function tafsirExcerpt(ed, s, a, max) {
    return D.tafsirFor(ed, s, a).then(function (t) {
      if (!t) return null;
      var m = new RegExp('\\{\\s*' + a + '\\s*[}ـ\\-–]').exec(t);
      var start = m ? m.index : 0;
      var body = t.slice(start).replace(/^\{[^}]*\}\s*/, '');
      var ex = D.excerpt(body, max || 420);
      var info = D.tafsirList().find(function (x) { return x.id === ed; });
      return { kind: 'tafsir', ed: ed, scholar: { saadi: 'الشيخ عبد الرحمن السعدي رحمه الله', ibnkathir: 'الحافظ ابن كثير رحمه الله', uthaymeen: 'الشيخ محمد بن صالح العثيمين رحمه الله', ibnqayyim: 'الإمام ابن القيم رحمه الله', mukhtasar: 'المختصر في التفسير' }[ed], book: info ? info.name : ed, ref: s + ':' + a, sname: D.sname(s), text: (start > 0 ? '… ' : '') + ex, partial: true };
    });
  }

  // ---------------- خطبة الجمعة (الوضع المحلي)
  // opts: {title, minutes, topic, points:[indices], quotes:bool, tafsir:bool}
  G.khutba = function (opts) {
    var F = D.fixed();
    var t = opts.topic;
    var WPM = 110; var target = (opts.minutes || 20) * WPM;
    var pts = t.points.slice();
    if (opts.points) pts = pts.filter(function (_, i) { return opts.points.indexOf(i) >= 0; });
    var maxHadith = opts.minutes <= 10 ? 1 : opts.minutes <= 15 ? 2 : opts.minutes >= 30 ? 5 : 3;

    // تقدير أولي ثم ضبط الطول بحذف النقاط الأخيرة في الخطب القصيرة
    function assemble(points, extras) {
      var h = [];
      h.push('<h2 class="kh-title">' + esc(opts.title || t.title) + '</h2>');
      h.push('<h3 class="kh-part">الخطبة الأولى</h3>');
      h.push('<p class="opening">إنَّ الحمدَ لله، نحمدُه ونستعينُه ونستغفرُه، ونعوذُ بالله من شرور أنفسنا ومن سيئات أعمالنا، مَن يهده اللهُ فلا مضلَّ له، ومَن يضلل فلا هاديَ له، وأشهد أن لا إله إلا الله وحده لا شريك له، وأشهد أن محمداً عبده ورسوله.</p>');
      h.push('<div class="src">خطبة الحاجة: ' + esc(D.hadithSourceLine(F.haja.src)) + ' وأصلها في صحيح مسلم (' + ar(F.haja2.src[0].dn) + ')، بألفاظ متقاربة.</div>');
      F.ayatHaja.forEach(function (a) { h.push(G.ayahHTML(a)); });
      h.push('<p>أمَّا بعدُ: فإنَّ خيرَ الحديثِ كتابُ الله، وخيرَ الهديِ هديُ محمدٍ صلى الله عليه وسلم، وشرَّ الأمورِ محدثاتُها، وكلَّ بدعةٍ ضلالة.</p>');
      h.push('<div class="src">' + esc(D.hadithSourceLine(F.khayr.src)) + '</div>');
      h.push(p('عبادَ الله: ' + t.intro));
      points.forEach(function (pt, i) {
        h.push('<h4 class="cue">' + esc(pt.h) + '</h4>');
        pt.body.forEach(function (b, k) { h.push(p((k === 0 && i > 0 ? 'أيها المؤمنون: ' : '') + b)); });
        pt.ayat.forEach(function (a, k) { h.push(G.ayahHTML(a, k === 0 ? 'قال الله تعالى:' : 'وقال سبحانه:')); });
        pt.hadith.slice(0, maxHadith).forEach(function (hd, k) { h.push(G.hadithHTML(hd, k === 0 && !/^عن|^و?عن/.test(hd.text) ? 'وفي الحديث:' : '')); });
        if (opts.quotes !== false) pt.quotes.forEach(function (q) { if (q.kind !== 'tafsir' || opts.tafsir) h.push(G.quoteHTML(q)); });
        (extras[i] || []).forEach(function (x) { h.push(G.quoteHTML(x)); });
      });
      if (opts.quotes !== false) (t.quotes || []).filter(function (q) { return q.kind !== 'tafsir' || opts.tafsir; }).slice(0, opts.minutes >= 20 ? 4 : 1).forEach(function (q) { h.push(G.quoteHTML(q)); });
      if (extras.end && extras.end.length) { h.push(p('ومما قرره أهل العلم في هذا الباب:')); extras.end.forEach(function (q) { h.push(G.quoteHTML(q)); }); }
      if (t.targhib) h.push(p(t.targhib));
      h.push('<p>أقول قولي هذا، وأستغفر الله العظيم لي ولكم ولسائر المسلمين من كل ذنب، فاستغفروه إنه هو الغفور الرحيم.</p>');

      h.push('<h3 class="kh-part">الخطبة الثانية</h3>');
      h.push('<p class="opening">الحمد لله على إحسانه، والشكر له على توفيقه وامتنانه، وأشهد أن لا إله إلا الله وحده لا شريك له تعظيماً لشأنه، وأشهد أن محمداً عبده ورسوله، صلى الله عليه وعلى آله وأصحابه وسلم تسليماً كثيراً. أما بعد:</p>');
      h.push(p('فاتقوا الله عبادَ الله حقَّ التقوى، وراقبوه في السر والنجوى.'));
      if (t.benefits && t.benefits.length) {
        h.push(p('واعلموا -رحمكم الله- أن مما نستفيده من هذا الموضوع:'));
        h.push('<ol class="benefits">' + t.benefits.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ol>');
      }
      if (t.tarhib) h.push(p(t.tarhib));
      h.push(p('ثم صلوا وسلموا على من أمركم الله بالصلاة والسلام عليه، فقال جل من قائل:'));
      h.push(G.ayahHTML(F.salat));
      var sal = F.salat2.text.replace(/^\.\.\.\s*/, '').replace(/\s*\.\.\.$/, '');
      h.push('<p class="dua">' + esc(sal) + '.</p><div class="src">' + esc(D.hadithSourceLine(F.salat2.src)) + '</div>');
      var pick = F.duaAyat.slice(0, opts.minutes <= 10 ? 2 : 3);
      pick.forEach(function (a) { h.push(G.ayahHTML(a)); });
      if (opts.minutes > 10) F.duaHadith.slice(0, 1).forEach(function (d) { h.push(G.hadithHTML(d, 'ومن دعائه صلى الله عليه وسلم:')); });
      h.push('<p class="dua">اللهم أعزَّ الإسلام والمسلمين، وأصلح أحوال المسلمين في كل مكان، اللهم آمنَّا في أوطاننا، وأصلح أئمتنا وولاة أمورنا، ووفقهم لما تحب وترضى، اللهم اغفر لنا ولوالدينا وللمسلمين والمسلمات، الأحياء منهم والأموات.</p>');
      h.push('<div class="src">دعاء عام من إعداد التطبيق.</div>');
      h.push(p('عبادَ الله:'));
      h.push(G.ayahHTML(F.adl));
      var a2945 = D.ayah(29, 45), k = a2945.indexOf('وَلَذِكْرُ');
      h.push('<p>فاذكروا الله العظيم الجليل يذكركم، واشكروه على نعمه يزدكم' + (k > 0 ? '، <span class="qt">﴿' + esc(a2945.slice(k)) + '﴾</span> <span class="ref">[العنكبوت: ٤٥]</span>' : '.') + '</p>');
      return h.join('\n');
    }

    var tafs = [];
    if (opts.tafsir) {
      pts.forEach(function (pt, i) { pt.ayat.forEach(function (a) { tafs.push({ i: i, s: a.s, a: a.a1 }); }); });
    }
    return Promise.all(tafs.map(function (x) { return tafsirExcerpt('saadi', x.s, x.a, 600).then(function (q) { x.q = q; return x; }); })).then(function () {
      if (opts.enrich === false || t.auto) return { per: {}, end: [] };
      var o = Object.assign({}, opts, { perPoint: opts.minutes >= 30 ? 3 : opts.minutes >= 20 ? 2 : 1, endMax: opts.minutes >= 30 ? 7 : opts.minutes >= 20 ? 5 : 2 });
      return G.enrich(t, pts, o, opts.onProgress);
    }).then(function (E) {
      var extras = {};
      var html = assemble(pts, extras);
      // ١) قول عالم لكل عنصر من عناصر الخطبة
      [0, 1, 2].forEach(function (k) {
        Object.keys(E.per).forEach(function (i) {
          if (!E.per[i][k] || words(html) >= target * 0.98) return;
          (extras[i] = extras[i] || []).push(E.per[i][k]);
          html = assemble(pts, extras);
        });
      });
      // ٢) أقوال إضافية في آخر الخطبة الأولى
      extras.end = [];
      E.end.forEach(function (q) {
        if (words(html) >= target * 0.95) return;
        extras.end.push(q); html = assemble(pts, extras);
      });
      // ٣) التفسير عند طلب الإمام فقط
      tafs.forEach(function (x) {
        if (!x.q || words(html) >= target * 1.05) return;
        (extras[x.i] = extras[x.i] || []).push(x.q); html = assemble(pts, extras);
      });
      while (words(html) > target * 1.2 && pts.length > 2) { pts = pts.slice(0, -1); html = assemble(pts, extras); }
      var w = words(html);
      var used = [];
      [].concat.apply([], Object.keys(extras).map(function (k) { return extras[k]; })).forEach(function (q) { if (q && q.scholar && used.indexOf(q.scholar) < 0) used.push(q.scholar); });
      return { html: html, words: w, minutes: Math.round(w / WPM), title: opts.title || t.title, topicId: t.id, mode: 'local', short: w < target * 0.8, scholars: used };
    });
  };

  // ---------------- إثراء الخطبة والدرس بأقوال العلماء الموثقة
  // يُقبل النقل فقط إذا تضمن سؤالُ الفتوى أو عنوانُ الفصل إحدى عبارات الموضوع المحددة في enrich-map.js
  // ولم يتضمن عبارة مستبعدة؛ ثم يُفضَّل ما يطابق كلمات العنصر، مع التنويع بين العلماء.
  // opts: perPoint (عدد الأقوال لكل عنصر)، endMax (أقوال إضافية)، userBooks
  G.enrich = function (t, pts, opts, onProgress) {
    opts = opts || {};
    var ids = (opts.books || D.FATWA_BOOKS.concat(D.SCHOLAR_BOOKS)).slice();
    if (opts.userBooks !== false) ids = ids.concat(D.userBookIds());
    var NORM = window.ArNorm.norm;
    var map = (window.IMAM.ENRICH || {})[t.id] || {};
    var eq = map.eq || (t.kw || []).slice(0, 5).filter(function (k) { var n = NORM(k); return n.indexOf(' ') > 0 || n.replace(/^ال/, '').length >= 4; });
    if (!eq.length) eq = [t.title];
    var ex = map.ex || [];
    var perPoint = opts.perPoint || 1, endMax = opts.endMax === undefined ? 5 : opts.endMax;
    return D.loadBooks(ids, onProgress).then(function () { return D.loadFatwas(); }).then(function () {
      var usedUnits = {}, usedBy = {}, usedText = {};
      (t.quotes || []).concat.apply([], pts.map(function (pt) { return pt.quotes; })).forEach(function (q) { if (q.id) usedUnits['F' + q.id] = 1; });
      function headOk(head) {
        var n = NORM(head || '');
        if (!eq.some(function (k) { return D.hasPhrase(n, k); })) return false;
        if (ex.some(function (k) { return D.hasPhrase(n, k); })) return false;
        return true;
      }
      var cache = {};
      function candidates(q, deep) {
        var key = q + '|' + !!deep;
        if (cache[key]) return cache[key].filter(function (x) { return !usedUnits[x.key]; });
        var c = D.searchBooks(q, ids, { limit: deep ? 150 : 80, text: !!deep }).map(function (x) {
          var m = D.libBook(x.id), u = D.bookUnit(x.id, x.i);
          return { key: x.id + ':' + x.i, sc: x.sc + (m.user ? 6 : 0), scholar: m.scholar, user: !!m.user, make: function () { return D.bookQuote(u, 650); } };
        });
        D.searchFatwas(q, { limit: 25, deep: false }).forEach(function (r) {
          c.push({ key: 'F' + r.f.id, sc: r.sc / 3, scholar: 'الشيخ عبد العزيز بن باز رحمه الله', make: function () {
            var a = D.stripFatwaIntro(r.f.a), qq = (r.f.q || '').replace(/\s*\(\d+\)\s*من\s[^؟?]*$/, '').replace(/^\s*(سماحة الشيخ|السؤال)[^:]{0,40}:\s*/, '').trim();
            return { kind: 'fatwa', scholar: 'الشيخ عبد العزيز بن باز رحمه الله', id: r.f.id, title: r.f.title, series: r.f.series, link: r.f.link, question: qq.length > 260 ? qq.slice(0, 250) + ' …' : qq, text: D.excerpt(a, 650), partial: a.length > 650 };
          } });
        });
        cache[key] = c;
        return c.filter(function (x) { return !usedUnits[x.key]; });
      }
      // ترتيب النقول المقبولة: العبارة الأدق من خريطة الموضوع أولاً، والسؤال المركّز (القصير) أولى،
      // مع تقديم العالم الأقل اقتباساً للتنويع
      function eqRank(head) {
        var n = NORM(head);
        for (var k = 0; k < eq.length; k++) if (D.hasPhrase(n, eq[k])) return k;
        return 99;
      }
      function pick(c, need) {
        c = c.slice().sort(function (a, b) { return b.sc - a.sc; });
        var ok = [];
        for (var i = 0; i < c.length && ok.length < 25; i++) {
          if (usedUnits[c[i].key]) continue;
          var q = c[i].make();
          if (!q.text || q.text.length < 120) continue;
          var head = q.question || q.title || '';
          if (c[i].user ? !headOk(head + ' ' + q.text.slice(0, 200)) : !headOk(head)) continue;
          if (need && need.length && !need.some(function (w) { return D.hasPhrase(NORM(head), w); })) continue;
          var sig = NORM(q.text).slice(0, 80);
          if (usedText[sig]) continue;
          var qual = (eq.length - eqRank(head)) * 4 + (head.length < 160 ? 6 : head.length < 300 ? 2 : -4) + (c[i].user ? 8 : 0);
          ok.push({ c: c[i], q: q, sig: sig, qual: qual });
        }
        if (!ok.length) return null;
        ok.sort(function (a, b) { return ((usedBy[a.c.scholar] || 0) - (usedBy[b.c.scholar] || 0)) || (b.qual - a.qual); });
        var best = ok[0];
        usedUnits[best.c.key] = 1; usedText[best.sig] = 1; usedBy[best.c.scholar] = (usedBy[best.c.scholar] || 0) + 1;
        return best.q;
      }
      var eqWords = {};
      eq.forEach(function (k) { NORM(k).split(' ').forEach(function (w) { eqWords[w.replace(/^ال/, '')] = 1; }); });
      var pool = [];
      eq.forEach(function (k) { pool = pool.concat(candidates(k, false)); });
      var per = {};
      pts.forEach(function (pt, i) {
        var need = D.terms(pt.h).filter(function (w) { return w.length > 2 && !eqWords[w]; });
        var c = candidates(pt.h, true).concat(pool);
        var got = [];
        var q = need.length ? pick(c, need) : null;
        if (q) got.push(q);
        // في الخطب الطويلة: قول آخر للعنصر نفسه (من عالم آخر)، يكفي فيه مطابقة الموضوع
        while (got.length < perPoint) { var q2 = pick(c, need.length && got.length === 0 ? need : null); if (!q2) break; got.push(q2); }
        if (got.length) per[i] = got;
      });
      var end = [];
      for (var round = 0; round < 3 && end.length < endMax; round++) {
        eq.forEach(function (k) {
          if (end.length >= endMax) return;
          var q = pick(candidates(k, false).filter(function (x) { return (usedBy[x.scholar] || 0) <= round + 1; }));
          if (q) end.push(q);
        });
      }
      return { per: per, end: end };
    });
  };

  // ---------------- خطبة مجمعة بالبحث (لا يوجد موضوع معد)
  G.searchTopic = function (title, onProgress) {
    var q = D.subject(title); // يُبحث بموضوع العنوان دون الكلمات العامة (خطر، فضل، أحكام…)
    var ayat = D.searchQuran(q, 30).filter(function (r) { return D.hasWords(D.ayah(r.s, r.a), q); }).slice(0, 6).map(function (r) { return G.ayahFromDB(r.s, r.a); });
    return D.loadAllHadith(['bukhari', 'muslim', 'riyad', 'tirmidhi', 'abudawud'], onProgress).then(function () {
      var hs = D.searchHadith(q, { limit: 200 }).map(function (r) { return D.hadithItem(r.c, r.idx); }).filter(function (h) { return D.isStrong(h) && h.text.length < 1500 && D.hasWords(h.text, q); }).slice(0, 5);
      return D.loadFatwas().then(function () {
        var fs = D.searchFatwas(q, { limit: 20 }).filter(function (r) { return D.hasWords(r.f.title, q); }).slice(0, 2).map(function (r) {
          var a = D.stripFatwaIntro(r.f.a);
          return { kind: 'fatwa', scholar: 'الشيخ عبد العزيز بن باز رحمه الله', id: r.f.id, title: r.f.title, series: r.f.series, link: r.f.link, text: D.excerpt(a, 500), partial: a.length > 500 };
        });
        var pts = [];
        if (ayat.length) pts.push({ h: 'من الآيات الواردة في الموضوع', body: ['تأملوا -عباد الله- هذه الآيات من كتاب الله المتعلقة بموضوعنا.'], ayat: ayat.slice(0, 4), hadith: [], quotes: [] });
        if (hs.length) pts.push({ h: 'من الأحاديث الصحيحة في الموضوع', body: ['وجاءت السنة النبوية ببيان ذلك، ومن الأحاديث الواردة:'], ayat: [], hadith: hs.map(function (h) { return { text: G.trimIsnad(h.text), src: [{ c: h.c, name: h.col, dn: h.dn, g: h.g, gt: h.gt }] }; }), quotes: [] });
        if (fs.length) pts.push({ h: 'من أقوال أهل العلم', body: ['ومما قاله أهل العلم في هذا الباب:'], ayat: [], hadith: [], quotes: fs });
        return {
          id: '_search', title: title, auto: true, points: pts,
          intro: 'موضوع خطبتنا اليوم: ' + title + '، نتأمل فيه ما ورد في كتاب الله وسنة رسوله صلى الله عليه وسلم وكلام أهل العلم.',
          targhib: 'فاتقوا الله عباد الله، واعملوا بما علمتم، فإن العلم يراد للعمل.', tarhib: '', benefits: [], quotes: [],
        };
      });
    });
  };

  // حذف الإسناد (نسخة الواجهة من منطق المحلل)
  var CHAIN = { 'حدثنا': 1, 'حدثني': 1, 'اخبرنا': 1, 'اخبرني': 1, 'انبانا': 1, 'عن': 1, 'ان': 1, 'سمعت': 1, 'حدثه': 1, 'سمع': 1 };
  G.trimIsnad = function (t) {
    var parts = t.split(/(\s+)/), toks = [], pos = 0;
    parts.forEach(function (w) { if (/\S/.test(w)) toks.push({ s: pos, n: norm(w) }); pos += w.length; });
    var pIdx = -1;
    for (var i = 0; i < toks.length; i++) {
      var n = toks[i].n;
      if (n === 'النبي' || (n === 'رسول' && toks[i + 1] && toks[i + 1].n === 'الله') || n === 'رضي' || n === 'رضى') { pIdx = i; break; }
    }
    if (pIdx < 0) return t;
    var j = -1;
    for (i = pIdx - 1; i >= 0; i--) if (CHAIN[toks[i].n]) { j = i; break; }
    if (j < 0) return t;
    if (toks[j].n !== 'عن') for (i = j - 1; i >= Math.max(0, j - 8); i--) { if (toks[i].n === 'عن') { j = i; break; } if (/^(حدثنا|حدثني|اخبرنا|اخبرني)$/.test(toks[i].n)) break; }
    return t.slice(toks[j].s).replace(/\s*قَالَ أَبُو عِيسَى[\s\S]*$/, '').trim();
  };

  // ---------------- الدرس العلمي من موضوع
  // X (اختياري): { tafsir: {ref: نقل}, per: {i: [أقوال]}, masail: [فتاوى بأسئلتها], words: [أقوال أخرى] }
  G.lesson = function (t, X) {
    X = X || { tafsir: {}, per: {}, masail: [], words: [] };
    var h = [];
    h.push('<h2 class="kh-title">' + esc(t.title) + '</h2>');
    h.push('<div class="lesson-meta">الباب: ' + esc(D.CATS[t.cat] || '') + '</div>');
    var nEl = t.points.length;
    h.push('<h3>خطة الدرس المقترحة</h3><ul><li>المقدمة والأهداف: نحو ٥ دقائق.</li><li>العناصر (' + ar(nEl) + '): نحو ' + ar(Math.max(5, nEl * 7)) + ' دقيقة؛ لكل عنصر أدلته وتفسيرها وشرحه وأقوال العلماء فيه.</li>' +
      (X.masail.length ? '<li>مسائل وأحكام من فتاوى العلماء: نحو ١٠ دقائق.</li>' : '') + '<li>الفوائد والخاتمة وأسئلة المراجعة: نحو ١٠ دقائق.</li></ul>');
    h.push('<h3>المقدمة</h3>' + p(t.intro));
    if (t.goals && t.goals.length) h.push('<h3>أهداف الدرس</h3><ul>' + t.goals.map(function (g) { return '<li>' + esc(g) + '</li>'; }).join('') + '</ul>');
    h.push('<h3>العناصر الرئيسية</h3><ol>' + t.points.map(function (pt) { return '<li>' + esc(pt.h) + '</li>'; }).join('') + '</ol>');
    t.points.forEach(function (pt, i) {
      h.push('<h3>' + (ORD[i] || (i + 1)) + ': ' + esc(pt.h) + '</h3>');
      if (pt.ayat.length || pt.hadith.length) {
        h.push('<h4 class="sub">الأدلة</h4>');
        pt.ayat.forEach(function (a) {
          h.push(G.ayahHTML(a, 'قال الله تعالى:'));
          var tq = X.tafsir[a.ref];
          if (tq) h.push(G.quoteHTML(tq));
        });
        pt.hadith.forEach(function (hd) { h.push(G.hadithHTML(hd)); });
      }
      h.push('<h4 class="sub">الشرح المبسط</h4>');
      pt.body.forEach(function (b) { h.push(p(b)); });
      var qs = pt.quotes.filter(function (q) { return q.kind !== 'tafsir'; }).concat(X.per[i] || []);
      if (qs.length) { h.push('<h4 class="sub">من أقوال العلماء في هذا العنصر</h4>'); qs.forEach(function (q) { h.push(G.quoteHTML(q)); }); }
    });
    if (t.quotes && t.quotes.length || X.words.length) { h.push('<h3>من كلام أهل العلم في الباب</h3>'); (t.quotes || []).concat(X.words).forEach(function (q) { h.push(G.quoteHTML(q)); }); }
    if (X.masail.length) {
      h.push('<h3>مسائل وأحكام من فتاوى العلماء</h3><p class="muted">أسئلة وردت على أهل العلم في هذا الباب بأجوبتها، تصلح للمدارسة والنقاش:</p>');
      X.masail.forEach(function (q, k) { h.push('<h4 class="sub">المسألة ' + ar(k + 1) + '</h4>'); h.push(G.quoteHTML(q)); });
    }
    if (t.benefits && t.benefits.length) h.push('<h3>فوائد عملية</h3><ul>' + t.benefits.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul>');
    h.push('<h3>الخاتمة</h3>' + (t.targhib ? p(t.targhib) : '') + (t.tarhib ? p(t.tarhib) : '') + p('نسأل الله أن يرزقنا العلم النافع والعمل الصالح، وصلى الله وسلم على نبينا محمد وعلى آله وصحبه أجمعين.'));
    if (t.questions && t.questions.length) h.push('<h3>أسئلة للمراجعة</h3><ol>' + t.questions.map(function (q) { return '<li>' + esc(q) + '</li>'; }).join('') + '</ol>');
    h.push('<div class="note">الشرح المبسط من إعداد التطبيق تذكيراً وتقريباً، والنصوص والأقوال منقولة بحروفها من مصادرها المذكورة. اختيرت أقوال العلماء والمسائل آلياً بمطابقة موضوع الدرس، فراجع مناسبتها.</div>');
    return { html: h.join('\n'), title: t.title, topicId: t.id };
  };

  // الدرس الكامل: تفسير آيات الأدلة + أقوال العلماء لكل عنصر + مسائل من الفتاوى
  G.lessonFull = function (t, opts) {
    opts = opts || {};
    var jobs = [];
    t.points.forEach(function (pt) { pt.ayat.forEach(function (a) { jobs.push(a); }); });
    var X = { tafsir: {}, per: {}, masail: [], words: [] };
    return Promise.all(jobs.map(function (a) { return tafsirExcerpt('saadi', a.s, a.a1, 900).then(function (q) { if (q) X.tafsir[a.ref] = q; }); }))
      .then(function () { return G.enrich(t, t.points, { books: D.FATWA_BOOKS.concat(D.LESSON_BOOKS), perPoint: 2, endMax: 10, userBooks: opts.userBooks }, opts.onProgress); })
      .then(function (E) {
        X.per = E.per;
        E.end.forEach(function (q) { (q.question ? X.masail : X.words).push(q); });
        return G.lesson(t, X);
      });
  };

  // ---------------- درس تفسير لآيات محددة
  G.tafsirLesson = function (s, a1, a2, eds) {
    a2 = Math.max(a1, a2 || a1);
    var title = 'درس في تفسير سورة ' + D.sname(s) + ' – الآيات ' + ar(a1) + (a2 !== a1 ? '–' + ar(a2) : '');
    var ayat = G.ayahFromDB(s, a1, a2);
    var jobs = [];
    eds.forEach(function (ed) { for (var a = a1; a <= a2; a++) jobs.push({ ed: ed, a: a }); });
    return Promise.all(jobs.map(function (j) { return D.tafsirFor(j.ed, s, j.a).then(function (t) { j.t = t; return j; }); })).then(function () {
      var h = [];
      h.push('<h2 class="kh-title">' + esc(title) + '</h2>');
      h.push('<h3>المقدمة</h3>' + p('نتدارس في هذا الدرس آيات من سورة ' + D.sname(s) + ' (' + D.quran().surahs[s - 1].rev + ')، مستعينين بكلام أهل التفسير المعتمدين.'));
      h.push('<h3>أهداف الدرس</h3><ul><li>تلاوة الآيات وفهم معانيها.</li><li>الاطلاع على كلام المفسرين فيها.</li><li>استخراج الهدايات العملية منها.</li></ul>');
      h.push('<h3>الآيات</h3>' + G.ayahHTML(ayat));
      eds.forEach(function (ed) {
        var info = D.tafsirList().find(function (x) { return x.id === ed; });
        var seen = {};
        var chunks = jobs.filter(function (j) { return j.ed === ed && j.t && !seen[j.t] && (seen[j.t] = 1); });
        if (!chunks.length) return;
        h.push('<h3>' + esc(info.name) + '</h3><div class="lesson-meta">' + esc(info.author) + '</div>');
        chunks.forEach(function (j) { h.push('<div class="blk tafsir"><div class="src">عند الآية ' + ar(j.a) + '</div>' + j.t.split(/\n+/).map(function (x) { return p(x); }).join('') + '</div>'); });
      });
      h.push('<h3>هدايات عملية</h3>' + p('يستخرج المعلم من الآيات وكلام المفسرين ما يناسب حال المستمعين من الهدايات العملية، مع ربطها بالواقع.'));
      h.push('<h3>أسئلة للمراجعة</h3><ol>' + (function () { var q = []; for (var a = a1; a <= a2 && q.length < 5; a++) q.push('<li>ما معنى الآية ' + ar(a) + ' من سورة ' + esc(D.sname(s)) + ' بحسب ما ورد في التفسير؟</li>'); return q.join(''); })() + '</ol>');
      return { html: h.join('\n'), title: title };
    });
  };

  // ---------------- درس من حديث
  G.hadithLesson = function (h) {
    var title = 'درس في شرح حديث: «' + norm(G.trimIsnad(h.text)).split(' ').slice(0, 7).join(' ') + '…»';
    return D.loadFatwas().then(function () {
      var key = norm(G.trimIsnad(h.text)).split(' ').filter(function (w) { return w.length > 3; }).slice(3, 7).join(' ');
      var rel = D.searchFatwas(key, { limit: 5, cat: 'شروح الحديث' });
      if (!rel.length) rel = D.searchFatwas(key, { limit: 3 });
      var out = [];
      out.push('<h2 class="kh-title">' + esc(title) + '</h2>');
      out.push('<h3>نص الحديث</h3>' + G.hadithHTML({ text: G.trimIsnad(h.text), src: [{ c: h.c, name: h.col, dn: h.dn, g: h.g, gt: h.gt }] }));
      out.push('<h3>التخريج والدرجة</h3>' + p(D.itemSourceLine(h) + ' الكتاب: ' + h.book + '. الحكم: ' + (h.c === 'bukhari' || h.c === 'muslim' ? 'صحيح (في الصحيح)' : h.gt) + '.'));
      if (h.gall && h.gall.length > 1) out.push('<ul>' + h.gall.map(function (g) { return '<li>' + esc(g[0]) + ': ' + esc(g[1]) + '</li>'; }).join('') + '</ul>');
      out.push('<h3>من كلام أهل العلم حوله</h3>');
      if (rel.length) rel.forEach(function (r) { var a = D.stripFatwaIntro(r.f.a); out.push(G.quoteHTML({ kind: 'fatwa', scholar: 'الشيخ عبد العزيز بن باز رحمه الله', id: r.f.id, title: r.f.title, series: r.f.series, link: r.f.link, text: D.excerpt(a, 600), partial: a.length > 600 })); });
      else out.push(p('لم يُعثر في الفتاوى المخزنة على شرح مباشر لهذا الحديث؛ يُرجع إلى شروح الحديث المعتمدة.'));
      out.push('<div class="note">اختيرت الفتاوى المرتبطة آلياً بالبحث في ألفاظ الحديث، فتحقق من مطابقتها قبل الإلقاء.</div>');
      out.push('<h3>أسئلة للمراجعة</h3><ol><li>من راوي الحديث؟</li><li>ما درجة الحديث ومن خرّجه؟</li><li>اذكر فائدتين من الحديث.</li></ol>');
      return { html: out.join('\n'), title: title };
    });
  };
})();
