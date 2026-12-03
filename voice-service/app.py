"""
Chitti Voice service: one Docker image, same API on every host (Azure Container Apps, Oracle VM, Modal, ...).

  GET  /health   liveness, no auth            -> {"status":"ok","ready":bool,"version":...}
  GET  /ready    200 once the model is warm, else 503 (for readiness probes)
  POST /tts      Authorization: Bearer <VOICE_API_TOKEN>
                 X-Client-Id: <opaque hash>   (sent by the portfolio relay, used for per-visitor limits)
                 {"text": "<one sentence, <=400 chars>", "voice": "chitti" | "2point0", "lang": "en"}
              -> 200 audio/mpeg | 400 bad input | 401 | 413 | 422 | 429 limited | 503 busy/warming

The token is the only authentication. Limits below are enforced here because this is a single,
long-running process (the Vercel relay runs on many short-lived instances and cannot count reliably).

Voices are original designs: Kokoro-82M (Apache-2.0) via kokoro-onnx (MIT, int8 model) + DSP in robotize.py.
"""
import hashlib
import hmac
import io
import json
import os
import re
import sys
import threading
import time
from collections import OrderedDict, deque
from contextlib import asynccontextmanager

import numpy as np
import soundfile as sf
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse, Response
from starlette.concurrency import run_in_threadpool

import robotize

VERSION = '2.0.1'
VOICES = ('chitti', '2point0')
LANGS = ('en',)


def env_int(name, default):
    try:
        return int(os.environ.get(name, default))
    except ValueError:
        sys.exit(f'config error: {name} must be an integer')


TOKEN = os.environ.get('VOICE_API_TOKEN', '')
BASE_VOICE = os.environ.get('BASE_VOICE', 'am_michael')
MODEL_DIR = os.environ.get('MODEL_DIR', os.path.join(os.path.dirname(__file__), 'models'))
THREADS = env_int('TTS_THREADS', min(os.cpu_count() or 2, 4))
MAX_CHARS = env_int('MAX_CHARS', 400)
MAX_BODY = 4096                                     # bytes; a 400-char sentence in JSON is far below this
MAX_AUDIO_BYTES = env_int('MAX_AUDIO_BYTES', 2_000_000)
QUEUE_MAX = env_int('QUEUE_MAX', 6)                 # waiting + running syntheses before answering 503
CLIENT_LIMIT = env_int('CLIENT_LIMIT', 60)         # new syntheses per client per window (cache hits are free)
CLIENT_WINDOW = env_int('CLIENT_WINDOW_S', 300)
GLOBAL_LIMIT = env_int('GLOBAL_LIMIT_PER_HOUR', 600)  # hard ceiling on compute, protects free quotas/credits
CACHE_BYTES = env_int('CACHE_MB', 96) * 1_000_000

MODEL_FILES = {   # pinned: the service refuses to start with different weights
    'kokoro-v1.0.int8.onnx': '6e742170d309016e5891a994e1ce1559c702a2ccd0075e67ef7157974f6406cb',
    'voices-v1.0.bin': 'bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d',
}


def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for block in iter(lambda: f.read(1 << 20), b''):
            h.update(block)
    return h.hexdigest()


def validate_startup():
    """Fail fast (non-zero exit) so the host shows a crashed deploy instead of a half-working service."""
    if len(TOKEN) < 32:
        sys.exit('config error: VOICE_API_TOKEN must be set (at least 32 characters)')
    for name, digest in MODEL_FILES.items():
        path = os.path.join(MODEL_DIR, name)
        if not os.path.isfile(path):
            sys.exit(f'startup error: model file missing: {path}')
        if os.environ.get('SKIP_MODEL_CHECKSUM') != '1' and sha256(path) != digest:
            sys.exit(f'startup error: checksum mismatch for {name}')


# ---------- model ----------
_tts = None
_ready = threading.Event()


def engine():
    global _tts
    if _tts is None:
        import onnxruntime as ort
        from kokoro_onnx import Kokoro
        so = ort.SessionOptions()
        so.intra_op_num_threads = THREADS
        so.inter_op_num_threads = 1
        sess = ort.InferenceSession(os.path.join(MODEL_DIR, 'kokoro-v1.0.int8.onnx'), so,
                                    providers=['CPUExecutionProvider'])
        _tts = Kokoro.from_session(sess, os.path.join(MODEL_DIR, 'voices-v1.0.bin'))
    return _tts


def say(text, speed):
    audio, sr = engine().create(text, voice=BASE_VOICE, speed=speed, lang='en-us')
    if sr != robotize.SR:
        audio = robotize.resample(audio, sr, robotize.SR)
    return audio


_synth_lock = threading.Lock()


def synthesize(text, voice):
    with _synth_lock:                                  # one synthesis at a time: all threads go to ONNX
        audio = robotize.render(say, text, voice)
    if audio is None or len(audio) == 0:
        return None
    buf = io.BytesIO()
    sf.write(buf, np.clip(audio, -1, 1), robotize.SR, format='MP3')
    return buf.getvalue()


def warm():
    t0 = time.time()
    try:
        for v in VOICES:
            synthesize('Ready.', v)
        _ready.set()
        print(f'ready in {time.time() - t0:.1f}s (threads={THREADS}, version={VERSION})', flush=True)
    except Exception as exc:                           # keep the process up; /ready stays 503 and logs show why
        print('warm-up failed:', repr(exc), flush=True)


