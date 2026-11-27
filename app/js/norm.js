/* تطبيع النص العربي للبحث: حذف التشكيل والتطويل وتوحيد الهمزات والياء والتاء المربوطة */
(function (root) {
  var HARAKAT = /[ؐ-ًؚ-ٰٟۖ-ۭـ‌-‏]/g;
  function norm(s) {
    if (!s) return '';
    return String(s)
      .replace(HARAKAT, '')
      .replace(/[آأإٱٲٳ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/[ءؤئ]/g, '')
      .replace(/[^ء-ي0-9a-zA-Z٠-٩\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  // يحذف «ال» التعريف وحروف العطف الملتصقة للمطابقة المرنة
  function stem(w) {
    w = norm(w);
    if (w.length > 4) w = w.replace(/^(وال|فال|بال|كال|لل)/, '');
    if (w.length > 3) w = w.replace(/^ال/, '');
    return w;
  }
  var api = { norm: norm, stem: stem };
  if (typeof module !== 'undefined') module.exports = api;
  root.ArNorm = api;
})(typeof window !== 'undefined' ? window : globalThis);
