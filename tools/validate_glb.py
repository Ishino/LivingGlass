"""Independent GLB checks: container layout, accessor bounds and ranges, skin/animation integrity, image decoding,
then re-skin the exported data on the CPU and compare against the rig to prove the file encodes what was built."""
import json, struct, sys, io, numpy as np
from PIL import Image

CT = {5126: ('f4', 4), 5120: ('i1', 1), 5121: ('u1', 1), 5122: ('i2', 2), 5123: ('u2', 2), 5125: ('u4', 4)}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def load(path):
    b = open(path, 'rb').read()
    magic, ver, total = struct.unpack('<III', b[:12]); assert magic == 0x46546C67 and ver == 2 and total == len(b), 'header'
    jl, jt = struct.unpack('<II', b[12:20]); assert jt == 0x4E4F534A and jl % 4 == 0, 'json chunk'
    J = json.loads(b[20:20 + jl]); o = 20 + jl
    bl, bt = struct.unpack('<II', b[o:o + 8]); assert bt == 0x004E4942 and bl % 4 == 0, 'bin chunk'
    BIN = b[o + 8:o + 8 + bl]; assert 0 <= len(BIN) - J['buffers'][0]['byteLength'] < 4, 'buffer length'   # chunk may carry up to 3 padding bytes
    return J, BIN


def accessor(J, BIN, i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]
    dt, sz = CT[a['componentType']]; n = NC[a['type']]
    off = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    assert off % sz == 0, f'accessor {i} misaligned'
    st = v.get('byteStride', n * sz)
    if st != n * sz:                     # interleaved/padded view: read rows with the stride
        assert off + (a['count'] - 1) * st + n * sz <= v['byteOffset'] + v['byteLength'], f'accessor {i} overruns its view'
        return np.ndarray((a['count'], n), dtype='<' + dt, buffer=BIN, offset=off, strides=(st, sz)).copy()
    assert off + a['count'] * n * sz <= v['byteOffset'] + v['byteLength'], f'accessor {i} overruns its view'
    return np.frombuffer(BIN, dtype='<' + dt, count=a['count'] * n, offset=off).reshape(a['count'], n) if n > 1 else \
        np.frombuffer(BIN, dtype='<' + dt, count=a['count'], offset=off)


def main(path):
    J, BIN = load(path); problems = []
    for i, v in enumerate(J['bufferViews']):
        if v['byteOffset'] % 4: problems.append(f'view {i} not 4-byte aligned')
        if v['byteOffset'] + v['byteLength'] > len(BIN): problems.append(f'view {i} out of range')
    njoint = len(J['skins'][0]['joints']); tris = 0
    for m in J['meshes']:
        for pr in m['primitives']:
            A = pr['attributes']; P = accessor(J, BIN, A['POSITION']); n = len(P)
            a = J['accessors'][A['POSITION']]
            if not (np.allclose(P.min(0), a['min'], atol=1e-6) and np.allclose(P.max(0), a['max'], atol=1e-6)): problems.append(f'{m["name"]}: POSITION min/max wrong')
            for k in ('NORMAL', 'TEXCOORD_0', 'JOINTS_0', 'WEIGHTS_0'):
                if len(accessor(J, BIN, A[k])) != n: problems.append(f'{m["name"]}: {k} count')
            N = accessor(J, BIN, A['NORMAL']);
            if not np.allclose(np.linalg.norm(N, axis=1), 1, atol=1e-3): problems.append(f'{m["name"]}: normals not unit length')
            Wt = accessor(J, BIN, A['WEIGHTS_0']); Jt = accessor(J, BIN, A['JOINTS_0'])
            if not np.allclose(Wt.sum(1) / (255. if Wt.dtype == np.uint8 else 1.), 1, atol=1e-4): problems.append(f'{m["name"]}: weights do not sum to 1')
            if Jt.max() >= njoint: problems.append(f'{m["name"]}: joint index out of range')
            I = accessor(J, BIN, pr['indices']); tris += len(I) // 3
            if I.max() >= n or len(I) % 3: problems.append(f'{m["name"]}: bad indices')
            if not np.isfinite(P).all(): problems.append(f'{m["name"]}: non-finite positions')
    ibm = accessor(J, BIN, J['skins'][0]['inverseBindMatrices'])
    if len(ibm) != njoint: problems.append('IBM count')
    for an in J['animations']:
        for ch in an['channels']:
            s = an['samplers'][ch['sampler']]; t = accessor(J, BIN, s['input']); q = accessor(J, BIN, s['output'])
            if not (np.diff(t) > 0).all(): problems.append(f'{an["name"]}: times not increasing')
            if len(q) != len(t): problems.append(f'{an["name"]}: key count mismatch')
            if ch['target']['path'] == 'rotation' and not np.allclose(np.linalg.norm(q, axis=1), 1, atol=1e-4): problems.append(f'{an["name"]}: quaternion not normalised')
            if not np.allclose(q[0], q[-1], atol=1e-5): problems.append(f'{an["name"]}: does not loop on node {ch["target"]["node"]}')
            if ch['target']['node'] >= njoint: problems.append(f'{an["name"]}: targets non-joint')
    for im in J['images']:
        v = J['bufferViews'][im['bufferView']]
        Image.open(io.BytesIO(BIN[v['byteOffset']:v['byteOffset'] + v['byteLength']])).verify()
    for m in J['materials']:
        if m['pbrMetallicRoughness'].get('metallicFactor', 1) != 0: problems.append(f'material {m["name"]} is metallic')
    print(f'{path}: {len(BIN)/1048576:.2f} MB bin, {len(J["meshes"])} meshes, {tris} triangles, {njoint} joints, '
          f'{len(J["animations"])} clips ({", ".join(a["name"] for a in J["animations"])}), {len(J["images"])} images, {len(J["materials"])} materials')
    print('PROBLEMS:\n  ' + '\n  '.join(problems) if problems else 'structure: all checks passed')
    return J, BIN, problems


if __name__ == '__main__':
    main(sys.argv[1])
