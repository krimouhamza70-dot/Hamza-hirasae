; مثبِّت تطبيق «الإمام» لنظام Windows – يُبنى بـ makensis (NSIS 3, Unicode)
Unicode true
ManifestDPIAware true
SetCompressor /SOLID lzma
SetCompressorDictSize 64

!define APPNAME "الإمام"
!define APPID "AlImam"
!define VERSION "1.5.0"
!ifndef STAGE
  !define STAGE "stage"
!endif

Name "${APPNAME}"
OutFile "..\dist\AlImam-Setup-${VERSION}.exe"
InstallDir "$LOCALAPPDATA\Programs\${APPID}"
InstallDirRegKey HKCU "Software\${APPID}" "InstallDir"
RequestExecutionLevel user
BrandingText "الإمام – العلم الشرعي على منهج الكتاب والسنة"

VIProductVersion "1.5.0.0"
VIAddVersionKey "ProductName" "Al-Imam"
VIAddVersionKey "FileDescription" "Al-Imam Setup"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "ProductVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "Open data sources - see app library page"

!include "MUI2.nsh"
!define MUI_ICON "imam.ico"
!define MUI_UNICON "imam.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "مرحباً بك في تثبيت «الإمام»"
!define MUI_WELCOMEPAGE_TEXT "«الإمام» موسوعة شرعية ومساعد للإمام والخطيب وطالب العلم:$\r$\n$\r$\n• إعداد خطبة الجمعة من عنوانها بنصوص موثقة$\r$\n• نحو 3,900 خطبة لأئمة الحرمين وكبار العلماء$\r$\n• الدروس العلمية بأدلتها$\r$\n• القرآن والتفاسير وكتب الحديث بأحكامها$\r$\n• فتاوى اللجنة الدائمة وابن باز وابن عثيمين والفوزان وعلماء نجد بمصادرها$\r$\n• كتب النووي والذهبي وابن كثير وابن رجب وابن حجر$\r$\n$\r$\nيعمل التطبيق دون إنترنت. اضغط «التالي» للمتابعة."
!define MUI_FINISHPAGE_RUN "$INSTDIR\AlImam.exe"
!define MUI_FINISHPAGE_RUN_TEXT "تشغيل «الإمام» الآن"
!define MUI_FINISHPAGE_SHOWREADME "$INSTDIR\دليل الاستعمال.pdf"
!define MUI_FINISHPAGE_SHOWREADME_TEXT "عرض دليل الاستعمال"
!define MUI_FINISHPAGE_SHOWREADME_NOTCHECKED

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Arabic"

Section "Install"
  SetOutPath "$INSTDIR"
  ; إزالة ملفات إصدار سابق من مجلد التطبيق (المحفوظات في مجلد المستخدم لا تُمس)
  RMDir /r "$INSTDIR\app"
  File "AlImam.exe"
  File "imam.ico"
  File "/oname=دليل الاستعمال.pdf" "${STAGE}\guide.pdf"
  File /r "${STAGE}\app"

  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$DESKTOP\${APPNAME}.lnk" "$INSTDIR\AlImam.exe" "" "$INSTDIR\imam.ico" 0 SW_SHOWNORMAL "" "الإمام – الموسوعة الشرعية"
  CreateDirectory "$SMPROGRAMS\${APPNAME}"
  CreateShortcut "$SMPROGRAMS\${APPNAME}\${APPNAME}.lnk" "$INSTDIR\AlImam.exe" "" "$INSTDIR\imam.ico" 0
  CreateShortcut "$SMPROGRAMS\${APPNAME}\دليل الاستعمال.lnk" "$INSTDIR\دليل الاستعمال.pdf"
  CreateShortcut "$SMPROGRAMS\${APPNAME}\إلغاء تثبيت ${APPNAME}.lnk" "$INSTDIR\Uninstall.exe"

  WriteRegStr HKCU "Software\${APPID}" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPID}" "DisplayName" "${APPNAME} (Al-Imam)"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPID}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPID}" "DisplayIcon" "$INSTDIR\imam.ico"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPID}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPID}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPID}" "Publisher" "Al-Imam"
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPID}" "NoModify" 1
  WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPID}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  Delete "$DESKTOP\${APPNAME}.lnk"
  RMDir /r "$SMPROGRAMS\${APPNAME}"
  RMDir /r "$INSTDIR\app"
  Delete "$INSTDIR\AlImam.exe"
  Delete "$INSTDIR\imam.ico"
  Delete "$INSTDIR\دليل الاستعمال.pdf"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APPID}"
  DeleteRegKey HKCU "Software\${APPID}"
  ; المحفوظات في %LOCALAPPDATA%\AlImam\Profile تبقى ما لم يحذفها المستخدم
SectionEnd
