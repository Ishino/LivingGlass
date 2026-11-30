"""Patch glTF material factors in a GLB (JSON chunk only; textures and geometry untouched).
Usage: python3 glb_material_patch.py in.glb out.glb '{"fin": {"metallicFactor": 0, "roughnessFactor": 2.6, "alphaScale": 0.85}}'
Keys go into pbrMetallicRoughness except alphaScale (scales baseColorFactor alpha) and top-level material keys (alphaMode, doubleSided)."""
import json, struct, sys
src, dst, patch = sys.argv[1], sys.argv[2], json.loads(sys.argv[3])
b = open(src, 'rb').read(); jl = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + jl]); rest = b[20 + jl:]
for m in J['materials']:
    p = patch.get(m.get('name'))
    if not p: continue
    pb = m.setdefault('pbrMetallicRoughness', {})
    for k, v in p.items():
        if k == 'alphaScale': c = pb.get('baseColorFactor', [1, 1, 1, 1]); c[3] *= v; pb['baseColorFactor'] = c
        elif k in ('alphaMode', 'doubleSided'): m[k] = v
        else: pb[k] = v
    print('patched', m['name'], pb)
js = json.dumps(J, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
open(dst, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + len(rest)) + struct.pack('<II', len(js), 0x4E4F534A) + js + rest)
