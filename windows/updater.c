/*
 * التحديث التلقائي لتطبيق «الإمام» دون إعادة تنزيل المثبّت.
 * بعد فتح نافذة التطبيق يقرأ المشغّل ملف updates/latest.json من مستودع المشروع:
 *   {"version":"1.3.1","zip":"app-1.3.1.zip","sha256":"…","size":12345,"min":"1.3.0","notes":"…"}
 * إن وُجد إصدار أحدث يسأل المستخدم، ثم ينزّل حزمة الملفات المتغيرة فقط، ويتحقق من SHA-256،
 * ويفك ضغطها فوق مجلد app (المثبت في مجلد المستخدم فلا يحتاج صلاحيات المسؤول).
 * لا شيء يُنزَّل أو يُثبَّت دون موافقة المستخدم، وعند انقطاع الإنترنت لا يحدث شيء.
 */
#ifndef UNICODE
#define UNICODE
#endif
#ifndef _UNICODE
#define _UNICODE
#endif
#include <windows.h>
#include <urlmon.h>
#include <wininet.h>
#include <bcrypt.h>
#include <stdio.h>
#include <wchar.h>
#include "update_core.h"

#define UPDATE_BASE L"https://raw.githubusercontent.com/krimouhamza70-dot/Hamza-hirasae/main/updates/"
#define BOX(t, f) MessageBoxW(NULL, t, L"الإمام – التحديث", (f) | MB_RTLREADING | MB_RIGHT | MB_TOPMOST)

static char *read_all(const wchar_t *path, DWORD *len) {
  HANDLE h = CreateFileW(path, GENERIC_READ, FILE_SHARE_READ, NULL, OPEN_EXISTING, 0, NULL);
  if (h == INVALID_HANDLE_VALUE) return NULL;
  DWORD sz = GetFileSize(h, NULL), rd = 0;
  if (sz == INVALID_FILE_SIZE || sz > 512u * 1024u * 1024u) { CloseHandle(h); return NULL; }
  char *buf = (char *)malloc(sz + 1);
  if (!buf) { CloseHandle(h); return NULL; }
  if (!ReadFile(h, buf, sz, &rd, NULL)) rd = 0;
  CloseHandle(h);
  buf[rd] = 0;
  if (len) *len = rd;
  return buf;
}

static int write_all(const wchar_t *path, const char *data) __attribute__((unused));
static int write_all(const wchar_t *path, const char *data) {
  HANDLE h = CreateFileW(path, GENERIC_WRITE, 0, NULL, CREATE_ALWAYS, 0, NULL);
  if (h == INVALID_HANDLE_VALUE) return 0;
  DWORD w = 0; BOOL ok = WriteFile(h, data, (DWORD)strlen(data), &w, NULL);
  CloseHandle(h);
  return ok;
}

static void to_wide(const char *s, wchar_t *out, int n) {
  if (!MultiByteToWideChar(CP_UTF8, 0, s, -1, out, n)) out[0] = 0;
}

static int download(const wchar_t *url, const wchar_t *dest) {
  DeleteUrlCacheEntryW(url);
  DeleteFileW(dest);
  return URLDownloadToFileW(NULL, url, dest, 0, NULL) == S_OK;
}

/* بصمة SHA-256 لملف عبر واجهة Windows CNG */
static int sha256_file(const wchar_t *path, char *hex) {
  DWORD len = 0;
  char *data = read_all(path, &len);
  if (!data) return 0;
  BCRYPT_ALG_HANDLE alg = NULL; BCRYPT_HASH_HANDLE hh = NULL; UCHAR dig[32]; int ok = 0;
  if (BCryptOpenAlgorithmProvider(&alg, BCRYPT_SHA256_ALGORITHM, NULL, 0) == 0 &&
      BCryptCreateHash(alg, &hh, NULL, 0, NULL, 0, 0) == 0 &&
      BCryptHashData(hh, (PUCHAR)data, len, 0) == 0 &&
      BCryptFinishHash(hh, dig, 32, 0) == 0) {
    for (int i = 0; i < 32; i++) sprintf(hex + i * 2, "%02x", dig[i]);
    hex[64] = 0; ok = 1;
  }
  if (hh) BCryptDestroyHash(hh);
  if (alg) BCryptCloseAlgorithmProvider(alg, 0);
  free(data);
  return ok;
}

