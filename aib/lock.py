from packaging.tags import compatible_tags,cpython_tags
from packaging.utils import parse_wheel_filename
import hashlib,concurrent.futures as cf,subprocess,json,pathlib
P=pathlib.Path
tags=list(cpython_tags((3,12),platforms=['win_amd64']))+list(compatible_tags((3,12),'cp312',['win_amd64']))
def resolve(line):
 name,version=line.strip().split('==')
 if name in ['madmom-infer','all-in-one-infer','antlr4-python3-runtime']:return
 dst=P('meta/'+name+'.json')
 if not dst.exists():subprocess.run(['curl','-fsSL','--retry','2','--max-time','25','https://pypi.org/pypi/'+name+'/'+version+'/json','-o',str(dst)],check=True)
 data=json.loads(dst.read_text())
 files=[]
 for f in data['urls']:
  if not f['filename'].endswith('.whl') or f['yanked']:continue
  t=parse_wheel_filename(f['filename'])[3]
  if t.intersection(tags):files.append((min(tags.index(x) for x in t if x in tags),f))
 if not files:raise ValueError(name)
 f=min(files,key=lambda x:x[0])[1]
 return dict(name=name,version=version,url=f['url'],sha256=f['digests']['sha256'],size=f['size'])
P('meta').mkdir(exist_ok=True)
with cf.ThreadPoolExecutor(10) as ex:
 items=list(filter(None,ex.map(resolve,[l for l in open('winlock') if '==' in l and l[0].isalpha()])))
P('packages.json').write_text(json.dumps(items,indent=2))
print(len(items),sum(i['size'] for i in items))
