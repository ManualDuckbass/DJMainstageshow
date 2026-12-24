Target amd64-unicode
Unicode true
!include "MUI2.nsh"
!include "LogicLib.nsh"
SetCompressor /SOLID lzma
RequestExecutionLevel user
ManifestDPIAware true
Name "Mainstage"
OutFile "../../Mainstage-Setup-1.3.1-x64.exe"
InstallDir "$LOCALAPPDATA\Programs\Mainstage"
ShowInstDetails nevershow
ShowUninstDetails nevershow
BrandingText "Mainstage 1.3.1  ·  Windows x64"
VIProductVersion "1.3.1.0"
VIAddVersionKey /LANG=1031 "ProductName" "Mainstage"
VIAddVersionKey /LANG=1031 "FileDescription" "Mainstage für Windows installieren"
VIAddVersionKey /LANG=1031 "FileVersion" "1.3.1"
VIAddVersionKey /LANG=1031 "ProductVersion" "1.3.1"
VIAddVersionKey /LANG=1031 "LegalCopyright" "Mainstage · Lizenzhinweise im Programmordner"
!define MUI_ICON "main.ico"
!define MUI_UNICON "main.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Mainstage installieren"
!define MUI_WELCOMEPAGE_TEXT "Mainstage 1.3.1 basiert auf 1.3.0. Im Drop laufen die Strahlen auf getrennten Bahnen. Tempo und Impulse bleiben gleich. Im Showplan kannst du die ursprüngliche Ausrichtung wieder einschalten.$\r$\n$\r$\nWenn Mainstage bereits installiert ist, wird es aktualisiert. Deine Szenen und Einstellungen bleiben erhalten.$\r$\n$\r$\nDie Installation gilt für dein Windows-Konto. Danach findest du Mainstage im Startmenü.$\r$\n$\r$\nSchließe eine bereits laufende Version vor der Installation."
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_TITLE "Mainstage ist installiert"
!define MUI_FINISHPAGE_TEXT "Öffne einen Track mit Strg + O oder ziehe eine Audiodatei ins Fenster. Mit F11 wechselst du ins Vollbild.$\r$\n$\r$\nDie Show enthält schnelle Lichtwechsel. Strobe kannst du in den Einstellungen ausschalten."
!define MUI_FINISHPAGE_RUN "$INSTDIR\Mainstage.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Mainstage starten"
!define MUI_FINISHPAGE_SHOWREADME
!define MUI_FINISHPAGE_SHOWREADME_TEXT "Desktopverknüpfung erstellen"
!define MUI_FINISHPAGE_SHOWREADME_FUNCTION makeDesktopLink
!insertmacro MUI_PAGE_FINISH
!define MUI_UNCONFIRMPAGE_TEXT_TOP "Mainstage und die Verknüpfungen werden entfernt. Gespeicherte Szenen und Einstellungen bleiben im Benutzerprofil erhalten."
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_UNPAGE_FINISH
!insertmacro MUI_LANGUAGE "German"

Function makeDesktopLink
  SetOutPath "$INSTDIR"
  CreateShortcut "$DESKTOP\Mainstage.lnk" "$INSTDIR\Mainstage.exe" "" "$INSTDIR\Mainstage.exe" 0
FunctionEnd

Section "Mainstage"
 SetShellVarContext current
 SetRegView 64
 SetOutPath "$INSTDIR"
 SetOverwrite on
 File "Mainstage.exe"
 File "wv\build\native\x64\WebView2Loader.dll"
 File "Hinweise.txt"
 WriteUninstaller "$INSTDIR\Deinstallieren.exe"
 CreateShortcut "$SMPROGRAMS\Mainstage.lnk" "$INSTDIR\Mainstage.exe" "" "$INSTDIR\Mainstage.exe" 0
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\MainstageDesktop" "DisplayName" "Mainstage"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\MainstageDesktop" "DisplayVersion" "1.3.1"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\MainstageDesktop" "DisplayIcon" "$INSTDIR\Mainstage.exe,0"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\MainstageDesktop" "InstallLocation" "$INSTDIR"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\MainstageDesktop" "UninstallString" '"$INSTDIR\Deinstallieren.exe"'
 WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\MainstageDesktop" "NoModify" 1
 WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\MainstageDesktop" "NoRepair" 1
 WriteRegDWORD HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\MainstageDesktop" "EstimatedSize" 2150
SectionEnd

Section "Uninstall"
 SetShellVarContext current
 SetRegView 64
 Delete "$INSTDIR\Mainstage.exe"
 Delete "$INSTDIR\WebView2Loader.dll"
 Delete "$INSTDIR\Hinweise.txt"
 Delete "$SMPROGRAMS\Mainstage.lnk"
 Delete "$DESKTOP\Mainstage.lnk"
 Delete "$INSTDIR\Deinstallieren.exe"
 RMDir "$INSTDIR"
 DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\MainstageDesktop"
SectionEnd
