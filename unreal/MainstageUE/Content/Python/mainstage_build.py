"""Baut Buehne, Licht, Effekte, Kameras und Musik aus dem Mainstage-Export.

Daten:   <Projekt>/Import (Stage/*.glb, Textures/*, show.json, music.wav)
Achsen:  Mainstage (x rechts, y oben, z zum Publikum, Meter) wird zu
         Unreal  (X = x, Y = z, Z = y, Zentimeter).
Ablauf:  Jeder Schritt laeuft fuer sich. Faellt einer aus, laufen die anderen weiter;
         der Grund steht in <Projekt>/Saved/Mainstage/build.log.
"""
import json
import math
import os
import time
import traceback

import unreal

import mainstage_config as cfg

ROOT = '/Game/Mainstage'
MAP = ROOT + '/Maps/L_Mainstage'
SEQ = ROOT + '/SEQ_Show'
PROJECT = unreal.Paths.convert_relative_path_to_full(unreal.Paths.project_dir())
IMPORT = os.path.join(PROJECT, 'Import')
LOG = os.path.join(PROJECT, 'Saved', 'Mainstage', 'build.log')

EAL = unreal.EditorAssetLibrary
MEL = unreal.MaterialEditingLibrary
MP = unreal.MaterialProperty
OUT = unreal.CustomMaterialOutputType
LINEAR = unreal.MovieSceneKeyInterpolation.LINEAR

show = {}       # show.json
mesh = {}       # Name -> StaticMesh
tex = {}        # Name -> Texture2D
mats = {}       # Name -> Material(-Instanz)
rig = {}        # alles, was der Sequencer bewegt


# ---------------------------------------------------------------- Hilfen
def say(text):
    unreal.log('Mainstage: ' + text)
    os.makedirs(os.path.dirname(LOG), exist_ok=True)
    with open(LOG, 'a', encoding='utf-8') as f:
        f.write(text + '\n')


def soft(obj, name, value):
    """Eigenschaft setzen, die nur dem Aussehen dient. Fehlt sie, geht es weiter."""
    try:
        obj.set_editor_property(name, value)
        return True
    except Exception as err:
        say('  Hinweis: %s.%s nicht gesetzt (%s)' % (type(obj).__name__, name, err))
        return False


def pos(p):
    return unreal.Vector(p[0] * 100.0, p[2] * 100.0, p[1] * 100.0)


def look(a, b):
    """Drehung von a nach b (beides Mainstage-Koordinaten): (pitch, yaw) in Grad."""
    x, y, z = b[0] - a[0], b[2] - a[2], b[1] - a[1]
    return math.degrees(math.atan2(z, math.hypot(x, y))), math.degrees(math.atan2(y, x))


def rot(pitch=0.0, yaw=0.0):
    return unreal.Rotator(roll=0.0, pitch=pitch, yaw=yaw)


def base_yaw(ang):
    return 90.0 - math.degrees(ang)


def head_pitch(up, tilt):
    return 90.0 - math.degrees(tilt) if up else math.degrees(tilt) - 90.0


def head_yaw(pan):
    return -math.degrees(pan)


# ---------------------------------------------------------------- Import
def run_task(file, dest, name):
    t = unreal.AssetImportTask()
    for k, v in (('filename', file), ('destination_path', dest), ('destination_name', name),
                 ('automated', True), ('replace_existing', True), ('save', False)):
        t.set_editor_property(k, v)
    unreal.AssetToolsHelpers.get_asset_tools().import_asset_tasks([t])


def find(folder, cls):
    for path in EAL.list_assets(folder, recursive=True):
        a = EAL.load_asset(path)
        if isinstance(a, cls):
            return a
    return None


def step_textures():
    folder = os.path.join(IMPORT, 'Textures')
    for f in sorted(os.listdir(folder)):
        name = os.path.splitext(f)[0]
        dest = ROOT + '/Textures/' + name
        run_task(os.path.join(folder, f), dest, 'T_' + name)
        t = find(dest, unreal.Texture2D)
        if not t:
            say('  FEHLT Textur ' + f)
            continue
        data = f.endswith('.exr')
        if data:
            t.set_editor_property('compression_settings', unreal.TextureCompressionSettings.TC_HDR)
            soft(t, 'filter', unreal.TextureFilter.TF_NEAREST)
        if data or name.startswith('led'):
            t.set_editor_property('srgb', False)
            t.set_editor_property('mip_gen_settings', unreal.TextureMipGenSettings.TMGS_NO_MIPMAPS)
            soft(t, 'never_stream', True)
        tex[name] = t
    say('  Texturen: %d' % len(tex))


def step_meshes():
    folder = os.path.join(IMPORT, 'Stage')
    files = sorted(os.listdir(folder))
    for f in files:
        name = os.path.splitext(f)[0]
        dest = ROOT + '/Meshes/' + name
        run_task(os.path.join(folder, f), dest, 'SM_' + name)
        m = find(dest, unreal.StaticMesh)
        if not m:
            say('  FEHLT Mesh ' + f)
            continue
        if name.startswith('fx_'):      # vom Material verformte Teile vertragen kein Nanite
            try:
                n = m.get_editor_property('nanite_settings')
                n.set_editor_property('enabled', False)
                m.set_editor_property('nanite_settings', n)
            except Exception as err:
                say('  Hinweis: Nanite bei %s: %s' % (name, err))
        mesh[name] = m
    say('  Meshes: %d von %d' % (len(mesh), len(files)))
    # Eichkoerper 1 x 2 x 3 m: zeigt, ob der Import Achsen und Massstab wie erwartet liefert.
    b = mesh['fx_calib'].get_bounding_box()
    size = (b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z)
    if max(abs(a - e) for a, e in zip(size, (100, 300, 200))) > 1:
        raise RuntimeError('Achsen/Massstab des Imports sind anders als erwartet: %s statt (100, 300, 200)'
                           % (tuple(round(v, 1) for v in size),))


