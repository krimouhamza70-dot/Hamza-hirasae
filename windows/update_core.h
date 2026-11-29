/* دوال مساعدة محمولة (تُختبر على Linux أيضاً): قراءة JSON بسيط ومقارنة الإصدارات */
#ifndef UPDATE_CORE_H
#define UPDATE_CORE_H
#include <string.h>
#include <stdlib.h>

/* يستخرج قيمة نصية لمفتاح من JSON مسطح، ويفك \" و\\ و\n. يعيد 1 عند النجاح */
static int json_str(const char *js, const char *key, char *out, size_t n) {
  char pat[128];
  size_t kl = strlen(key);
  if (kl + 3 > sizeof pat) return 0;
  pat[0] = '"'; memcpy(pat + 1, key, kl); pat[kl + 1] = '"'; pat[kl + 2] = 0;
  const char *p = strstr(js, pat);
  if (!p) return 0;
  p += kl + 2;
  while (*p == ' ' || *p == '\t' || *p == '\r' || *p == '\n') p++;
  if (*p != ':') return 0;
  p++;
  while (*p == ' ' || *p == '\t' || *p == '\r' || *p == '\n') p++;
  if (*p != '"') return 0;
  p++;
  size_t o = 0;
  while (*p && *p != '"' && o + 1 < n) {
    if (*p == '\\' && p[1]) {
      p++;
      if (*p == 'n') out[o++] = '\n';
      else if (*p == 't') out[o++] = ' ';
      else out[o++] = *p;
      p++;
    } else out[o++] = *p++;
  }
  out[o] = 0;
  return *p == '"';
}

/* يستخرج قيمة عددية؛ يعيد -1 عند الغياب */
static long long json_num(const char *js, const char *key) {
  char pat[128];
  size_t kl = strlen(key);
  if (kl + 3 > sizeof pat) return -1;
  pat[0] = '"'; memcpy(pat + 1, key, kl); pat[kl + 1] = '"'; pat[kl + 2] = 0;
  const char *p = strstr(js, pat);
  if (!p) return -1;
  p += kl + 2;
  while (*p == ' ' || *p == ':' || *p == '\t') p++;
  if (*p < '0' || *p > '9') return -1;
  return strtoll(p, NULL, 10);
}

/* مقارنة إصدارات من نوع 1.2.10: سالب إن a<b، صفر إن تساويا، موجب إن a>b */
static int vercmp(const char *a, const char *b) {
  while (*a || *b) {
    long x = strtol(a, (char **)&a, 10), y = strtol(b, (char **)&b, 10);
    if (x != y) return x < y ? -1 : 1;
    if (*a == '.') a++;
    if (*b == '.') b++;
    if (!*a && !*b) break;
    if ((*a && (*a < '0' || *a > '9')) || (*b && (*b < '0' || *b > '9'))) break;
  }
  return 0;
}

/* اسم ملف آمن داخل مجلد التطبيق: لا مسار مطلق ولا «..» */
static int safe_relpath(const char *p) {
  if (!*p || *p == '/' || *p == '\\' || strchr(p, ':')) return 0;
  if (strstr(p, "..")) return 0;
  return 1;
}

/* مقارنة نصين سداسيين دون حساسية لحالة الأحرف */
static int hex_eq(const char *a, const char *b) {
  if (strlen(a) != strlen(b) || !*a) return 0;
  for (; *a; a++, b++) {
    char x = *a, y = *b;
    if (x >= 'A' && x <= 'F') x += 32;
    if (y >= 'A' && y <= 'F') y += 32;
    if (x != y) return 0;
  }
  return 1;
}
#endif
