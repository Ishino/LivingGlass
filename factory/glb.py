"""Read what the factory needs from a GLB without a full glTF stack.

Works on meshopt-compressed files too: everything structural (names, clips, durations, bounds, extensions, materials,
triangle counts, image sizes) is in the JSON chunk or in uncompressed image buffers. Only keyframe values live in
compressed buffer views; checks that need them (loop closure) report "not checkable" for those files.
"""
import io, json, re, struct

import numpy as np

CT = {5126: ('<f4', 4), 5120: ('<i1', 1), 5121: ('<u1', 1), 5122: ('<i2', 2), 5123: ('<u2', 2), 5125: ('<u4', 4)}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
NORM = {5120: 127.0, 5121: 255.0, 5122: 32767.0, 5123: 65535.0}


def load(path):
    b = open(path, 'rb').read()
    magic, ver, total = struct.unpack('<III', b[:12])
    if magic != 0x46546C67 or ver != 2:
        raise ValueError('not a glTF 2.0 binary (GLB)')
    if total != len(b):
        raise ValueError(f'header length {total} != file length {len(b)}')
    jl, jt = struct.unpack('<II', b[12:20])
    if jt != 0x4E4F534A:
        raise ValueError('first chunk is not JSON')
    J = json.loads(b[20:20 + jl])
    o = 20 + jl
    BIN = b''
    if o < len(b):
        bl, bt = struct.unpack('<II', b[o:o + 8])
        BIN = b[o + 8:o + 8 + bl]
    return J, BIN, len(b)