# ---------------------------------------------------------------- Materialien
def asset(name, folder, cls, factory):
    path = folder + '/' + name
    if EAL.does_asset_exist(path):
        EAL.delete_asset(path)
    a = unreal.AssetToolsHelpers.get_asset_tools().create_asset(name, folder, cls, factory)
    if not a:
        raise RuntimeError('konnte %s nicht anlegen' % path)
    return a


class Mat:
    """Kleiner Bauer fuer ein Material."""

    def __init__(self, name, **props):
        self.name = name
        self.m = asset(name, ROOT + '/Materials', unreal.Material, unreal.MaterialFactoryNew())
        for k, v in props.items():
            self.m.set_editor_property(k, v)
        self.y = 0

    def node(self, cls, **props):
        self.y += 140
        e = MEL.create_material_expression(self.m, cls, -900, self.y)
        for k, v in props.items():
            e.set_editor_property(k, v)
        return e

    def scalar(self, name, value):
        return self.node(unreal.MaterialExpressionScalarParameter, parameter_name=name, default_value=float(value))

    def color(self, name):
        return self.node(unreal.MaterialExpressionVectorParameter, parameter_name=name,
                         default_value=unreal.LinearColor(.5, .5, .5, 1))

    def frame(self):
        return self.node(unreal.MaterialExpressionCollectionParameter, collection=mats['mpc'], parameter_name='Frame')

    def texture(self, name):
        if name not in tex:
            raise RuntimeError('Textur %s fehlt' % name)
        e = self.node(unreal.MaterialExpressionTextureObject, texture=tex[name])
        soft(e, 'sampler_type', unreal.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR)
        return e

    def uv(self, index=0):
        return self.node(unreal.MaterialExpressionTextureCoordinate, coordinate_index=index)

    def axis(self):
        """Laengsachse des Teils (lokales X) im Raum."""
        v = self.node(unreal.MaterialExpressionConstant3Vector, constant=unreal.LinearColor(1, 0, 0, 1))
        t = self.node(unreal.MaterialExpressionTransform,
                      transform_source_type=unreal.MaterialVectorCoordTransformSource.TRANSFORMSOURCE_LOCAL,
                      transform_type=unreal.MaterialVectorCoordTransform.TRANSFORM_WORLD)
        self.wire(v, '', t, '')
        return t

    def haze(self, scale, low, high):
        e = self.node(unreal.MaterialExpressionNoise)
        for k, v in (('scale', scale), ('levels', 2), ('output_min', low), ('output_max', high)):
            soft(e, k, v)
        return e

    def wire(self, a, out, b, pin):
        if not MEL.connect_material_expressions(a, out, b, pin):
            raise RuntimeError('%s: Verbindung nach "%s" fehlgeschlagen' % (self.name, pin))

    def code(self, hlsl, kind, **inputs):
        pins = []
        for name in inputs:
            i = unreal.CustomInput()
            i.set_editor_property('input_name', name)
            pins.append(i)
        c = self.node(unreal.MaterialExpressionCustom, code=hlsl.strip(), output_type=kind,
                      description=self.name, inputs=pins)
        for name, e in inputs.items():
            e, out = e if isinstance(e, tuple) else (e, '')
            self.wire(e, out, c, name)
        return c

    def out(self, e, prop, pin=''):
        if not MEL.connect_material_property(e, pin, prop):
            raise RuntimeError('%s: Ausgang fehlgeschlagen' % self.name)

    def done(self):
        err = MEL.recompile_material(self.m)
        if err:
            say('  Material %s: %s' % (self.name, '; '.join(str(x) for x in err)))
        mats[self.name] = self.m
        return self.m


def instance(parent, name, scalars=None, color=None, texture=None):
    i = asset(name, ROOT + '/Materials/Instances', unreal.MaterialInstanceConstant,
              unreal.MaterialInstanceConstantFactoryNew())
    MEL.set_material_instance_parent(i, mats[parent])
    for k, v in (scalars or {}).items():
        MEL.set_material_instance_scalar_parameter_value(i, k, float(v))
    if color:
        MEL.set_material_instance_vector_parameter_value(i, 'Color', unreal.LinearColor(color[0], color[1], color[2], 1))
    if texture:
        MEL.set_material_instance_texture_parameter_value(i, 'Map', texture)
    MEL.update_material_instance(i)
    mats[name] = i
    return i


ROW = 'int f=clamp((int)floor(Frame+.5),0,%d);\n'

BEAM_RADIUS = '''
float4 c=Data.Load(int3((int)Col,f,0));
float r=.169+UV.x*32.*tan(c.a);
'''

NOISE = '''
struct FN{ float h(float3 p){return frac(sin(dot(p,float3(127.1,311.7,74.7)))*43758.5453);}
 float n(float3 p){float3 i=floor(p),q=frac(p);q=q*q*(3.-2.*q);
  return lerp(lerp(lerp(h(i),h(i+float3(1,0,0)),q.x),lerp(h(i+float3(0,1,0)),h(i+float3(1,1,0)),q.x),q.y),
   lerp(lerp(h(i+float3(0,0,1)),h(i+float3(1,0,1)),q.x),lerp(h(i+float3(0,1,1)),h(i+float3(1,1,1)),q.x),q.y),q.z);} } N;
'''


def additive(name, two_sided=False):
    return Mat(name, blend_mode=unreal.BlendMode.BLEND_ADDITIVE,
               shading_model=unreal.MaterialShadingModel.MSM_UNLIT, two_sided=two_sided)


def mat_collection():
    c = asset('MPC_Show', ROOT, unreal.MaterialParameterCollection, unreal.MaterialParameterCollectionFactoryNew())
    p = unreal.CollectionScalarParameter()
    p.set_editor_property('parameter_name', 'Frame')
    p.set_editor_property('default_value', 0.0)
    c.set_editor_property('scalar_parameters', [p])
    mats['mpc'] = c


def mat_solid():
    m = Mat('M_Solid')
    m.out(m.color('Color'), MP.MP_BASE_COLOR)
    m.out(m.scalar('Metal', 0), MP.MP_METALLIC)
    m.out(m.code('return saturate(Rough+Var);', OUT.CMOT_FLOAT1, Rough=m.scalar('Rough', .5), Var=m.haze(.02, -.09, .09)),
          MP.MP_ROUGHNESS)
    m.done()


