/* اختبار دوال التحديث المحمولة: gcc -I windows test/update_core_test.c -o /tmp/uct && /tmp/uct */
#include <stdio.h>
#include "update_core.h"
static int pass = 0, fail = 0;
#define OK(c, m) do { if (c) { pass++; printf("  ✔ %s\n", m); } else { fail++; printf("  ✘ %s\n", m); } } while (0)
int main(void) {
  const char *js = "{\n  \"version\": \"1.3.1\",\n  \"zip\": \"app-1.3.1.zip\",\n  \"sha256\": \"ABCdef0123\",\n  \"size\": 52345,\n  \"min\": \"1.3.0\",\n  \"notes\": \"إصلاح \\\"البحث\\\"\\nوتحسينات\"\n}";
  char v[64], z[64], n[256], m[32];
  OK(json_str(js, "version", v, sizeof v) && strcmp(v, "1.3.1") == 0, "قراءة الإصدار");
  OK(json_str(js, "zip", z, sizeof z) && strcmp(z, "app-1.3.1.zip") == 0, "قراءة اسم الحزمة");
  OK(json_str(js, "notes", n, sizeof n) && strcmp(n, "إصلاح \"البحث\"\nوتحسينات") == 0, "قراءة الملاحظات العربية مع علامات الاقتباس والأسطر");
  OK(json_str(js, "min", m, sizeof m) && strcmp(m, "1.3.0") == 0, "قراءة أدنى إصدار");
  OK(json_num(js, "size") == 52345, "قراءة الحجم");
  OK(!json_str(js, "missing", v, sizeof v) && json_num(js, "missing") == -1, "مفتاح غير موجود");
  OK(vercmp("1.3.1", "1.3.0") > 0 && vercmp("1.3.0", "1.3.0") == 0 && vercmp("1.2.9", "1.3.0") < 0, "مقارنة الإصدارات");
  OK(vercmp("1.10.0", "1.9.5") > 0 && vercmp("2.0", "1.99.99") > 0 && vercmp("1.3", "1.3.0") == 0, "مقارنة رقمية لا نصية");
  OK(safe_relpath("js/app.js") && safe_relpath("data/books/x/0.js"), "مسارات نسبية مقبولة");
  OK(!safe_relpath("../evil.exe") && !safe_relpath("C:\\Windows\\x") && !safe_relpath("/etc/x") && !safe_relpath("a/../../b") && !safe_relpath(""), "رفض المسارات الخطرة");
  OK(hex_eq("abcdef0123", "ABCdef0123") && !hex_eq("abc", "abd") && !hex_eq("", ""), "مقارنة البصمة");
  printf("النتيجة: %d ناجح، %d فاشل\n", pass, fail);
  return fail != 0;
}
