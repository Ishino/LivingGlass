"""Outside models in the pipeline: generated reference views (refgen) and an independent grader (grade).

Reference photos live in species/<id>/references/ (gitignored, private). Generated views go to
species/<id>/references/generated/, each with a JSON sidecar saying how it was made. Generated images help with what
photos rarely give you (clean orthographic views, flat light for texture painting), but they can be confidently wrong
about anatomy, so they never count as references: the briefed gate wants real photos, and the grader only ever
compares the model with real photos.

Grades go to species/<id>/grades/<time>-<provider>.json, tied to the model's asset_sha like review.md. The reviewed
gate reads the latest one; factory/contracts.yaml `grading` says whether a passing grade is required.
"""
import datetime as _dt
import glob
import hashlib
import json
import os
import re
import statistics

import yaml

from . import llm
from . import manifest as M

IMG_EXT = ('.jpg', '.jpeg', '.png', '.webp')

VIEWS = {
    'side': 'a strict lateral view of the left side, head pointing right, body level, every fin spread',
    'top': 'a strict dorsal view from directly above, head pointing right, fins spread',
    'front': 'a strict frontal view, head-on, the fish facing the viewer at eye level',
    'fins': 'a lateral view with every fin fully spread and sharp, so the fin rays and their count are clear',
    'texture': 'a flat, evenly lit lateral close-up of the mid-body scales and colour pattern, filling the frame',
}

CRITERIA = [
    ('species identity', 'Would an aquarist name this species, and not a look-alike, from the model alone?'),
    ('proportions', 'Body depth, head size, snout, peduncle and overall outline against the photos.'),
    ('colour and pattern', 'Hue, saturation, markings, iridescence and where they sit on the body.'),
    ('fins', 'Shape, size, placement, transparency and ray structure of every fin.'),
    ('eye', 'Size, position, iris colour, and whether it reads as wet and alive.'),
    ('materials', 'Under the tank light: wet scales, sheen, translucency; not plastic, not chrome.'),
]


# --- references -------------------------------------------------------------------------------------------------

def ref_dir(sid):
    return os.path.join(M.folder(sid), 'references')


def real_refs(sid):
    d = ref_dir(sid)
    return sorted(f for f in glob.glob(os.path.join(d, '*')) if f.lower().endswith(IMG_EXT))


def generated_refs(sid):
    return sorted(f for f in glob.glob(os.path.join(ref_dir(sid), 'generated', '*')) if f.lower().endswith(IMG_EXT))


def _section(text, heading_rx, cap):
    """The body of the first markdown section whose heading matches, up to the next heading of the same or higher level."""
    lines = text.splitlines()
    for i, l in enumerate(lines):
        mt = re.match(r'^(#+)\s*(.*)', l)
        if mt and re.search(heading_rx, mt.group(2), re.I):
            level, out = len(mt.group(1)), []
            for l2 in lines[i + 1:]:
                m2 = re.match(r'^(#+)\s', l2)
                if m2 and len(m2.group(1)) <= level:
                    break
                out.append(l2)
            return '\n'.join(out).strip()[:cap]
    return ''


def _goal(sid):
    p = os.path.join(M.folder(sid), 'goal.md')
    return open(p).read() if os.path.isfile(p) else ''


def refgen_prompt(m, view, notes=''):
    ident = _section(_goal(m['id']), r'(right species|identif|look-?alike)', 1200)
    parts = [f'Scientific reference image of an adult {m["name"]} ({m.get("scientific")}), standard length about {m.get("len_cm")} cm.',
             VIEWS[view].capitalize() + '.',
             'Neutral mid-grey seamless background, soft even studio light with no harsh shadows or hot spots, sharp focus, '
             'true-to-life colour, orthographic look with no perspective distortion. The whole animal in frame. '
             'No text, labels, scale bars, water, plants or other animals.']
    if ident:
        parts.append('Identifying features to get right: ' + re.sub(r'\s+', ' ', ident))
    if notes:
        parts.append(notes)
    return '\n'.join(parts)


def refgen(m, views, provider, model=None, size='1536x1024', notes='', by=None):
    model = llm.model_for(provider, 'image', model)
    out_dir = os.path.join(ref_dir(m['id']), 'generated')
    os.makedirs(out_dir, exist_ok=True)
    written = []
    for view in views:
        prompt = refgen_prompt(m, view, notes)
        data = llm.generate_image(provider, model, prompt, size)
        n = len(glob.glob(os.path.join(out_dir, f'{view}-{provider}-*.png'))) + 1
        path = os.path.join(out_dir, f'{view}-{provider}-{n}.png')
        open(path, 'wb').write(data)
        side = {'generated': True, 'view': view, 'provider': provider, 'model': model, 'size': size, 'prompt': prompt,
                'at': M.now(), 'by': M.actor(by),
                'use': 'layout and texture guide only; not a reference for anatomy or colour (compare with real photos)'}
        json.dump(side, open(path[:-4] + '.json', 'w'), indent=1)
        written.append(path)
    return written


