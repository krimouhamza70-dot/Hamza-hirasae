#!/usr/bin/env python3
"""
إعداد حزمة تحديث لتطبيق «الإمام» تُنزَّل وتُثبَّت تلقائياً دون المثبّت الكامل.

الاستعمال (بعد إيداع التغييرات في git):
    python3 build/make_update.py --version 1.3.1 --base <commit-الإصدار-الأساس> --notes "ما الجديد"

- تضم الحزمة كل ملف تغيّر داخل app/ منذ commit الأساس (حزمة تراكمية)،
  فيستطيع أي مستخدم على الإصدار الأساس أو أحدث منه التحديث مباشرة.
- الملفات المحذوفة تُسجَّل في _remove.txt فيحذفها المشغّل.
- يكتب updates/app-<version>.zip وupdates/latest.json (مع بصمة SHA-256 والحجم).
- بعد دمج الفرع في main يصل التحديث إلى المستخدمين عند فتح التطبيق.
- إذا تغيّر المشغّل نفسه (windows/*.c) فيلزم إصدار مثبّت كامل، لأن المشغّل لا يحدّث نفسه.
"""
import argparse, hashlib, json, os, subprocess, sys, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EXCLUDE = {'app/data/manifest.json'}  # ملف بناء لا يُشحن مع التطبيق

def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT, text=True)

def set_version(v):
    with open(os.path.join(ROOT, 'app', 'version.json'), 'w', encoding='utf-8') as f:
        json.dump({'version': v}, f)
    with open(os.path.join(ROOT, 'app', 'js', 'version.js'), 'w', encoding='utf-8') as f:
        f.write('window.IMAM_VERSION = %s;\n' % json.dumps(v))

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--version', required=True)
    ap.add_argument('--base', required=True, help='commit الإصدار الذي يملكه المستخدمون (مثل commit المثبّت)')
    ap.add_argument('--notes', default='تحسينات وإصلاحات.')
    ap.add_argument('--set-only', action='store_true', help='تحديث رقم الإصدار فقط دون إنشاء حزمة')
    a = ap.parse_args()
    set_version(a.version)
    if a.set_only:
        print('version set to', a.version); return
    base_ver = json.loads(git('show', f'{a.base}:app/version.json'))['version']
    changed = [p for p in git('diff', '--name-only', '--diff-filter=ACMRT', a.base, 'HEAD', '--', 'app/').split() if p not in EXCLUDE]
    removed = [p for p in git('diff', '--name-only', '--diff-filter=D', a.base, 'HEAD', '--', 'app/').split()]
    dirty = git('status', '--porcelain', '--', 'app/').strip()
    for p in ('app/version.json', 'app/js/version.js'):
        if p not in changed:
            changed.append(p)
    if dirty and set(l[3:] for l in dirty.splitlines()) - {'app/version.json', 'app/js/version.js'}:
        print('تنبيه: توجد تغييرات غير مودعة في app/؛ ستُضمَّن الملفات كما هي على القرص:\n' + dirty)
    os.makedirs(os.path.join(ROOT, 'updates'), exist_ok=True)
    zname = f'app-{a.version}.zip'
    zpath = os.path.join(ROOT, 'updates', zname)
    with zipfile.ZipFile(zpath, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for p in sorted(set(changed)):
            z.write(os.path.join(ROOT, p), p[len('app/'):])
        if removed:
            z.writestr('_remove.txt', '\n'.join(p[len('app/'):] for p in removed) + '\n')
    data = open(zpath, 'rb').read()
    latest = {'version': a.version, 'zip': zname, 'sha256': hashlib.sha256(data).hexdigest(),
              'size': len(data), 'min': base_ver, 'notes': a.notes, 'files': len(set(changed)), 'removed': len(removed)}
    with open(os.path.join(ROOT, 'updates', 'latest.json'), 'w', encoding='utf-8') as f:
        json.dump(latest, f, ensure_ascii=False, indent=2)
    # حذف حزم الإصدارات الأقدم (الحزمة التراكمية الأخيرة تكفي)
    for f in os.listdir(os.path.join(ROOT, 'updates')):
        if f.startswith('app-') and f.endswith('.zip') and f != zname:
            os.remove(os.path.join(ROOT, 'updates', f))
    print(json.dumps(latest, ensure_ascii=False, indent=2))

if __name__ == '__main__':
    main()