# ---------- limits & cache (single process, in memory) ----------
class Cache:
    def __init__(self, max_bytes):
        self.max, self.size, self.items = max_bytes, 0, OrderedDict()

    def get(self, key):
        data = self.items.get(key)
        if data is not None:
            self.items.move_to_end(key)
        return data

    def put(self, key, data):
        if key in self.items or len(data) > self.max // 4:
            return
        self.items[key] = data
        self.size += len(data)
        while self.size > self.max:
            _, old = self.items.popitem(last=False)
            self.size -= len(old)


cache = Cache(CACHE_BYTES)
_client_hits: dict = {}
_global_hits: deque = deque()
_inflight = 0


def limited(client):
    """Returns seconds to wait if over a limit, else 0. Only counts real syntheses."""
    now = time.time()
    while _global_hits and _global_hits[0] < now - 3600:
        _global_hits.popleft()
    if len(_global_hits) >= GLOBAL_LIMIT:
        return int(_global_hits[0] + 3600 - now) + 1
    hits = [t for t in _client_hits.get(client, ()) if t > now - CLIENT_WINDOW]
    if len(hits) >= CLIENT_LIMIT:
        _client_hits[client] = hits
        return int(hits[0] + CLIENT_WINDOW - now) + 1
    hits.append(now)
    _client_hits[client] = hits
    _global_hits.append(now)
    if len(_client_hits) > 10_000:                     # prune idle clients
        for k in [k for k, v in _client_hits.items() if not v or v[-1] < now - CLIENT_WINDOW]:
            del _client_hits[k]
    return 0


CONTROL = re.compile(r'[\x00-\x1f\x7f-\x9f​-‏ -‮⁠-⁯﻿]')


def clean_text(raw):
    if not isinstance(raw, str):
        return None
    text = ' '.join(CONTROL.sub(' ', raw).split())
    if not text or len(text) > MAX_CHARS or not re.search(r'[A-Za-z0-9]', text):
        return None
    return text


def err(status, detail, retry_after=None):
    headers = {'Cache-Control': 'no-store'}
    if retry_after:
        headers['Retry-After'] = str(retry_after)
    return JSONResponse({'detail': detail}, status_code=status, headers=headers)


# ---------- app ----------
@asynccontextmanager
async def lifespan(_app):
    validate_startup()
    threading.Thread(target=warm, daemon=True).start()
    yield


app = FastAPI(title='chitti-voice', docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)


@app.middleware('http')
async def guard(request: Request, call_next):
    if request.method == 'POST':
        length = request.headers.get('content-length')
        if length is None:
            return err(411, 'length required')
        if not length.isdigit() or int(length) > MAX_BODY:
            return err(413, 'request too large')
    response = await call_next(request)
    response.headers['X-Content-Type-Options'] = 'nosniff'
    return response


@app.get('/health')
def health():
    return {'status': 'ok', 'ready': _ready.is_set(), 'version': VERSION}


@app.get('/ready')
def ready():
    if not _ready.is_set():
        return err(503, 'warming up', retry_after=10)
    return {'status': 'ready', 'voices': list(VOICES), 'langs': list(LANGS), 'version': VERSION}


def authorized(request):
    return hmac.compare_digest(request.headers.get('authorization', '').encode(), f'Bearer {TOKEN}'.encode())


@app.post('/tts')
async def tts(request: Request):
    global _inflight
    if not authorized(request):
        return err(401, 'unauthorized')
    try:
        body = json.loads(await request.body())
    except ValueError:
        return err(400, 'invalid json')
    if not isinstance(body, dict):
        return err(400, 'invalid json')
    text = clean_text(body.get('text'))
    voice = body.get('voice', 'chitti')
    lang = body.get('lang', 'en')
    if text is None:
        return err(400, 'bad text')
    if voice not in VOICES:
        return err(400, 'unknown voice')
    if lang not in LANGS:
        return err(422, 'language not supported')

    key = hashlib.sha256(f'{robotize.RECIPE_VERSION}|{BASE_VOICE}|{voice}|{lang}|{text}'.encode()).hexdigest()
    hit = cache.get(key)
    if hit is not None:
        return Response(hit, media_type='audio/mpeg', headers={'X-Cache': 'HIT', 'Cache-Control': 'no-store'})

    if not _ready.is_set():
        return err(503, 'warming up', retry_after=10)
    if _inflight >= QUEUE_MAX:
        return err(503, 'busy', retry_after=5)
    client = (request.headers.get('x-client-id') or 'anon')[:64]
    wait = limited(client)
    if wait:
        return err(429, 'rate limited', retry_after=wait)

    _inflight += 1
    t0 = time.time()
    try:
        data = await run_in_threadpool(synthesize, text, voice)
    finally:
        _inflight -= 1
    ms = int((time.time() - t0) * 1000)
    if data is None:
        return err(422, 'nothing to say')
    if len(data) > MAX_AUDIO_BYTES:
        return err(422, 'audio too long')
    cache.put(key, data)
    print(f'tts voice={voice} chars={len(text)} bytes={len(data)} ms={ms}', flush=True)   # no text in logs
    return Response(data, media_type='audio/mpeg',
                    headers={'X-Cache': 'MISS', 'X-Synth-Ms': str(ms), 'Cache-Control': 'no-store'})


@app.exception_handler(Exception)
async def crash(_request, exc):
    print('tts error:', repr(exc), flush=True)
    return err(500, 'voice generation failed')
