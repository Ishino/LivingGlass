"""Living Glass fish factory CLI.   python3 -m factory <command> ...

  status                      every species: stage, model, next gate
  new <id> --name --scientific --class [--school] [--len-cm] [--asset] [--species-id ...]
                              start a species at stage `planned`
  check <glb> (--id <id> | --class C [--school S] [--len-cm L]) [--mode delivery|tank]
                              contract check for any GLB
  gate <id> [--stage S]       evaluate the gate into the next (or given) stage; changes nothing
  advance <id> [--by WHO] [--note TEXT] [--force --reason TEXT]
                              run the next gate; on pass, move the species on and record it in history
  integrate <id> [--adapt SCRIPT] [--patch-materials JSON]
                              deterministic integration: delivery GLB -> assets/models/<asset>.glb (slimmed unless
                              meshopt-compressed), list in Assets.files, point species_ids at it, build, test
  review <id> --verdict pass|fail --by WHO [--notes TEXT]
                              record a review of the current model (species/<id>/review.md)
  ship <id> --version V [--where HOST] [--by WHO]
                              record that the current model is live
  waive <id> --code CODE --reason TEXT [--by WHO]
                              accept a contract finding on purpose (recorded in the manifest)
  refgen <id> [--view side|top|front|fins|texture ...] [--provider openai|gemini] [--model M] [--size WxH] [--notes TEXT]
                              generate reference views into species/<id>/references/generated/ (never counted as references)
  grade <id> [--provider openai|gemini] [--model M] [--samples N] [--no-photos] [--image PATH ...] [--dry-run]
                              an outside model grades the renders against the real photos -> species/<id>/grades/
  build | test                build dist/, run the Node checks

Add --json to status, check, gate and advance for machine-readable output. Exit code 0 = pass, 1 = fail.
Set FACTORY_ACTOR (or --by) so history shows which runtime or agent acted.
refgen and grade need OPENAI_API_KEY or GEMINI_API_KEY; see factory/llm.py for models.
"""
import argparse
import json
import os
import shutil
import subprocess
import sys

from . import gates as G
from . import llm
from . import manifest as M
from . import outside
from . import tank
from .check import check, errors
from .glb import GLB

C_RED, C_GRN, C_YEL, C_DIM, C_OFF = ('\033[31m', '\033[32m', '\033[33m', '\033[2m', '\033[0m') if sys.stdout.isatty() else ('',) * 5
MARK = {'ok': f'{C_GRN}✓{C_OFF}', 'error': f'{C_RED}✗{C_OFF}', 'warn': f'{C_YEL}!{C_OFF}', 'info': f'{C_DIM}·{C_OFF}', 'waived': f'{C_YEL}~{C_OFF}'}


def emit(obj, as_json, text_fn):
    if as_json:
        print(json.dumps(obj, indent=1))
    else:
        text_fn(obj)


def print_gate(r):
    head = f'{C_GRN}PASS{C_OFF}' if r['ok'] else f'{C_RED}FAIL{C_OFF}'
    print(f"gate into {r['stage']}: {head}")
    for c in r['checks']:
        print(f"  {MARK[c['level']]} {c['name']}" + (f"{C_DIM}  {c['detail']}{C_OFF}" if c['detail'] else ''))


def cmd_status(a):
    rows = []
    for sid in M.all_ids():
        m = M.load(sid)
        rows.append({'id': sid, 'name': m.get('name'), 'class': m['class'], 'stage': m['stage'], 'asset': m.get('asset'),
                     'next': G.next_stage(m), 'model_sha': M.sha(M.asset_path(m))})

    def text(rows):
        if not rows:
            print('no species yet: python3 -m factory new <id> ...'); return
        w = max(len(r['id']) for r in rows)
        print(f"{'species'.ljust(w)}  {'class':12} {'stage':11} {'model':10} next")
        for r in rows:
            print(f"{r['id'].ljust(w)}  {r['class']:12} {r['stage']:11} {(r['asset'] or '-'):10} {r['next'] or '(done)'}")
    emit(rows, a.json, text)
    return 0


