"""Factory self-test: take a made-up species through every stage in a throwaway copy of the repo, including the
cases where a gate must refuse. Also checks that every real species still passes the gates for its current stage.

    python3 tests/factory_test.py          (about 20 s: the integrated gate builds the page and runs the Node tests)
"""
import os
import shutil
import subprocess
import sys
import tempfile
import json

import yaml

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FAILS = []


def run(cwd, *args):
    p = subprocess.run([sys.executable, '-m', 'factory', *args], cwd=cwd, capture_output=True, text=True,
                       env=dict(os.environ, FACTORY_ACTOR='factory-test'))
    return p.returncode, p.stdout + p.stderr


def expect(name, cond, log=''):
    print(('  ok   ' if cond else '  FAIL ') + name)
    if not cond:
        FAILS.append(name)
        print('       ' + log.strip().replace('\n', '\n       ')[-1200:])


def stage(cwd, sid):
    return yaml.safe_load(open(os.path.join(cwd, 'species', sid, 'manifest.yaml')))['stage']


def fake(cwd, mode, log, *args):
    p = subprocess.run([sys.executable, os.path.join(cwd, 'tests', 'fake_llm.py'), mode, log, *args], cwd=cwd, capture_output=True,
                       text=True, env=dict(os.environ, FACTORY_ACTOR='factory-test'))
    return p.returncode, p.stdout + p.stderr


def requests(log):
    r = json.load(open(log)) if os.path.exists(log) else []
    os.path.exists(log) and os.remove(log)
    return r


def texts(req):
    b = req['body']
    parts = b['input'][0]['content'] if 'input' in b else b['contents'][0]['parts']
    return ' '.join(p.get('text', '') for p in parts)


def outside_models(cwd, sp):
    print('outside models (fake provider):')
    log = os.path.join(cwd, 'llm-log.json')
    tiny = bytes.fromhex('89504e470d0a1a0a0000000d4948445200000001000000010806000000')
    c, out = run(cwd, 'grade', 'test-rasbora', '--dry-run')
    expect('grade refuses without renders', c == 1 and 'none' in out, out)
    os.makedirs(os.path.join(sp, 'work', 'renders'))
    os.makedirs(os.path.join(sp, 'references'))
    open(os.path.join(sp, 'work', 'renders', 'side.png'), 'wb').write(tiny)
    open(os.path.join(sp, 'references', 'photo1.png'), 'wb').write(tiny)
    c, out = run(cwd, 'grade', 'test-rasbora', '--dry-run')
    expect('dry run lists renders and photos, sends nothing', c == 0 and 'side.png' in out and 'photo1.png' in out and not os.path.exists(log), out)
    c, out = fake(cwd, 'good', log, 'grade', 'test-rasbora', '--provider', 'openai')
    rq = requests(log)
    ok = len(rq) == 2 and all(r['url'].endswith('/v1/responses') for r in rq)
    fmt = rq[1]['body']['text']['format'] if ok else {}
    expect('openai grade: blind id, then rubric; strict JSON schema', ok and fmt.get('type') == 'json_schema' and fmt.get('strict') is True, out)
    expect('blind identification is not told the species', ok and 'Trigonostigma' not in texts(rq[0]) and 'rasbora' not in texts(rq[0]).lower(), json.dumps(rq[:1])[:600])
    imgs = [c for c in rq[1]['body']['input'][0]['content'] if c['type'] == 'input_image'] if ok else []
    expect('rubric gets the photo and the render as images', len(imgs) == 2 and 'PHOTO 1' in texts(rq[1]) and 'RENDER 1' in texts(rq[1]), out)
    gfiles = os.listdir(os.path.join(sp, 'grades')) if os.path.isdir(os.path.join(sp, 'grades')) else []
    expect('good grade passes and is written', c == 0 and len(gfiles) == 1, out)
    c, out = fake(cwd, 'good', log, 'grade', 'test-rasbora', '--provider', 'openai', '--no-photos')
    rq = requests(log)
    expect('--no-photos keeps photos local', c == 0 and rq and 'PHOTO' not in texts(rq[1]), out)
    c, out = fake(cwd, 'bad', log, 'grade', 'test-rasbora', '--provider', 'gemini')
    rq = requests(log)
    gc = rq[1]['body']['generationConfig'] if len(rq) == 2 else {}
    expect('gemini grade: inline images, JSON schema', len(rq) == 2 and 'generativelanguage' in rq[0]['url'] and
           gc.get('responseMimeType') == 'application/json' and 'responseJsonSchema' in gc and
           any('inline_data' in p for p in rq[1]['body']['contents'][0]['parts']), json.dumps(rq)[:600])
    expect('bad grade fails: wrong blind id and low scores', c == 1 and 'blind identification' in out, out)
    expect('no request carries a key in the body or URL', all('test-key' not in json.dumps(r['body']) + r['url'] for r in rq))
    run(cwd, 'review', 'test-rasbora', '--verdict', 'pass', '--by', 'test')
    c, out = run(cwd, 'gate', 'test-rasbora', '--stage', 'reviewed')
    expect('failing outside grade warns when not required', c == 0 and 'outside grade' in out and 'blind' in out, out)
    cp = os.path.join(cwd, 'factory', 'contracts.yaml')
    orig = open(cp).read()
    open(cp, 'w').write(orig.replace('  required: false', '  required: true'))
    c, out = run(cwd, 'gate', 'test-rasbora', '--stage', 'reviewed')
    expect('failing outside grade blocks when required', c == 1, out)
    fake(cwd, 'good', log, 'grade', 'test-rasbora', '--provider', 'openai')
    requests(log)
    c, out = run(cwd, 'gate', 'test-rasbora', '--stage', 'reviewed')
    expect('a newer passing grade unblocks it', c == 0, out)
    open(cp, 'w').write(orig)
    run(cwd, 'new', 'gen-only', '--name', 'Gen only', '--scientific', 'Trigonostigma heteromorpha', '--class', 'fish', '--school', 'school', '--len-cm', '3')
    gp = os.path.join(cwd, 'species', 'gen-only')
    shutil.copy(os.path.join(sp, 'goal.md'), gp)
    c, out = fake(cwd, 'good', log, 'refgen', 'gen-only', '--view', 'side', '--view', 'top', '--provider', 'openai')
    rq = requests(log)
    side = os.path.join(gp, 'references', 'generated', 'side-openai-1.json')
    expect('refgen writes images with a provenance sidecar', c == 0 and len(rq) == 2 and os.path.isfile(side) and
           json.load(open(side)).get('generated') is True and 'Trigonostigma heteromorpha' in rq[0]['body']['prompt'], out)
    c, out = run(cwd, 'advance', 'gen-only')
    expect('briefed refused with generated images only', c == 1 and "can't be the references" in out, out)
    open(os.path.join(gp, 'references', 'photo.jpg'), 'wb').write(tiny)
    c, out = run(cwd, 'advance', 'gen-only')
    expect('briefed once a real photo is there', c == 0, out)
    c, out = fake(cwd, 'good', log, 'refgen', 'gen-only', '--provider', 'gemini', '--model', 'some-image-model')
    rq = requests(log)
    expect('refgen on gemini asks for an image response', c == 0 and rq and rq[0]['body']['generationConfig']['responseModalities'] == ['TEXT', 'IMAGE'], out)


