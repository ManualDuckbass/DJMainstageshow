"""Read-only Mainstage adapter for a local Phase 1 result next to its audio."""
import hashlib,json,sys
from pathlib import Path

def inspect(path):
    digest=hashlib.sha256()
    with open(path,'rb') as f:
        while chunk:=f.read(1024*1024):digest.update(chunk)
    return digest.hexdigest()

def validate(report,digest):
    if report['audio_sha256']!=digest or report['mode'] not in ('A','B') or 'error' in report:
        raise ValueError('identity')
    dur=report['seconds']
    if not 0<dur<86400: raise ValueError('duration')
    runs=report['runs']
    if [r['index'] for r in runs]!=[0,1,2,3]:raise ValueError('incomplete')
    data=runs[-1]['output']
    def times(key):
        a=data[key]
        if not isinstance(a,list) or not 1<=len(a)<=100000: raise ValueError(key)
        if any(type(t) not in (int,float) or not 0<=t<=dur+.1 or (i and t<=a[i-1]) for i,t in enumerate(a)):raise ValueError(key)
        return a
    beats=times('beats')
    down=times('downbeats')
    if len(beats)<8 or len(down)<2: raise ValueError('grid')
    bounds=[]
    for seg in data['segments']:
        t=seg['start']
        if type(t) not in (float,int) or not 0<=t<=dur or bounds and t<=bounds[-1]:raise ValueError('segments')
        bounds.append(t)
    return dict(source=report['mode'],duration=dur,beats=beats,down=down,bounds=bounds)

def message(path):
    digest=inspect(path)
    out={'sha':digest,'status':'classic'}
    side=Path(str(path)+'.analysis.json')
    try:
        if side.is_file():
            with side.open('rb') as file: raw=file.read(16*1024*1024+1)
            if len(raw)>16*1024*1024:raise ValueError('size')
            grid=validate(json.loads(raw.decode('utf-8-sig')),digest)
            grid['revision']=hashlib.sha256(json.dumps(grid,sort_keys=True).encode()).hexdigest()
            if len(json.dumps(grid))>3500000:raise ValueError('size')
            out.update(status='grid',grid=grid)
    except (ValueError,TypeError,KeyError,IndexError,OSError,RecursionError,OverflowError):
        out['status']='invalid'
    return out

if __name__=='__main__':
    if len(sys.argv)>2 and sys.argv[2]=="--ai":
        sys.path.insert(0,str(Path(__file__).parent/"Runtime"))
        import aiworker
        print(json.dumps(aiworker.run(sys.argv[1],inspect(sys.argv[1])),allow_nan=False),end="",flush=True)
        sys.exit()
    print(json.dumps(message(sys.argv[1]),allow_nan=False,separators=(',',':')),end='',flush=True)