# --- grading ----------------------------------------------------------------------------------------------------

def _obj(props, required=None):
    return {'type': 'object', 'properties': props, 'required': required or list(props), 'additionalProperties': False}


ID_SCHEMA = _obj({'candidates': {'type': 'array', 'items': _obj({
    'common_name': {'type': 'string'}, 'scientific_name': {'type': 'string'}, 'confidence': {'type': 'number'}})},
    'reasoning': {'type': 'string'}})

RUBRIC_SCHEMA = _obj({
    'criteria': {'type': 'array', 'items': _obj({
        'criterion': {'type': 'string'}, 'score': {'type': 'integer'}, 'evidence': {'type': 'string'},
        'issues': {'type': 'array', 'items': {'type': 'string'}}})},
    'verdict': {'type': 'string', 'enum': ['pass', 'fail']},
    'summary': {'type': 'string'},
    'top_fixes': {'type': 'array', 'items': {'type': 'string'}}})

ID_SYSTEM = ('You identify aquarium animals from images of 3D models. Name the species you see, most likely first, up to '
             'three candidates, each with a confidence from 0 to 1. Judge only what is visible. Do not guess from style '
             'or context, and say so in the reasoning if the images are not enough.')

RUBRIC_SYSTEM = (
    'You are a strict reviewer for a photoreal real-time aquarium. You compare renders of a 3D model with real '
    'photographs of the species and grade how faithful the model is. The photos are the truth; the brief says what '
    'matters for this species. Score each criterion as an integer: 5 indistinguishable from the photos at aquarium '
    'viewing distance; 4 small differences an aquarist would notice only on close inspection; 3 clearly right species, '
    'with visible errors; 2 wrong in ways that hurt identification or realism; 1 badly wrong; 0 cannot be judged from '
    'these images. Cite what you see in the evidence, naming the image (RENDER n or PHOTO n). Do not reward polish, '
    'lighting or render quality that the photos do not support. Verdict pass only if every judged criterion scores 3 or '
    'more and the model would read as this species in a tank. top_fixes: the three changes that would most improve '
    'fidelity, most important first, concrete enough for a 3D artist.')


def evidence(sid, extra=()):
    w = os.path.join(M.folder(sid), 'work')
    renders = sorted(f for d in ('renders', 'screens') for f in glob.glob(os.path.join(w, d, '*')) if f.lower().endswith(IMG_EXT))
    return renders + [e for e in extra if os.path.isfile(e)], real_refs(sid)


def _fsha(p):
    return hashlib.sha256(open(p, 'rb').read()).hexdigest()[:12]


def grade_plan(m, provider, model=None, max_images=6, with_refs=True, extra=()):
    renders, refs = evidence(m['id'], extra)
    renders, refs = renders[:max_images], (refs[:max_images] if with_refs else [])
    goal = _goal(m['id'])
    brief = '\n\n'.join(s for s in (_section(goal, r'(right species|identif|look-?alike)', 2500),
                                    _section(goal, r'validat', 2500)) if s)
    return {'species': m['id'], 'name': m['name'], 'scientific': m.get('scientific'), 'provider': provider,
            'model': llm.model_for(provider, 'grade', model), 'renders': renders, 'refs': refs, 'brief': brief,
            'criteria': [c for c, _ in CRITERIA], 'asset_sha': M.sha(M.asset_path(m))}


def _rubric_parts(plan):
    parts = [('text', f'Species: {plan["name"]} ({plan["scientific"]}).')]
    if plan['brief']:
        parts.append(('text', 'From the brief:\n' + plan['brief']))
    parts.append(('text', 'Criteria, grade every one, in this order:\n' + '\n'.join(f'- {c}: {d}' for c, d in CRITERIA)))
    for i, p in enumerate(plan['refs'], 1):
        parts += [('text', f'PHOTO {i} (real photograph of the species):'), ('image', p)]
    if not plan['refs']:
        parts.append(('text', 'No photographs are attached: grade against your own knowledge of the species and say so.'))
    for i, p in enumerate(plan['renders'], 1):
        parts += [('text', f'RENDER {i} (the 3D model being graded):'), ('image', p)]
    return parts


