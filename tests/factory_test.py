"""Factory self-test: take a made-up species through every stage in a throwaway copy of the repo, including the
cases where a gate must refuse. Also checks that every real species still passes the gates for its current stage.

    python3 tests/factory_test.py          (about 20 s: the integrated gate builds the page and runs the Node tests)
"""
import os
import shutil
import subprocess
import sys
import tempfile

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


def main():
    print('real species, gate for their current stage:')
    code, out = run(ROOT, 'status', '--json')
    import json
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
