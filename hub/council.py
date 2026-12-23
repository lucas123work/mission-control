#!/usr/bin/env python3
"""A second opinion from another AI, for public channel work only: titles, hooks, episode ideas.
  python3 hub/council.py check           which AIs answer from here
  python3 hub/council.py ask PROMPT.txt  asks each one and prints the answers as JSON
Never send anything personal. A free plan may keep what it is sent and learn from it, so prompts that look personal are refused.
No key lives here: the cloud environment adds it to the request on the way out. With no key saved, it says so and stops."""
import json, pathlib, re, sys, urllib.error, urllib.request

GEMINI = 'https://generativelanguage.googleapis.com/v1beta/'
PERSONAL = [(r'[\w.+-]+@[\w-]+\.\w+', 'an email address'), (r'(?<![\d,.])(?:\+44|0)\d[\d ]{8,11}\b', 'a phone number'),
            (r'(?i)\b(?:curriculum vitae|my cv|a-levels?|gcses?|resit|invoice|client|customer|apprenticeship)\b', 'work or school details')]


def personal(text):
    return next((what for pat, what in PERSONAL if re.search(pat, text)), None)


def call(url, body=None):
    req = urllib.request.Request(url, json.dumps(body).encode() if body else None, {'content-type': 'application/json', 'x-goog-api-key': 'set-by-the-environment'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def pick(models):
    """The newest stable Flash model that writes text. Flash is the family with a free plan."""
    best = None
    for m in models:
        name = m.get('name', '')
        v = re.fullmatch(r'models/gemini-(\d+(?:\.\d+)?)-flash(-lite)?', name)
        if v and 'generateContent' in m.get('supportedGenerationMethods', []):
            key = (float(v[1]), not v[2])
            best = max(best or (key, name), (key, name))
    return best[1] if best else None


def why(e):
    if isinstance(e, urllib.error.HTTPError):
        return {400: 'no key saved yet', 401: 'no key saved yet', 403: 'no key saved yet', 404: 'model not found', 429: 'free limit used up for now'}.get(e.code, f'error {e.code}')
    return 'could not be reached'


def gemini(prompt=None):
    try:
        name = pick(call(GEMINI + 'models?pageSize=1000').get('models', []))
        if not name:
            return {'on': False, 'note': 'no free model offered'}
        if prompt is None:
            return {'on': True, 'note': name.split('/')[1]}
        got = call(GEMINI + name + ':generateContent', {'contents': [{'parts': [{'text': prompt}]}]})
        parts = ((got.get('candidates') or [{}])[0].get('content') or {}).get('parts') or []
        text = ''.join(p.get('text', '') for p in parts if not p.get('thought')).strip()
        return {'on': True, 'note': name.split('/')[1], 'text': text} if text else {'on': True, 'note': 'gave no answer'}
    except (urllib.error.URLError, TimeoutError, OSError, ValueError) as e:
        return {'on': False, 'note': why(e)}


def main(args):
    prompt = None
    if args[:1] == ['ask']:
        prompt = pathlib.Path(args[1]).read_text()
        bad = personal(prompt)
        if bad:
            raise SystemExit(f'not sent: the prompt has {bad} in it')
    print(json.dumps({'gemini': {'n': 'Google Gemini', **gemini(prompt)}}, ensure_ascii=False))


if __name__ == '__main__':
    main(sys.argv[1:] or ['check'])
