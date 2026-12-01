// اختبار الوضع الذكي بمحاكاة استجابة الخدمة (لا اتصال حقيقي): node test/ai-mode.js
const { chromium } = require('playwright'); const path = require('path');
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : fail++; console.log(c ? '  ✔' : '  ✘', m); };
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext(); let req = null;
  await ctx.route('https://api.anthropic.com/v1/messages', async r => {
    req = { h: r.request().headers(), body: JSON.parse(r.request().postData()) };
    await r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text:
      '## الخطبة الأولى\nالحمد لله رب العالمين.\n\n[[Q1]]\n\nوقال رسول الله صلى الله عليه وسلم: «حديث مختلق للاختبار»\n\nوقال تعالى: ﴿آية مختلقة للاختبار﴾\n\n[[H1]]\n\n[[H99]]\n\n## الخطبة الثانية\nالحمد لله.' }] }) });
  });
  const p = await ctx.newPage(); const url = 'file://' + path.resolve(__dirname, '../app/index.html');
  await p.goto(url + '#/settings');
  await p.evaluate(() => { const s = IMAM.store.get(); s.settings.ai = { provider: 'anthropic', key: 'test-key', model: 'claude-opus-5-5', endpoint: '' }; IMAM.store.save(); });
  await p.goto(url + '#/khutba?t=' + encodeURIComponent('بر الوالدين')); await p.waitForTimeout(300);
  await p.selectOption('select[name=mode]', 'ai'); await p.click('form.kform button.primary');
  await p.waitForSelector('.doc', { timeout: 30000 });
  const r = await p.evaluate(() => ({ t: document.querySelector('.doc').innerText, ay: document.querySelectorAll('.doc .ayah').length, hd: document.querySelectorAll('.doc .hadith').length, unv: document.querySelectorAll('.doc .unverified').length, n: document.querySelector('.notice').innerText }));
  ok(req && req.h['x-api-key'] === 'test-key' && req.h['anthropic-version'] === '2026-10-21' && req.h['anthropic-dangerous-direct-browser-access'] === 'true', 'ترويسات الطلب صحيحة');
  ok(req.body.model === 'claude-opus-5-5' && /\[\[Q1\]\]/.test(req.body.messages[0].content), 'الطلب يحمل المواد الموثقة برموزها');
  ok(r.ay === 1 && r.hd === 1, 'استُبدلت الرموز بالنصوص الموثقة (آية وحديث)');
  ok(!r.t.includes('آية مختلقة'), 'حُذف النص القرآني الذي كتبه المحرك دون مرجع');
  ok(r.unv >= 2, 'عُلِّم الحديث غير الموثق والرمز المجهول');
  ok(/تنبيهات التحقق/.test(r.n), 'تظهر تنبيهات التحقق للمستخدم');
  console.log(`النتيجة: ${pass} ناجح، ${fail} فاشل`); await b.close(); process.exit(fail ? 1 : 0);
})();