def cmd_new(a):
    if os.path.exists(M.path(a.id)):
        print(f'species/{a.id} already exists'); return 1
    m = {'id': a.id, 'name': a.name, 'scientific': a.scientific, 'class': a.cls, 'school': a.school, 'len_cm': a.len_cm,
         'asset': a.asset or a.id.replace('-', '')[:16], 'species_ids': a.species_id or [], 'habitats': a.habitat or [],
         'stage': 'planned', 'history': []}
    m = {k: v for k, v in m.items() if v not in (None, [])} | {'history': []}
    p = M.validate(m)
    if p:
        print('invalid: ' + '; '.join(p)); return 1
    M.add_history(m, 'planned', M.actor(a.by), 'created')
    M.save(m)
    os.makedirs(os.path.join(M.folder(a.id), 'delivery'), exist_ok=True)
    print(f'created species/{a.id}/manifest.yaml (stage planned)')
    print_gate(G.gate(m, 'planned'))
    return 0


def cmd_check(a):
    if a.id:
        m = M.load(a.id)
        cls, school, len_cm, slug = m['class'], m.get('school') or 'solitary', m.get('len_cm'), m.get('asset')
    else:
        if not a.cls:
            print('give --id or --class'); return 2
        cls, school, len_cm, slug = a.cls, a.school, a.len_cm, a.slug
    findings, _ = check(a.glb, cls, school, slug=slug, mode=a.mode, len_cm=len_cm)
    res = {'file': a.glb, 'class': cls, 'school': school, 'mode': a.mode, 'ok': not errors(findings), 'findings': findings}

    def text(r):
        print(f"{r['file']}: {r['class']} ({r['school']}), {r['mode']} mode: " + (f'{C_GRN}PASS{C_OFF}' if r['ok'] else f'{C_RED}FAIL{C_OFF}'))
        for f in r['findings']:
            print(f"  {MARK[f['level']]} {f['code']:16} {f['msg']}")
    emit(res, a.json, text)
    return 0 if res['ok'] else 1


def cmd_gate(a):
    m = M.load(a.id)
    stage = a.stage or G.next_stage(m)
    if not stage:
        print(f'{a.id} is already shipped'); return 0
    r = G.gate(m, stage)
    emit(r, a.json, print_gate)
    return 0 if r['ok'] else 1


def cmd_advance(a):
    m = M.load(a.id)
    stage = G.next_stage(m)
    if not stage:
        print(f'{a.id} is already shipped'); return 0
    r = G.gate(m, stage)
    if not r['ok'] and not a.force:
        emit(r, a.json, print_gate)
        if not a.json:
            print(f'{a.id} stays at {m["stage"]}')
        return 1
    if not r['ok'] and not a.reason:
        print('--force needs --reason'); return 2
    m = M.load(a.id)                      # reload: the integrated gate may have rebuilt things, not the manifest
    m['stage'] = stage
    note = a.note or ''
    if not r['ok']:
        note = f'FORCED past failing gate: {a.reason}' + (f' ({note})' if note else '')
    if stage == 'integrated':
        m['integrated'] = {'asset_sha': M.sha(M.asset_path(m)), 'at': M.now()}
    M.add_history(m, stage, M.actor(a.by), note)
    M.save(m)
    r['advanced_to'] = stage
    emit(r, a.json, lambda r: (print_gate(r), print(f'{a.id} -> {stage}')))
    return 0


def cmd_integrate(a):
    m = M.load(a.id)
    if m['stage'] not in ('built', 'integrated', 'reviewed', 'shipped'):
        print(f'{a.id} is at {m["stage"]}; integrate needs a built delivery (advance to built first)'); return 1
    glb, _ = G.delivery_files(m)
    if not glb or isinstance(glb, list):
        print('no single delivery GLB; set delivery.glb in the manifest'); return 1
    dst = M.asset_path(m)
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    tmp = dst + '.tmp.glb'
    src = glb
    if a.adapt:
        print(f'adapt: {a.adapt}')
        subprocess.run([sys.executable, a.adapt, src, tmp], check=True)
        src = tmp
    if 'EXT_meshopt_compression' in GLB(src).used:
        print('meshopt-compressed: used as delivered (the slimmer cannot read meshopt buffers)')
        shutil.copyfile(src, dst)
    else:
        print('slim: skin weights to bytes, still tracks dropped, normals quantised')
        subprocess.run([sys.executable, os.path.join(M.ROOT, 'tools', 'slim_glb.py'), src, dst, '--qnormals'], check=True)
    if a.patch_materials:
        print('patch materials:', a.patch_materials)
        subprocess.run([sys.executable, os.path.join(M.ROOT, 'tools', 'glb_material_patch.py'), dst, dst, a.patch_materials], check=True)
    if os.path.exists(tmp):
        os.remove(tmp)
    print(f'model: assets/models/{m["asset"]}.glb  {os.path.getsize(dst) / 1e6:.2f} MB  sha {M.sha(dst)}')
    if tank.add_asset_file(m['asset']):
        print(f"listed '{m['asset']}' in Assets.files (src/00-core.js)")
    for s in m.get('species_ids') or []:
        try:
            print(f'species {s}: ' + tank.register_species(s, m['asset'], m['len_cm']))
        except RuntimeError as e:
            print(f'species {s}: {e}')
    r = G.gate(m, 'integrated')
    print_gate(r)
    if r['ok']:
        print(f'next: python3 -m factory advance {a.id}')
    return 0 if r['ok'] else 1


