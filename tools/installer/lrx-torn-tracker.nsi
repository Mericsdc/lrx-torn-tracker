; LRX Torn Tracker - Windows Setup (NSIS 3, Unicode). Built by tools/build-release.py on any OS with makensis:
;   makensis -DVERSION=1.6.29 -DSRCDIR=<portable folder> -DOUTFILE=<Setup.exe> -DICON=<icon.ico> -DFILES=<uninstall-files.nsh> lrx-torn-tracker.nsi
; Per-user install (no administrator prompt) into %LOCALAPPDATA%\Programs\LRX Torn Tracker. The app keeps its settings
; in the "data" folder next to TornTracker.exe, which stays writable there, and the in-app updater can replace
; resources\app without elevation. Installing over an existing copy keeps "data"; the uninstaller keeps it unless asked.
Unicode true
ManifestDPIAware true
SetCompressor /SOLID zlib

!include "MUI2.nsh"
!include "LogicLib.nsh"
!include "FileFunc.nsh"

!ifndef VERSION
  !error "VERSION is required"
!endif
!ifndef SRCDIR
  !error "SRCDIR is required"
!endif
!ifndef OUTFILE
  !error "OUTFILE is required"
!endif
!ifndef ICON
  !error "ICON is required"
!endif
!ifndef FILES
  !error "FILES is required"
!endif

!define APP_NAME "LRX Torn Tracker"
!define APP_EXE "TornTracker.exe"
!define APP_ID "LRXTornTracker"
!define PUBLISHER "LRXe8"
!define APP_URL "https://github.com/Mericsdc/lrx-torn-tracker"
!define UNINST_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${APP_ID}"
!define APP_KEY "Software\LRXe8\LRX Torn Tracker"

Name "${APP_NAME}"
OutFile "${OUTFILE}"
InstallDir "$LOCALAPPDATA\Programs\LRX Torn Tracker"
InstallDirRegKey HKCU "${APP_KEY}" "InstallDir"
RequestExecutionLevel user
BrandingText "${APP_NAME} ${VERSION}"
ShowInstDetails nevershow
ShowUninstDetails nevershow

VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=1033 "ProductName" "${APP_NAME}"
VIAddVersionKey /LANG=1033 "FileDescription" "${APP_NAME} Setup"
VIAddVersionKey /LANG=1033 "CompanyName" "${PUBLISHER}"
VIAddVersionKey /LANG=1033 "LegalCopyright" "${PUBLISHER}"
VIAddVersionKey /LANG=1033 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=1033 "ProductVersion" "${VERSION}"

!define MUI_ICON "${ICON}"
!define MUI_UNICON "${ICON}"
!define MUI_ABORTWARNING
!define MUI_COMPONENTSPAGE_NODESC
!define MUI_FINISHPAGE_RUN "$INSTDIR\${APP_EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "$(RunApp)"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_COMPONENTS
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_COMPONENTS
!insertmacro MUI_UNPAGE_INSTFILES

; The first language is the fallback; Windows' display language picks Turkish automatically.
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Turkish"

LangString SecDesktopName ${LANG_ENGLISH} "Desktop shortcut"
LangString SecDesktopName ${LANG_TURKISH} "Masaüstü kısayolu"
LangString RunApp ${LANG_ENGLISH} "Start ${APP_NAME}"
LangString RunApp ${LANG_TURKISH} "${APP_NAME} uygulamasını başlat"
LangString AppRunning ${LANG_ENGLISH} "${APP_NAME} is running. It will be closed to continue."
LangString AppRunning ${LANG_TURKISH} "${APP_NAME} açık. Devam etmek için kapatılacak."
LangString AppStillRunning ${LANG_ENGLISH} "${APP_NAME} could not be closed. Close it and click Retry."
LangString AppStillRunning ${LANG_TURKISH} "${APP_NAME} kapatılamadı. Uygulamayı kapatıp Yeniden Dene'ye tıklayın."
LangString UnSecAppName ${LANG_ENGLISH} "${APP_NAME} (program files)"
LangString UnSecAppName ${LANG_TURKISH} "${APP_NAME} (program dosyaları)"
LangString UnSecDataName ${LANG_ENGLISH} "Also delete my settings, API key and history"
LangString UnSecDataName ${LANG_TURKISH} "Ayarlarımı, API anahtarımı ve geçmişimi de sil"

