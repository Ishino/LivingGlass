"""Adapt the Blender-built Pterophyllum_scalare GLB for the aquarium page.

The Blender file is the master. This makes a tank copy that follows the page's contract:
  * axes/units: +X forward, +Y up, 1 unit = standard length (SL), origin at the body centre
  * bone names the page drives (spine1-4, peduncle, tail, head, dorsal1/2, anal1/2, pect_L/R, pelv_L1-3/R1-3)
  * clips idle / swim / burst (swim and burst derived from the Blender hover clip by amplifying the body wave)
  * material names body / fin_* / pelvic / eye / cornea, non-metallic (the page has no reflection probe)
  * smaller: tangents dropped (three.js derives them), fin colour maps resized
Usage: python3 adapt_blender_glb.py in.glb out.glb
"""
import io, json, struct, sys, numpy as np
from PIL import Image
import validate_glb as VG

SRC, DST = sys.argv[1], sys.argv[2]
J, BIN = VG.load(SRC)
acc = lambda i: VG.accessor(J, BIN, i)

# ---------------------------------------------------------------- measurements (Blender units: metres, forward +Z)
bodyN = next(n for n in J['nodes'] if n.get('name') == 'Body')
P = acc(J['meshes'][bodyN['mesh']]['primitives'][0]['attributes']['POSITION'])
SL = P[:, 2].max() - P[:, 2].min()
cz, cy = (P[:, 2].max() + P[:, 2].min()) / 2, (P[:, 1].max() + P[:, 1].min()) / 2
print(f'SL {SL * 100:.2f} cm, centre z {cz:.4f} y {cy:.4f}')

# Wrap the rig node: rotate +90° about Y (+Z -> +X), scale to SL units, centre the body.
rig = next(i for i, n in enumerate(J['nodes']) if n.get('name') == 'Angelfish_Rig')
assert not any(k in J['nodes'][rig] for k in ('rotation', 'scale', 'translation', 'matrix'))
s = float(1 / SL); h = float(np.sqrt(.5))
J['nodes'][rig].update(rotation=[0, h, 0, h], scale=[s, s, s], translation=[float(-cz * s), float(-cy * s), 0.0])
J['nodes'][rig]['name'] = 'angelfish'

# ---------------------------------------------------------------- bone names the page drives
RENAME = {'spine_01': 'spine1', 'spine_02': 'spine2', 'spine_03': 'spine3', 'spine_04': 'spine4', 'caudal_01': 'tail',
          'dorsal_03_a': 'dorsal1', 'dorsal_05_a': 'dorsal2', 'anal_03_a': 'anal1', 'anal_05_a': 'anal2',
          'pectoral.L': 'pect_L', 'pectoral.R': 'pect_R'}
for side in 'LR':
    RENAME.update({f'pelvic_02.{side}': f'pelv_{side}1', f'pelvic_04.{side}': f'pelv_{side}2', f'pelvic_06.{side}': f'pelv_{side}3'})
for n in J['nodes']:
    if n.get('name') in RENAME: n['name'] = RENAME[n['name']]
names = [n.get('name') for n in J['nodes']]
for need in ['head', 'spine1', 'spine2', 'spine3', 'spine4', 'peduncle', 'tail']: assert need in names, need

# ---------------------------------------------------------------- materials
MAT = {'Angelfish_Body': 'body', 'Angelfish_Fin_Dorsal': 'fin_dorsal', 'Angelfish_Fin_Anal': 'fin_anal', 'Angelfish_Fin_Caudal': 'fin_caudal',
       'Angelfish_Fin_Pectoral': 'fin_pectoral', 'Angelfish_Fin_Pelvic': 'pelvic', 'Angelfish_Eye': 'eye', 'Angelfish_Cornea': 'cornea'}
for m in J['materials']:
    m['name'] = MAT.get(m['name'], m['name'])
    m.setdefault('pbrMetallicRoughness', {})['metallicFactor'] = 0.0
    if m['name'].startswith('fin') or m['name'] == 'pelvic': m['doubleSided'] = True

# ---------------------------------------------------------------- rebuild the binary with edits
out_bin = bytearray(); views = []; accs = []
def add_view(data, target=None):
    while len(out_bin) % 4: out_bin.append(0)
    v = {'buffer': 0, 'byteOffset': len(out_bin), 'byteLength': len(data)}
    if target: v['target'] = target
    out_bin.extend(data); views.append(v); return len(views) - 1
