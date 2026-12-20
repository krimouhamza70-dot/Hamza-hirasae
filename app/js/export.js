/* «الإمام» – الطباعة والتصدير (A4، اتجاه من اليمين إلى اليسار) */
(function () {
  'use strict';
  var IMAM = window.IMAM, esc = IMAM.esc;
  var X = IMAM.exp = {};

  X.docCSS = function (fontPt, forWord) {
    var base = forWord ? "'Traditional Arabic','Simplified Arabic','Amiri','Arial'" : "'Amiri','Traditional Arabic',serif";
    var q = forWord ? "'Traditional Arabic','KFGQPC Uthmanic Script HAFS','Amiri'" : "'Amiri Quran','Amiri',serif";
    return [
      '@page{size:A4;margin:18mm 16mm 18mm 16mm}',
      "@font-face{font-family:'Amiri';src:url(fonts/amiri-arabic-400-normal.woff2) format('woff2');font-weight:400}",
      "@font-face{font-family:'Amiri';src:url(fonts/amiri-arabic-700-normal.woff2) format('woff2');font-weight:700}",
      "@font-face{font-family:'Amiri Quran';src:url(fonts/amiri-quran-arabic-400-normal.woff2) format('woff2')}",
      'html,body{direction:rtl;text-align:justify;background:#fff;color:#111}',
      'body{font-family:' + base + ';font-size:' + fontPt + 'pt;line-height:1.9;margin:0}',
      'h2{font-size:1.5em;text-align:center;color:#0b3d2e;margin:0 0 .4em;border-bottom:2px solid #b8963e;padding-bottom:.3em}',
      'h3{font-size:1.2em;color:#0b3d2e;margin:1em 0 .3em}',
      'h3.kh-part{text-align:center;background:#f3efe2;padding:.2em;border-radius:4px}',
      'h4{font-size:1em;color:#6b5420;margin:.8em 0 .2em}',
      'p{margin:.35em 0}',
      '.ayah{margin:.5em 0;padding:.3em .6em;border-right:4px solid #0b3d2e;background:#f4f8f5}',
      '.ayah .qt,.qt{font-family:' + q + ';color:#0b3d2e;font-size:1.08em}',
      '.ayah .ref,.ref{font-size:.75em;color:#555;white-space:nowrap}',
      '.an{font-size:.8em;color:#7a6a3a;unicode-bidi:isolate;font-family:Amiri,serif}',
      '.hadith{margin:.5em 0;padding:.3em .6em;border-right:4px solid #b8963e;background:#fbf8ef}',
      '.hadith .ht{color:#3d2b00}',
      '.quote{margin:.5em 0;padding:.3em .6em;border-right:4px solid #8a8a8a;background:#f6f6f6}',
      '.lead{font-weight:700}',
      '.src{font-size:.72em;color:#555;margin-top:.15em;line-height:1.5}',
      '.src a{color:#555}',
      '.badge{display:inline-block;font-size:.95em;padding:0 .4em;border:1px solid #999;border-radius:3px;margin-left:.3em}',
      '.g-s{border-color:#1f7a3d;color:#1f7a3d}.g-h{border-color:#2d6ea3;color:#2d6ea3}.g-d{border-color:#b3261e;color:#b3261e}.g-i,.g-u{border-color:#8a6d1d;color:#8a6d1d}',
      '.cue{page-break-after:avoid}',
      '.blk{page-break-inside:avoid}',
      '.note{font-size:.75em;color:#666;border-top:1px dashed #bbb;margin-top:1em;padding-top:.3em}',
      '.lesson-meta{text-align:center;color:#666;font-size:.85em}',
      '.dua{font-weight:700}',
      '.doc-foot{margin-top:1.2em;font-size:.7em;color:#777;text-align:center;border-top:1px solid #ddd;padding-top:.3em}',
      'mark{background:none}',
      'ol,ul{margin:.3em 1.4em .3em 0;padding:0}',
    ].join('\n');
  };

  function foot() {
    return '<div class="doc-foot">أُعدّ بتطبيق «الإمام» – العلم الشرعي على منهج الكتاب والسنة. النصوص الشرعية منقولة من مصادرها المذكورة؛ يُرجى المراجعة قبل الإلقاء.</div>';
  }
  X.fullHTML = function (title, inner, fontPt) {
    return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><base href="' + esc(location.href.replace(/[^/]*$/, '')) + '"><title>' + esc(title) + '</title><style>' + X.docCSS(fontPt || 16) + '</style></head><body>' + inner + foot() + '</body></html>';
  };

  X.print = function (title, inner, fontPt, pdfHint) {
    if (IMAM.android) {
      if (pdfHint) IMAM.toast('في نافذة الطباعة اختر: «حفظ بتنسيق PDF»');
      IMAM.android.print(title || 'الإمام', X.fullHTML(title, inner, fontPt));
      return;
    }
    var f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;left:-10000px;top:0;width:210mm;height:297mm;border:0';
    document.body.appendChild(f);
    var d = f.contentWindow.document;
    d.open(); d.write(X.fullHTML(title, inner, fontPt)); d.close();
    if (pdfHint) IMAM.toast('في نافذة الطباعة اختر الوجهة: «حفظ بتنسيق PDF» (Save as PDF)');
    var done = false;
    function go() {
      if (done) return; done = true;
      try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { IMAM.toast('تعذرت الطباعة: ' + e.message, 'err'); }
      setTimeout(function () { f.remove(); }, 60000);
    }
    var fonts = f.contentWindow.document.fonts;
    if (fonts && fonts.ready) fonts.ready.then(function () { setTimeout(go, 150); }); else setTimeout(go, 600);
    setTimeout(go, 2500);
  };

  // ملف Word: مستند HTML بمساحات أسماء Office يفتحه Word مباشرة
  X.word = function (title, inner, fontPt) {
    var html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" dir="rtl" lang="ar">' +
      '<head><meta charset="utf-8"><title>' + esc(title) + '</title><!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->' +
      '<style>' + X.docCSS(fontPt || 16, true) + '\n@page WordSection1{size:595.3pt 841.9pt;margin:51pt 45pt 51pt 45pt;mso-page-orientation:portrait}div.WordSection1{page:WordSection1}p,div,li,h2,h3,h4{direction:rtl;unicode-bidi:embed}</style></head>' +
      '<body lang="AR-SA" style="tab-interval:36pt" dir="rtl"><div class="WordSection1" dir="rtl">' + inner + foot() + '</div></body></html>';
    IMAM.download(safeName(title) + '.doc', '﻿' + html, 'application/msword');
  };
  X.html = function (title, inner, fontPt) { IMAM.download(safeName(title) + '.html', X.fullHTML(title, inner, fontPt), 'text/html;charset=utf-8'); };
  X.text = function (el) {
    var c = el.cloneNode(true);
    IMAM.$$('.src', c).forEach(function (s) { s.textContent = '[' + s.textContent.trim() + ']'; });
    IMAM.$$('p,div,h2,h3,h4,li', c).forEach(function (n) { n.insertAdjacentText('beforeend', '\n'); });
    return c.textContent.replace(/\n{3,}/g, '\n\n').trim();
  };
  function safeName(t) { return String(t || 'مستند').replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 80).trim(); }
  X.safeName = safeName;
})();