def cmd_review(a):
    m = M.load(a.id)
    cur = M.sha(M.asset_path(m))
    if not cur:
        print('no tank model to review yet'); return 1
    p = os.path.join(M.folder(a.id), 'review.md')
    body = (f'---\nverdict: {a.verdict}\nreviewer: {M.actor(a.by)}\nasset_sha: {cur}\nat: {M.now()}\n---\n\n'
            f'# Review: {m["name"]}\n\n{a.notes or ""}\n')
    open(p, 'w').write(body)
    print(f'wrote species/{a.id}/review.md (verdict {a.verdict}, model {cur})')
    return 0


def cmd_ship(a):
    m = M.load(a.id)
    m['shipped'] = {'version': a.version, 'asset_sha': M.sha(M.asset_path(m)), 'at': M.now(), 'where': a.where}
    M.save(m)
    print(f'recorded ship of {a.id}: {a.version} ({a.where})')
    return 0


def cmd_waive(a):
    m = M.load(a.id)
    m.setdefault('waivers', []).append({'code': a.code, 'reason': a.reason, 'by': M.actor(a.by), 'at': M.now()})
    M.save(m)
    print(f'waived {a.code} for {a.id}: {a.reason}')
    return 0


def cmd_refgen(a):
    m = M.load(a.id)
    provider = a.provider or llm.default_provider()
    try:
        paths = outside.refgen(m, a.view or ['side'], provider, a.model, a.size, a.notes or '', a.by)
    except llm.LLMError as e:
        print(f'refgen: {e}'); return 1
    for p in paths:
        print(f'wrote {os.path.relpath(p, M.ROOT)} (+ .json: prompt, model)')
    print('generated views are layout and texture guides; the real photos stay the reference for anatomy and colour')
    return 0


def cmd_grade(a):
    m = M.load(a.id)
    provider = a.provider or llm.default_provider()
    try:
        plan = outside.grade_plan(m, provider, a.model, a.max_images, not a.no_photos, a.image or [])
    except llm.LLMError as e:
        print(f'grade: {e}'); return 1
    if a.dry_run or not a.json:
        print(f"grade {a.id} with {plan['provider']} {plan['model']}, model sha {plan['asset_sha']}, {a.samples} sample(s)")
        print(f"  renders ({len(plan['renders'])}): " + (', '.join(os.path.relpath(p, M.ROOT) for p in plan['renders'])
              or 'none: put renders in work/renders/ or tank screenshots in work/screens/'))
        print(f"  photos  ({len(plan['refs'])}): " + (', '.join(os.path.basename(p) for p in plan['refs']) +
              '  [sent to the provider; --no-photos keeps them local]' if plan['refs'] else 'none'))
        print(f"  brief: {len(plan['brief'])} characters from goal.md; criteria: {', '.join(plan['criteria'])}")
    if a.dry_run:
        print('dry run: nothing sent' + ('' if llm.has_key(provider) else f' (and no key for {provider} yet)'))
        return 0 if plan['renders'] else 1
    try:
        path, rec = outside.grade(m, plan, a.samples, a.by)
    except llm.LLMError as e:
        print(f'grade: {e}'); return 1
    ag = rec['aggregate']

    def text(rec):
        print(f"{C_GRN + 'PASS' if ag['pass'] else C_RED + 'FAIL'}{C_OFF}  mean {ag['mean']}, min {ag['min']}, "
              f"blind id {'right' if ag['blind_id_top1'] else 'wrong'}, grader verdicts {ag['verdicts']}")
        for k, v in ag['scores'].items():
            print(f'  {v:>3}  {k}')
        for r in ag['reasons']:
            print(f'  {MARK["error"]} {r}')
        fixes = rec['samples'][0]['rubric'].get('top_fixes') or []
        if fixes:
            print('top fixes: ' + ' | '.join(fixes[:3]))
        print(f'wrote {os.path.relpath(path, M.ROOT)}')
    emit(rec, a.json, text)
    return 0 if ag['pass'] else 1