class GLB:
    def __init__(self, path):
        self.path = path
        self.J, self.BIN, self.size = load(path)
        J = self.J
        self.nodes = J.get('nodes', [])
        self.names = [n.get('name', f'node{i}') for i, n in enumerate(self.nodes)]
        self.used = set(J.get('extensionsUsed', []))
        self.required = set(J.get('extensionsRequired', []))

    # ------------------------------------------------------------------ raw data
    def compressed_view(self, view_index):
        v = self.J['bufferViews'][view_index]
        return 'EXT_meshopt_compression' in v.get('extensions', {})

    def accessor(self, i):
        """Accessor data as float array, or None if it lives in a compressed buffer view."""
        a = self.J['accessors'][i]
        if 'bufferView' not in a:
            return np.zeros((a['count'], NC[a['type']]), np.float32)
        if self.compressed_view(a['bufferView']):
            return None
        v = self.J['bufferViews'][a['bufferView']]
        dt, sz = CT[a['componentType']]
        n = NC[a['type']]
        stride = v.get('byteStride', sz * n)
        off = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        rows = np.frombuffer(self.BIN, np.uint8, count=stride * (a['count'] - 1) + sz * n, offset=off)
        out = np.lib.stride_tricks.as_strided(rows, (a['count'], sz * n), (stride, 1)).copy().view(dt).reshape(a['count'], n).astype(np.float32)
        if a.get('normalized') and a['componentType'] in NORM:
            out = np.maximum(out / NORM[a['componentType']], -1.0)
        return out

    # ------------------------------------------------------------------ summaries
    def materials(self):
        out = []
        for m in self.J.get('materials', []):
            pb = m.get('pbrMetallicRoughness', {})
            out.append({'name': m.get('name', ''), 'alphaMode': m.get('alphaMode', 'OPAQUE'),
                        'metallic': pb.get('metallicFactor'), 'roughness': pb.get('roughnessFactor'),
                        'mr_texture': 'metallicRoughnessTexture' in pb,
                        'extensions': sorted(m.get('extensions', {}))})
        return out

    def primitives(self):
        for mi, mesh in enumerate(self.J.get('meshes', [])):
            for p in mesh['primitives']:
                yield mi, mesh.get('name', f'mesh{mi}'), p

    def triangles(self):
        total, per_mesh = 0, {}
        for mi, name, p in self.primitives():
            if p.get('mode', 4) != 4:
                continue
            n = self.J['accessors'][p['indices']]['count'] // 3 if 'indices' in p else self.J['accessors'][p['attributes']['POSITION']]['count'] // 3
            total += n
            per_mesh[name] = per_mesh.get(name, 0) + n
        return total, per_mesh

    def attribute_names(self):
        return sorted({k for _, _, p in self.primitives() for k in p['attributes']})

    def world_matrices(self):
        """Node world matrices from TRS / matrix, through the parent chain."""
        J, n = self.J, len(self.nodes)
        parent = {c: i for i, nd in enumerate(self.nodes) for c in nd.get('children', [])}
        local = []
        for nd in self.nodes:
            if 'matrix' in nd:
                local.append(np.array(nd['matrix'], np.float64).reshape(4, 4).T)
                continue
            t = np.array(nd.get('translation', [0, 0, 0]), np.float64)
            x, y, z, w = nd.get('rotation', [0, 0, 0, 1])
            r = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                          [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                          [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
            sc = np.array(nd.get('scale', [1, 1, 1]), np.float64)
            m = np.eye(4); m[:3, :3] = r * sc; m[:3, 3] = t
            local.append(m)
        world = [None] * n

        def get(i):
            if world[i] is None:
                world[i] = get(parent[i]) @ local[i] if i in parent else local[i]
            return world[i]
        return [get(i) for i in range(n)]

    def bounds(self):
        """World-space bounding box at rest, as (lo, hi, method).

        method 'mesh':     POSITION min/max (required by the spec) through each mesh node's world transform. That
                           transform also undoes KHR_mesh_quantization when gltfpack stores the dequantisation there.
        method 'bind':     skinned + quantized with the dequantisation baked into the inverse bind matrices: rest pose
                           = jointWorld(j) @ IBM(j), the same for every joint at rest, so one joint gives it exactly.
        method 'skeleton': as 'bind' but the IBMs are meshopt-compressed: estimate from the joints' world extent
                           (bones reach into the fins, so a looser size range applies).
        """
        lo, hi = np.full(3, np.inf), np.full(3, -np.inf)
        W = self.world_matrices()
        method = 'mesh'
        for ni, nd in enumerate(self.nodes):
            if 'mesh' not in nd:
                continue
            M = W[ni]
            for p in self.J['meshes'][nd['mesh']]['primitives']:
                a = self.J['accessors'][p['attributes']['POSITION']]
                if 'min' not in a or 'max' not in a:
                    continue
                mn, mx = np.array(a['min'], np.float64), np.array(a['max'], np.float64)
                if a.get('normalized') and a['componentType'] in NORM:
                    mn, mx = mn / NORM[a['componentType']], mx / NORM[a['componentType']]
                if 'skin' in nd and a['componentType'] != 5126 and np.allclose(M, np.eye(4)):
                    skin = self.J['skins'][nd['skin']]
                    ibm = self.accessor(skin['inverseBindMatrices']) if 'inverseBindMatrices' in skin else None
                    if ibm is None:
                        jp = np.array([W[j][:3, 3] for j in skin['joints']])
                        lo, hi = np.minimum(lo, jp.min(0)), np.maximum(hi, jp.max(0))
                        method = 'skeleton'
                        continue
                    j0 = skin['joints'][0]
                    M = W[j0] @ ibm[0].reshape(4, 4).T
                    method = 'bind'
                corners = np.array([[x, y, z, 1] for x in (mn[0], mx[0]) for y in (mn[1], mx[1]) for z in (mn[2], mx[2])])
                wc = (M @ corners.T).T[:, :3]
                lo = np.minimum(lo, wc.min(0)); hi = np.maximum(hi, wc.max(0))
        return lo, hi, method

    def joints(self):
        return sorted({self.names[j] for s in self.J.get('skins', []) for j in s['joints']})

    def clips(self):
        """name -> {duration, channels: [(node, path)], closed: True/False/None (None = compressed, not checkable), open_channels}"""
        out = {}
        for a in self.J.get('animations', []):
            dur, chans, open_ch, checkable = 0.0, [], [], True
            for ch in a['channels']:
                s = a['samplers'][ch['sampler']]
                inp = self.J['accessors'][s['input']]
                dur = max(dur, (inp.get('max') or [0])[0])
                node = self.names[ch['target']['node']] if 'node' in ch['target'] else '?'
                path = ch['target']['path']
                chans.append((node, path))
                vals = self.accessor(s['output'])
                if vals is None:
                    checkable = False
                    continue
                if len(vals) < 2 or s.get('interpolation', 'LINEAR') == 'CUBICSPLINE':
                    continue
                first, last = vals[0], vals[-1]
                if path == 'rotation':
                    diff = min(np.abs(first - last).max(), np.abs(first + last).max())
                else:
                    scale = max(1e-6, float(np.abs(vals).max()))
                    diff = float(np.abs(first - last).max()) / scale
                if diff > 2e-3:
                    open_ch.append(f'{node}.{path}')
            out[a.get('name', '?')] = {'duration': round(dur, 3), 'channels': chans,
                                       'closed': (not open_ch) if checkable else None, 'open_channels': open_ch}
        return out

    def images(self):
        """[(name, mime, width, height, bytes)]"""
        from PIL import Image
        out = []
        for im in self.J.get('images', []):
            if 'bufferView' not in im:
                out.append((im.get('name', im.get('uri', '?')), im.get('mimeType'), None, None, None))
                continue
            v = self.J['bufferViews'][im['bufferView']]
            o = v.get('byteOffset', 0)
            data = self.BIN[o:o + v['byteLength']]
            try:
                w, h = Image.open(io.BytesIO(data)).size
            except Exception:
                w = h = None
            out.append((im.get('name', '?'), im.get('mimeType'), w, h, len(data)))
        return out

    def fin_chains(self, pattern):
        """{(fin, ray): [segment numbers]} for bones matching the hero fin-chain pattern."""
        rx, chains = re.compile(pattern), {}
        for n in self.names:
            m = rx.match(n)
            if m:
                chains.setdefault((m.group(1), m.group(2)), []).append(int(m.group(3)))
        return {k: sorted(v) for k, v in chains.items()}

    def summary(self):
        tris, _ = self.triangles()
        lo, hi, how = self.bounds()
        return {
            'file': self.path, 'bytes': self.size, 'mb': round(self.size / 1e6, 2), 'triangles': tris,
            'extensionsUsed': sorted(self.used), 'extensionsRequired': sorted(self.required),
            'materials': self.materials(), 'attributes': self.attribute_names(),
            'bones': len(self.joints()), 'skinned': bool(self.J.get('skins')),
            'bounds': {'min': [round(float(x), 4) for x in lo], 'max': [round(float(x), 4) for x in hi], 'method': how},
            'clips': {k: {'duration': v['duration'], 'closed': v['closed']} for k, v in self.clips().items()},
            'images': [{'name': n, 'mime': m, 'size': [w, h], 'bytes': b} for n, m, w, h, b in self.images()],
        }