; Sets $0 to 1 while TornTracker.exe in $INSTDIR is running (a running image cannot be opened for writing).
!macro _IsAppRunning
  StrCpy $0 0
  ${If} ${FileExists} "$INSTDIR\${APP_EXE}"
    ClearErrors
    FileOpen $1 "$INSTDIR\${APP_EXE}" a
    ${If} ${Errors}
      StrCpy $0 1
    ${Else}
      FileClose $1
    ${EndIf}
  ${EndIf}
!macroend

; Closes only the copy installed in $INSTDIR (a portable copy elsewhere is left alone): first a normal window close,
; so the app saves its data, then a forced stop after 10 seconds.
!macro _CloseApp UN
  Function ${UN}CloseApp
    !insertmacro _IsAppRunning
    ${If} $0 == 1
      ${IfNot} ${Silent}
        MessageBox MB_OKCANCEL|MB_ICONINFORMATION "$(AppRunning)" IDOK +2
        Abort
      ${EndIf}
      retry:
      nsExec::Exec `powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -Command "$$d = '$INSTDIR\'; $$p = @(Get-Process -Name 'TornTracker' -ErrorAction SilentlyContinue | Where-Object { $$_.Path -and $$_.Path.StartsWith($$d, [StringComparison]::OrdinalIgnoreCase) }); foreach ($$x in $$p) { [void]$$x.CloseMainWindow() }; foreach ($$x in $$p) { [void]$$x.WaitForExit(10000) }; $$p | Where-Object { -not $$_.HasExited } | Stop-Process -Force -ErrorAction SilentlyContinue"`
      Pop $1
      Sleep 800
      !insertmacro _IsAppRunning
      ${If} $0 == 1
        MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "$(AppStillRunning)" /SD IDCANCEL IDRETRY retry
        Abort
      ${EndIf}
    ${EndIf}
  FunctionEnd
!macroend
!insertmacro _CloseApp ""
!insertmacro _CloseApp "un."

Section "-Main" SecMain
  SectionIn RO
  SetShellVarContext current
  Call CloseApp
  SetOutPath "$INSTDIR"
  ; A previous version's app files are replaced as a whole; "data" (settings, keys, history) is never touched.
  RMDir /r "$INSTDIR\resources"
  RMDir /r "$INSTDIR\locales"
  File /r "${SRCDIR}/*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\${APP_NAME}.lnk" "$INSTDIR\${APP_EXE}" "" "$INSTDIR\${APP_EXE}" 0
  WriteRegStr HKCU "${APP_KEY}" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "${UNINST_KEY}" "DisplayName" "${APP_NAME}"
  WriteRegStr HKCU "${UNINST_KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNINST_KEY}" "Publisher" "${PUBLISHER}"
  WriteRegStr HKCU "${UNINST_KEY}" "URLInfoAbout" "${APP_URL}"
  WriteRegStr HKCU "${UNINST_KEY}" "DisplayIcon" "$INSTDIR\${APP_EXE},0"
  WriteRegStr HKCU "${UNINST_KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${UNINST_KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "${UNINST_KEY}" "QuietUninstallString" '"$INSTDIR\Uninstall.exe" /S'
  WriteRegDWORD HKCU "${UNINST_KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${UNINST_KEY}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  IntFmt $0 "0x%08X" $0
  WriteRegDWORD HKCU "${UNINST_KEY}" "EstimatedSize" "$0"
SectionEnd

Section "$(SecDesktopName)" SecDesktop
  SetShellVarContext current
  CreateShortcut "$DESKTOP\${APP_NAME}.lnk" "$INSTDIR\${APP_EXE}" "" "$INSTDIR\${APP_EXE}" 0
SectionEnd

Section "un.$(UnSecAppName)" UnSecApp
  SectionIn RO
  SetShellVarContext current
  Call un.CloseApp
  Delete "$DESKTOP\${APP_NAME}.lnk"
  Delete "$SMPROGRAMS\${APP_NAME}.lnk"
  RMDir /r "$INSTDIR\resources"
  RMDir /r "$INSTDIR\locales"
  !include "${FILES}"
SectionEnd

; Off by default: reinstalling later finds the same settings and API key.
Section /o "un.$(UnSecDataName)" UnSecData
  SetShellVarContext current
  RMDir /r "$INSTDIR\data"
  Delete "$INSTDIR\*.log"
  RMDir /r "$APPDATA\TornTracker"
  RMDir /r "$APPDATA\torn-tracker"
SectionEnd

Section "-un.Finish"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${UNINST_KEY}"
  DeleteRegKey HKCU "${APP_KEY}"
  DeleteRegKey /ifempty HKCU "Software\LRXe8"
SectionEnd