def sample_map(m):
    uv = m.code('return UV*float2(TileX,TileY);', OUT.CMOT_FLOAT2, UV=m.uv(), TileX=m.scalar('TileX', 1), TileY=m.scalar('TileY', 1))
    t = m.node(unreal.MaterialExpressionTextureSampleParameter2D, parameter_name='Map', texture=tex['map0'])
    m.wire(uv, '', t, 'UVs')
    return t


def mat_textured():
    m = Mat('M_Textured')
    m.out(m.code('return T*C;', OUT.CMOT_FLOAT3, T=(sample_map(m), 'RGB'), C=m.color('Color')), MP.MP_BASE_COLOR)
    m.out(m.scalar('Metal', 0), MP.MP_METALLIC)
    m.out(m.scalar('Rough', .5), MP.MP_ROUGHNESS)
    m.done()


def mat_floor():
    """Gestrichener Hallenboden mit feuchten Stellen, in denen sich das Licht spiegelt."""
    m = Mat('M_Floor')
    t, wet = sample_map(m), m.haze(.0045, 0., 1.)
    m.out(m.code('return T*C*lerp(.35,.8,smoothstep(.38,.62,W));', OUT.CMOT_FLOAT3, T=(t, 'RGB'), C=m.color('Color'), W=wet),
          MP.MP_BASE_COLOR)
    m.out(m.code('return lerp(Wet,Dry,smoothstep(.38,.62,W))+(T.g-.5)*.08;', OUT.CMOT_FLOAT1, T=(t, 'RGB'), W=wet,
                 Wet=m.scalar('Wet', cfg.FLOOR_ROUGH_WET), Dry=m.scalar('Dry', cfg.FLOOR_ROUGH_DRY)), MP.MP_ROUGHNESS)
    m.done()


def mat_glow():
    m = Mat('M_Glow', shading_model=unreal.MaterialShadingModel.MSM_UNLIT)
    m.out(m.code('return C*G;', OUT.CMOT_FLOAT3, C=m.color('Color'), G=m.scalar('Gain', 3)), MP.MP_EMISSIVE_COLOR)
    m.done()
    m = Mat('M_Screen', shading_model=unreal.MaterialShadingModel.MSM_UNLIT)
    m.out(m.code('return T*C*G;', OUT.CMOT_FLOAT3, T=(sample_map(m), 'RGB'), C=m.color('Color'), G=m.scalar('Gain', 1)),
          MP.MP_EMISSIVE_COLOR)
    m.done()
    m = Mat('M_Decal', blend_mode=unreal.BlendMode.BLEND_MASKED)
    t = sample_map(m)
    m.out(m.code('return T*C;', OUT.CMOT_FLOAT3, T=(t, 'RGB'), C=m.color('Color')), MP.MP_BASE_COLOR)
    m.out(t, MP.MP_OPACITY_MASK, 'A')
    m.out(m.scalar('Rough', .5), MP.MP_ROUGHNESS)
    m.done()


def mat_led():
    led = show['led']
    count = led['atlases']
    m = Mat('M_LED')
    pick = '\n'.join('%sif(a==%d) c=A%d.SampleLevel(A%dSampler,uv,0.).rgb;' % ('else ' if k else '', k, k, k) for k in range(count))
    code = '''
int n=clamp((int)floor(Frame*%f+.001),0,%d); int per=%d; int a=n/per; int q=n-a*per;
float2 uv=(float2(q%%%d,q/%d)+UV)/float2(%d,%d); float3 c=0;
%s
c=pow(max(c,0.),2.2)*%f;
// einzelne LED-Punkte, nur aus der Naehe sichtbar
float2 d=frac(UV*float2(2048,452))-.5; float dot0=smoothstep(.5,.2,length(d))*1.9;
c*=lerp(dot0,1.,smoothstep(250.,900.,Depth));
return c*Gain;''' % (led['fps'] / show['fps'], led['frames'] - 1, led['cols'] * led['rows'], led['cols'], led['cols'],
                     led['cols'], led['rows'], pick, led['range'])
    pins = {'A%d' % k: m.texture('led%d' % k) for k in range(count)}
    m.out(m.code(code, OUT.CMOT_FLOAT3, Frame=m.frame(), UV=m.uv(), Depth=m.node(unreal.MaterialExpressionPixelDepth),
                 Gain=m.scalar('Gain', cfg.LED_GAIN), **pins), MP.MP_EMISSIVE_COLOR)
    m.out(m.node(unreal.MaterialExpressionConstant3Vector, constant=unreal.LinearColor(.012, .012, .014, 1)), MP.MP_BASE_COLOR)
    m.out(m.scalar('Rough', .35), MP.MP_ROUGHNESS)
    m.done()


def mat_beam():
    """Sichtbarer Strahl. Das Material oeffnet den Kegel passend zum Zoom und rechnet den weichen Rand."""
    row = ROW % (show['frames'] - 1)
    m = additive('M_Beam')
    frame, uv, data, col, n = m.frame(), m.uv(), m.texture('show'), m.scalar('Col', 1), m.node(unreal.MaterialExpressionVertexNormalWS)
    m.out(m.code(row + BEAM_RADIUS + '''
float3 vp=V-A*dot(V,A); float vl=max(length(vp),.12); float3 nn=normalize(N-A*dot(N,A)+1e-5);
float d=saturate(dot(nn,vp/max(length(vp),1e-3))); float side=1.-d*d;
float shape=exp(-side*3.4)*smoothstep(0.,.3,d);
float fall=pow(.169/r,.85)*exp(-UV.x*1.3)*smoothstep(1.,.75,UV.x);
return c.rgb*shape*fall*Haze*Fade*Gain/vl;''', OUT.CMOT_FLOAT3, Data=data, Frame=frame, UV=uv, Col=col, N=n, A=m.axis(),
                 V=m.node(unreal.MaterialExpressionCameraVectorWS), Haze=m.haze(.006, .45, 1.35),
                 Fade=m.node(unreal.MaterialExpressionDepthFade, fade_distance_default=60.0), Gain=m.scalar('Gain', cfg.BEAM_GAIN)),
          MP.MP_EMISSIVE_COLOR)
    m.out(m.code(row + BEAM_RADIUS + 'return N*(r-.169)*100.;', OUT.CMOT_FLOAT3, Data=data, Frame=frame, UV=uv, Col=col, N=n),
          MP.MP_WORLD_POSITION_OFFSET)
    m.done()