def _matches(cand, m):
    sci = (m.get('scientific') or '').lower().split()[:2]
    got = (cand.get('scientific_name') or '').lower()
    return (bool(sci) and all(w in got for w in sci)) or m['name'].lower() in (cand.get('common_name') or '').lower()


def grading_rules():
    c = yaml.safe_load(open(os.path.join(M.ROOT, 'factory', 'contracts.yaml'))) or {}
    g = {'required': False, 'min_mean': 3.5, 'min_criterion': 3, 'blind_id': True}
    g.update(c.get('grading') or {})
    return g


def aggregate(samples, m, rules):
    by = {}
    for s in samples:
        for c in s['rubric']['criteria']:
            by.setdefault(c['criterion'].lower(), []).append(max(0, min(5, int(c['score']))))
    medians = {k: statistics.median(v) for k, v in by.items()}
    judged = [v for v in medians.values() if v > 0]
    ident = [bool(s['blind_id']['candidates']) and _matches(s['blind_id']['candidates'][0], m) for s in samples]
    votes = [s['rubric']['verdict'] for s in samples]
    agg = {'scores': medians, 'mean': round(sum(judged) / len(judged), 2) if judged else 0,
           'min': min(judged) if judged else 0, 'blind_id_top1': sum(ident) * 2 > len(ident),
           'verdicts': votes, 'model_verdict': 'pass' if votes.count('pass') * 2 > len(votes) else 'fail'}
    reasons = []
    if not judged:
        reasons.append('nothing could be judged')
    if medians.get('species identity', 0) == 0:
        reasons.append('species identity not judged')
    if agg['mean'] < rules['min_mean']:
        reasons.append(f'mean {agg["mean"]} < {rules["min_mean"]}')
    if judged and agg['min'] < rules['min_criterion']:
        low = ', '.join(k for k, v in medians.items() if 0 < v < rules['min_criterion'])
        reasons.append(f'{low} below {rules["min_criterion"]}')
    if rules['blind_id'] and not agg['blind_id_top1']:
        reasons.append('blind identification missed the species')
    if agg['model_verdict'] != 'pass':
        reasons.append('the grader said fail')
    agg['pass'], agg['reasons'] = not reasons, reasons
    return agg


def grade(m, plan, samples=1, by=None):
    if not plan['renders']:
        raise llm.LLMError('nothing to grade: put renders in species/<id>/work/renders/ or tank screenshots in work/screens/ (or pass --image)')
    out = []
    for _ in range(samples):
        bid, u1 = llm.json_call(plan['provider'], plan['model'], ID_SYSTEM,
                                [('text', 'Which species is this?')] + [('image', p) for p in plan['renders']], ID_SCHEMA, 'identification')
        rub, u2 = llm.json_call(plan['provider'], plan['model'], RUBRIC_SYSTEM, _rubric_parts(plan), RUBRIC_SCHEMA, 'grade')
        out.append({'blind_id': bid, 'rubric': rub, 'usage': [u1, u2]})
    rules = grading_rules()
    rec = {'species': m['id'], 'asset_sha': plan['asset_sha'], 'provider': plan['provider'], 'model': plan['model'],
           'at': M.now(), 'by': M.actor(by), 'rules': rules,
           'inputs': {'renders': [{'file': os.path.relpath(p, M.ROOT), 'sha': _fsha(p)} for p in plan['renders']],
                      'photos': [{'file': os.path.relpath(p, M.ROOT), 'sha': _fsha(p)} for p in plan['refs']]},
           'aggregate': aggregate(out, m, rules), 'samples': out}
    d = os.path.join(M.folder(m['id']), 'grades')
    os.makedirs(d, exist_ok=True)
    t = _dt.datetime.now(_dt.timezone.utc)
    rec['at'] = t.isoformat()
    stamp = t.strftime('%Y%m%dT%H%M%S%fZ')
    path, n = os.path.join(d, f'{stamp}-{plan["provider"]}.json'), 1
    while os.path.exists(path):
        n += 1
        path = os.path.join(d, f'{stamp}-{plan["provider"]}-{n}.json')
    json.dump(rec, open(path, 'w'), indent=1)
    return path, rec


def latest_grade(sid, asset_sha):
    """The most recent grade of this model, or None."""
    best = None
    for p in glob.glob(os.path.join(M.folder(sid), 'grades', '*.json')):
        try:
            g = json.load(open(p))
        except ValueError:
            continue
        if g.get('asset_sha') == asset_sha and (best is None or (g.get('at', ''), os.path.basename(p)) > (best[1].get('at', ''), os.path.basename(best[0]))):
            best = (p, g)
    return best
