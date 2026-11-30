"""The tank side of the factory: build, test, read the registry, and register a model in the source."""
import json
import os
import re
import subprocess
import sys

from .manifest import ROOT

SRC = os.path.join(ROOT, 'src')


def run(cmd, cwd=ROOT):
    p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    return p.returncode == 0, (p.stdout + p.stderr).strip()


def build():
    return run([sys.executable, 'build.py'])


def tests(hero=False):
    """Run the Node checks. Returns [(name, ok, last_line)]."""
    out = []
    for name in ['smoke', 'coltest'] + (['herosim'] if hero else []):
        ok, log = run(['node', f'tests/{name}.js'])
        out.append((name, ok, log.splitlines()[-1] if log else ''))
    return out


def registry():
    """The tank's registry from dist/bundle.js (build first)."""
    ok, log = run(['node', 'factory/registry_dump.js'])
    if not ok:
        raise RuntimeError('registry dump failed (is dist/ built?):\n' + log[-800:])
    return json.loads(log)


# ---------------------------------------------------------------- registration in the source
FILES_RX = re.compile(r"(  files: \[)([^\]]*)(\],)")


def asset_files():
    s = open(os.path.join(SRC, '00-core.js')).read()
    m = FILES_RX.search(s)
    return [x.strip().strip("'\"") for x in m.group(2).split(',') if x.strip()] if m else []


def add_asset_file(asset):
    p = os.path.join(SRC, '00-core.js')
    s = open(p).read()
    m = FILES_RX.search(s)
    if not m:
        raise RuntimeError("Assets.files list not found in src/00-core.js")
    names = [x.strip() for x in m.group(2).split(',') if x.strip()]
    if f"'{asset}'" in names:
        return False
    names.append(f"'{asset}'")
    s = s[:m.start()] + m.group(1) + ', '.join(names) + m.group(3) + s[m.end():]
    open(p, 'w').write(s)
    return True


def register_species(species_id, asset, len_cm):
    """Point an existing Registry species at the model: one Object.assign line in src/40-data.js, beside the others.
    Returns 'added', 'present', or raises if the species doesn't exist (define it first: that is a design step)."""
    p = os.path.join(SRC, '40-data.js')
    s = open(p).read()
    if not re.search(rf"\b(fish|betta|invert|addSpecies)\(\s*'{re.escape(species_id)}'", s) and f"id: '{species_id}'" not in s:
        raise RuntimeError(f"species {species_id!r} is not defined in src/40-data.js: add its definition first "
                           f"(name, habitats, behaviour; the procedural body is the fallback while the model loads)")
    if re.search(rf"Object\.assign\(Registry\.species\.{re.escape(species_id)}\b[^\n]*asset: '{re.escape(asset)}'", s):
        return 'present'
    line = f"Object.assign(Registry.species.{species_id}, {{ asset: '{asset}', assetScale: 100 / {len_cm:g} }});   // factory: rigged model, metres at real size\n"
    anchor = list(re.finditer(r"^Object\.assign\(Registry\.species\.[^\n]*\n", s, re.M))
    if anchor:
        i = anchor[-1].end()
        s = s[:i] + line + s[i:]
    else:
        s += '\n' + line
    open(p, 'w').write(s)
    return 'added'
