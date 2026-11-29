#!/usr/bin/env bash
# بناء مثبِّت Windows من Linux: يتطلب mingw-w64 وnsis وnode مع playwright.
#   sudo apt-get install -y gcc-mingw-w64-x86-64 nsis
set -euo pipefail
cd "$(dirname "$0")"
ROOT=..
rm -rf stage && mkdir -p stage ../dist
# ١) المشغّل
x86_64-w64-mingw32-windres launcher.rc -O coff -o res.o
x86_64-w64-mingw32-gcc -municode -mwindows -O2 -s -Wall launcher.c updater.c res.o -o AlImam.exe -lshlwapi -lshell32 -ladvapi32 -lurlmon -lwininet -lbcrypt
# ٢) ملفات التطبيق (دون أدوات الاختبار)
cp -r $ROOT/app stage/app
# أدوات الاختبار ليست جزءاً من التطبيق
rm -f stage/app/data/manifest.json
# ٣) دليل الاستعمال PDF
node -e "
const { chromium } = require('playwright');
(async () => { const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('file://' + require('path').resolve('stage/app/guide.html')); await p.waitForTimeout(500);
  await p.pdf({ path: 'stage/guide.pdf', format: 'A4', printBackground: true, margin: { top: '14mm', bottom: '14mm', left: '12mm', right: '12mm' } });
  await b.close(); })();"
# ٤) المثبِّت
makensis -V2 -DSTAGE=stage installer.nsi
ls -la ../dist
