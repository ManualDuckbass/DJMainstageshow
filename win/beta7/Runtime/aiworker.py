from pathlib import Path
import hashlib,json,os,sys,shutil,tempfile,zipfile,urllib.request,contextlib,subprocess,traceback
rt=Path(__file__).resolve().parent
def sha(p):
 with p.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
def fetch(item,p):
 if p.exists() and sha(p)==item['sha256']:return p
 p.parent.mkdir(parents=True,exist_ok=True)
 tmp=p.with_suffix('.partial')
 with urllib.request.urlopen(item['url'],timeout=120) as r,tmp.open('wb') as f:shutil.copyfileobj(r,f,1048576)
 if sha(tmp)!=item['sha256']:raise ValueError('checksum '+item['name'])
 tmp.replace(p)
 return p
def setup(root):
 target=root/'lib2'
 if not target.exists():
  stage=root/'install'
  if stage.exists():shutil.rmtree(stage)
  stage.mkdir()
  wheels=list(rt.glob('*.whl'))
  for i in json.loads((rt/'packages.json').read_text()):
   wheels.append(fetch(i,root/'wheels'/(i['name']+'.whl')))
  for p in wheels:
   with zipfile.ZipFile(p) as z:z.extractall(stage)
  for sub in ('purelib','platlib'):
   for d in stage.glob('*.data/'+sub):shutil.copytree(d,stage,dirs_exist_ok=True)
  stage.rename(target)
  shutil.rmtree(root/'wheels',ignore_errors=True)
 sys.path.insert(0,str(target))
 for i in json.loads((rt/'weights.json').read_text()):fetch(i,root/'models/hub/checkpoints'/i['name'])
def analyze(src,tmp,digest):
 import torch,allin1_infer,soundfile as sf
 torch.set_num_threads(min(6,os.cpu_count() or 2))
 beats=[];down=[];bounds=[]
 with sf.SoundFile(src) as f:
  rate=f.samplerate
  duration=len(f)/rate
  for start in range(0,len(f),180*rate if duration>210 else len(f)):
   lo=max(0,start-15*rate)
   hi=min(len(f),start+195*rate) if duration>210 else len(f)
   f.seek(lo)
   with tempfile.TemporaryDirectory(dir=tmp) as wd:
    w=Path(wd);wav=w/'track.wav'
    sf.write(wav,f.read(hi-lo,dtype='float32'),rate)
    a=allin1_infer.analyze(str(wav),device='cpu',multiprocess=False,demix_dir=w/'demix',spec_dir=w/'spec')
    for dest,events in [(beats,a.beats),(down,a.downbeats),(bounds,[s.start for s in a.segments if s.start>0])]:
     for t in events:
      x=round(float(t)+lo/rate,4)
      if start/rate<=x<(start/rate+180 if duration>210 else duration) and (not dest or x>dest[-1]+.12):dest.append(x)
 if len(beats)<8 or len(down)<2:raise ValueError('grid')
 return dict(source='B',ai=True,duration=duration,beats=beats,down=down,bounds=bounds,revision=hashlib.sha256(('ai2'+digest).encode()).hexdigest())
def run(path,digest):
 root=Path(os.environ['LOCALAPPDATA'])/'Mainstage'/'AI2'
 root.mkdir(parents=True,exist_ok=True)
 cache=root/(digest+'.json')
 try:
  with contextlib.redirect_stdout(sys.stderr):
   if cache.exists():grid=json.loads(cache.read_text())
   else:
    os.environ.update(TORCH_HOME=str(root/'models'),NUMBA_CACHE_DIR=str(root/'numba'),MPLCONFIGDIR=str(root/'plot'))
    setup(root)
    import soundfile as sf
    with tempfile.TemporaryDirectory(dir=root) as tmp:
     try:sf.info(path)
     except RuntimeError:
      import imageio_ffmpeg
      wav=Path(tmp)/'input.wav'
      subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-nostdin','-protocol_whitelist','file','-i',path,'-ac','2','-ar','44100',str(wav)],check=True,creationflags=0x08000000)
      path=str(wav)
     grid=analyze(path,tmp,digest)
    temp=cache.with_suffix('.tmp')
    temp.write_text(json.dumps(grid,allow_nan=False));temp.replace(cache)
  return dict(sha=digest,status='grid',grid=grid)
 except Exception:
  (root/'Fehler.txt').write_text(traceback.format_exc(),encoding='utf8')
  return dict(sha=digest,status='invalid')
