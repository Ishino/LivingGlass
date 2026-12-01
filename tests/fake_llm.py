"""Run the factory CLI with the outside models replaced by canned answers, recording every request.

    python3 tests/fake_llm.py <good|bad> <log.json> <factory args...>

`good` names the species right and scores 4 everywhere; `bad` names a look-alike and scores 2. The requests (URL,
headers without keys, body with images shortened) are appended to log.json, so tests can check what would be sent.
"""
import base64
import io
import json
import os
import sys

sys.path.insert(0, os.getcwd())
from factory import llm  # noqa: E402

mode, log_path, args = sys.argv[1], sys.argv[2], sys.argv[3:]
PNG = base64.b64encode(bytes.fromhex(
    '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8cfc0f01f0005000201'
    'b2a8c5a40000000049454e44ae426082')).decode()


def shorten(o):
    if isinstance(o, dict):
        return {k: shorten(v) for k, v in o.items()}
    if isinstance(o, list):
        return [shorten(v) for v in o]
    if isinstance(o, str) and len(o) > 300 and ('base64' in o[:40] or o[:4] in ('/9j/', 'iVBO')):
        return o[:40] + '...'
    return o


def answer(url, body):
    if 'images/generations' in url:
        return {'data': [{'b64_json': PNG}]}
    gem = 'generativelanguage' in url
    if gem and 'responseModalities' in body.get('generationConfig', {}):
        return {'candidates': [{'content': {'parts': [{'inline_data': {'mime_type': 'image/png', 'data': PNG}}]}}]}
    schema = body['generationConfig']['responseJsonSchema'] if gem else body['text']['format']['schema']
    sci, common = ('Trigonostigma heteromorpha', 'Harlequin rasbora') if mode == 'good' else ('Trigonostigma espei', 'Lambchop rasbora')
    if 'candidates' in schema['properties']:
        out = {'candidates': [{'common_name': common, 'scientific_name': sci, 'confidence': 0.8}], 'reasoning': 'fake'}
    else:
        sc = 4 if mode == 'good' else 2
        names = ['species identity', 'proportions', 'colour and pattern', 'fins', 'eye', 'materials']
        out = {'criteria': [{'criterion': n, 'score': sc, 'evidence': 'RENDER 1 vs PHOTO 1', 'issues': []} for n in names],
               'verdict': 'pass' if mode == 'good' else 'fail', 'summary': 'fake', 'top_fixes': ['a', 'b', 'c']}
    text = json.dumps(out)
    if gem:
        return {'candidates': [{'content': {'parts': [{'text': text}]}, 'finishReason': 'STOP'}], 'usageMetadata': {}}
    return {'output': [{'type': 'message', 'content': [{'type': 'output_text', 'text': text}]}], 'usage': {}}


def fake_post(url, headers, body):
    log = json.load(open(log_path)) if os.path.exists(log_path) else []
    log.append({'url': url, 'headers': sorted(headers), 'body': shorten(body)})
    json.dump(log, open(log_path, 'w'), indent=1)
    return answer(url, body)


llm._post = fake_post
os.environ.setdefault('OPENAI_API_KEY', 'test-key')
os.environ.setdefault('GEMINI_API_KEY', 'test-key')
from factory.__main__ import main  # noqa: E402
sys.exit(main(args))