static int run_wait(wchar_t *cmd) {
  STARTUPINFOW si; PROCESS_INFORMATION pi; DWORD code = 1;
  ZeroMemory(&si, sizeof si); si.cb = sizeof si; si.dwFlags = STARTF_USESHOWWINDOW; si.wShowWindow = SW_HIDE;
  if (!CreateProcessW(NULL, cmd, NULL, NULL, FALSE, CREATE_NO_WINDOW, NULL, NULL, &si, &pi)) return 0;
  WaitForSingleObject(pi.hProcess, 10 * 60 * 1000);
  GetExitCodeProcess(pi.hProcess, &code);
  CloseHandle(pi.hThread); CloseHandle(pi.hProcess);
  return code == 0;
}

/* فك الضغط بأداة tar المضمنة في Windows 10/11، وإلا PowerShell */
static int extract_zip(const wchar_t *zip, const wchar_t *dest) {
  wchar_t sys[MAX_PATH], tar[MAX_PATH], cmd[4096];
  GetSystemDirectoryW(sys, MAX_PATH);
  swprintf(tar, MAX_PATH, L"%ls\\tar.exe", sys);
  if (GetFileAttributesW(tar) != INVALID_FILE_ATTRIBUTES) {
    swprintf(cmd, 4096, L"\"%ls\" -xf \"%ls\" -C \"%ls\"", tar, zip, dest);
    if (run_wait(cmd)) return 1;
  }
  swprintf(cmd, 4096, L"powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -Command \"Expand-Archive -LiteralPath '%ls' -DestinationPath '%ls' -Force\"", zip, dest);
  return run_wait(cmd);
}

/* حذف الملفات التي أزالها التحديث (قائمة _remove.txt داخل الحزمة) */
static void apply_removals(const wchar_t *appdir) {
  wchar_t list[MAX_PATH];
  swprintf(list, MAX_PATH, L"%ls\\_remove.txt", appdir);
  char *txt = read_all(list, NULL);
  if (!txt) return;
  char *line = strtok(txt, "\r\n");
  while (line) {
    if (safe_relpath(line)) {
      wchar_t rel[MAX_PATH], full[MAX_PATH * 2];
      to_wide(line, rel, MAX_PATH);
      for (wchar_t *c = rel; *c; c++) if (*c == L'/') *c = L'\\';
      swprintf(full, MAX_PATH * 2, L"%ls\\%ls", appdir, rel);
      DeleteFileW(full);
    }
    line = strtok(NULL, "\r\n");
  }
  free(txt);
  DeleteFileW(list);
}

static int local_version(const wchar_t *appdir, char *ver, size_t n) {
  wchar_t p[MAX_PATH];
  swprintf(p, MAX_PATH, L"%ls\\version.json", appdir);
  char *js = read_all(p, NULL);
  int ok = js && json_str(js, "version", ver, n);
  free(js);
  return ok;
}

