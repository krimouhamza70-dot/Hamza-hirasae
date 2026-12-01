#!/usr/bin/env bash
# تنزيل المصادر المفتوحة التي تُبنى منها مكتبة «الإمام» (مرة واحدة، يحتاج إنترنت)
# ثم: python3 build/build_data.py && node build/resolve_topics.js
set -euo pipefail
RAW=${IMAM_RAW:-$HOME/imam-src/raw}; EXT=${IMAM_EXT:-$HOME/imam-src/ext}
mkdir -p "$RAW/tafsir" "$EXT"
B=https://raw.githubusercontent.com/fawazahmed0
curl -fsSL -o "$RAW/q-simple.json" $B/quran-api/1/editions/ara-quransimple.json
curl -fsSL -o "$RAW/qinfo.json" $B/quran-api/1/info.json
for c in bukhari muslim abudawud tirmidhi nasai ibnmajah malik nawawi qudsi; do
  curl -fsSL -o "$RAW/h-$c.json" $B/hadith-api/1/editions/ara-$c.json
  curl -fsSL -o "$RAW/he-$c.json" $B/hadith-api/1/editions/eng-$c.json   # أحكام المحدثين
done
curl -fsSL -o "$RAW/x-muslim-ind.json" $B/hadith-api/1/editions/ind-muslim.json  # ترقيم عبد الباقي لمسلم
for s in ar-tafsir-as-saadi ar-tafsir-ibn-kathir tafsir-ibn-uthaymeen tafsir-ibn-al-qayyim ar-tafsir-al-mukhtasar; do
  mkdir -p "$RAW/tafsir/$s"
  for i in $(seq 1 114); do curl -fsSL -o "$RAW/tafsir/$s/$i.json" https://raw.githubusercontent.com/spa5k/tafsir_api/main/tafsir/$s/$i.json || true; done
done
cd "$EXT"
for r in rn0x/binbaz_database elmasri-tayeb/hadith-json hernanda-git/majmu_al_fatawa QuranIslam/binothaimeen.net; do
  [ -d "$(basename $r)" ] || git clone --depth 1 https://github.com/$r
done
# نصوص المكتبة الشاملة عبر OpenITI (فتاوى اللجنة الدائمة، ابن باز، ابن عثيمين، الفوزان، ابن عبد الوهاب، ابن القيم، عمدة الأحكام)
OITI=${IMAM_OITI:-$HOME/imam-src/oiti}; mkdir -p "$OITI"; cd "$OITI"
for r in 0600AH 0775AH 1225AH 1425AH 1450AH; do
  [ -d $r ] || git clone -q --depth 1 --filter=blob:none --no-checkout https://github.com/OpenITI/$r
done
(cd 1450AH && git sparse-checkout set --no-cone data/1450LajnaDaima/ data/1450SalihFawzan/ && git checkout -q HEAD)
(cd 1425AH && git sparse-checkout set --no-cone data/1421MuhammadCuthaymin/ data/1420IbnBaz/ data/1420MuhammadNasirDinAlbani/ && git checkout -q HEAD)
(cd 1225AH && git sparse-checkout set --no-cone data/1206IbnCabdWahhab/ && git checkout -q HEAD)
(cd 0775AH && git sparse-checkout set --no-cone data/0751IbnQayyimJawziyya/0751IbnQayyimJawziyya.ZadMacad/ data/0751IbnQayyimJawziyya/0751IbnQayyimJawziyya.DaWaDawa/ data/0751IbnQayyimJawziyya/0751IbnQayyimJawziyya.WabilSayyib/ && git checkout -q HEAD)
(cd 0600AH && git sparse-checkout set --no-cone data/0600CabdGhaniMaqdisi/0600CabdGhaniMaqdisi.CumdatAhkam/ && git checkout -q HEAD)
echo "تم. شغّل: IMAM_RAW=$RAW IMAM_EXT=$EXT python3 build/build_data.py && IMAM_OITI=$OITI python3 build/build_books.py"
