"""Stage gates: what must hold to *enter* each stage. Deterministic, so every runtime gets the same answer.

  planned     manifest valid (id, name, class, len_cm, school where it matters)
  briefed     species/<id>/goal.md exists, names the species, and has the brief's sections incl. the tank contract
  built       one delivery GLB + README in species/<id>/delivery/, passing the class contract in delivery mode
  integrated  assets/models/<asset>.glb passes the contract in tank mode, is listed in Assets.files, every
              species_id uses it, the page builds and the tests pass
  reviewed    species/<id>/review.md says `verdict: pass` for the current model (asset_sha matches); an outside grade
              (species/<id>/grades/) is shown, and required when contracts.yaml `grading.required` is true
  shipped     manifest `shipped` record for the current model (asset_sha matches)

A result is {'stage', 'ok', 'checks': [{'name', 'ok', 'detail', 'level'}]}. Waived contract findings (manifest
`waivers`) don't block, but stay visible.
"""
import glob
import os
import re

import yaml

from . import manifest as M
from . import outside
from . import tank
from .check import check

BRIEF_SECTIONS = {
    'objective': r'objective',
    'species identity': r'(right species|identif|look-?alike)',
    'references': r'reference',
    'proportions': r'(proportion|specimen|dimension)',
    'materials': r'material',
    'rig and clips': r'(rig|clip|variant)',
    'validation': r'validat',
    'deliverables': r'deliverable',
    'tank contract': r'contract',
}


class Gate:
    def __init__(self, stage):
        self.stage, self.checks = stage, []

    def add(self, name, ok, detail='', level=None):
        self.checks.append({'name': name, 'ok': bool(ok), 'detail': detail, 'level': level or ('ok' if ok else 'error')})
        return ok

    @property
    def ok(self):
        return all(c['ok'] or c['level'] in ('warn', 'info', 'waived') for c in self.checks)

    def result(self):
        return {'stage': self.stage, 'ok': self.ok, 'checks': self.checks}


def _contract(g, m, glb_path, mode):
    waived = {w['code']: w for w in (m.get('waivers') or [])}
    findings, _ = check(glb_path, m['class'], m.get('school') or 'solitary', slug=m.get('asset'), mode=mode, len_cm=m.get('len_cm'))
    for f in findings:
        if f['level'] == 'error' and f['code'] in waived:
            g.add(f'contract {f["code"]}', True, f'{f["msg"]}  [waived: {waived[f["code"]]["reason"]}]', 'waived')
        elif f['level'] == 'error':
            g.add(f'contract {f["code"]}', False, f['msg'])
        elif f['level'] == 'warn':
            g.add(f'contract {f["code"]}', True, f['msg'], 'warn')
        elif f['code'] == 'stats':
            g.add('contract stats', True, f['msg'], 'info')
    return findings


def delivery_files(m):
    d = os.path.join(M.folder(m['id']), 'delivery')
    dl = m.get('delivery') or {}
    glb = os.path.join(M.folder(m['id']), dl['glb']) if dl.get('glb') else None
    if not glb:
        found = sorted(glob.glob(os.path.join(d, '*.glb')))
        glb = found[0] if len(found) == 1 else (found if found else None)
    readme = os.path.join(M.folder(m['id']), dl['readme']) if dl.get('readme') else os.path.join(d, 'README.md')
    return glb, readme


