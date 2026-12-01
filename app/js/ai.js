/* «الإمام» – الوضع الذكي (اختياري): يتطلب اتصالاً بالإنترنت ومفتاح API يدخله المستخدم.
 * المحرك لا يكتب أي آية أو حديث أو نقل بنفسه؛ يضع رموزاً مثل [[Q1]] و[[H2]] و[[S1]]
 * تشير إلى نصوص موثقة أرسلها التطبيق، ثم يستبدلها التطبيق بالنص الحرفي من قاعدة البيانات.
 * أي نص قرآني يكتبه المحرك خارج الرموز يُحذف، وأي نص منسوب للنبي ﷺ خارجها يُعلَّم بأنه غير موثق. */
(function () {
  'use strict';
  var IMAM = window.IMAM, G = IMAM.gen, esc = IMAM.esc;
  var AI = IMAM.ai = {};

  AI.configured = function () { var s = IMAM.store.get().settings.ai; return !!(s && s.key); };

  AI.call = function (system, user, maxTokens) {
    var s = IMAM.store.get().settings.ai;
    if (!s.key) return Promise.reject(new Error('لم يُضبط مفتاح API في الإعدادات.'));
    if (!navigator.onLine) return Promise.reject(new Error('لا يوجد اتصال بالإنترنت؛ استعمل الوضع المحلي.'));
    if (s.provider === 'openai') {
      var url = (s.endpoint || 'https://api.openai.com/v1').replace(/\/+$/, '') + '/chat/completions';
      return fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + s.key },
        body: JSON.stringify({ model: s.model, messages: [{ role: 'system', content: system }, { role: 'user', content: user }], max_tokens: maxTokens || 12000 }),
      }).then(parseErr).then(function (j) { return j.choices[0].message.content; });
    }
    var model = s.model || 'claude-opus-5-5';
    var body = { model: model, max_tokens: maxTokens || 16000, system: system, messages: [{ role: 'user', content: user }] };
    var headers = {
      'content-type': 'application/json', 'x-api-key': s.key, 'anthropic-version': '2026-10-21',
      'anthropic-dangerous-direct-browser-access': 'true',
    };
    // إعادة المحاولة على نموذج بديل عند الرفض (للنماذج الداعمة)
    if (/^claude-(opus-5-5|fable-5-2|fable-5-1|opus-5|sonnet-5-5)$/.test(model)) { body.fallbacks = 'default'; headers['anthropic-beta'] = 'server-side-fallback-2026-07-01'; }
    if (/^claude-(opus-5-5|haiku-5-5)$/.test(model)) body.output_config = { effort: 'medium' };
    var url2 = (s.endpoint || 'https://api.anthropic.com').replace(/\/+$/, '') + '/v1/messages';
    return fetch(url2, { method: 'POST', headers: headers, body: JSON.stringify(body) }).then(parseErr).then(function (j) {
      if (j.stop_reason === 'refusal') throw new Error('امتنع المحرك عن الإجابة على هذا الطلب.');
      var t = (j.content || []).filter(function (b) { return b.type === 'text'; }).map(function (b) { return b.text; }).join('\n');
      if (!t.trim()) throw new Error('لم يُرجع المحرك نصاً.');
      return t;
    });
  };
  function parseErr(r) {
    return r.json().catch(function () { return {}; }).then(function (j) {
      if (!r.ok) throw new Error('خطأ من خدمة الذكاء الاصطناعي (' + r.status + '): ' + ((j.error && (j.error.message || j.error.type)) || r.statusText));
      return j;
    });
  }

  // ---------------- تجهيز المواد الموثقة
  AI.materials = function (topic) {
    var M = { Q: [], H: [], S: [] };
    topic.points.forEach(function (pt) {
      pt.ayat.forEach(function (a) { M.Q.push(a); });
      pt.hadith.forEach(function (h) { M.H.push(h); });
      pt.quotes.forEach(function (q) { M.S.push(q); });
    });
    (topic.quotes || []).forEach(function (q) { M.S.push(q); });
    return M;
  };
  AI.materialsText = function (M) {
    var out = [];
    M.Q.forEach(function (a, i) { out.push('[[Q' + (i + 1) + ']] آية: ' + a.texts.join(' ') + ' [' + a.sname + ': ' + a.a1 + (a.a2 !== a.a1 ? '-' + a.a2 : '') + ']'); });
    M.H.forEach(function (h, i) { out.push('[[H' + (i + 1) + ']] حديث: ' + h.text.slice(0, 700) + ' — ' + IMAM.db.hadithSourceLine(h.src)); });
    M.S.forEach(function (q, i) { out.push('[[S' + (i + 1) + ']] نقل عن ' + q.scholar + ': ' + q.text.slice(0, 700)); });
    return out.join('\n');
  };

  var RULES = [
    'أنت مساعد لإمام وخطيب مسلم على منهج أهل السنة والجماعة.',
    'قواعد إلزامية:',
    '1) لا تكتب أي آية قرآنية أو حديث نبوي أو قول منسوب لعالم من عندك أبداً. إذا أردت الاستشهاد فضع الرمز المقابل من المواد الموثقة كما هو، مثل [[Q1]] أو [[H2]] أو [[S1]]، في سطر مستقل، وسيستبدله التطبيق بالنص الحرفي ومصدره.',
    '2) لا تستعمل إلا الرموز الواردة في المواد. لا تخترع رموزاً أو مراجع أو أرقام صفحات.',
    '3) اكتب الكلام الرابط بعربية فصيحة سهلة مؤثرة، دون حشو أو تكرار.',
    '4) في المسائل الخلافية لا تجزم، بل اذكر أن في المسألة خلافاً بين أهل العلم إن دلت المواد على ذلك، وانصح بمراجعة أهل العلم في النوازل.',
    '5) لا تقدم كلامك على أنه فتوى لعالم.',
    '6) استعمل العناوين بصيغة سطر يبدأ بـ «## » للعناوين الكبرى و«### » للفرعية، وافصل الفقرات بسطر فارغ.',
  ].join('\n');

  AI.khutbaPrompt = function (title, minutes, M) {
    var sys = RULES + '\nالمهمة: كتابة خطبة جمعة كاملة جاهزة للإلقاء.';
    var user = 'عنوان الخطبة: ' + title + '\nمدة الإلقاء التقريبية: ' + minutes + ' دقيقة (نحو ' + (minutes * 125) + ' كلمة شاملة النصوص).\n' +
      'البنية: ## الخطبة الأولى (افتتاح بحمد الله والثناء عليه والشهادتين والصلاة على النبي ﷺ والوصية بالتقوى، ثم عناصر مترابطة متوازنة بين الترغيب والترهيب، ثم: أقول قولي هذا وأستغفر الله لي ولكم) ثم ## الخطبة الثانية (حمد وصلاة، تذكير موجز وفوائد عملية، الأمر بالصلاة على النبي ﷺ، ثم دعاء عام بعبارات من عندك دون نسبتها إلى نص).\n' +
      'المواد الموثقة المتاحة (استعمل منها ما يناسب):\n' + AI.materialsText(M);
    return { sys: sys, user: user };
  };
  AI.answerPrompt = function (question, M, extra) {
    var sys = RULES + '\nالمهمة: الإجابة عن سؤال الإمام بإجابة منظمة مستندة إلى المواد الموثقة فقط. إن لم تكفِ المواد للإجابة فصرّح بذلك ولا تخمّن.';
    var user = 'السؤال: ' + question + '\nرتب الإجابة بالعناوين الآتية: ## الجواب، ## الأدلة من القرآن، ## الأدلة من السنة، ## أقوال العلماء، ## التنبيه إلى الخلاف.\n' + (extra || '') + '\nالمواد الموثقة:\n' + AI.materialsText(M);
    return { sys: sys, user: user };
  };

  // ---------------- تحويل ناتج المحرك إلى مستند موثق
  AI.render = function (text, M) {
    var warnings = [];
    var used = { Q: {}, H: {}, S: {} };
    // حذف أي نص قرآني كتبه المحرك بين ﴿ ﴾ خارج الرموز
    text = text.replace(/﴿[^﴾]*﴾/g, function () { warnings.push('حُذف نص قرآني كتبه المحرك دون رمز موثق.'); return '⟦حُذف نص قرآني غير مُرفق بمرجع موثق⟧'; });
    var blocks = text.split(/\n\s*\n/);
    var html = [];
    blocks.forEach(function (b) {
      b = b.trim(); if (!b) return;
      b.split('\n').forEach(function (line) {
        line = line.trim(); if (!line) return;
        var m;
        if ((m = /^###\s+(.*)$/.exec(line))) { html.push('<h4 class="cue">' + esc(m[1]) + '</h4>'); return; }
        if ((m = /^##\s+(.*)$/.exec(line))) { html.push('<h3 class="kh-part">' + esc(m[1]) + '</h3>'); return; }
        // استبدال الرموز
        var parts = line.split(/(\[\[[QHS]\d+\]\])/);
        var para = [];
        parts.forEach(function (seg) {
          var t = /^\[\[([QHS])(\d+)\]\]$/.exec(seg);
          if (t) {
            var arr = M[t[1]], item = arr[parseInt(t[2], 10) - 1];
            if (para.join('').trim()) { html.push(paraHTML(para.join(''))); para = []; }
            if (!item) { warnings.push('رمز غير معروف ' + seg + ' – تم تجاهله.'); html.push('<p class="unverified">⟦مرجع غير معروف ' + esc(seg) + '⟧</p>'); return; }
            used[t[1]][t[2]] = 1;
            html.push(t[1] === 'Q' ? G.ayahHTML(item) : t[1] === 'H' ? G.hadithHTML(item) : G.quoteHTML(item));
          } else para.push(seg);
        });
        if (para.join('').trim()) html.push(paraHTML(para.join('')));
      });
    });
    function paraHTML(s) {
      var e = esc(s.trim());
      // تعليم أي كلام منسوب للنبي ﷺ بين علامات تنصيص دون رمز
      e = e.replace(/((?:قال|يقول|وقال)\s+(?:رسول الله|النبي)[^«]{0,40})«([^»]+)»/g, function (all, a, b) { warnings.push('عُلِّم نص منسوب للنبي ﷺ لم يُرفق بمرجع موثق.'); return a + '<span class="unverified" title="غير موثق – لم يُرفق بمرجع">«' + b + '»</span>'; });
      return '<p>' + e + '</p>';
    }
    var uniq = warnings.filter(function (w, i) { return warnings.indexOf(w) === i; });
    return { html: html.join('\n'), warnings: uniq };
  };
})();
