/*
 * مُشغِّل تطبيق «الإمام» لنظام Windows.
 * يفتح واجهة التطبيق (app\index.html) في نافذة مستقلة عبر Microsoft Edge (WebView المضمن في Windows 10/11)
 * بوضع التطبيق --app دون شريط عناوين، وبملف تعريف خاص بالتطبيق لحفظ المحفوظات محلياً.
 * إن لم يوجد Edge يجرب Google Chrome، ثم المتصفح الافتراضي.
 * بعد فتح النافذة يتحقق من وجود تحديث (انظر updater.c) ويعرضه على المستخدم.
 * البناء: x86_64-w64-mingw32-gcc -municode -mwindows -O2 launcher.c updater.c res.o -o AlImam.exe -lshlwapi -lshell32 -ladvapi32 -lurlmon -lwininet -lbcrypt
 */
#ifndef UNICODE
#define UNICODE
#endif
#ifndef _UNICODE
#define _UNICODE
#endif
#include <windows.h>
#include <shlobj.h>
#include <shlwapi.h>
#include <stdio.h>
#include <wchar.h>

void check_updates(const wchar_t *dir, const wchar_t *userdir);

static int file_exists(const wchar_t *p) {
  DWORD a = GetFileAttributesW(p);
  return a != INVALID_FILE_ATTRIBUTES && !(a & FILE_ATTRIBUTE_DIRECTORY);
}

static int reg_app_path(HKEY root, const wchar_t *exe, wchar_t *out, DWORD cch) {
  wchar_t key[300];
  swprintf(key, 300, L"SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\%ls", exe);
  DWORD sz = cch * sizeof(wchar_t), type = 0;
  if (RegGetValueW(root, key, NULL, RRF_RT_REG_SZ, &type, out, &sz) == ERROR_SUCCESS && file_exists(out)) return 1;
  return 0;
}

static int find_browser(wchar_t *out, DWORD cch) {
  const wchar_t *exes[] = { L"msedge.exe", L"chrome.exe" };
  const wchar_t *rel[][2] = {
    { L"Microsoft\\Edge\\Application\\msedge.exe", L"Google\\Chrome\\Application\\chrome.exe" },
  };
  for (int i = 0; i < 2; i++) {
    if (reg_app_path(HKEY_LOCAL_MACHINE, exes[i], out, cch)) return 1;
    if (reg_app_path(HKEY_CURRENT_USER, exes[i], out, cch)) return 1;
    const wchar_t *envs[] = { L"ProgramFiles(x86)", L"ProgramFiles", L"LOCALAPPDATA" };
    for (int e = 0; e < 3; e++) {
      wchar_t base[MAX_PATH];
      if (!GetEnvironmentVariableW(envs[e], base, MAX_PATH)) continue;
      swprintf(out, cch, L"%ls\\%ls", base, rel[0][i]);
      if (file_exists(out)) return 1;
    }
  }
  return 0;
}

/* تحويل مسار Windows إلى عنوان file:/// مُرمَّز بـ UTF-8 */
static void path_to_url(const wchar_t *path, wchar_t *out, size_t cch) {
  char utf8[4 * MAX_PATH];
  WideCharToMultiByte(CP_UTF8, 0, path, -1, utf8, sizeof(utf8), NULL, NULL);
  size_t o = 0;
  const wchar_t *pre = L"file:///";
  while (*pre && o < cch - 1) out[o++] = *pre++;
  for (unsigned char *c = (unsigned char *)utf8; *c && o < cch - 4; c++) {
    if (*c == '\\') out[o++] = L'/';
    else if ((*c >= 'a' && *c <= 'z') || (*c >= 'A' && *c <= 'Z') || (*c >= '0' && *c <= '9') || strchr("-_.~/:", *c)) out[o++] = (wchar_t)*c;
    else { swprintf(out + o, 4, L"%%%02X", *c); o += 3; }
  }
  out[o] = 0;
}

int WINAPI wWinMain(HINSTANCE hi, HINSTANCE hp, LPWSTR cmd, int show) {
  (void)hi; (void)hp; (void)cmd; (void)show;
  wchar_t dir[MAX_PATH], index[MAX_PATH], url[8192], prof[MAX_PATH], browser[MAX_PATH], line[16384];
  GetModuleFileNameW(NULL, dir, MAX_PATH);
  PathRemoveFileSpecW(dir);
  swprintf(index, MAX_PATH, L"%ls\\app\\index.html", dir);
  if (!file_exists(index)) {
    MessageBoxW(NULL, L"تعذر العثور على ملفات التطبيق (app\\index.html).\nيُرجى إعادة تثبيت «الإمام».", L"الإمام", MB_ICONERROR | MB_RTLREADING | MB_RIGHT);
    return 1;
  }
  path_to_url(index, url, 8192);
  wcscat(url, L"#/home");

  wchar_t local[MAX_PATH];
  if (SHGetFolderPathW(NULL, CSIDL_LOCAL_APPDATA, NULL, 0, local) != S_OK) GetTempPathW(MAX_PATH, local);
  swprintf(prof, MAX_PATH, L"%ls\\AlImam", local);
  CreateDirectoryW(prof, NULL);
  wchar_t userdir[MAX_PATH];
  wcscpy(userdir, prof);
  wcscat(prof, L"\\Profile");
  CreateDirectoryW(prof, NULL);

  if (find_browser(browser, MAX_PATH)) {
    swprintf(line, 16384,
      L"\"%ls\" --app=\"%ls\" --user-data-dir=\"%ls\" --no-first-run --no-default-browser-check --disable-sync "
      L"--disable-features=Translate,msEdgeSidebarV2 --lang=ar --window-size=1320,900",
      browser, url, prof);
    STARTUPINFOW si; PROCESS_INFORMATION pi;
    ZeroMemory(&si, sizeof si); si.cb = sizeof si; ZeroMemory(&pi, sizeof pi);
    if (CreateProcessW(NULL, line, NULL, NULL, FALSE, 0, NULL, dir, &si, &pi)) {
      CloseHandle(pi.hThread); CloseHandle(pi.hProcess);
      check_updates(dir, userdir);
      return 0;
    }
  }
  /* بديل أخير: المتصفح الافتراضي */
  if ((INT_PTR)ShellExecuteW(NULL, L"open", url, NULL, NULL, SW_SHOWNORMAL) > 32) { check_updates(dir, userdir); return 0; }
  MessageBoxW(NULL, L"تعذر تشغيل واجهة التطبيق. يحتاج «الإمام» إلى Microsoft Edge (مثبت افتراضياً في Windows 10 و11) أو Google Chrome.",
              L"الإمام", MB_ICONERROR | MB_RTLREADING | MB_RIGHT);
  return 2;
}
