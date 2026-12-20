#!/usr/bin/env bash
# بناء تطبيق «الإمام» لأندرويد (APK) دون Gradle ولا Android Studio، بأدوات حزم Ubuntu:
#   apt-get install aapt apksigner zipalign dalvik-exchange android-sdk-platform-23
# مفتاح التوقيع خارج المستودع (المستودع عام): ANDROID_KS (افتراضياً ~/.alimam/alimam-release.jks)
# وكلمة سره في ANDROID_KS_PASS أو في الملف ~/.alimam/ks.pass. يُنشأ المفتاح أول مرة إن لم يوجد؛
# احتفظ به: التحديثات اللاحقة لا تُثبَّت فوق التطبيق إلا إذا وُقّعت بالمفتاح نفسه.
set -euo pipefail
cd "$(dirname "$0")"
ROOT=$(cd .. && pwd)
SDK=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}
VER=$(python3 -c "import json;print(json.load(open('$ROOT/app/version.json'))['version'])")
CODE=$(python3 -c "a,b,c='$VER'.split('.');print(int(a)*10000+int(b)*100+int(c))")
KS=${ANDROID_KS:-$HOME/.alimam/alimam-release.jks}
mkdir -p "$(dirname "$KS")"
if [ -z "${ANDROID_KS_PASS:-}" ]; then
  PF="$(dirname "$KS")/ks.pass"
  [ -f "$PF" ] || (head -c 18 /dev/urandom | base64 | tr -d '/+=' > "$PF"; chmod 600 "$PF")
  ANDROID_KS_PASS=$(cat "$PF")
fi
if [ ! -f "$KS" ]; then
  keytool -genkeypair -keystore "$KS" -alias alimam -keyalg RSA -keysize 3072 -validity 18250 \
    -storepass "$ANDROID_KS_PASS" -keypass "$ANDROID_KS_PASS" -dname "CN=Al-Imam, O=Al-Imam" >/dev/null 2>&1
  echo "أُنشئ مفتاح توقيع جديد: $KS"
fi

OUT=build; rm -rf "$OUT"; mkdir -p "$OUT/classes" "$OUT/assets"
# الإصدار في البيان من app/version.json
sed -e "s/android:versionCode=\"[0-9]*\"/android:versionCode=\"$CODE\"/" -e "s/android:versionName=\"[^\"]*\"/android:versionName=\"$VER\"/" AndroidManifest.xml > "$OUT/AndroidManifest.xml"

javac -encoding UTF-8 -source 8 -target 8 -nowarn -bootclasspath "$SDK" -d "$OUT/classes" $(find src -name '*.java') 2>&1 | grep -v "^warning\|bootstrap\|^Picked up\|^[0-9] warning" || true
dalvik-exchange --dex --min-sdk-version=21 --output="$OUT/classes.dex" "$OUT/classes"

# الواجهة والمكتبة كلها في assets/app (رابط رمزي لتجنب نسخ ~560 م.ب)
ln -s "$ROOT/app" "$OUT/assets/app"
aapt package -f -M "$OUT/AndroidManifest.xml" -S res -A "$OUT/assets" -I "$SDK" \
  -0 woff2 -0 png -0 pdf -F "$OUT/unsigned.apk" >/dev/null
(cd "$OUT" && aapt add -f unsigned.apk classes.dex >/dev/null)
zipalign -f -p 4 "$OUT/unsigned.apk" "$OUT/aligned.apk"
mkdir -p "$ROOT/dist"
apksigner sign --ks "$KS" --ks-key-alias alimam --ks-pass "pass:$ANDROID_KS_PASS" --key-pass "pass:$ANDROID_KS_PASS" \
  --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true \
  --out "$ROOT/dist/AlImam-$VER.apk" "$OUT/aligned.apk"
apksigner verify --print-certs "$ROOT/dist/AlImam-$VER.apk" | head -3
ls -la "$ROOT/dist/AlImam-$VER.apk"