void check_updates(const wchar_t *dir, const wchar_t *userdir) {
  wchar_t appdir[MAX_PATH], tmp[MAX_PATH], latest[MAX_PATH], url[1024], skipf[MAX_PATH];
  char cur[32] = "0", ver[32], zip[260], sha[80], min[32] = "0", notes[2048] = "", hex[80];
  swprintf(appdir, MAX_PATH, L"%ls\\app", dir);
  local_version(appdir, cur, sizeof cur);
  GetTempPathW(MAX_PATH, tmp);
  swprintf(latest, MAX_PATH, L"%lsalimam-latest.json", tmp);
  swprintf(url, 1024, L"%lslatest.json?t=%llu", UPDATE_BASE, (unsigned long long)GetTickCount64());
  if (!download(url, latest)) return;                 /* دون إنترنت: لا شيء */
  char *js = read_all(latest, NULL);
  DeleteFileW(latest);
  if (!js) return;
  int ok = json_str(js, "version", ver, sizeof ver) && json_str(js, "zip", zip, sizeof zip) && json_str(js, "sha256", sha, sizeof sha);
  json_str(js, "min", min, sizeof min);
  json_str(js, "notes", notes, sizeof notes);
  long long size = json_num(js, "size");
  free(js);
  if (!ok || !zip[0] || vercmp(ver, cur) <= 0) return;  /* لا تحديث */
  if (!safe_relpath(zip)) return;

  (void)userdir; (void)skipf;

  wchar_t wver[32], wcur[32], wnotes[2048], msg[4096];
  to_wide(ver, wver, 32); to_wide(cur, wcur, 32); to_wide(notes, wnotes, 2048);
  if (vercmp(cur, min) < 0) {
    swprintf(msg, 4096, L"يتوفر الإصدار %ls من «الإمام».\nإصدارك الحالي (%ls) أقدم من أن يُحدَّث تلقائياً؛ يُرجى تنزيل المثبّت الكامل من صفحة المشروع.", wver, wcur);
    BOX(msg, MB_ICONINFORMATION);
    return;
  }
  swprintf(msg, 4096, L"يتوفر تحديث لتطبيق «الإمام»: الإصدار %ls (إصدارك الحالي %ls).\nحجم التنزيل: نحو %.1f ميغابايت.\n\n%ls\n\nهل تريد تنزيله وتثبيته الآن؟\n(إن اخترت «لا» فسيُعرض عليك مرة أخرى عند فتح التطبيق)",
           wver, wcur, size > 0 ? size / 1048576.0 : 0.0, wnotes);
  if (BOX(msg, MB_YESNO | MB_ICONQUESTION) != IDYES) return;

  wchar_t wzip[260], zipurl[1024], zippath[MAX_PATH];
  to_wide(zip, wzip, 260);
  swprintf(zipurl, 1024, L"%ls%ls", UPDATE_BASE, wzip);
  swprintf(zippath, MAX_PATH, L"%lsalimam-update.zip", tmp);
  if (!download(zipurl, zippath)) { BOX(L"تعذر تنزيل التحديث. تحقق من الاتصال بالإنترنت، وسيُعرض عليك مرة أخرى عند فتح التطبيق.", MB_ICONWARNING); return; }
  if (!sha256_file(zippath, hex) || !hex_eq(hex, sha)) {
    DeleteFileW(zippath);
    BOX(L"لم يطابق الملف المنزَّل بصمته (SHA-256)، فلم يُثبَّت حفاظاً على سلامة التطبيق.", MB_ICONERROR);
    return;
  }
  int ex = extract_zip(zippath, appdir);
  DeleteFileW(zippath);
  if (!ex) { BOX(L"تعذر فك حزمة التحديث. لم تتغير ملفات التطبيق؛ يمكنك تثبيت الإصدار الجديد بالمثبّت الكامل.", MB_ICONERROR); return; }
  apply_removals(appdir);
  char now[32] = "";
  local_version(appdir, now, sizeof now);
  if (vercmp(now, ver) == 0) {
    swprintf(msg, 4096, L"تم تحديث «الإمام» إلى الإصدار %ls.\nأغلق نافذة التطبيق وافتحها من جديد من الأيقونة لتعمل التحديثات.", wver);
    BOX(msg, MB_ICONINFORMATION);
  } else {
    BOX(L"اكتمل فك الحزمة لكن رقم الإصدار لم يتغير كما ينبغي؛ إن ظهرت مشكلة فثبّت الإصدار الجديد بالمثبّت الكامل.", MB_ICONWARNING);
  }
}
