import pefile
from pathlib import Path
import zlib,struct
def compat(p):
 o=p.OPTIONAL_HEADER
 sub=(o.MajorSubsystemVersion,o.MinorSubsystemVersion)
 if sub<(6,3):return True
 lc=getattr(p,'DIRECTORY_ENTRY_LOAD_CONFIG',None)
 if not lc:return False
 rva=lc.struct.SecurityCookie-o.ImageBase
 s=p.get_section_by_rva(rva)
 return bool(s and s.IMAGE_SCN_MEM_WRITE and rva%8==0 and p.get_qword_at_rva(rva))
setup=Path('../../Mainstage-Beta-Setup-2.0.0.16-x64.exe').read_bytes()
print("Setup CRC",hex(zlib.crc32(setup[512:-4])),hex(struct.unpack('<I',setup[-4:])[0]))
assert zlib.crc32(setup[512:-4])==struct.unpack('<I',setup[-4:])[0]
app=pefile.PE('Inspect6/Mainstage.exe')
lib=pefile.PE('Inspect6/WebView2Loader.dll')
for f in [app,lib,pefile.PE(data=setup)]:
 print(f.FileInfo[0][0].StringTable[0].entries[b'FileVersion'],f.OPTIONAL_HEADER.CheckSum,compat(f))
 assert compat(f) and not f.get_warnings()
 assert f.FILE_HEADER.Machine==0x8664
assert app.verify_checksum() and lib.verify_checksum()
assert app.OPTIONAL_HEADER.DllCharacteristics&0x160==0x160
exp=set(t.name for t in lib.DIRECTORY_ENTRY_EXPORT.symbols)
for i in app.DIRECTORY_ENTRY_IMPORT:
 if i.dll==b'WebView2Loader.dll':assert all(fn.name in exp for fn in i.imports)
 else:
  assert i.dll.lower().decode() in 'crypt32.dll advapi32.dll comdlg32.dll dwmapi.dll gdi32.dll kernel32.dll msvcrt.dll ole32.dll shell32.dll shlwapi.dll user32.dll'.split()
res=[r for r in app.DIRECTORY_ENTRY_RESOURCE.entries if r.id==10][0].directory.entries[0]
assert res.id==201
blob=res.directory.entries[0].data.struct
assert app.get_data(blob.OffsetToData,blob.Size)==Path('app.html').read_bytes()
assert b'id="lyricMode"' in app.get_data(blob.OffsetToData,blob.Size)
print('New build passes. Embedded show matches the techno version.')
for label in [b'id="stSave"',b'id="genreBar"',b'function songIdentity',b'function setDirector']:
 assert label in app.get_data(blob.OffsetToData,blob.Size)
for label in [b'id="bassTest"',b'id="bassStudio"',b'function mapDropLights',b'function rollHead',b'function technoLights']:
 assert label in app.get_data(blob.OffsetToData,blob.Size)

for tag in [b'function mapBridges',b'function transitionAt',b'function connectScene',b'function connectLevel',b'id="rollKey"']:
 assert tag in app.get_data(blob.OffsetToData,blob.Size)
print("Embedded transition and analyzer OK")

for tag in [b'function analyseSet',b'function arrangeSet',b'function shapeLevel',b'function motor',b'id="rigPanel"',b'3840x2160x30',b'3840x2160x60',b'id="clipRange"']:
 assert tag in app.get_data(blob.OffsetToData,blob.Size)
print("Embedded set and UHD controls OK")

code=app.get_data(blob.OffsetToData,blob.Size)
for tag in [b'function dropGeometry',b'function dropRay',b'function dropAxes',b'id="focusPanel"',b'id="focusStudio"']: assert tag in code
assert b'function orderedCue' not in code
print("1.3.0 geometry patch OK")
files=Path('files.txt').read_text().splitlines()
for name in files:
 assert Path(name).read_bytes()==Path('Inspect6',name).read_bytes(),name
 if name.endswith(('.dll','.pyd','.exe')):
  assert pefile.PE(name,fast_load=True).FILE_HEADER.Machine==0x8664,name
for tag in [b'setupBlind()',b'musicalContext(a)',b'function buildDirection',b'function liPlan',b'function liPose',b'function directMotor',b'function dressStage',b'function entryRide',b'function buCalm',b'function entryTint',b'function liRunBeat',b'function buSchedule',b'function pultLive',b'id="pultBar"',b'id="leadBox"',b'function tryVideo',b'fastStart: false',b'id="takeCode"',b'ms-beta2-analysis',b'Analysebericht nutzen',b'function applyGrid']:assert tag in code
script=Path('setup.nsi').read_text()
for name in files:assert 'Delete "$INSTDIR\\'+name.replace('/','\\')+'"' in script
assert 'RMDir /r' not in script and 'MainstageDesktop' not in script and 'Mainstage.lnk' not in script
assert 'Mainstage Beta' in script and 'Beta2' in Path('main.cpp').read_text()
assert b'Mainstage Beta' in Path('main.rc').read_bytes()
print(len(files),'payload files verified')