def mat_source():
    """Linsen, Blinder und Strobes: leuchtende Flaeche mit der Farbe aus der Show."""
    m = Mat('M_Source', shading_model=unreal.MaterialShadingModel.MSM_UNLIT, two_sided=True)
    m.out(m.code(ROW % (show['frames'] - 1) + '''
float4 c=Data.Load(int3((int)Col,f,0)); float3 k=lerp(c.rgb,c.rrr,Mono);
return k*Gain*lerp(1.,.45,saturate(length(UV-.5)*2.))+.004;''', OUT.CMOT_FLOAT3, Data=m.texture('show'), Frame=m.frame(), UV=m.uv(),
                 Col=m.scalar('Col', 1), Mono=m.scalar('Mono', 0), Gain=m.scalar('Gain', cfg.LENS_GAIN)), MP.MP_EMISSIVE_COLOR)
    m.done()


def mat_laser():
    row = ROW % (show['frames'] - 1) + 'int x=%d+(int)floor(ID.x+.5)*3;\n' % show['data']['laser']
    m = additive('M_Laser', True)
    frame, data, ids, side = m.frame(), m.texture('show'), m.uv(0), m.uv(1)
    m.out(m.code(row + '''
float3 a=Data.Load(int3(x,f,0)).xzy*100.,b=Data.Load(int3(x+1,f,0)).xzy*100.; float3 c=Data.Load(int3(x+2,f,0)).rgb;
if(dot(c,1)<.002) b=a;
float3 d=normalize(b-a+float3(1e-4,0,0)); float3 u=normalize(cross(d,abs(d.z)>.9?float3(1,0,0):float3(0,0,1))),w=cross(d,u);
float an=S.y*1.0472; float len=length(b-a); float half0=2.6+ID.y*len*.0011;
float3 to=lerp(a,b,ID.y)+(u*cos(an)+w*sin(an))*(S.x*2.-1.)*half0;
float3 rest=float3(ID.y,S.x*.1+S.y,floor(ID.x+.5)*.1)*100.;
return to-rest;''', OUT.CMOT_FLOAT3, Data=data, Frame=frame, ID=ids, S=side), MP.MP_WORLD_POSITION_OFFSET)
    m.out(m.code(row + '''
float3 c=Data.Load(int3(x+2,f,0)).rgb; float s=S.x*2.-1.; float core=exp(-s*s*22.),glow=exp(-s*s*4.)*.10;
return (c*(core+glow)+core*.10*dot(c,.333))*Haze*Gain/(1.+ID.y*.5);''', OUT.CMOT_FLOAT3, Data=data, Frame=frame, ID=ids, S=side,
                 Haze=m.haze(.01, .4, 1.5), Gain=m.scalar('Gain', cfg.LASER_GAIN)), MP.MP_EMISSIVE_COLOR)
    m.done()


def mat_jet():
    """Flamme (Kind 0), CO2 (1) und Funken (2) als bewegtes Rauschen auf einem Kegel."""
    row = ROW % (show['frames'] - 1)
    m = additive('M_Jet')
    frame, data, uv, col, kind = m.frame(), m.texture('show'), m.uv(), m.scalar('Col', 1), m.scalar('Kind', 0)
    n, seed = m.node(unreal.MaterialExpressionVertexNormalWS), m.scalar('Seed', 0)
    shape = '''
float amp=Data.Load(int3((int)Col,f,0)).r; float t=Frame/%f+Seed*3.7; float h=UV.x;
''' % show['fps']
    m.out(m.code(NOISE + row + shape + '''
float w=Kind<.5?.10+.75*pow(h,.6)*(1.-.55*h):Kind<1.5?.08+.55*h+.5*h*h:.05+.5*h;
w*=.82+.36*N.n(float3(UV.y*5.,h*4.-t*5.,Seed)); w*=saturate(amp*1.6)*Size;
return Nrm*(w-.1*Size)*100.;''', OUT.CMOT_FLOAT3, Data=data, Frame=frame, UV=uv, Col=col, Kind=kind, Seed=seed, Nrm=n,
                 Size=m.scalar('Size', 1)), MP.MP_WORLD_POSITION_OFFSET)
    m.out(m.code(NOISE + row + shape + '''
float3 vp=V-A*dot(V,A); float d=saturate(dot(normalize(Nrm),normalize(vp+1e-5)));
float a=UV.y*6.2832; float2 ring=float2(cos(a),sin(a));
float k=Kind<1.5?1.:4.; float z=N.n(float3(ring*1.6*k,h*5.*k-t*(Kind<.5?7.:11.)))*.6+N.n(float3(ring*4.*k,h*13.*k-t*(Kind<.5?12.:19.)))*.4;
float body=smoothstep(.05,.8,d)*smoothstep(amp*1.05+.02,amp*.55,h)*step(.01,amp);
if(Kind<.5){ float T=saturate(body*(z*1.7-.15)*(1.25-h*.8)); return (float3(1.,.16,.015)*smoothstep(.04,.4,T)+float3(1.,.55,.08)*smoothstep(.3,.75,T)+float3(1.,.85,.5)*smoothstep(.6,1.,T)*.8)*Flame; }
if(Kind<1.5) return float3(.82,.9,1.)*body*smoothstep(.25,.85,z)*(1.-h*.75)*Co2;
return float3(1.,.58,.18)*body*pow(z,9.)*6.*(1.-h)*Spark;''', OUT.CMOT_FLOAT3, Data=data, Frame=frame, UV=uv, Col=col, Kind=kind, Seed=seed,
                 Nrm=n, V=m.node(unreal.MaterialExpressionCameraVectorWS), A=m.axis(), Flame=m.scalar('Flame', cfg.FLAME_GAIN),
                 Co2=m.scalar('Co2', cfg.CO2_GAIN), Spark=m.scalar('Spark', cfg.SPARK_GAIN)), MP.MP_EMISSIVE_COLOR)
    m.done()


