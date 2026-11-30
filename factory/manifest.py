"""Species manifests: species/<id>/manifest.yaml, the pipeline state every agent and runtime shares.

Schema (keys in order):
  id            folder name, kebab-case (e.g. neon-tetra)
  name          common name
  scientific    accepted scientific name
  class         fish | hero-fish | invertebrate | plant | hardscape   (factory/contracts.yaml)
  school        solitary | group | school     (picks the budget; plants/hardscape: group)
  len_cm        standard length in cm (fish), body length (invertebrates), typical height (plants, hardscape)
  asset         model name: assets/models/<asset>.glb and Assets.files in src/00-core.js
  species_ids   Registry.species ids in src/40-data.js that use the model
  habitats      intended tank setups (informational; the tank's truth is src/40-data.js)
  stage         planned | briefed | built | integrated | reviewed | shipped
  delivery      {glb: path, readme: path} relative to the species folder (default: the single .glb in delivery/)
  waivers       [{code, reason, by, at}]: contract findings accepted on purpose (error -> waived)
  integrated    {asset_sha, at}
  shipped       {version, asset_sha, at, where}
  history       [{stage, at, by, note}]   append-only
"""
import datetime as _dt
import hashlib
import os
import re

import yaml

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SPECIES = os.path.join(ROOT, 'species')
ORDER = ['id', 'name', 'scientific', 'class', 'school', 'len_cm', 'asset', 'species_ids', 'habitats', 'stage',
         'delivery', 'waivers', 'integrated', 'shipped', 'history']
STAGES = ['planned', 'briefed', 'built', 'integrated', 'reviewed', 'shipped']
CLASSES = ['fish', 'hero-fish', 'invertebrate', 'plant', 'hardscape']
ID_RX = re.compile(r'^[a-z0-9]+(-[a-z0-9]+)*$')


def now():
    return _dt.datetime.now(_dt.timezone.utc).replace(microsecond=0).isoformat()


def folder(sid):
    return os.path.join(SPECIES, sid)


def path(sid):
    return os.path.join(folder(sid), 'manifest.yaml')


def all_ids():
    if not os.path.isdir(SPECIES):
        return []
    return sorted(d for d in os.listdir(SPECIES) if os.path.isfile(path(d)))


def load(sid):
    with open(path(sid)) as f:
        m = yaml.safe_load(f) or {}
    problems = validate(m, sid)
    if problems:
        raise ValueError(f'species/{sid}/manifest.yaml: ' + '; '.join(problems))
    return m


def validate(m, sid=None):
    p = []
    for k in ('id', 'name', 'class', 'stage'):
        if not m.get(k):
            p.append(f'missing {k}')
    if sid and m.get('id') != sid:
        p.append(f'id {m.get("id")!r} does not match folder {sid!r}')
    if m.get('id') and not ID_RX.match(m['id']):
        p.append('id must be kebab-case')
    if m.get('class') and m['class'] not in CLASSES:
        p.append(f'class must be one of {CLASSES}')
    if m.get('stage') and m['stage'] not in STAGES:
        p.append(f'stage must be one of {STAGES}')
    if m.get('len_cm') is not None and not (isinstance(m['len_cm'], (int, float)) and m['len_cm'] > 0):
        p.append('len_cm must be a positive number')
    return p


def save(m):
    os.makedirs(folder(m['id']), exist_ok=True)
    ordered = {k: m[k] for k in ORDER if k in m}
    ordered.update({k: v for k, v in m.items() if k not in ordered})
    with open(path(m['id']), 'w') as f:
        f.write(f'# Pipeline state for {m.get("name", m["id"])}. Edit by hand or with `python3 -m factory`; see FACTORY.md.\n')
        yaml.safe_dump(ordered, f, sort_keys=False, allow_unicode=True, width=120)


def asset_path(m):
    return os.path.join(ROOT, 'assets', 'models', f'{m["asset"]}.glb') if m.get('asset') else None


def sha(p):
    if not p or not os.path.isfile(p):
        return None
    return hashlib.sha256(open(p, 'rb').read()).hexdigest()[:12]


def add_history(m, stage, by, note=''):
    m.setdefault('history', []).append({'stage': stage, 'at': now(), 'by': by, 'note': note})


def actor(explicit=None):
    """Who is acting: --by, else $FACTORY_ACTOR (set it per runtime, e.g. 'claude-code', 'managed-agent:integrator')."""
    return explicit or os.environ.get('FACTORY_ACTOR') or 'unknown'