def gate(m, stage, run_build=True):
    g = Gate(stage)
    sid, folder = m['id'], M.folder(m['id'])

    if stage == 'planned':
        g.add('manifest valid', not M.validate(m, sid), '; '.join(M.validate(m, sid)))
        g.add('scientific name', bool(m.get('scientific')), 'set `scientific`')
        g.add('size', bool(m.get('len_cm')), 'set `len_cm`')
        if m['class'] in ('fish', 'invertebrate'):
            g.add('school size', m.get('school') in ('solitary', 'group', 'school'), 'set `school`: solitary | group | school (picks the budget)')
        g.add('asset name', bool(m.get('asset')) and re.match(r'^[a-z0-9]+$', m.get('asset', '')) is not None, 'set `asset` (lowercase letters/digits)')

    elif stage == 'briefed':
        p = os.path.join(folder, 'goal.md')
        if g.add('goal.md exists', os.path.isfile(p), f'species/{sid}/goal.md'):
            t = open(p).read()
            heads = '\n'.join(l for l in t.splitlines() if l.lstrip().startswith('#')).lower()
            missing = [k for k, rx in BRIEF_SECTIONS.items() if not re.search(rx, heads)]
            g.add('brief sections', not missing, 'missing headings for: ' + ', '.join(missing) if missing else f'{len(BRIEF_SECTIONS)} sections')
            sci = (m.get('scientific') or '').split()
            g.add('names the species', bool(sci) and all(w.lower() in t.lower() for w in sci[:2]), f'mention {m.get("scientific")!r}')
            real, gen = outside.real_refs(sid), outside.generated_refs(sid)
            if gen and not real:
                g.add('real reference photos', False, f'{len(gen)} generated images and no photos: generated views can\'t be the references')
            else:
                g.add('real reference photos', bool(real), f'{len(real)} in references/' + (f', plus {len(gen)} generated' if gen else '')
                      if real else 'none in references/ (gitignored, so a fresh clone has none); the build needs them', None if real else 'warn')
            g.add('length', len(t) > 4000, f'{len(t)} characters (a real brief is far longer than /goal\'s 4,000 cap)', None if len(t) > 4000 else 'warn')

    elif stage == 'built':
        glb, readme = delivery_files(m)
        if isinstance(glb, list):
            g.add('one delivery GLB', False, f'{len(glb)} GLBs in delivery/; set delivery.glb in the manifest')
        elif g.add('delivery GLB', glb and os.path.isfile(glb), f'species/{sid}/delivery/<Name>_Realtime.glb'):
            _contract(g, m, glb, 'delivery')
        g.add('delivery README', os.path.isfile(readme), 'decisions, dimensions, counts, rig, clips, materials, extensions, limitations')
        leaks = [f for f in glob.glob(os.path.join(folder, 'delivery', '**', '*'), recursive=True)
                 if f.endswith(('.blend', '.blend1', '.zip')) or '/references/' in f or '/renders/' in f]
        g.add('no masters, zips or reference photos', not leaks, ', '.join(os.path.relpath(f, folder) for f in leaks[:4]))

    elif stage == 'integrated':
        ap = M.asset_path(m)
        if g.add('tank model', ap and os.path.isfile(ap), f'assets/models/{m.get("asset")}.glb'):
            _contract(g, m, ap, 'tank')
        g.add('listed in Assets.files', m.get('asset') in tank.asset_files(), f'src/00-core.js Assets.files: add {m.get("asset")!r}')
        if run_build:
            ok, log = tank.build()
            if g.add('page builds', ok, log.splitlines()[-1] if log else ''):
                try:
                    reg = tank.registry()
                    for s in m.get('species_ids') or []:
                        sp = reg['species'].get(s)
                        if not g.add(f'species {s} defined', sp is not None, 'define it in src/40-data.js'):
                            continue
                        uses = sp['asset'] or (s if s in reg['assetFiles'] else None)
                        g.add(f'species {s} uses the model', uses == m['asset'], f'asset is {uses!r}, want {m["asset"]!r}')
                        g.add(f'species {s} stocked', bool(sp['stocked']), ', '.join(sp['stocked']) or 'not in any habitat stock', None if sp['stocked'] else 'warn')
                    if not m.get('species_ids'):
                        g.add('species_ids', False, 'list the Registry species that use this model')
                except Exception as e:
                    g.add('registry', False, str(e)[:300])
                for name, ok_t, last in tank.tests(hero=m['class'] == 'hero-fish'):
                    g.add(f'test {name}', ok_t, last)

    elif stage == 'reviewed':
        p = os.path.join(folder, 'review.md')
        if g.add('review.md exists', os.path.isfile(p), f'species/{sid}/review.md (python3 -m factory review {sid} ...)'):
            fm = _front_matter(open(p).read())
            g.add('verdict pass', fm.get('verdict') == 'pass', f'verdict: {fm.get("verdict")!r}')
            g.add('reviewer named', bool(fm.get('reviewer')), 'reviewer: who looked (person or agent)')
            cur = M.sha(M.asset_path(m))
            g.add('review is of the current model', fm.get('asset_sha') == cur, f'reviewed {fm.get("asset_sha")}, current {cur}')
        rules = outside.grading_rules()
        lg = outside.latest_grade(sid, M.sha(M.asset_path(m)))
        if lg:
            a = lg[1]['aggregate']
            detail = f'{lg[1]["provider"]} {lg[1]["model"]}: mean {a["mean"]}, min {a["min"]}' + (f'; {"; ".join(a["reasons"])}' if a['reasons'] else '')
            g.add('outside grade', a['pass'], detail, None if a['pass'] or rules['required'] else 'warn')
        else:
            g.add('outside grade', not rules['required'], f'none for this model: python3 -m factory grade {sid}',
                  'error' if rules['required'] else 'info')

    elif stage == 'shipped':
        s = m.get('shipped') or {}
        cur = M.sha(M.asset_path(m))
        g.add('ship record', bool(s.get('version')), 'python3 -m factory ship <id> --version <published version> --where <host>')
        g.add('shipped the current model', s.get('asset_sha') == cur, f'shipped {s.get("asset_sha")}, current {cur}')
    else:
        raise ValueError(f'unknown stage {stage!r}')
    return g.result()


def next_stage(m):
    i = M.STAGES.index(m['stage'])
    return M.STAGES[i + 1] if i + 1 < len(M.STAGES) else None


def _front_matter(text):
    mt = re.match(r'^---\n(.*?)\n---', text, re.S)
    return (yaml.safe_load(mt.group(1)) or {}) if mt else {}