def mat_confetti():
    if not show['confetti']:
        return
    m = Mat('M_Confetti', two_sided=True)
    ids, side = m.uv(0), m.uv(1)
    m.out(m.code('''
int f=clamp((int)floor(Frame*%f+.001),0,%d); int i=(int)floor(ID.x+.5); float4 p=Data.Load(int3(i,f,0));
float a=p.a,b=i*2.399+a*.37; float3 u=float3(cos(b),sin(b),0),v=float3(-sin(b)*cos(a),cos(b)*cos(a),sin(a));
float3 to=p.xzy*100.+u*ID.y*4.8+v*S.x*2.8; float3 rest=float3(ID.y*.05,S.x*.03,i*.05)*100.;
return to-rest;''' % (show['led']['fps'] / show['fps'], show['confetti']['frames'] - 1), OUT.CMOT_FLOAT3,
                 Data=m.texture('confetti'), Frame=m.frame(), ID=ids, S=side), MP.MP_WORLD_POSITION_OFFSET)
    m.out(m.code('return frac(ID.x*.3333)>.2?float3(.85,.85,.88):float3(.5,.5,.54);', OUT.CMOT_FLOAT3, ID=ids), MP.MP_BASE_COLOR)
    m.out(m.scalar('Rough', .3), MP.MP_ROUGHNESS)
    m.out(m.scalar('Metal', .6), MP.MP_METALLIC)
    m.done()


def step_materials():
    mat_collection()
    bad = []
    for f in (mat_solid, mat_textured, mat_floor, mat_glow, mat_led, mat_beam, mat_source, mat_laser, mat_jet, mat_confetti):
        try:
            f()
        except Exception:
            bad.append(f.__name__)
            say(traceback.format_exc())
    for key, g in show['materials'].items():
        k = g['kind']
        if k == 'led':
            continue
        s = {'Rough': g['rough'], 'Metal': g['metal'], 'TileX': g['repeat'][0], 'TileY': g['repeat'][1]}
        parent = ('M_Floor' if k == 'floor' else 'M_Decal' if g['alpha'] else 'M_Screen' if k == 'glow' and g['tex']
                  else 'M_Glow' if k == 'glow' else 'M_Textured' if g['tex'] else 'M_Solid')
        if parent == 'M_Solid':
            s = {'Rough': g['rough'], 'Metal': g['metal']}
        elif parent == 'M_Glow':
            s = {}
        elif parent in ('M_Floor', 'M_Screen'):
            s = {'TileX': g['repeat'][0], 'TileY': g['repeat'][1]}
        elif parent == 'M_Decal':
            s.pop('Metal')
        instance(parent, 'MI_' + key, s, g['color'], tex.get(g['tex']) if g['tex'] else None)
    if bad:
        raise RuntimeError('Materialien mit Fehler: ' + ', '.join(bad))


# ---------------------------------------------------------------- Level
def actors():
    return unreal.get_editor_subsystem(unreal.EditorActorSubsystem)


def level():
    return unreal.get_editor_subsystem(unreal.LevelEditorSubsystem)


def spawn(cls, label, at=(0, 0, 0), pitch=0.0, yaw=0.0, folder='Mainstage'):
    a = actors().spawn_actor_from_class(cls, pos(at), rot(pitch, yaw))
    a.set_actor_label(label)
    a.set_folder_path(folder)
    return a


def place(name, label, material, at=(0, 0, 0), pitch=0.0, yaw=0.0, movable=False, folder='Mainstage', effect=False):
    a = spawn(unreal.StaticMeshActor, label, at, pitch, yaw, folder)
    c = a.static_mesh_component
    if movable or effect:
        c.set_mobility(unreal.ComponentMobility.MOVABLE)
    c.set_static_mesh(mesh[name])
    if material:
        c.set_material(0, mats[material])
    if effect:
        soft(c, 'cast_shadow', False)
        soft(c, 'affect_distance_field_lighting', False)
        soft(c, 'visible_in_ray_tracing', False)
    return a


def attach(child, parent, at=(0, 0, 0), pitch=0.0, yaw=0.0):
    keep = unreal.AttachmentRule.KEEP_WORLD
    child.attach_to_actor(parent, '', keep, keep, keep, False)
    child.set_actor_relative_location(unreal.Vector(*at), False, False)
    child.set_actor_relative_rotation(rot(pitch, yaw), False, False)


def spot(label, folder, inner, outer, fog, radius=4500.0, size=8.0, at=(0, 0, 0), pitch=0.0, yaw=0.0):
    a = spawn(unreal.SpotLight, label, at, pitch, yaw, folder)
    c = a.get_component_by_class(unreal.SpotLightComponent)
    c.set_mobility(unreal.ComponentMobility.MOVABLE)
    c.set_intensity_units(unreal.LightUnits.CANDELAS)
    c.set_intensity(0.0)
    c.set_attenuation_radius(radius)
    c.set_inner_cone_angle(inner)
    c.set_outer_cone_angle(outer)
    soft(c, 'source_radius', size)
    soft(c, 'volumetric_scattering_intensity', fog)
    soft(c, 'cast_volumetric_shadow', True)
    return a, c


def step_level():
    if EAL.does_asset_exist(MAP):
        level().load_level(MAP)
        old = [a for a in actors().get_all_level_actors() if str(a.get_folder_path()).startswith('Mainstage')]
        if old:
            actors().destroy_actors(old)
    elif not level().new_level(MAP):
        raise RuntimeError('Level konnte nicht angelegt werden')
    n = 0
    for key, g in show['materials'].items():
        if key in mesh:
            a = place(key, key, 'M_LED' if g['kind'] == 'led' else 'MI_' + key, folder='Mainstage/Buehne')
            if key == 'led':
                soft(a.static_mesh_component, 'emissive_light_source', True)
            n += 1
    say('  Buehnenteile: %d' % n)


