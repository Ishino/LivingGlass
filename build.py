"""Build the Living Glass Aquarium page into dist/.

dist/index.html       the page: src/index.tpl.html with every src/*.js module inlined
dist/models/<n>.wasm  each tank-ready GLB from assets/models, served under a binary type the host accepts and fetched at load
dist/models/<n>.js    the same model as base64 in window.ASSET_DATA (fallback when .wasm can't be fetched)
dist/bundle.js        the inlined JS on its own, for the Node tests

Model fingerprints (MODEL_VER) are prepended so browsers refetch a model only when it changes.
Usage: python3 build.py
"""
import base64, hashlib, json, os, shutil

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC, MODELS, DIST = (os.path.join(ROOT, d) for d in ('src', 'assets/models', 'dist'))
MODULES = ['00-core.js', '10-bodies.js', '20-behaviours.js', '30-aquarium.js', '40-data.js', '45-sound.js', '50-app.js']

os.makedirs(os.path.join(DIST, 'models'), exist_ok=True)
ver = {}
for f in sorted(os.listdir(MODELS)):
    if not f.endswith('.glb'): continue
    name, src = f[:-4], os.path.join(MODELS, f)
    data = open(src, 'rb').read()
    shutil.copyfile(src, os.path.join(DIST, 'models', name + '.wasm'))
    with open(os.path.join(DIST, 'models', name + '.js'), 'w') as o:
        o.write('window.ASSET_DATA = window.ASSET_DATA || {}; ASSET_DATA[' + repr(name) + '] = "' + base64.b64encode(data).decode() + '";\n')
    ver[name] = hashlib.sha256(data).hexdigest()[:10]

js = 'const MODEL_VER = ' + json.dumps(ver) + ';\n' + ''.join(open(os.path.join(SRC, m)).read() + '\n' for m in MODULES)
js = js.replace("'use strict';\n", '', 1)
open(os.path.join(DIST, 'index.html'), 'w').write(open(os.path.join(SRC, 'index.tpl.html')).read().replace('/*__JS__*/', js))
open(os.path.join(DIST, 'bundle.js'), 'w').write(js)
print('built dist/: index.html, bundle.js,', len(ver), 'models:', ', '.join(ver))
