from pathlib import Path
src=Path('../build131/setup.nsi').read_text()
s=src[:src.index('Section "Mainstage"')]
s=s.replace('"Mainstage"','"Mainstage Beta"').replace('Mainstage-Setup-1.3.1','Mainstage-Beta-Setup-2.0.0.13').replace('Programs\\Mainstage"', 'Programs\\Mainstage Beta"').replace('Mainstage.lnk','Mainstage Beta.lnk').replace('Mainstage 1.3.1','Mainstage 2.0 Beta 2').replace('1.3.1.0','2.0.0.5').replace('1.3.1','2.0.0.5').replace('Mainstage installieren','Mainstage Beta installieren').replace('Mainstage ist installiert','Mainstage Beta ist installiert').replace('Mainstage starten','Mainstage Beta starten').replace('Mainstage und die Verknüpfungen','Mainstage Beta und die Beta-Verknüpfungen').replace('Mainstage für Windows installieren','Mainstage Beta für Windows installieren')
s=s.replace('ShowInstDetails nevershow','ShowInstDetails show\nCRCCheck force\nSetDatablockOptimize on')
s=s[:s.index('!define MUI_WELCOMEPAGE_TEXT')]+r'''!define MUI_WELCOMEPAGE_TEXT "Mainstage 2.0 Beta 2 bringt die neue Lichtregie, musikalische Hörmarken und den Blindtest zusammen.$\r$\n$\r$\nDie Beta nutzt ein eigenes Profil. Die bisherige Beta wird aktualisiert. Projekte werden nicht automatisch übernommen.$\r$\n$\r$\nPython ist enthalten. Für die Anzeige wird Microsoft Edge WebView2 benötigt. KI beim ersten Track lädt ca. 850 MB. Für klassische Analyse KI vorher abwählen.$\r$\n$\r$\nSchließe eine laufende Beta vor der Installation."
'''+s[s.index('!insertmacro MUI_PAGE_WELCOME'):]
s=s.replace('Öffne einen Track mit Strg + O','Öffne Mainstage Beta über das Startmenü. Lade einen Track mit Strg + O')
s+=r'''
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\MainstageBeta2"
!macro checkApp
 FindWindow $0 "MainstageBetaWindow"
 StrCmp $0 0 +3
 MessageBox MB_OK|MB_ICONEXCLAMATION "Schließe Mainstage Beta und starte den Vorgang erneut." /SD IDOK
 Abort
!macroend
Function .onInit
 SetShellVarContext current
 StrCpy $INSTDIR "$LOCALAPPDATA\Programs\Mainstage Beta"
 !insertmacro checkApp
FunctionEnd
Function un.onInit
 SetShellVarContext current
 !insertmacro checkApp
FunctionEnd
Section "Mainstage Beta"
 SetShellVarContext current
 SetRegView 64
 !insertmacro checkApp
 SetOutPath "$INSTDIR"
 SetOverwrite on
 File "Mainstage.exe"
 File "WebView2Loader.dll"
 File "worker.py"
 File "Hinweise.txt"
 File "Kurzstart.txt"
 SetOutPath "$INSTDIR\Runtime"
'''
runtime=sorted(p.name for p in Path('Runtime').iterdir() if p.is_file())
files=['Mainstage.exe','WebView2Loader.dll','worker.py','Hinweise.txt','Kurzstart.txt']+['Runtime/'+p for p in runtime]
size=sum((Path(f).stat().st_size+1023)//1024 for f in files)+200
s+=''.join(' File "Runtime\\'+f+'"\n' for f in runtime)
s+=r'''
 SetOutPath "$INSTDIR"
 WriteUninstaller "$INSTDIR\Deinstallieren.exe"
 CreateShortcut "$SMPROGRAMS\Mainstage Beta.lnk" "$INSTDIR\Mainstage.exe" "" "$INSTDIR\Mainstage.exe" 0
 CreateShortcut "$SMPROGRAMS\Mainstage Beta – Kurzanleitung.lnk" "$INSTDIR\Kurzstart.txt"
 WriteRegStr HKCU "${KEY}" "DisplayName" "Mainstage Beta"
 WriteRegStr HKCU "${KEY}" "DisplayVersion" "2.0.0.13"
 WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\Mainstage.exe,0"
 WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
 WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Deinstallieren.exe"'
 WriteRegDWORD HKCU "${KEY}" "NoModify" 1
 WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
 WriteRegDWORD HKCU "${KEY}" "EstimatedSize" KBSIZE
SectionEnd
Section "Uninstall"
 SetShellVarContext current
 SetRegView 64
 !insertmacro checkApp
 Delete "$SMPROGRAMS\Mainstage Beta.lnk"
 Delete "$SMPROGRAMS\Mainstage Beta – Kurzanleitung.lnk"
 Delete "$DESKTOP\Mainstage Beta.lnk"
'''.replace('KBSIZE',str(size))
for f in files:s+=' Delete "$INSTDIR\\'+f.replace('/','\\')+'"\n'
s+=r''' RMDir "$INSTDIR\Runtime"
 Delete "$INSTDIR\Deinstallieren.exe"
 RMDir "$INSTDIR"
 DeleteRegKey HKCU "${KEY}"
SectionEnd
'''
Path('setup.nsi').write_text(s)
Path('files.txt').write_text('\n'.join(files))
