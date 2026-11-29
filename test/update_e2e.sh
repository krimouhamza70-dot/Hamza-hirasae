#!/usr/bin/env bash
# اختبار شامل لقناة التحديث في نسخة مؤقتة من المستودع:
# تعديل وحذف ملفات ← make_update.py ← تطبيق الحزمة على نسخة «مثبتة» كما يفعل المشغّل.
set -euo pipefail
SRC=$(cd "$(dirname "$0")/.." && pwd)
WORK=${1:?مجلد عمل مؤقت}
mkdir -p "$WORK"
git clone -q --no-local "$SRC" "$WORK/repo"
cd "$WORK/repo"
git config user.email t@t && git config user.name t
BASE=$(git rev-parse HEAD)
# «التثبيت» من الإصدار الأساس
mkdir -p "$WORK/installed" && cp -r app "$WORK/installed/app"
# تغييرات الإصدار الجديد: تعديل ملف، إضافة ملف، حذف ملف
echo "// تعديل اختبار" >> app/js/norm.js
echo "ملف جديد" > app/new-file.txt
git rm -q app/icon-64.png
git commit -qam "تغيير اختبار" && git add -A && git commit -qm "إضافة" || true
python3 build/make_update.py --version 1.3.1 --base "$BASE" --notes "اختبار التحديث" > "$WORK/latest.out"
git add -A >/dev/null
python3 - "$WORK" <<'PY'
import hashlib, json, os, sys, zipfile
w = sys.argv[1]; repo = os.path.join(w, 'repo'); inst = os.path.join(w, 'installed', 'app')
L = json.load(open(os.path.join(repo, 'updates', 'latest.json'), encoding='utf-8'))
ok = lambda c, m: print(('  ✔ ' if c else '  ✘ ') + m) or c
r = []
r.append(ok(L['version'] == '1.3.1' and L['min'] == '1.3.0', 'latest.json: الإصدار 1.3.1 والأدنى 1.3.0'))
z = os.path.join(repo, 'updates', L['zip']); data = open(z, 'rb').read()
r.append(ok(hashlib.sha256(data).hexdigest() == L['sha256'] and len(data) == L['size'], 'البصمة والحجم مطابقان'))
names = zipfile.ZipFile(z).namelist()
r.append(ok(set(names) == {'js/norm.js', 'new-file.txt', 'version.json', 'js/version.js', '_remove.txt'}, 'الحزمة تضم الملفات المتغيرة فقط: ' + ', '.join(sorted(names))))
r.append(ok(all(not n.startswith('/') and '..' not in n for n in names), 'لا مسارات خطرة في الحزمة'))
# محاكاة المشغّل: فك الضغط فوق app ثم معالجة _remove.txt
zipfile.ZipFile(z).extractall(inst)
for line in open(os.path.join(inst, '_remove.txt'), encoding='utf-8').read().split():
    p = os.path.join(inst, line)
    if os.path.exists(p): os.remove(p)
os.remove(os.path.join(inst, '_remove.txt'))
r.append(ok(json.load(open(os.path.join(inst, 'version.json')))['version'] == '1.3.1', 'رقم الإصدار المثبت صار 1.3.1'))
r.append(ok(open(os.path.join(inst, 'js', 'norm.js'), encoding='utf-8').read().endswith('// تعديل اختبار\n'), 'الملف المعدل حُدّث'))
r.append(ok(os.path.exists(os.path.join(inst, 'new-file.txt')), 'الملف الجديد أضيف'))
r.append(ok(not os.path.exists(os.path.join(inst, 'icon-64.png')), 'الملف المحذوف أزيل'))
r.append(ok(os.path.exists(os.path.join(inst, 'data', 'quran.js')), 'بقية الملفات (المكتبة) لم تُمس'))
print('النتيجة:', sum(r), 'ناجح،', len(r) - sum(r), 'فاشل')
sys.exit(0 if all(r) else 1)
PY
