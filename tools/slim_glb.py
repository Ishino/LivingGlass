"""Shrink a skinned GLB for embedding in the aquarium page, without visible change.
  * skin weights -> normalised uint8 (core glTF), renormalised so each vertex still sums to 1
  * animation tracks that never move from the rest pose are dropped; others keep every key
  * optional (--qnormals): normals -> normalised int8 (KHR_mesh_quantization, supported by three.js since r112)
  * optional (--maxtex N): textures larger than N on a side are halved (JPEG stays JPEG, PNG stays PNG)
Usage: python3 slim_glb.py in.glb out.glb [--qnormals] [--maxtex 1024]
"""
import io, json, struct, sys, numpy as np
from PIL import Image
import validate_glb as VG

args = sys.argv[1:]; SRC, DST = args[0], args[1]
QN = '--qnormals' in args; MAXTEX = int(args[args.index('--maxtex') + 1]) if '--maxtex' in args else 0
J, BIN = VG.load(SRC); acc = lambda i: VG.accessor(J, BIN, i)
out = bytearray(); views, accs = [], []
def view(data, target=None):
    while len(out) % 4: out.append(0)
    v = {'buffer': 0, 'byteOffset': len(out), 'byteLength': len(data)}
    if target: v['target'] = target
    out.extend(data); views.append(v); return len(views) - 1
CT = {np.dtype('float32'): 5126, np.dtype('uint16'): 5123, np.dtype('uint32'): 5125, np.dtype('uint8'): 5121, np.dtype('int8'): 5120, np.dtype('int16'): 5122}
TY = {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4', 16: 'MAT4'}
def put(arr, target=None, normalized=False, minmax=False, stride4=False):
    arr = np.ascontiguousarray(arr); comp = 1 if arr.ndim == 1 else arr.shape[1]
    data = arr.tobytes(); bv = None
    if stride4 and arr.itemsize * comp % 4:                     # vertex attributes need 4-byte aligned strides
        pad = np.zeros((len(arr), 4 // arr.itemsize - comp % (4 // arr.itemsize) if comp % (4 // arr.itemsize) else 0), arr.dtype)
        full = np.ascontiguousarray(np.concatenate([arr, pad], 1)); data = full.tobytes()
        bv = view(data, target); views[bv]['byteStride'] = full.shape[1] * arr.itemsize
    if bv is None: bv = view(data, target)
    a = {'bufferView': bv, 'componentType': CT[arr.dtype], 'count': len(arr), 'type': TY[comp]}
    if normalized: a['normalized'] = True
    if minmax: a['min'] = np.atleast_1d(arr.min(0)).astype(float).tolist(); a['max'] = np.atleast_1d(arr.max(0)).astype(float).tolist()
    accs.append(a); return len(accs) - 1
def copy(i, target=None):
    old = J['accessors'][i]; a = acc(i)
    return put(a, target, bool(old.get('normalized')), 'min' in old)

memo = {}
for m in J['meshes']:
    for pr in m['primitives']:
        key = json.dumps(pr['attributes'], sort_keys=True) + str(pr.get('indices'))
        if key in memo: pr.update(json.loads(memo[key])); continue
        A = {}
        for k, i in pr['attributes'].items():
            if k == 'TANGENT': continue
            if k.startswith('WEIGHTS'):
                w = acc(i).astype(np.float64); w /= np.maximum(w.sum(1, keepdims=True), 1e-9)
                q = np.floor(w * 255 + .5).astype(np.int32); err = 255 - q.sum(1)
                q[np.arange(len(q)), w.argmax(1)] += err                         # keep the sum exactly 255
                A[k] = put(np.clip(q, 0, 255).astype(np.uint8), 34962, normalized=True)
            elif k == 'NORMAL' and QN:
                n = acc(i).astype(np.float64); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
                A[k] = put(np.clip(np.round(n * 127), -127, 127).astype(np.int8), 34962, normalized=True, stride4=True)
            else:
                A[k] = copy(i, 34962)
        pr['attributes'] = A
        if 'indices' in pr:
            ind = acc(pr['indices']); pr['indices'] = put(ind.astype(np.uint16) if ind.max() < 65535 else ind.astype(np.uint32), 34963)
        memo[key] = json.dumps({k: pr[k] for k in ('attributes', 'indices') if k in pr})
for sk in J['skins']: sk['inverseBindMatrices'] = copy(sk['inverseBindMatrices'])

dropped = kept = 0
for an in J['animations']:
    smp, chs = [], []
    for ch in an['channels']:
        s = an['samplers'][ch['sampler']]; t = acc(s['input']); v = acc(s['output']).astype(np.float32)
        node = J['nodes'][ch['target']['node']]; path = ch['target']['path']
        r = np.array(node.get(path, [0, 0, 0, 1] if path == 'rotation' else [0, 0, 0] if path == 'translation' else [1, 1, 1]), np.float32)
        if path == 'rotation':
            v /= np.linalg.norm(v, axis=1, keepdims=True); still = np.abs(np.abs((v * r).sum(1)) - 1).max() < 1e-7
        else:
            still = np.abs(v - r).max() < 1e-6 * max(1, np.abs(r).max())
        if still: dropped += 1; continue
        kept += 1
        smp.append({'input': put(t.astype(np.float32), minmax=True), 'output': put(v), 'interpolation': s.get('interpolation', 'LINEAR')})
        chs.append({'sampler': len(smp) - 1, 'target': ch['target']})
    an['samplers'], an['channels'] = smp, chs

for im in J['images']:
    v = J['bufferViews'][im['bufferView']]; data = bytes(BIN[v['byteOffset']:v['byteOffset'] + v['byteLength']])
    if MAXTEX:
        img = Image.open(io.BytesIO(data))
        if max(img.size) > MAXTEX:
            img = img.resize((img.size[0] // 2, img.size[1] // 2), Image.LANCZOS); b = io.BytesIO()
            if im['mimeType'] == 'image/jpeg': img.convert('RGB').save(b, 'JPEG', quality=90, subsampling=0)
            else: img.save(b, 'PNG', optimize=True)
            data = b.getvalue()
    im['bufferView'] = view(data)

J['accessors'], J['bufferViews'] = accs, views
while len(out) % 4: out.append(0)
J['buffers'] = [{'byteLength': len(out)}]
if QN:
    for key in ('extensionsUsed', 'extensionsRequired'):
        J[key] = sorted(set(J.get(key, [])) | {'KHR_mesh_quantization'})
js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
with open(DST, 'wb') as f:
    f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(out)))
    f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
    f.write(struct.pack('<II', len(out), 0x004E4942)); f.write(out)
print(f'{DST}: {(28 + len(js) + len(out)) / 2**20:.2f} MB  (tracks kept {kept}, dropped {dropped})')
