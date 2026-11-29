/* «الإمام» – استيراد الكتب لتكون مراجع: TXT / Markdown / HTML / Word (docx) / EPUB / PDF / ملفات OpenITI (الشاملة)
 * يُقسَّم الكتاب إلى وحدات (أبواب/فصول/صفحات) مع رقم الصفحة إن وُجد، ويُحفظ على الجهاز (IndexedDB) فقط.
 * النص يُخزَّن كما هو دون أي تعديل في ألفاظه؛ الاقتباس منه حرفي مع ذكر الكتاب والصفحة. */
(function () {
  'use strict';
  var IMAM = window.IMAM;
  var U = IMAM.imp = {};

  // ---------------- قارئ ZIP مبسط (لملفات docx وepub)
  function u16(d, o) { return d[o] | (d[o + 1] << 8); }
  function u32(d, o) { return (d[o] | (d[o + 1] << 8) | (d[o + 2] << 16) | (d[o + 3] << 24)) >>> 0; }
  U.unzip = function (buf) {
    var d = new Uint8Array(buf), eocd = -1;
    for (var i = d.length - 22; i >= Math.max(0, d.length - 70000); i--) if (u32(d, i) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('ليس ملفاً مضغوطاً صالحاً');
    var n = u16(d, eocd + 10), off = u32(d, eocd + 16), files = {};
    var dec = new TextDecoder('utf-8');
    for (var k = 0; k < n; k++) {
      if (u32(d, off) !== 0x02014b50) break;
      var method = u16(d, off + 10), csize = u32(d, off + 20), nl = u16(d, off + 28), el = u16(d, off + 30), cl = u16(d, off + 32), lho = u32(d, off + 42);
      var name = dec.decode(d.subarray(off + 46, off + 46 + nl));
      files[name] = { method: method, csize: csize, lho: lho };
      off += 46 + nl + el + cl;
    }
    return {
      names: Object.keys(files),
      read: function (name) {
        var f = files[name]; if (!f) return Promise.reject(new Error('ملف مفقود داخل الأرشيف: ' + name));
        var start = f.lho + 30 + u16(d, f.lho + 26) + u16(d, f.lho + 28);
        var data = d.subarray(start, start + f.csize);
        if (f.method === 0) return Promise.resolve(dec.decode(data));
        if (f.method !== 8) return Promise.reject(new Error('طريقة ضغط غير مدعومة'));
        var ds = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        return new Response(ds).text();
      },
    };
  };

  // ---------------- التقسيم إلى وحدات
  // ملاحظة: \b في JavaScript لا يعمل مع الحروف العربية، فنستعمل حداً صريحاً
  var HEAD = /^\s*(#{1,6}\s+|(?:باب|فصل|الفصل|كتاب|المبحث|المطلب|القسم|الباب|مسألة|المسألة|فائدة|تنبيه|خاتمة|مقدمة|المقدمة)(?=[\s:：(\-–]|$))/;
  var QMARK = /^\s*(السؤال\s|س\s*\d*\s*[:：]|(ال)?فتوى\s+رقم)/;
  var PAGE = /\[\s*ص\s*[:：]?\s*(\d+)\s*\]|PageV(\d+)P(\d+)|\f/g;
  function blankUnit(title, v, p) { return { title: title || '', t: '', v: v || 1, p: p || 0, pe: p || 0 }; }
  function finish(units, opts) {
    units = units.filter(function (u) { return u.t.trim().length > 20 || u.title.trim(); });
    // دمج الوحدات القصيرة جداً
    var out = [];
    units.forEach(function (u) {
      var last = out[out.length - 1];
      if (last && !last.t.trim() && u.title) { if (!u.p) u.p = last.p; out[out.length - 1] = u; return; }
      if (last && last.t.length < 60 && !opts.byPage) { last.t += (last.t ? '\n' : '') + (u.title ? u.title + '\n' : '') + u.t; last.pe = u.pe || last.pe; return; }
      out.push(u);
    });
    // تقطيع الوحدات الطويلة جداً
    var res = [];
    out.forEach(function (u) {
      if (u.t.length <= 12000) { res.push(u); return; }
      var paras = u.t.split('\n'), cur = '', part = 1;
      paras.forEach(function (pp) {
        if (cur.length + pp.length > 8000 && cur) { res.push({ title: u.title + ' (' + part++ + ')', t: cur, v: u.v, p: u.p, pe: u.pe }); cur = ''; }
        cur += (cur ? '\n' : '') + pp;
      });
      if (cur) res.push({ title: u.title + (part > 1 ? ' (' + part + ')' : ''), t: cur, v: u.v, p: u.p, pe: u.pe });
    });
    res.forEach(function (u, i) {
      if (!u.title.trim()) {
        var m = /س\s*\d*\s*[:：]\s*([^\n]+)/.exec(u.t);
        u.title = (m ? m[1] : u.t.split('\n')[0]).slice(0, 100).trim() || ('مقطع ' + (i + 1));
      }
      u.title = u.title.replace(/^#+\s*/, '').trim();
    });
    return res;
  }
  // نص عادي (مع دعم علامات الصفحات وعناوين Markdown)
  U.splitText = function (text, opts) {
    opts = opts || {};
    text = text.replace(/\r\n?/g, '\n');
    var units = [], cur = blankUnit('', 1, 0), page = 0, vol = 1, hasPages = false;
    var lines = text.split('\n');
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      // علامات الصفحات داخل السطر
      var m, rest = line, before = '';
      PAGE.lastIndex = 0;
      var mm = PAGE.exec(line);
      if (mm) {
        hasPages = true;
        before = line.slice(0, mm.index);
        rest = line.slice(mm.index + mm[0].length);
        if (before.trim()) cur.t += (cur.t ? '\n' : '') + before.trim();
        var shift = opts.pageAtStart ? 0 : 1;
        if (mm[1]) page = +mm[1] + shift; else if (mm[2]) { vol = +mm[2]; page = +mm[3] + 1; } else page = (page || 1) + 1;
        line = rest;
        if (!line.trim()) continue;
      }
      var tl = line.trim(); if (!tl) continue;
      var isHead = (HEAD.test(tl) && tl.length < 90) || (opts.qa && QMARK.test(tl));
      if (isHead) {
        units.push(cur);
        cur = blankUnit(QMARK.test(tl) ? '' : tl.replace(/^#+\s*/, ''), vol, page || 0);
        if (QMARK.test(tl)) cur.t = tl;
        continue;
      }
      cur.t += (cur.t ? '\n' : '') + tl;
      if (!cur.p && page) cur.p = page;
      cur.pe = page || cur.pe;
    }
    units.push(cur);
    var res = finish(units, opts);
    if (res.length <= 1 && text.length > 6000) {
      // لا عناوين: تقطيع بالفقرات
      res = []; var buf = '', n = 1;
      text.split(/\n+/).forEach(function (pp) {
        if (buf.length + pp.length > 2500 && buf) { res.push({ title: 'مقطع ' + n++, t: buf, v: 1, p: 0, pe: 0 }); buf = ''; }
        buf += (buf ? '\n' : '') + pp.trim();
      });
      if (buf) res.push({ title: 'مقطع ' + n, t: buf, v: 1, p: 0, pe: 0 });
    }
    return { units: res, hasPages: hasPages };
  };
  // ملفات OpenITI (نصوص الشاملة): علامة الصفحة في نهاية الصفحة
  U.splitOpenITI = function (text, opts) {
    var i = text.indexOf('#META#Header#End#');
    if (i >= 0) text = text.slice(i + 17);
    text = text.replace(/\n~~/g, ' ').replace(/\bms\d+\b/g, '').replace(/<[^>]+>/g, '');
    var units = [], cur = blankUnit('', 1, 0), pend = [];
    var re = /PageV(\d+)P(\d+)/g;
    var segs = text.split(re); // نص، مجلد، صفحة، نص...
    function addText(t, v, p) {
      t.split('\n').forEach(function (line) {
        var tl = line.trim(); if (!tl) return;
        if (/^###\s/.test(tl)) { units.push(cur); cur = blankUnit(tl.replace(/^###\s*\|*\s*/, ''), v, p); return; }
        tl = tl.replace(/^#\s*/, '');
        if (!tl || tl === 'صفحة فارغة') return;
        if (opts.qa && QMARK.test(tl)) { units.push(cur); cur = blankUnit('', v, p); }
        if (!cur.t && !cur.p) { cur.v = v; cur.p = p; }
        cur.t += (cur.t ? '\n' : '') + tl; cur.pe = p;
      });
    }
    for (var k = 0; k < segs.length; k += 3) {
      var t = segs[k], v = +(segs[k + 1] || 0), p = +(segs[k + 2] || 0);
      if (segs[k + 1] === undefined) { addText(t, cur.v, cur.pe + 1); break; }
      addText(t, v, p);
    }
    units.push(cur);
    return { units: finish(units, opts), hasPages: true };
  };
  // HTML وXHTML (يستعمل أيضاً لـ EPUB)
  U.htmlToBlocks = function (html) {
    var doc = new DOMParser().parseFromString(html, 'text/html');
    var out = [];
    (function walk(n) {
      for (var c = n.firstChild; c; c = c.nextSibling) {
        if (c.nodeType !== 1) continue;
        var tag = c.tagName.toLowerCase();
        if (/^(script|style|nav|head)$/.test(tag)) continue;
        if (/^h[1-6]$/.test(tag)) { var t = c.textContent.replace(/\s+/g, ' ').trim(); if (t) out.push('# ' + t); continue; }
        if (/^(p|li|blockquote|pre|td)$/.test(tag)) { var x = c.textContent.replace(/[ \t]+/g, ' ').trim(); if (x) out.push(x); continue; }
        walk(c);
      }
    })(doc.body || doc.documentElement);
    if (!out.length && doc.body) out.push(doc.body.textContent);
    return out.join('\n');
  };
  U.docxText = function (zip) {
    return zip.read('word/document.xml').then(function (xml) {
      var doc = new DOMParser().parseFromString(xml, 'application/xml');
      var ps = doc.getElementsByTagName('w:p'), out = [];
      for (var i = 0; i < ps.length; i++) {
        var p = ps[i], ts = p.getElementsByTagName('w:t'), s = '';
        for (var j = 0; j < ts.length; j++) s += ts[j].textContent;
        // فواصل الصفحات اليدوية
        if (p.getElementsByTagName('w:br').length) { var brs = p.getElementsByTagName('w:br'); for (var b = 0; b < brs.length; b++) if (brs[b].getAttribute('w:type') === 'page') out.push('\f'); }
        s = s.trim(); if (!s) continue;
        var st = p.getElementsByTagName('w:pStyle')[0], ol = p.getElementsByTagName('w:outlineLvl')[0];
        var sv = st ? st.getAttribute('w:val') || '' : '';
        if (/heading|title|عنوان/i.test(sv) || ol) out.push('# ' + s); else out.push(s);
      }
      return out.join('\n');
    });
  };
  U.epubText = function (zip) {
    return zip.read('META-INF/container.xml').then(function (c) {
      var opf = /full-path="([^"]+)"/.exec(c)[1], base = opf.replace(/[^/]*$/, '');
      return zip.read(opf).then(function (o) {
        var doc = new DOMParser().parseFromString(o, 'application/xml');
        var man = {}, items = doc.getElementsByTagName('item');
        for (var i = 0; i < items.length; i++) man[items[i].getAttribute('id')] = items[i].getAttribute('href');
        var refs = doc.getElementsByTagName('itemref'), hrefs = [];
        for (i = 0; i < refs.length; i++) { var h = man[refs[i].getAttribute('idref')]; if (h) hrefs.push(base + decodeURIComponent(h)); }
        var titleEl = doc.getElementsByTagName('dc:title')[0], authEl = doc.getElementsByTagName('dc:creator')[0];
        return hrefs.reduce(function (p, h) { return p.then(function (acc) { return zip.read(h).then(function (x) { return acc.concat(U.htmlToBlocks(x)); }, function () { return acc; }); }); }, Promise.resolve([]))
          .then(function (parts) { return { text: parts.join('\n'), title: titleEl ? titleEl.textContent : '', author: authEl ? authEl.textContent : '' }; });
      });
    });
  };
  // PDF عبر pdf.js (يعمل دون إنترنت؛ الملفات المصورة لا نص فيها)
  var pdfReady = null;
  function loadPdfJs() {
    if (pdfReady) return pdfReady;
    pdfReady = new Promise(function (res, rej) {
      var s1 = document.createElement('script'); s1.src = 'lib/pdf.worker.min.js';
      s1.onload = function () {
        var s2 = document.createElement('script'); s2.src = 'lib/pdf.min.js';
        s2.onload = function () { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js'; res(window.pdfjsLib); };
        s2.onerror = rej; document.head.appendChild(s2);
      };
      s1.onerror = rej; document.head.appendChild(s1);
    });
    return pdfReady;
  }
  U.pdfUnits = function (buf, onProgress) {
    return loadPdfJs().then(function (lib) {
      return lib.getDocument({ data: new Uint8Array(buf), isEvalSupported: false, useSystemFonts: true }).promise;
    }).then(function (pdf) {
      var units = [], empty = 0, pagesText = [];
      var seq = Promise.resolve();
      for (var n = 1; n <= pdf.numPages; n++) (function (n) {
        seq = seq.then(function () {
          if (onProgress) onProgress(n, pdf.numPages);
          return pdf.getPage(n).then(function (pg) { return pg.getTextContent(); }).then(function (tc) {
            // تجميع القطع في أسطر بحسب الإحداثي الرأسي، ثم ترتيبها أفقياً:
            // من اليمين إلى اليسار في الأسطر العربية، ومن اليسار إلى اليمين في غيرها
            var rows = [];
            tc.items.forEach(function (it) {
              if (!it.str) return;
              var y = it.transform[5], x = it.transform[4], row = null;
              for (var k = 0; k < rows.length; k++) if (Math.abs(rows[k].y - y) <= 3) { row = rows[k]; break; }
              if (!row) { row = { y: y, items: [] }; rows.push(row); }
              row.items.push({ x: x, s: it.str, rtl: it.dir === 'rtl' || /[؀-ۿﭐ-﻿]/.test(it.str) });
            });
            rows.sort(function (a, b) { return b.y - a.y; });
            var lines = rows.map(function (r) {
              var rtl = r.items.filter(function (i) { return i.rtl; }).length >= r.items.length / 3;
              r.items.sort(function (a, b) { return rtl ? b.x - a.x : a.x - b.x; });
              return r.items.map(function (i) { return i.s; }).join('');
            });
            var raw = lines.map(function (l) { return l.replace(/\s+/g, ' ').trim(); }).filter(Boolean).join('\n');
            var t = raw.normalize('NFKC');
            pagesText.push(t);
            if (t.length < 15) { empty++; return; }
            units.push({ title: 'صفحة ' + n + ' – ' + t.split('\n')[0].slice(0, 70), t: t, raw: raw, v: 1, p: n, pe: n });
          });
        });
      })(n);
      return seq.then(function () {
        // بعض ملفات PDF العربية تخزن الحروف بالترتيب المرئي فيخرج النص معكوساً؛ نكتشف ذلك ونصححه
        var rev = U.isReversed(units.map(function (u) { return u.t; }).join('\n'));
        units.forEach(function (u) { if (rev) u.t = U.unreverse(u.raw).normalize('NFKC'); delete u.raw; });
        if (rev) units.forEach(function (u) { u.title = 'صفحة ' + u.p + ' – ' + u.t.split('\n')[0].slice(0, 70); });
        return { units: units, hasPages: true, empty: empty, pages: pdf.numPages, reversedFixed: rev };
      });
    });
  };

  // كشف النص العربي المعكوس: «ال» التعريف تظهر في آخر الكلمات «لا» بدل أولها
  U.isReversed = function (text) {
    var words = text.split(/\s+/).filter(function (w) { return /[\u0621-\u064A]{3,}/.test(w); });
    var start = 0, end = 0;
    words.forEach(function (w) { if (/^[وفبلك]?ال[\u0621-\u064A]/.test(w)) start++; if (/[\u0621-\u064A]لا[وفبلك]?$/.test(w)) end++; });
    return words.length > 5 && end > start * 2 && end > 3;
  };
  var MIRROR = { '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{', '«': '»', '»': '«', '<': '>', '>': '<' };
  U.unreverse = function (text) {
    return text.split('\n').map(function (line) {
      var r = Array.from(line).reverse().map(function (c) { return MIRROR[c] || c; }).join('');
      // إعادة الكلمات اللاتينية والأرقام إلى ترتيبها
      return r.replace(/[A-Za-z0-9\u0660-\u0669][A-Za-z0-9\u0660-\u0669.,:\/-]*/g, function (m) { return Array.from(m).reverse().join(''); });
    }).join('\n');
  };

  // ---------------- قراءة ملف أياً كان نوعه
  U.readFile = function (file, opts, onProgress) {
    opts = opts || {};
    var name = file.name.toLowerCase(), ext = name.split('.').pop();
    var guessTitle = file.name.replace(/\.[^.]+$/, '');
    function decodeText(buf) {
      var t = new TextDecoder('utf-8').decode(buf);
      var bad = (t.match(/�/g) || []).length;
      if (bad > t.length / 200) { try { t = new TextDecoder('windows-1256').decode(buf); } catch (e) { } }
      return t.replace(/^﻿/, '');
    }
    return file.arrayBuffer().then(function (buf) {
      if (ext === 'pdf') return U.pdfUnits(buf, onProgress).then(function (r) { r.title = guessTitle; r.format = 'PDF'; return r; });
      if (ext === 'docx') { var z = U.unzip(buf); return U.docxText(z).then(function (t) { var r = U.splitText(t, opts); r.title = guessTitle; r.format = 'Word'; return r; }); }
      if (ext === 'epub') { var z2 = U.unzip(buf); return U.epubText(z2).then(function (e) { var r = U.splitText(e.text, opts); r.title = e.title || guessTitle; r.author = e.author; r.format = 'EPUB'; return r; }); }
      var text = decodeText(buf);
      if (ext === 'html' || ext === 'htm' || ext === 'xhtml') { var r1 = U.splitText(U.htmlToBlocks(text), opts); r1.title = guessTitle; r1.format = 'HTML'; return r1; }
      if (/#META#Header#End#|PageV\d+P\d+/.test(text.slice(0, 200000))) { var r2 = U.splitOpenITI(text, opts); r2.title = guessTitle; r2.format = 'OpenITI'; return r2; }
      if (ext === 'json') {
        var j = JSON.parse(text);
        var arr = Array.isArray(j) ? j : j.units || j.fatwas || [];
        var units = arr.map(function (x, i) { return { title: x.title || x.question || ('مقطع ' + (i + 1)), t: [x.question ? 'السؤال: ' + x.question : '', x.text || x.answer || x.content || ''].filter(Boolean).join('\n'), v: x.vol || 1, p: x.page || 0, pe: x.page || 0 }; });
        return { units: finish(units, opts), title: j.title || guessTitle, author: j.author || '', format: 'JSON', hasPages: units.some(function (u) { return u.p; }) };
      }
      if (ext === 'doc' || ext === 'rtf') throw new Error('هذا النوع غير مدعوم مباشرة؛ احفظ الملف بصيغة docx أو txt ثم استورده.');
      var r3 = U.splitText(text, opts); r3.title = guessTitle; r3.format = 'نص'; return r3;
    });
  };

  // ---------------- التخزين المحلي للكتب المستوردة
  var INDEX = 'userbooks:index';
  U.list = function () { return IMAM.packGet(INDEX).then(function (t) { try { return t ? JSON.parse(t) : []; } catch (e) { return []; } }); };
  U.save = function (meta, units) {
    var id = 'u-' + IMAM.uid();
    var rows = units.map(function (u) { return [u.title, u.t, u.v || 1, u.p || 0, u.pe || u.p || 0, meta.section || '', '']; });
    var m = { id: id, kind: meta.kind || 'book', name: meta.name, scholar: meta.author || 'مؤلف غير محدد', short: meta.name, edition: meta.edition || '', units: rows.length, vols: Math.max.apply(null, rows.map(function (r) { return r[2]; }).concat([1])), parts: 1, user: true, format: meta.format || '', hasPages: !!meta.hasPages, date: new Date().toISOString(), size: rows.reduce(function (a, r) { return a + r[1].length; }, 0) };
    return IMAM.packPut('userbook:' + id, JSON.stringify(rows)).then(function () { return U.list(); }).then(function (l) { l.push(m); return IMAM.packPut(INDEX, JSON.stringify(l)); }).then(function () { return IMAM.db.refreshUserBooks(); }).then(function () { return m; });
  };
  U.remove = function (id) {
    return U.list().then(function (l) { return IMAM.packPut(INDEX, JSON.stringify(l.filter(function (x) { return x.id !== id; }))); })
      .then(function () { return IMAM.packPut('userbook:' + id, ''); }).then(function () { return IMAM.db.refreshUserBooks(); });
  };
  U.rows = function (id) { return IMAM.packGet('userbook:' + id).then(function (t) { return t ? JSON.parse(t) : []; }); };
  // للنسخ الاحتياطي
  U.exportAll = function () { return U.list().then(function (l) { return Promise.all(l.map(function (m) { return U.rows(m.id).then(function (rows) { return { meta: m, rows: rows }; }); })); }); };
  U.importAll = function (arr) {
    return U.list().then(function (l) {
      var have = {}; l.forEach(function (m) { have[m.id] = 1; });
      return arr.filter(function (b) { return !have[b.meta.id]; }).reduce(function (p, b) { return p.then(function () { l.push(b.meta); return IMAM.packPut('userbook:' + b.meta.id, JSON.stringify(b.rows)); }); }, Promise.resolve())
        .then(function () { return IMAM.packPut(INDEX, JSON.stringify(l)); });
    }).then(function () { return IMAM.db.refreshUserBooks(); });
  };
})();
