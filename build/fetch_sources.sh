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
echo "تم. شغّل: IMAM_RAW=$RAW IMAM_EXT=$EXT python3 build/build_data.py"
