"""Flag lines where code sits behind a // comment (it would silently never run).
Twice a comment was inserted mid-line and swallowed the statements after it: the water uniforms (whole tank black)
and the occlusion shader's closing brace (shader failed to compile). Run from src/ (tests/smoke.js does this)."""
import re, sys, glob
pat = re.compile(r'(?<![:\'"\\])//(?P<c>.*)')
code_after = re.compile(r'(\b[\w.\]\)]+\s*[-+*/]?=\s*[^=\s][^;]*;)|(\breturn\b[^;]*;)|(;\s*[\w.]+\s*\()')
bad = 0
for f in sorted(glob.glob('*.js')) + glob.glob('index.tpl.html'):
    if f in ('bundle.js',) or f.startswith('models'): continue
    for i, line in enumerate(open(f, encoding='utf8'), 1):
        m = pat.search(line)
        if not m: continue
        if code_after.search(m.group('c')):
            print(f'{f}:{i}: code after // comment: {line.strip()[:160]}'); bad += 1
sys.exit(1 if bad else 0)
