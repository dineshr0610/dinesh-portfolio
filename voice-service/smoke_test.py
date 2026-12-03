"""Checks a deployed (or local) voice service against the API contract. Standard library only.

  VOICE_API_TOKEN=... python smoke_test.py https://<service-url>          (PowerShell: $env:VOICE_API_TOKEN='...')
Never prints the token.
"""
import json
import os
import sys
import time
import urllib.error
import urllib.request

URL = (sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:7860').rstrip('/')
TOKEN = os.environ.get('VOICE_API_TOKEN', '')
failures = 0


def call(path, body=None, token=TOKEN, timeout=120, raw=None, headers=None):
    data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    h = {'Content-Type': 'application/json', **(headers or {})}
    if token:
        h['Authorization'] = f'Bearer {token}'
    req = urllib.request.Request(URL + path, data=data, headers=h, method='POST' if data is not None else 'GET')
    t0 = time.time()
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, r.headers, r.read(), time.time() - t0
    except urllib.error.HTTPError as e:
        return e.code, e.headers, e.read(), time.time() - t0


def check(name, ok, info=''):
    global failures
    failures += 0 if ok else 1
    print(f"{'PASS' if ok else 'FAIL'}  {name}  {info}")


deadline = time.time() + 180
while True:                                    # the container may still be starting: wait for it to listen
    try:
        s, _, b, dt = call('/health', token='', timeout=5)
        break
    except (urllib.error.URLError, ConnectionError, TimeoutError):
        if time.time() > deadline:
            raise
        time.sleep(2)
check('health (no auth)', s == 200, f'{dt:.1f}s {b[:80]!r}')
while time.time() < deadline:
    s, _, _, _ = call('/ready', token='')
    if s == 200:
        break
    time.sleep(3)
check('ready', s == 200)

stamp = str(int(time.time()))
for v in ('chitti', '2point0'):
    s, h, b, dt = call('/tts', {'text': f'Hello, I am the {v} voice test {stamp}.', 'voice': v, 'lang': 'en'})
    check(f'tts {v} (new sentence)', s == 200 and h.get('Content-Type', '').startswith('audio/mpeg') and len(b) > 1000,
          f'{s} {len(b)} bytes {dt:.1f}s')
    s, h, b, dt = call('/tts', {'text': f'Hello, I am the {v} voice test {stamp}.', 'voice': v, 'lang': 'en'})
    check(f'tts {v} (cached)', s == 200 and h.get('X-Cache') == 'HIT', f'{dt:.2f}s')

s, *_ = call('/tts', {'text': 'hi', 'voice': 'chitti'}, token='')
check('no token -> 401', s == 401, str(s))
s, *_ = call('/tts', {'text': 'hi', 'voice': 'chitti'}, token='wrong-token')
check('wrong token -> 401', s == 401, str(s))
s, *_ = call('/tts', {'text': 'hi', 'voice': 'robot'})
check('unknown voice -> 400', s == 400, str(s))
s, *_ = call('/tts', {'text': 'x' * 401, 'voice': 'chitti'})
check('too long -> 400', s == 400, str(s))
s, *_ = call('/tts', {'text': '!!!', 'voice': 'chitti'})
check('no letters -> 400', s == 400, str(s))
s, *_ = call('/tts', {'text': 'hi', 'voice': 'chitti', 'lang': 'ta'})
check('tamil -> 422', s == 422, str(s))
s, *_ = call('/tts', raw=b'{' + b' ' * 5000 + b'}')
check('huge body -> 413', s == 413, str(s))
s, *_ = call('/tts', raw=b'not json')
check('bad json -> 400', s == 400, str(s))

print('\nall passed' if not failures else f'\n{failures} failed')
sys.exit(1 if failures else 0)