def step_atmosphere():
    fog = spawn(unreal.ExponentialHeightFog, 'Nebel', folder='Mainstage/Luft')
    c = fog.get_component_by_class(unreal.ExponentialHeightFogComponent)
    for k, v in (('fog_density', cfg.FOG_DENSITY), ('fog_height_falloff', .02), ('enable_volumetric_fog', True),
                 ('volumetric_fog_scattering_distribution', .35), ('volumetric_fog_extinction_scale', cfg.FOG_EXTINCTION),
                 ('volumetric_fog_distance', 7000.0), ('fog_inscattering_luminance', unreal.LinearColor(0, 0, 0, 1))):
        soft(c, k, v)
    v = spawn(unreal.PostProcessVolume, 'Bildlook', folder='Mainstage/Luft')
    v.set_editor_property('unbound', True)
    s = v.get_editor_property('settings')
    for k, x in (('auto_exposure_method', unreal.AutoExposureMethod.AEM_MANUAL), ('auto_exposure_bias', cfg.EXPOSURE),
                 ('auto_exposure_apply_physical_camera_exposure', False), ('bloom_intensity', cfg.BLOOM),
                 ('film_grain_intensity', cfg.GRAIN), ('vignette_intensity', cfg.VIGNETTE), ('motion_blur_amount', cfg.MOTION_BLUR),
                 ('lens_flare_intensity', cfg.LENS_FLARE),
                 ('dynamic_global_illumination_method', unreal.DynamicGlobalIlluminationMethod.LUMEN),
                 ('reflection_method', unreal.ReflectionMethod.LUMEN), ('lumen_reflection_quality', 2.0),
                 ('lumen_final_gather_quality', 1.5)):
        if soft(s, 'override_' + k, True):
            soft(s, k, x)
    if soft(s, 'override_b_mega_lights', True):
        soft(s, 'mega_lights', True)
    v.set_editor_property('settings', s)


def step_heads():
    rig['heads'] = []
    for i, h in enumerate(show['heads']):
        name, up, folder = '%s_%02d' % (h['type'], i), h['up'], 'Mainstage/MovingHeads'
        end = '_up' if up else '_down'
        instance('M_Beam', 'MI_Beam_%02d' % i, {'Col': h['col']})
        instance('M_Source', 'MI_Lens_%02d' % i, {'Col': h['col']})
        base = place('fx_base' + end, name + '_Fuss', 'MI_std_222226_05_015', h['pos'], 0, base_yaw(h['ang']), True, folder)
        yoke = place('fx_yoke' + end, name + '_Buegel', 'MI_std_222226_05_015', h['pos'], 0, 0, True, folder)
        attach(yoke, base, yaw=head_yaw(h['pan'][0][1]))
        head = place('fx_head', name + '_Kopf', 'MI_std_222226_05_015', h['pos'], 0, 0, True, folder)
        lift = h['pivot'] * (100.0 if up else -100.0)
        attach(head, yoke, (0, 0, lift), head_pitch(up, h['tilt'][0][1]))
        lens = place('fx_lens', name + '_Linse', 'MI_Lens_%02d' % i, movable=True, folder=folder, effect=True)
        attach(lens, head, (.3, 0, 0))
        beam = place('fx_beam', name + '_Strahl', 'MI_Beam_%02d' % i, folder=folder, effect=True)
        attach(beam, head, (31, 0, 0))
        soft(beam.static_mesh_component, 'bounds_scale', 8.0)
        light, comp = spot(name + '_Licht', folder, 1.0, 3.0, cfg.HEAD_FOG)
        attach(light, head, (34, 0, 0))
        rig['heads'].append((h, yoke, head, comp, lift))


def step_effects():
    a = place('fx_laser', 'Laser', 'M_Laser', folder='Mainstage/Effekte', effect=True)
    soft(a.static_mesh_component, 'bounds_scale', 12.0)
    if show['confetti'] and 'M_Confetti' in mats:
        a = place('fx_confetti', 'Konfetti', 'M_Confetti', folder='Mainstage/Effekte', movable=True)
        soft(a.static_mesh_component, 'bounds_scale', 4.0)
    for i, j in enumerate(show['jets']):
        kind = {'flame': 0, 'co2': 1, 'spark': 2}[j['kind']]
        size = .32 if j['mini'] else .75 if kind == 2 else 1.0
        instance('M_Jet', 'MI_Jet_%02d' % i, {'Col': j['col'], 'Kind': kind, 'Seed': i * .37, 'Size': size})
        a = place('fx_jet', 'Jet_%s_%02d' % (j['kind'], i), 'MI_Jet_%02d' % i, j['pos'], 90, 0, folder='Mainstage/Effekte', effect=True)
        a.set_actor_scale3d(unreal.Vector(size, size, size))
        soft(a.static_mesh_component, 'bounds_scale', 4.0)
    rig['simple'] = []
    for i, b in enumerate(show['blinders']):
        instance('M_Source', 'MI_Blinder_%d' % i, {'Col': b['col'], 'Gain': 14})
        a = place('fx_lens', 'Blinder_%d_Flaeche' % i, 'MI_Blinder_%d' % i, b['pos'], -8, 90, folder='Mainstage/Blinder', effect=True)
        a.set_actor_scale3d(unreal.Vector(1, 2.1, 2.1))
        _, c = spot('Blinder_%d' % i, 'Mainstage/Blinder', 25, 62, .35, at=b['pos'], pitch=-8, yaw=90, size=18)
        c.set_light_color(unreal.LinearColor(1.0, .66, .36, 1))
        rig['simple'].append((c, b['level'], cfg.BLINDER_CANDELA))
    for i, b in enumerate(show['strobes']):
        q = [b['pos'][k] + b['dir'][k] for k in range(3)]
        pitch, yaw = look(b['pos'], q)
        instance('M_Source', 'MI_Strobe_%d' % i, {'Col': b['col'], 'Mono': 1, 'Gain': 14})
        a = place('fx_lens', 'Strobe_%d_Flaeche' % i, 'MI_Strobe_%d' % i, b['pos'], pitch, yaw, folder='Mainstage/Strobes', effect=True)
        a.set_actor_scale3d(unreal.Vector(1, 2.0, .55))
        _, c = spot('Strobe_%d' % i, 'Mainstage/Strobes', 30, 70, .5, at=b['pos'], pitch=pitch, yaw=yaw, size=20)
        rig['simple'].append((c, b['level'], cfg.STROBE_CANDELA))
    _, c = spot('Feuerschein', 'Mainstage/Effekte', 60, 80, .4, at=(0, 6, -11), pitch=-35, yaw=90, size=80)
    c.set_light_color(unreal.LinearColor(1.0, .38, .1, 1))
    rig['simple'].append((c, show['fire'], cfg.FIRE_CANDELA))
    _, c = spot('Pultlicht', 'Mainstage/Effekte', 10, 17, .02, at=(2.6, 7.5, 6.5), size=6)
    p, y = look((2.6, 7.5, 6.5), (0, 1.5, 0))
    c.get_owner().set_actor_rotation(rot(p, y), False)
    c.set_light_color(unreal.LinearColor(1.0, .82, .64, 1))
    c.set_intensity(cfg.BOOTH_CANDELA)


