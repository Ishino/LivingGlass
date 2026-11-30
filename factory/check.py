"""Contract checks for a GLB against its asset class (factory/contracts.yaml).

Two modes:
  delivery  the Blender build's real-time GLB, before integration: the full contract (axes, real size in metres,
            names, clips, budgets, extensions, explicit material factors).
  tank      the tank-ready model in assets/models: what the tank needs to run it. Units may differ (the tank scales
            by assetScale), and the integrate step may have renamed or patched things, so size and axis checks
            are skipped; structure, extensions and material factors still apply.

Each finding is {'level': 'error'|'warn'|'info', 'code': ..., 'msg': ...}. A gate passes when there are no errors.
"""
import os

import yaml

from .glb import GLB

HERE = os.path.dirname(os.path.abspath(__file__))


def contracts():
    with open(os.path.join(HERE, 'contracts.yaml')) as f:
        return yaml.safe_load(f)


def _f(out, level, code, msg):
    out.append({'level': level, 'code': code, 'msg': msg})


def check(path, cls, school='solitary', slug=None, mode='delivery', len_cm=None):
    C = contracts()
    if cls not in C['classes']:
        raise ValueError(f'unknown class {cls!r}; known: {", ".join(C["classes"])}')
    K = C['classes'][cls]
    out = []
    try:
        g = GLB(path)
    except Exception as e:
        _f(out, 'error', 'container', f'cannot read GLB: {e}')
        return out, None

    # --- extensions
    ext = C['extensions']
    for e in sorted(g.used - set(ext['allowed'])):
        _f(out, 'error', 'ext.not_allowed', f'extension {e} is not on the allowed list (three.js r186 tank)')
    for e in sorted(g.required - set(ext['may_be_required'])):
        _f(out, 'error', 'ext.required', f'{e} is in extensionsRequired; only compression may be required')
    if cls in ('fish', 'invertebrate') and school == 'school':
        for e in sorted(g.used & set(ext['solitary_only'])):
            _f(out, 'warn', 'ext.solitary_only', f'{e} is meant for solitary or few animals, not schools')

    # --- materials
    mats = g.materials()
    for m in mats:
        missing = [k for k, v in (('metallicFactor', m['metallic']), ('roughnessFactor', m['roughness'])) if v is None]
        if not missing:
            continue
        if m['mr_texture']:
            # factor defaults to 1, which multiplies the metallic-roughness texture: the texture's values are used as authored
            _f(out, 'info', 'mat.factors', f"material {m['name']!r}: no explicit {' / '.join(missing)}; its metallic-roughness texture is used as authored")
        else:
            _f(out, 'error', 'mat.factors', f"material {m['name']!r} has no explicit {' / '.join(missing)} and no metallic-roughness texture: "
                                              f"glTF then treats it as fully metallic (chrome fins). Patch with tools/glb_material_patch.py")
    names = [m['name'] for m in mats]
    for r in (K.get('materials') or {}).get('required', []):
        if not any(n == r or n.startswith(r) for n in names):
            _f(out, 'error', 'mat.required', f'no material named {r!r} (have: {", ".join(names) or "none"})')
    mx = (K.get('materials') or {}).get('max')
    if mx and len(mats) > mx:
        _f(out, 'warn', 'mat.count', f'{len(mats)} materials; the contract suggests at most {mx}')
    known = (K.get('materials') or {}).get('known_prefixes')
    if known:
        odd = [n for n in names if not any(n.startswith(p) for p in known)]
        if odd:
            _f(out, 'warn' if mode == 'delivery' else 'info', 'mat.names', f'unexpected material names: {", ".join(odd)}')

    # --- skeleton
    joints = set(g.joints())
    if K.get('skinned') and not joints:
        _f(out, 'error', 'rig.none', 'no skin/skeleton, but this class is rigged')
    if not K.get('skinned') and joints:
        _f(out, 'warn', 'rig.unexpected', f'{len(joints)} bones, but this class has no skeleton')
    bones = K.get('bones') or {}
    for b in bones.get('required', []):
        if b not in g.names:
            _f(out, 'error', 'rig.bone', f'required bone {b!r} missing')
    if bones.get('required_any_of') and not any(all(b in g.names for b in grp) for grp in bones['required_any_of']):
        _f(out, 'error', 'rig.spine', f'no spine chain ({" or ".join("+".join(grp) for grp in bones["required_any_of"])}): the tank cannot bend the body')

    # --- clips
    clips = g.clips()
    cl = K.get('clips') or {}
    for c in cl.get('required', []):
        if c not in clips:
            _f(out, 'error', 'clip.missing', f'clip {c!r} missing (have: {", ".join(clips) or "none"})')
    for c in cl.get('loop', []):
        if c in clips:
            st = clips[c]['closed']
            if st is False:
                _f(out, 'warn', 'clip.loop', f"clip {c!r} does not close (last key != first) on {len(clips[c]['open_channels'])} channels, "
                                             f"e.g. {', '.join(clips[c]['open_channels'][:3])}")
            elif st is None:
                _f(out, 'info', 'clip.loop', f'clip {c!r}: loop closure not checkable (compressed keyframes)')

    # --- hero fin chains, un-keyed bones, ripple attribute
    if bones.get('fin_chain_pattern'):
        chains = g.fin_chains(bones['fin_chain_pattern'])
        if not chains:
            _f(out, 'error', 'hero.chains', 'no fin-ray chains fin_<fin>_<ray>_<seg>: the tank has no fin physics to drive')
        else:
            short = [f'{f}_{r}' for (f, r), segs in chains.items() if len(segs) < bones.get('fin_chain_min_segments', 1)]
            gaps = [f'{f}_{r}' for (f, r), segs in chains.items() if segs != list(range(1, len(segs) + 1))]
            if short:
                _f(out, 'warn', 'hero.short', f'{len(short)} rays have fewer than {bones["fin_chain_min_segments"]} segments: {", ".join(short[:6])}')
            if gaps:
                _f(out, 'error', 'hero.gaps', f'segment numbering must run 1..N: {", ".join(gaps[:6])}')
            fins = sorted({f for f, _ in chains})
            _f(out, 'info', 'hero.fins', f'{len(chains)} rays across fins: {", ".join(fins)}; '
                                        f'{sum(len(s) for s in chains.values())} segments')
        start = bones.get('fin_segments_unkeyed_from', 2)
        keyed = sorted({n for c in clips.values() for n, _ in c['channels']
                        if n.startswith('fin_') and n.rsplit('_', 1)[-1].isdigit() and int(n.rsplit('_', 1)[-1]) >= start})
        if keyed:
            _f(out, 'error', 'hero.keyed', f'{len(keyed)} fin segments >= {start} are keyed in clips (physics owns them): {", ".join(keyed[:5])}')
    for b in cl.get('unkeyed_bones', []):
        hit = [c for c, v in clips.items() if any(n == b for n, _ in v['channels'])]
        if hit:
            _f(out, 'error', 'rig.keyed', f'bone {b!r} is keyed in {", ".join(hit)}; the tank drives it, leave it un-keyed')
    attrs = set(g.attribute_names())
    for a in (K.get('attributes') or {}).get('required_any_primitive', []):
        if a not in attrs and a.lower() not in {x.lower() for x in attrs}:
            _f(out, 'error', 'attr.missing', f'vertex attribute {a} missing (have: {", ".join(sorted(attrs))})')

    # --- variants (plants, hardscape)
    var = K.get('variants')
    if var and slug:
        import re
        rx = re.compile(var['pattern'].replace('{slug}', re.escape(slug)))
        vs = sorted({n for n in g.names if rx.match(n)})
        if not (var['min'] <= len(vs) <= var['max']):
            _f(out, 'error', 'variants.count', f'{len(vs)} variants named {slug}_vN; contract wants {var["min"]}-{var["max"]}')
        for suffix_key in ('lod_suffix', 'collider_suffix'):
            suf = var.get(suffix_key)
            if suf:
                miss = [v for v in vs if v + suf not in g.names]
                if miss:
                    _f(out, 'error' if suffix_key == 'collider_suffix' else 'warn', 'variants.' + suffix_key,
                       f'variants without {suf}: {", ".join(miss)}')

    # --- budgets
    budgets = K.get('budgets', {})
    b = budgets.get(school) or budgets.get('solitary') or next(iter(budgets.values()), {})
    tris, per_mesh = g.triangles()
    if b.get('tris') and tris > b['tris']:
        _f(out, 'error', 'budget.tris', f'{tris} triangles; budget for {school} is {b["tris"]}')
    if b.get('mb') and g.size / 1e6 > b['mb']:
        _f(out, 'error', 'budget.size', f'{g.size / 1e6:.2f} MB; budget for {school} is {b["mb"]} MB')
    if b.get('bones') is not None and b.get('bones', None) and len(joints) > b['bones']:
        _f(out, 'error', 'budget.bones', f'{len(joints)} bones; budget for {school} is {b["bones"]}')
    if b.get('tex'):
        big = [f'{n} {w}x{h}' for n, _, w, h, _ in g.images() if w and max(w, h) > b['tex']]
        if big:
            _f(out, 'error', 'budget.tex', f'textures over {b["tex"]}px: {", ".join(big[:5])}')

    # --- axes and real size (delivery only: tank copies may be rescaled)
    lo, hi, how = g.bounds()
    ext3 = hi - lo
    if mode == 'delivery' and cls in ('fish', 'hero-fish') and all(map(lambda v: v == v and abs(v) != float('inf'), ext3)):
        if ext3[2] > ext3[0] * 1.15:
            _f(out, 'error', 'axes.forward', f'longest extent is along Z ({ext3[2]:.3f}) not X ({ext3[0]:.3f}): +X must be forward')
        if len_cm:
            sl = len_cm / 100
            lo_f = 0.5 if how == 'skeleton' else 0.8
            note = ' (estimated from the skeleton: inverse bind matrices are compressed)' if how == 'skeleton' else ''
            if not (lo_f * sl <= ext3[0] <= 3.0 * sl):
                _f(out, 'error', 'units.size', f'length along X is {ext3[0]:.4f}{note}; for SL {len_cm} cm in metres expect '
                                                f'{lo_f * sl:.3f}-{3.0 * sl:.3f} (metres at real size, fins included)')
            else:
                _f(out, 'info', 'units.size', f'length along X {ext3[0] * 100:.1f} cm for SL {len_cm} cm{note}')
    if mode == 'delivery' and cls == 'invertebrate' and ext3.max() > 0 and lo[1] < -0.05 * ext3.max():
        _f(out, 'warn', 'origin.ground', f'lowest point y={lo[1]:.4f}: feet should touch y=0 in the rest pose')

    _f(out, 'info', 'stats', f'{tris} triangles, {len(joints)} bones, {len(mats)} materials, {g.size / 1e6:.2f} MB, '
                             f'clips: {", ".join(f"{k} {v["duration"]}s" for k, v in clips.items()) or "none"}')
    return out, g


def errors(findings):
    return [f for f in findings if f['level'] == 'error']
