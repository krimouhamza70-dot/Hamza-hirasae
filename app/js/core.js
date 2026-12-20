/* «الإمام» – النواة: تحميل الحزم، التخزين المحلي، أدوات عامة */
(function () {
  'use strict';
  var IMAM = window.IMAM = window.IMAM || {};
  IMAM.data = IMAM.data || {};
  var waiters = {};

  // تسجيل حزمة بيانات (تستدعيها ملفات data/*.js)
  IMAM.reg = function (key, val) {
    IMAM.data[key] = val;
    (waiters[key] || []).forEach(function (w) { w.res(val); });
    delete waiters[key];
  };

  // حزم محدثة عبر الإنترنت تخزن في IndexedDB وتقدم على المرفقة
  var idb = null;
  function openDB() {
    if (idb) return idb;
    idb = new Promise(function (res) {
      try {
        var r = indexedDB.open('imam-packs', 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('packs'); };
        r.onsuccess = function () { res(r.result); };
        r.onerror = function () { res(null); };
      } catch (e) { res(null); }
    });
    return idb;
  }
  IMAM.packGet = function (path) {
    return openDB().then(function (db) {
      if (!db) return null;
      return new Promise(function (res) {
        try {
          var q = db.transaction('packs').objectStore('packs').get(path);
          q.onsuccess = function () { res(q.result || null); };
          q.onerror = function () { res(null); };
        } catch (e) { res(null); }
      });
    });
  };
  IMAM.packPut = function (path, text) {
    return openDB().then(function (db) {
      if (!db) throw new Error('IndexedDB غير متاح');
      return new Promise(function (res, rej) {
        var tx = db.transaction('packs', 'readwrite');
        tx.objectStore('packs').put(text, path);
        tx.oncomplete = function () { res(); };
        tx.onerror = function () { rej(tx.error); };
      });
    });
  };
  IMAM.packClear = function () {
    return openDB().then(function (db) {
      if (!db) return;
      return new Promise(function (res) { var tx = db.transaction('packs', 'readwrite'); tx.objectStore('packs').clear(); tx.oncomplete = res; tx.onerror = res; });
    });
  };

  var loading = {};
  IMAM.load = function (key, path) {
    if (IMAM.data[key] !== undefined) return Promise.resolve(IMAM.data[key]);
    if (loading[key]) return loading[key];
    loading[key] = new Promise(function (res, rej) {
      (waiters[key] = waiters[key] || []).push({ res: res, rej: rej });
      IMAM.packGet(path).then(function (txt) {
        if (txt) {
          try { (new Function('IMAM', txt))(IMAM); if (IMAM.data[key] !== undefined) return; } catch (e) { console.warn('حزمة محدثة تالفة', path, e); }
        }
        var s = document.createElement('script');
        s.src = path;
        s.onerror = function () {
          delete loading[key];
          (waiters[key] || []).forEach(function (w) { w.rej(new Error('تعذر تحميل ' + path)); });
          delete waiters[key];
        };
        document.head.appendChild(s);
      });
    });
    return loading[key];
  };

  // ---------------- التخزين المحلي (المحفوظات والسجل والإعدادات)
  var KEY = 'imam.store.v1';
  var mem = null;
  function blank() { return { saved: [], history: [], settings: { font: 19, ai: { provider: 'anthropic', key: '', model: 'claude-opus-5-5', endpoint: '' }, updateUrl: 'https://raw.githubusercontent.com/krimouhamza70-dot/Hamza-hirasae/main/updates' } }; }
  IMAM.store = {
    get: function () {
      if (mem) return mem;
      try { mem = JSON.parse(localStorage.getItem(KEY)) || blank(); } catch (e) { mem = blank(); }
      var b = blank();
      mem.saved = mem.saved || []; mem.history = mem.history || [];
      mem.settings = Object.assign(b.settings, mem.settings || {});
      mem.settings.ai = Object.assign(b.settings.ai, mem.settings.ai || {});
      return mem;
    },
    save: function () {
      try { localStorage.setItem(KEY, JSON.stringify(mem)); return true; }
      catch (e) { IMAM.toast('تعذر الحفظ في التخزين المحلي: ' + e.message, 'err'); return false; }
    },
    replace: function (obj) { mem = obj; IMAM.store.get(); return IMAM.store.save(); },
  };
  IMAM.uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };

  // ---------------- أدوات
  IMAM.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  };
  IMAM.ar = function (n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }); };
  IMAM.$ = function (sel, root) { return (root || document).querySelector(sel); };
  IMAM.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  IMAM.h = function (html) { var t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
  IMAM.toast = function (msg, kind) {
    var t = document.createElement('div');
    t.className = 'toast ' + (kind || '');
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.classList.add('show'); }, 10);
    setTimeout(function () { t.classList.remove('show'); setTimeout(function () { t.remove(); }, 400); }, 3200);
  };
  // نسخة أندرويد: جسر التطبيق الأصلي (الحفظ والطباعة وفتح الروابط)
  IMAM.android = window.AlImamAndroid || null;
  IMAM.download = function (name, content, mime) {
    var blob = content instanceof Blob ? content : new Blob([content], { type: mime || 'application/octet-stream' });
    if (IMAM.android) {
      var rd = new FileReader();
      rd.onload = function () { IMAM.android.save(name, mime || blob.type || 'application/octet-stream', String(rd.result).replace(/^data:[^,]*,/, '')); };
      rd.readAsDataURL(blob);
      return;
    }
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  };
  IMAM.copyText = function (text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { IMAM.toast('تم النسخ'); }, fallback);
    }
    fallback();
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); IMAM.toast('تم النسخ'); } catch (e) { IMAM.toast('تعذر النسخ', 'err'); }
      ta.remove();
    }
    return Promise.resolve();
  };
  IMAM.busy = function (on, msg) {
    var b = IMAM.$('#busy');
    if (!b) return;
    b.hidden = !on;
    if (msg) IMAM.$('#busy-msg').textContent = msg;
  };
  IMAM.nextFrame = function () { return new Promise(function (r) { setTimeout(r, 0); }); };

  // ---------------- التقويم الهجري (أم القرى) عبر Intl – يعمل دون إنترنت
  IMAM.hijri = function (d) {
    d = d || new Date();
    try {
      var f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric' });
      var parts = {};
      f.formatToParts(d).forEach(function (p) { parts[p.type] = p.value; });
      var y = parseInt(parts.year, 10), m = parseInt(parts.month, 10), day = parseInt(parts.day, 10);
      var txt = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
      return { y: y, m: m, d: day, text: txt };
    } catch (e) { return null; }
  };
})();