# ---------------------------------------------------------------- Sequencer
def fr(n):
    return unreal.FrameNumber(int(round(n)))


def new_section(track):
    s = track.add_section()
    s.set_range(0, show['frames'])
    return s


def property_track(binding, cls, name):
    t = binding.add_track(cls)
    t.set_property_name_and_path(name, name)
    return new_section(t)


def keys(channel, curve, fn=lambda v: v):
    for n, v in curve:
        channel.add_key(fr(n), float(fn(v)), 0.0, unreal.MovieSceneTimeUnit.DISPLAY_RATE, LINEAR)


def move_track(binding, at, curves, defaults=(0, 0, 0)):
    """curves: Kanal -> Keys. Kanaele: 0-2 Ort, 3 Roll, 4 Pitch, 5 Yaw, 6-8 Groesse."""
    ch = new_section(binding.add_track(unreal.MovieScene3DTransformTrack)).get_all_channels()
    for k, v in enumerate(list(at) + list(defaults) + [1.0, 1.0, 1.0]):
        ch[k].set_default(float(v))
    for k, (curve, fn) in curves.items():
        keys(ch[k], curve, fn)


def step_sequence():
    if unreal.EditorAssetLibrary.does_asset_exist(SEQ):
        unreal.LevelSequenceEditorBlueprintLibrary.close_level_sequence()
    seq = asset('SEQ_Show', ROOT, unreal.LevelSequence, unreal.LevelSequenceFactoryNew())
    rig['seq'] = seq
    seq.set_display_rate(unreal.FrameRate(show['fps'], 1))
    seq.set_playback_start(0)
    seq.set_playback_end(show['frames'])
    tick = seq.get_tick_resolution()
    per = tick.numerator / tick.denominator / show['fps']

    # Bildnummer fuer alle Materialien
    t = seq.add_track(unreal.MovieSceneMaterialParameterCollectionTrack)
    t.set_editor_property('mpc', mats['mpc'])
    s = new_section(t)
    s.add_scalar_parameter_key('Frame', fr(0), 0.0, LINEAR)
    s.add_scalar_parameter_key('Frame', fr(show['frames'] * per), float(show['frames']), LINEAR)

    # Musik
    run_task(os.path.join(IMPORT, 'music.wav'), ROOT + '/Audio', 'S_Music')
    sound = find(ROOT + '/Audio', unreal.SoundWave)
    if sound:
        s = seq.add_track(unreal.MovieSceneAudioTrack).add_section()
        s.set_sound(sound)
        s.set_range(0, show['frames'])
    else:
        say('  FEHLT Musik')


def step_curves():
    seq = rig['seq']
    cone = math.degrees
    with unreal.ScopedSlowTask(len(rig['heads']), 'Mainstage: Lampen programmieren') as task:
        task.make_dialog(False)
        for h, yoke, head, light, lift in rig['heads']:
            task.enter_progress_frame(1)
            up = h['up']
            move_track(seq.add_possessable(yoke), (0, 0, 0), {5: (h['pan'], head_yaw)})
            move_track(seq.add_possessable(head), (0, 0, lift), {4: (h['tilt'], lambda v, up=up: head_pitch(up, v))})
            b = seq.add_possessable(light)
            keys(property_track(b, unreal.MovieSceneFloatTrack, 'Intensity').get_all_channels()[0], h['level'],
                 lambda v: v * cfg.HEAD_CANDELA)
            keys(property_track(b, unreal.MovieSceneFloatTrack, 'OuterConeAngle').get_all_channels()[0], h['zoom'],
                 lambda v: max(1.5, cone(v) * cfg.HEAD_CONE))
            ch = property_track(b, unreal.MovieSceneColorTrack, 'LightColor').get_all_channels()
            for k in range(3):
                keys(ch[k], h['color'][k])
            ch[3].set_default(1.0)
    for light, curve, gain in rig['simple']:
        b = seq.add_possessable(light)
        keys(property_track(b, unreal.MovieSceneFloatTrack, 'Intensity').get_all_channels()[0], curve, lambda v, g=gain: v * g)