CT = {np.dtype('float32'): 5126, np.dtype('uint16'): 5123, np.dtype('uint32'): 5125, np.dtype('uint8'): 5121}
TY = {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4', 16: 'MAT4'}
def add_acc(arr, target=None, normalized=False, minmax=False):
    arr = np.ascontiguousarray(arr); comp = 1 if arr.ndim == 1 else arr.shape[1]
    a = {'bufferView': add_view(arr.tobytes(), target), 'componentType': CT[arr.dtype], 'count': len(arr), 'type': TY[comp]}
    if normalized: a['normalized'] = True
    if minmax: a['min'] = np.atleast_1d(arr.min(0)).astype(float).tolist(); a['max'] = np.atleast_1d(arr.max(0)).astype(float).tolist()
    accs.append(a); return len(accs) - 1
def copy_acc(i, target=None):
    old = J['accessors'][i]; a = acc(i)
    if old.get('normalized'):            # keep normalised integer data as stored
        raw = a; return add_acc(raw, target, True)
    return add_acc(a, target, minmax=('min' in old))

done = {}
for m in J['meshes']:
    for pr in m['primitives']:
        key = json.dumps(pr['attributes'], sort_keys=True) + str(pr.get('indices'))
        if key in done: pr.update(json.loads(done[key])); continue
        A = {}
        for k, i in pr['attributes'].items():
            if k == 'TANGENT': continue
            A[k] = copy_acc(i, 34962)
        pr['attributes'] = A
        pr['indices'] = copy_acc(pr['indices'], 34963)
        done[key] = json.dumps({'attributes': A, 'indices': pr['indices']})
for sk in J['skins']: sk['inverseBindMatrices'] = copy_acc(sk['inverseBindMatrices'])

# animations: idle = the Blender hover (quaternions normalised, loop closed); swim/burst amplify the body wave
src = J['animations'][0]
chans = []
for ch in src['channels']:
    smp = src['samplers'][ch['sampler']]
    chans.append((ch['target']['node'], ch['target']['path'], acc(smp['input']).astype(np.float32), acc(smp['output']).astype(np.float32)))
def rest(node, path):
    n = J['nodes'][node]; return np.array(n.get(path, [0, 0, 0, 1] if path == 'rotation' else [0, 0, 0] if path == 'translation' else [1, 1, 1]), np.float32)
def qmul(a, b):
    x1, y1, z1, w1 = np.moveaxis(a, -1, 0); x2, y2, z2, w2 = np.moveaxis(b, -1, 0)
    return np.stack([w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2, w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2, w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2, w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2], -1)
def qpow(q, k):        # scale a rotation's angle by k
    q = q * np.sign(q[..., 3:4] + 1e-12); w = np.clip(q[..., 3], -1, 1); ang = 2 * np.arccos(w)
    ax = q[..., :3] / np.maximum(np.linalg.norm(q[..., :3], axis=-1, keepdims=True), 1e-9)
    return np.concatenate([ax * np.sin(ang * k / 2)[..., None], np.cos(ang * k / 2)[..., None]], -1)
def closeloop(v, n=12):   # blend the last frames into the first so the cycle wraps cleanly
    n = min(n, len(v) - 1)
    if n < 2: return v
    v = v.copy(); w = np.linspace(0, 1, n)[:, None]; v[-n:] = v[-n:] * (1 - w) + v[0] * w; return v
BODY = {'spine1', 'spine2', 'spine3', 'spine4', 'peduncle', 'tail', 'caudal_02', 'caudal_03'}
def make_clip(name, k_body, k_fin, tscale):
    samplers, channels = [], []
    for node, path, t, v in chans:
        nm = J['nodes'][node]['name']
        if path == 'rotation':
            v = v / np.linalg.norm(v, axis=1, keepdims=True)
            k = k_body if nm in BODY else k_fin
            if k != 1:
                r = rest(node, path); rinv = r * np.array([-1, -1, -1, 1], np.float32)
                v = qmul(r[None], qpow(qmul(rinv[None], v), k))
            v = closeloop(v); v /= np.linalg.norm(v, axis=1, keepdims=True)
        elif path == 'translation':
            if nm == 'root': v = rest(node, path)[None] + (v - rest(node, path)[None]) * (1 if name == 'idle' else .3)
            v = closeloop(v)
        else:
            continue
        samplers.append({'input': add_acc((t * tscale).astype(np.float32), minmax=True), 'output': add_acc(v.astype(np.float32)), 'interpolation': 'LINEAR'})
        channels.append({'sampler': len(samplers) - 1, 'target': {'node': node, 'path': path}})
    return {'name': name, 'samplers': samplers, 'channels': channels}
J['animations'] = [make_clip('idle', 1, 1, 1), make_clip('swim', 2.4, 1.25, 1), make_clip('burst', 3.6, 1.5, .5)]

# images: body maps as they are; fin colour maps (RGBA PNG) resized to 768 and palette-quantised
for im in J['images']:
    v = J['bufferViews'][im['bufferView']]; data = bytes(BIN[v['byteOffset']:v['byteOffset'] + v['byteLength']])
    if im['mimeType'] == 'image/png' and im['name'].endswith('basecolor') and not im['name'].startswith('pelvic'):
        img = Image.open(io.BytesIO(data)).convert('RGBA').resize((768, 768), Image.LANCZOS)
        img = img.quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG)   # palette PNG, visually identical
        b = io.BytesIO(); img.save(b, 'PNG', optimize=True); data = b.getvalue()
    im['bufferView'] = add_view(data)

J['accessors'] = accs; J['bufferViews'] = views
while len(out_bin) % 4: out_bin.append(0)
J['buffers'] = [{'byteLength': len(out_bin)}]
J['asset']['generator'] = J['asset'].get('generator', '') + ' + aquarium adapter'
js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
with open(DST, 'wb') as f:
    f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(out_bin)))
    f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
    f.write(struct.pack('<II', len(out_bin), 0x004E4942)); f.write(out_bin)
print(f'{DST}: {(28 + len(js) + len(out_bin)) / 1048576:.2f} MB')
