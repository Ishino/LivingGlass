"""Outside models for the factory: OpenAI and Google Gemini over plain HTTPS (no SDKs, standard library only).

Two jobs:
  json_call(...)       a vision model returns JSON that matches a schema (the grader)
  generate_image(...)  an image model returns a PNG (generated reference views)

Keys come from the environment and are never written anywhere:
  OPENAI_API_KEY       https://platform.openai.com (a ChatGPT subscription doesn't include API access)
  GEMINI_API_KEY       https://aistudio.google.com  (GOOGLE_API_KEY also works)

Models default to these and can be changed per run with --model, or for every run with the variables:
  FACTORY_OPENAI_MODEL        grader on OpenAI          default gpt-5.6
  FACTORY_GEMINI_MODEL        grader on Gemini          default gemini-3.6-flash
  FACTORY_OPENAI_IMAGE_MODEL  reference images          default gpt-image-2
  FACTORY_GEMINI_IMAGE_MODEL  reference images (Gemini) no default: name the model
"""
import base64
import io
import json
import mimetypes
import os
import urllib.error
import urllib.request

DEFAULTS = {
    ('openai', 'grade'): ('FACTORY_OPENAI_MODEL', 'gpt-5.6'),
    ('gemini', 'grade'): ('FACTORY_GEMINI_MODEL', 'gemini-3.6-flash'),
    ('openai', 'image'): ('FACTORY_OPENAI_IMAGE_MODEL', 'gpt-image-2'),
    ('gemini', 'image'): ('FACTORY_GEMINI_IMAGE_MODEL', None),
}
PROVIDERS = ('openai', 'gemini')
MAX_SIDE = 1568           # images are downscaled to this (longest side) before sending, when Pillow is installed
TIMEOUT = 240


class LLMError(RuntimeError):
    pass


def model_for(provider, job, explicit=None):
    var, default = DEFAULTS[(provider, job)]
    m = explicit or os.environ.get(var) or default
    if not m:
        raise LLMError(f'name a model: --model, or set {var}')
    return m


def key_for(provider):
    names = ['OPENAI_API_KEY'] if provider == 'openai' else ['GEMINI_API_KEY', 'GOOGLE_API_KEY']
    for n in names:
        if os.environ.get(n):
            return os.environ[n]
    raise LLMError(f'no API key: set {" or ".join(names)} in your environment (never in a committed file)')


def has_key(provider):
    try:
        key_for(provider)
        return True
    except LLMError:
        return False


def default_provider():
    p = os.environ.get('FACTORY_GRADER')
    if p in PROVIDERS:
        return p
    return next((p for p in PROVIDERS if has_key(p)), 'openai')


def _post(url, headers, body):
    """The one network call. Tests replace this function."""
    req = urllib.request.Request(url, data=json.dumps(body).encode(), headers={'Content-Type': 'application/json', **headers})
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
            return json.loads(r.read())
    except urllib.error.HTTPError as e:
        detail = e.read().decode(errors='replace')[:800]
        raise LLMError(f'{url.split("?")[0]} -> HTTP {e.code}: {detail}') from None
    except urllib.error.URLError as e:
        raise LLMError(f'{url.split("?")[0]} unreachable: {e.reason}') from None


def image_bytes(path):
    """(bytes, mime) for an image file, downscaled to MAX_SIDE as JPEG when Pillow is available."""
    raw = open(path, 'rb').read()
    mime = mimetypes.guess_type(path)[0] or 'image/png'
    try:
        from PIL import Image
        im = Image.open(io.BytesIO(raw))
        if max(im.size) > MAX_SIDE or mime not in ('image/png', 'image/jpeg', 'image/webp'):
            im.thumbnail((MAX_SIDE, MAX_SIDE))
            buf = io.BytesIO()
            im.convert('RGB').save(buf, 'JPEG', quality=90)
            return buf.getvalue(), 'image/jpeg'
    except Exception:
        pass
    return raw, mime


def _openai_json(model, system, parts, schema, name):
    content = []
    for kind, val in parts:
        if kind == 'text':
            content.append({'type': 'input_text', 'text': val})
        else:
            b, mime = image_bytes(val)
            content.append({'type': 'input_image', 'image_url': f'data:{mime};base64,{base64.b64encode(b).decode()}', 'detail': 'high'})
    body = {'model': model, 'instructions': system, 'input': [{'role': 'user', 'content': content}],
            'text': {'format': {'type': 'json_schema', 'name': name, 'schema': schema, 'strict': True}}}
    r = _post('https://api.openai.com/v1/responses', {'Authorization': f'Bearer {key_for("openai")}'}, body)
    for item in r.get('output') or []:
        for c in item.get('content') or []:
            if c.get('type') == 'refusal':
                raise LLMError(f'model refused: {c.get("refusal")}')
            if c.get('type') == 'output_text':
                return json.loads(c['text']), r.get('usage')
    raise LLMError(f'no text in the response: {json.dumps(r)[:400]}')


def _gemini_json(model, system, parts, schema, name):
    gparts = []
    for kind, val in parts:
        if kind == 'text':
            gparts.append({'text': val})
        else:
            b, mime = image_bytes(val)
            gparts.append({'inline_data': {'mime_type': mime, 'data': base64.b64encode(b).decode()}})
    body = {'system_instruction': {'parts': [{'text': system}]}, 'contents': [{'role': 'user', 'parts': gparts}],
            'generationConfig': {'responseMimeType': 'application/json', 'responseJsonSchema': schema}}
    url = f'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent'
    r = _post(url, {'x-goog-api-key': key_for('gemini')}, body)
    cands = r.get('candidates') or []
    if not cands:
        raise LLMError(f'no candidates (blocked?): {json.dumps(r.get("promptFeedback") or r)[:400]}')
    text = ''.join(p.get('text', '') for p in (cands[0].get('content') or {}).get('parts') or [])
    if not text:
        raise LLMError(f'empty response, finishReason {cands[0].get("finishReason")}')
    return json.loads(text), r.get('usageMetadata')


def json_call(provider, model, system, parts, schema, name='result'):
    """parts: [('text', str) | ('image', path)]. Returns (parsed JSON, usage)."""
    if provider == 'openai':
        return _openai_json(model, system, parts, schema, name)
    if provider == 'gemini':
        return _gemini_json(model, system, parts, schema, name)
    raise LLMError(f'unknown provider {provider!r}')


def generate_image(provider, model, prompt, size='1536x1024'):
    """Returns PNG (or JPEG) bytes."""
    if provider == 'openai':
        body = {'model': model, 'prompt': prompt, 'size': size, 'n': 1}
        r = _post('https://api.openai.com/v1/images/generations', {'Authorization': f'Bearer {key_for("openai")}'}, body)
        data = (r.get('data') or [{}])[0]
        if not data.get('b64_json'):
            raise LLMError(f'no image in the response: {json.dumps(r)[:400]}')
        return base64.b64decode(data['b64_json'])
    if provider == 'gemini':
        body = {'contents': [{'role': 'user', 'parts': [{'text': prompt}]}],
                'generationConfig': {'responseModalities': ['TEXT', 'IMAGE']}}
        url = f'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent'
        r = _post(url, {'x-goog-api-key': key_for('gemini')}, body)
        for c in r.get('candidates') or []:
            for p in (c.get('content') or {}).get('parts') or []:
                d = p.get('inline_data') or p.get('inlineData')
                if d and d.get('data'):
                    return base64.b64decode(d['data'])
        raise LLMError(f'no image in the response: {json.dumps(r)[:400]}')
    raise LLMError(f'unknown provider {provider!r}')