def step_cameras():
    seq = rig['seq']
    cuts = seq.add_track(unreal.MovieSceneCameraCutTrack)
    fps, last = show['fps'], show['frames']
    for i, c in enumerate(show['cameras']):
        a = spawn(unreal.CineCameraActor, 'Kamera_%02d_%s' % (i, c['name']), folder='Mainstage/Kameras')
        cam = a.get_cine_camera_component()
        fb = cam.get_editor_property('filmback')
        fb.set_editor_property('sensor_width', 36.0)
        fb.set_editor_property('sensor_height', 20.25)
        cam.set_editor_property('filmback', fb)
        cam.set_editor_property('current_focal_length', float(c['mm']))
        cam.set_editor_property('current_aperture', cfg.APERTURE)
        mid = c['keys'][len(c['keys']) // 2]
        focus = cam.get_editor_property('focus_settings')
        focus.set_editor_property('focus_method', unreal.CameraFocusMethod.MANUAL)
        focus.set_editor_property('manual_focus_distance', 100.0 * math.dist(mid[:3], mid[3:6]))
        cam.set_editor_property('focus_settings', focus)
        start, end = int(round(c['start'] * fps)), min(last, int(round(c['end'] * fps)))
        curves, before = {k: [] for k in range(6)}, None
        for k, q in enumerate(c['keys']):
            n = min(last, start + k * fps / c['fps'])
            p = pos(q)
            pitch, yaw = look(q[:3], q[3:6])
            if before is not None:
                yaw += 360.0 * round((before - yaw) / 360.0)
            before = yaw
            for ch, v in ((0, p.x), (1, p.y), (2, p.z), (4, pitch), (5, yaw)):
                curves[ch].append((n, v))
        p, (pitch, yaw) = pos(c['keys'][0]), look(c['keys'][0][:3], c['keys'][0][3:6])
        a.set_actor_location_and_rotation(p, rot(pitch, yaw), False, False)
        b = seq.add_possessable(a)
        move_track(b, (p.x, p.y, p.z), {k: (v, float) for k, v in curves.items() if v}, (0, pitch, yaw))
        s = cuts.add_section()
        s.set_range(start, end)
        s.set_camera_binding_id(seq.get_binding_id(b))
    say('  Kameras: %d' % len(show['cameras']))


def step_save():
    EAL.save_directory(ROOT, False, True)
    level().save_current_level()


# ---------------------------------------------------------------- Knoepfe
STEPS = [('Texturen', step_textures), ('Buehnenteile laden', step_meshes), ('Materialien', step_materials),
         ('Level', step_level), ('Nebel und Bildlook', step_atmosphere), ('Moving Heads', step_heads),
         ('Laser, Feuer, Blinder', step_effects), ('Sequenz und Musik', step_sequence), ('Lichtprogramm', step_curves),
         ('Aftermovie-Kameras', step_cameras), ('Speichern', step_save)]


def build():
    os.makedirs(os.path.dirname(LOG), exist_ok=True)
    open(LOG, 'w', encoding='utf-8').close()
    for d in (show, mesh, tex, mats, rig):
        d.clear()
    path = os.path.join(IMPORT, 'show.json')
    if not os.path.exists(path):
        say('FEHLT: ' + path)
        return False
    with open(path, encoding='utf-8') as f:
        show.update(json.load(f))
    failed = []
    with unreal.ScopedSlowTask(len(STEPS), 'Mainstage: Buehne wird gebaut') as task:
        task.make_dialog(False)
        for name, step in STEPS:
            task.enter_progress_frame(1, 'Mainstage: ' + name)
            t = time.time()
            say('== ' + name)
            try:
                step()
                say('   ok, %.1f s' % (time.time() - t))
            except Exception:
                failed.append(name)
                say(traceback.format_exc())
    say('FERTIG' if not failed else 'FERTIG MIT FEHLERN: ' + ', '.join(failed))
    if not failed:
        open_show()
    return not failed


def open_show():
    """Oeffnet den Sequencer und blickt durch die Showkamera. Leertaste spielt ab."""
    seq = EAL.load_asset(SEQ)
    lib = unreal.LevelSequenceEditorBlueprintLibrary
    lib.open_level_sequence(seq)
    lib.set_lock_camera_cut_to_viewport(True)


def render(final=False):
    """Rendert den Film nach <Projekt>/Saved/MovieRenders."""
    w, h, space, times = cfg.FINAL if final else cfg.PREVIEW
    level().save_current_level()
    q = unreal.get_editor_subsystem(unreal.MoviePipelineQueueSubsystem)
    queue = q.get_queue()
    for j in list(queue.get_jobs()):
        if j.get_editor_property('job_name') == 'Mainstage':
            queue.delete_job(j)
    job = queue.allocate_new_job(unreal.MoviePipelineExecutorJob)
    job.set_editor_property('job_name', 'Mainstage')
    job.set_editor_property('sequence', unreal.SoftObjectPath(SEQ + '.SEQ_Show'))
    job.set_editor_property('map', unreal.SoftObjectPath(MAP + '.L_Mainstage'))
    c = job.get_configuration()
    c.find_or_add_setting_by_class(unreal.MoviePipelineDeferredPassBase)
    o = c.find_or_add_setting_by_class(unreal.MoviePipelineOutputSetting)
    o.set_editor_property('output_resolution', unreal.IntPoint(w, h))
    o.set_editor_property('file_name_format', 'Mainstage_%s_{date}_{time}' % ('4K' if final else '1080p'))
    o.set_editor_property('output_directory', unreal.DirectoryPath(os.path.join(PROJECT, 'Saved', 'MovieRenders')))
    aa = c.find_or_add_setting_by_class(unreal.MoviePipelineAntiAliasingSetting)
    aa.set_editor_property('spatial_sample_count', space)
    aa.set_editor_property('temporal_sample_count', times)
    soft(aa, 'engine_warm_up_count', 64)
    soft(aa, 'render_warm_up_count', 64)
    try:
        v = c.find_or_add_setting_by_class(unreal.MoviePipelineMP4EncoderOutput)
        soft(v, 'average_bitrate_in_mbps', cfg.MP4_MBIT)
        soft(v, 'include_audio', True)
    except Exception as err:
        say('MP4 nicht verfuegbar (%s), rendere Einzelbilder' % err)
        c.find_or_add_setting_by_class(unreal.MoviePipelineImageSequenceOutput_PNG)
    q.render_queue_with_executor(unreal.MoviePipelinePIEExecutor)
