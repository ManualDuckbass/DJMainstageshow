"""python3 dryrun.py <Import-Ordner>: runs the build script against a stand-in for the unreal module.
Proves the script's own logic and data access. It does not prove that Unreal accepts the calls."""
import json, math, os, sys, tempfile, shutil, types
from unittest.mock import MagicMock
here = os.path.dirname(os.path.abspath(__file__)); imp = os.path.abspath(sys.argv[1]); proj = tempfile.mkdtemp()
os.symlink(imp, os.path.join(proj, 'Import'))
made, wired, keyed, code = [], [], [0], {}
class U(types.ModuleType):
    def __getattr__(self, n):
        v = MagicMock(name=n); setattr(self, n, v); return v
u = U('unreal')
class V:
    def __init__(s, x=0, y=0, z=0): s.x, s.y, s.z = x, y, z
u.Vector = V
u.Paths.convert_relative_path_to_full = lambda p: proj
for c in ('Texture2D', 'StaticMesh', 'SoundWave'): setattr(u, c, type(c, (), {}))
def thing(cls, name=''):
    o = MagicMock(name=name); o.__class__ = cls; return o
last = {}
class Task:
    def __init__(s): s.p = {}
    def set_editor_property(s, k, v): s.p[k] = v
u.AssetImportTask = Task
def imp_tasks(ts):
    for t in ts:
        f = t.p['filename']; assert os.path.exists(f), f
        m = thing(u.Texture2D if '/Textures/' in f else u.SoundWave if f.endswith('wav') else u.StaticMesh, f)
        if 'calib' in f:
            b = m.get_bounding_box.return_value; b.min, b.max = V(0, 0, 0), V(100, 300, 200)
        last[t.p['destination_path']] = m; made.append(f)
tools = u.AssetToolsHelpers.get_asset_tools.return_value; tools.import_asset_tasks = imp_tasks
u.EditorAssetLibrary.list_assets = lambda d, recursive=True: [d]
u.EditorAssetLibrary.load_asset = lambda p: last.get(p)
u.EditorAssetLibrary.does_asset_exist = lambda p: False
u.MaterialEditingLibrary.recompile_material = lambda m: []
class Node:
    def __init__(s, cls): s.cls, s.p = cls, {}
    def set_editor_property(s, k, v): s.p[k] = v
def expr(m, cls, x, y): n = Node(cls); wired.append(n); return n
u.MaterialEditingLibrary.create_material_expression = expr
def conn(a, o, b, pin):
    if b.p.get('inputs'): assert pin in [i.n for i in b.p['inputs']], pin
    return True
u.MaterialEditingLibrary.connect_material_expressions = conn
class CI:
    def set_editor_property(s, k, v): s.n = v
u.CustomInput = CI
u.FrameNumber = lambda n: (_ for _ in ()).throw(TypeError(n)) if not isinstance(n, int) else n
seq = MagicMock(); tr = seq.get_tick_resolution.return_value; tr.numerator, tr.denominator = 24000, 1
tools.create_asset = lambda n, f, c, fa: seq if n == 'SEQ_Show' else MagicMock(name=n)
class Ch:
    def set_default(s, v): assert isinstance(v, float)
    def add_key(s, n, v, *a): assert isinstance(v, float) and math.isfinite(v) and 0 <= n <= 2400, (n, v); keyed[0] += 1
track = MagicMock(); track.add_section.return_value.get_all_channels.side_effect = lambda: [Ch() for _ in range(10)]
seq.add_possessable.return_value.add_track.return_value = track
sys.modules['unreal'] = u; sys.path.insert(0, os.path.join(here, '..', 'MainstageUE', 'Content', 'Python')); sys.dont_write_bytecode = True
import mainstage_build as b
ok = b.build(); print(open(b.LOG).read())
# lamp axes: the Unreal chain (foot yaw, yoke yaw, head pitch) must point where Mainstage points
show = json.load(open(os.path.join(imp, 'show.json'))); worst = 0
for h in show['heads']:
    for (_, pan), (_, tilt) in zip(h['pan'][::9], h['tilt'][::9]):
        yaw = math.radians(b.base_yaw(h['ang']) + b.head_yaw(pan)); pit = math.radians(b.head_pitch(h['up'], tilt))
        got = (math.cos(pit) * math.cos(yaw), math.cos(pit) * math.sin(yaw), math.sin(pit))
        vz = math.sin(tilt); x, z = vz * math.sin(pan), vz * math.cos(pan); c, s = math.cos(h['ang']), math.sin(h['ang'])
        want = (x * c + z * s, -x * s + z * c, math.cos(tilt) if h['up'] else -math.cos(tilt))
        worst = max(worst, math.dist(got, want))
print('lamp axes, largest error', '%.1e' % worst); assert worst < 1e-6
json.dump([{'code': n.p['code'], 'inputs': [i.n for i in n.p['inputs']], 'name': n.p['description'], 'out': str(n.p['output_type'])} for n in wired if 'code' in n.p], open(sys.argv[2], 'w')) if len(sys.argv) > 2 else None
print('imports', len(made), 'keys', keyed[0]); shutil.rmtree(proj); sys.exit(0 if ok else 1)