def main():
    print('real species, gate for their current stage:')
    code, out = run(ROOT, 'status', '--json')
    for r in json.loads(out):
        c, log = run(ROOT, 'gate', r['id'], '--stage', r['stage'])
        expect(f"{r['id']} passes its {r['stage']} gate", c == 0, log)

    tmp = tempfile.mkdtemp(prefix='factory-test-')
    try:
        shutil.copytree(ROOT, os.path.join(tmp, 'repo'), ignore=shutil.ignore_patterns('.git', 'dist', '__pycache__'))
        cwd = os.path.join(tmp, 'repo')
        sp = os.path.join(cwd, 'species', 'test-rasbora')
        print('dry run through every stage:')
        c, log = run(cwd, 'new', 'test-rasbora', '--name', 'Test rasbora', '--scientific', 'Trigonostigma heteromorpha', '--class', 'fish',
                     '--school', 'school', '--len-cm', '3', '--asset', 'testras', '--species-id', 'harlequin')
        expect('new', c == 0 and stage(cwd, 'test-rasbora') == 'planned', log)
        c, log = run(cwd, 'advance', 'test-rasbora')
        expect('briefed refused without goal.md', c == 1 and stage(cwd, 'test-rasbora') == 'planned', log)
        shutil.copy(os.path.join(cwd, 'species', 'betta-black-crowntail', 'goal.md'), os.path.join(sp, 'goal.md'))
        t = open(os.path.join(sp, 'goal.md')).read().replace('Betta splendens', 'Trigonostigma heteromorpha')
        open(os.path.join(sp, 'goal.md'), 'w').write(t)
        c, log = run(cwd, 'advance', 'test-rasbora')
        expect('briefed', c == 0 and stage(cwd, 'test-rasbora') == 'briefed', log)
        c, log = run(cwd, 'advance', 'test-rasbora')
        expect('built refused without delivery', c == 1, log)
        d = os.path.join(sp, 'delivery')
        shutil.copy(os.path.join(cwd, 'assets', 'models', 'harlequin.glb'), os.path.join(d, 'Test_Realtime.glb'))
        shutil.copy(os.path.join(cwd, 'species', 'harlequin-rasbora', 'delivery', 'README.md'), d)
        open(os.path.join(d, 'Test_Master.blend'), 'w').close()
        c, log = run(cwd, 'advance', 'test-rasbora')
        expect('built refused with a .blend in delivery/', c == 1 and 'no masters' in log, log)
        os.remove(os.path.join(d, 'Test_Master.blend'))
        c, log = run(cwd, 'check', os.path.join(d, 'Test_Realtime.glb'), '--class', 'fish', '--school', 'school', '--len-cm', '30')
        expect('check catches wrong real size (SL 30 cm vs a 3.9 cm model)', c == 1 and 'units.size' in log, log)
        c, log = run(cwd, 'advance', 'test-rasbora')
        expect('built', c == 0 and stage(cwd, 'test-rasbora') == 'built', log)
        c, log = run(cwd, 'integrate', 'test-rasbora')
        expect('integrate (copy, register, build, test)', c == 0 and os.path.isfile(os.path.join(cwd, 'assets', 'models', 'testras.glb')), log)
        c, log = run(cwd, 'advance', 'test-rasbora')
        expect('integrated', c == 0 and stage(cwd, 'test-rasbora') == 'integrated', log)
        outside_models(cwd, sp)
        run(cwd, 'review', 'test-rasbora', '--verdict', 'fail', '--by', 'test')
        c, log = run(cwd, 'advance', 'test-rasbora')
        expect('reviewed refused on verdict fail', c == 1, log)
        run(cwd, 'review', 'test-rasbora', '--verdict', 'pass', '--by', 'test')
        c, log = run(cwd, 'advance', 'test-rasbora')
        expect('reviewed', c == 0 and stage(cwd, 'test-rasbora') == 'reviewed', log)
        c, log = run(cwd, 'advance', 'test-rasbora')
        expect('shipped refused without a ship record', c == 1, log)
        run(cwd, 'ship', 'test-rasbora', '--version', 'test-1', '--where', 'nowhere')
        c, log = run(cwd, 'advance', 'test-rasbora')
        expect('shipped', c == 0 and stage(cwd, 'test-rasbora') == 'shipped', log)
        subprocess.run([sys.executable, 'tools/glb_material_patch.py', 'assets/models/testras.glb', 'assets/models/testras.glb',
                        '{"fin": {"roughnessFactor": 0.5}}'], cwd=cwd, capture_output=True)
        c, log = run(cwd, 'gate', 'test-rasbora', '--stage', 'reviewed')
        expect('review goes stale when the model changes', c == 1 and 'current model' in log, log)
        run(cwd, 'new', 'forced-fish', '--name', 'Forced', '--scientific', 'Testus forcei', '--class', 'fish', '--school', 'school', '--len-cm', '3')
        c, log = run(cwd, 'advance', 'forced-fish', '--force')
        expect('force without a reason is refused', c != 0 and stage(cwd, 'forced-fish') == 'planned', log)
        c, log = run(cwd, 'advance', 'forced-fish', '--force', '--reason', 'experiment')
        h = yaml.safe_load(open(os.path.join(cwd, 'species', 'forced-fish', 'manifest.yaml')))['history'][-1]
        expect('forced advance is recorded as forced', c == 0 and stage(cwd, 'forced-fish') == 'briefed' and 'FORCED' in h['note'], log)
        print('Claude Code hooks:')
        env = dict(os.environ, CLAUDE_PROJECT_DIR=cwd)
        hk = lambda name, payload: subprocess.run(['node', os.path.join(cwd, 'factory', 'hooks', name)], input=payload, text=True,
                                                  capture_output=True, env=env, cwd=cwd)
        r = hk('session_status.js', '{}')
        expect('session start prints factory status', r.returncode == 0 and 'test-rasbora' in r.stdout, r.stdout + r.stderr)
        r = hk('lint_on_edit.js', '{"tool_name":"Edit","tool_input":{"file_path":"src/45-sound.js"}}')
        expect('lint hook passes clean src', r.returncode == 0, r.stderr)
        with open(os.path.join(cwd, 'src', '45-sound.js'), 'a') as f:
            f.write('\nx = 1;   // comment then hidden code y = 2;\n')
        r = hk('lint_on_edit.js', '{"tool_name":"Edit","tool_input":{"file_path":"src/45-sound.js"}}')
        expect('lint hook flags code behind a comment', r.returncode == 2 and '45-sound.js' in r.stderr, r.stderr)
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
    print(f'\n{"PASS" if not FAILS else "FAIL"}: {len(FAILS)} failures')
    return 1 if FAILS else 0


if __name__ == '__main__':
    sys.exit(main())