def cmd_build(a):
    ok, log = tank.build()
    print(log)
    return 0 if ok else 1


def cmd_test(a):
    hero = any(M.load(s)['class'] == 'hero-fish' for s in M.all_ids())
    res = tank.tests(hero=hero)
    for name, ok, last in res:
        print(f"  {MARK['ok' if ok else 'error']} {name}  {C_DIM}{last}{C_OFF}")
    return 0 if all(ok for _, ok, _ in res) else 1


def main(argv=None):
    p = argparse.ArgumentParser(prog='python3 -m factory', description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest='cmd', required=True)
    s = sub.add_parser('status'); s.add_argument('--json', action='store_true'); s.set_defaults(fn=cmd_status)
    s = sub.add_parser('new'); s.add_argument('id'); s.add_argument('--name', required=True); s.add_argument('--scientific', required=True)
    s.add_argument('--class', dest='cls', required=True, choices=M.CLASSES); s.add_argument('--school', choices=['solitary', 'group', 'school'])
    s.add_argument('--len-cm', type=float); s.add_argument('--asset'); s.add_argument('--species-id', action='append'); s.add_argument('--habitat', action='append')
    s.add_argument('--by'); s.set_defaults(fn=cmd_new)
    s = sub.add_parser('check'); s.add_argument('glb'); s.add_argument('--id'); s.add_argument('--class', dest='cls', choices=M.CLASSES)
    s.add_argument('--school', default='solitary'); s.add_argument('--len-cm', type=float); s.add_argument('--slug'); s.add_argument('--mode', default='delivery', choices=['delivery', 'tank'])
    s.add_argument('--json', action='store_true'); s.set_defaults(fn=cmd_check)
    s = sub.add_parser('gate'); s.add_argument('id'); s.add_argument('--stage', choices=M.STAGES); s.add_argument('--json', action='store_true'); s.set_defaults(fn=cmd_gate)
    s = sub.add_parser('advance'); s.add_argument('id'); s.add_argument('--by'); s.add_argument('--note'); s.add_argument('--force', action='store_true'); s.add_argument('--reason')
    s.add_argument('--json', action='store_true'); s.set_defaults(fn=cmd_advance)
    s = sub.add_parser('integrate'); s.add_argument('id'); s.add_argument('--adapt'); s.add_argument('--patch-materials'); s.set_defaults(fn=cmd_integrate)
    s = sub.add_parser('review'); s.add_argument('id'); s.add_argument('--verdict', required=True, choices=['pass', 'fail']); s.add_argument('--by'); s.add_argument('--notes'); s.set_defaults(fn=cmd_review)
    s = sub.add_parser('ship'); s.add_argument('id'); s.add_argument('--version', required=True); s.add_argument('--where', default='claude artifact'); s.add_argument('--by'); s.set_defaults(fn=cmd_ship)
    s = sub.add_parser('waive'); s.add_argument('id'); s.add_argument('--code', required=True); s.add_argument('--reason', required=True); s.add_argument('--by'); s.set_defaults(fn=cmd_waive)
    s = sub.add_parser('refgen'); s.add_argument('id'); s.add_argument('--view', action='append', choices=list(outside.VIEWS))
    s.add_argument('--provider', choices=llm.PROVIDERS); s.add_argument('--model'); s.add_argument('--size', default='1536x1024'); s.add_argument('--notes')
    s.add_argument('--by'); s.set_defaults(fn=cmd_refgen)
    s = sub.add_parser('grade'); s.add_argument('id'); s.add_argument('--provider', choices=llm.PROVIDERS); s.add_argument('--model')
    s.add_argument('--samples', type=int, default=1); s.add_argument('--max-images', type=int, default=6); s.add_argument('--no-photos', action='store_true')
    s.add_argument('--image', action='append'); s.add_argument('--dry-run', action='store_true'); s.add_argument('--by'); s.add_argument('--json', action='store_true')
    s.set_defaults(fn=cmd_grade)
    s = sub.add_parser('build'); s.set_defaults(fn=cmd_build)
    s = sub.add_parser('test'); s.set_defaults(fn=cmd_test)
    a = p.parse_args(argv)
    return a.fn(a)


if __name__ == '__main__':
    sys.exit(main())
