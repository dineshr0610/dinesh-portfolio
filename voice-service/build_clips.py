"""
Builds the approved clip library served by the portfolio relay (server/assets/voice-clips/).

  python build_clips.py            (needs the model files: MODEL_DIR=..., same as the service)

- "phrases" are rendered with the live service code (same Kokoro model + same Chitti / 2.0 recipes), so a
  library clip sounds exactly like generated speech, just instant.
- "imports" accept ONLY audio you recorded yourself or hold a written licence for. Each needs
  source "licensed" or "original" and a non-empty "license" note; anything else is refused.
  Do not import audio cut from films or other recordings you have no rights to.
Normalisation must match server/utils/voiceClips.ts (normalizePhrase).
"""
import hashlib
import io
import json
import os
import re
import sys

import numpy as np
import soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', 'server', 'assets', 'voice-clips'))
VOICES = ('chitti', '2point0')
os.environ.setdefault('VOICE_API_TOKEN', 'build-only-' + 'x' * 32)   # app.py's import-time config needs a value


def normalize(text):
    t = text.lower().replace('’', "'").replace('‘', "'")
    t = re.sub(r"[^a-z0-9' ]+", ' ', t)
    return ' '.join(t.split())


def key_of(voice, text):
    return hashlib.sha256(f'{voice}|{normalize(text)}'.encode()).hexdigest()[:16]


def to_mp3(audio, sr):
    buf = io.BytesIO()
    sf.write(buf, np.clip(audio, -1, 1), sr, format='MP3')
    return buf.getvalue()


def main():
    spec = json.load(open(os.path.join(HERE, 'clips', 'phrases.json'), encoding='utf-8'))
    sys.path.insert(0, HERE)
    import app                       # reuse the exact live synthesis path
    import robotize

    entries = []
    for voice in VOICES:
        os.makedirs(os.path.join(OUT, voice), exist_ok=True)
        for text in spec.get('phrases', []):
            k = key_of(voice, text)
            path = os.path.join(OUT, voice, f'{k}.mp3')
            if not os.path.isfile(path):
                data = app.synthesize(text, voice)
                if not data:
                    sys.exit(f'nothing rendered for: {text}')
                open(path, 'wb').write(data)
                print('rendered', voice, repr(text), len(data), 'bytes', flush=True)
            entries.append({'voice': voice, 'key': normalize(text), 'text': text, 'file': f'{voice}/{k}.mp3',
                            'source': 'original', 'license': 'Original voice: Kokoro-82M (Apache-2.0) + own DSP recipe'})

    for item in spec.get('imports', []):
        voice, text, src = item.get('voice'), item.get('text', ''), item.get('file', '')
        if voice not in VOICES or not normalize(text) or not os.path.isfile(src):
            sys.exit(f'bad import entry: {item}')
        if item.get('source') not in ('licensed', 'original') or not str(item.get('license', '')).strip():
            sys.exit(f'refused import without a licence/ownership note: {text!r}')
        audio, sr = sf.read(src, dtype='float32', always_2d=True)
        audio = robotize.normalize(audio.mean(axis=1))
        if sr != robotize.SR:
            audio = robotize.resample(audio, sr, robotize.SR)
        k = key_of(voice, text)
        open(os.path.join(OUT, voice, f'{k}.mp3'), 'wb').write(to_mp3(audio, robotize.SR))
        entries = [e for e in entries if not (e['voice'] == voice and e['key'] == normalize(text))]
        entries.append({'voice': voice, 'key': normalize(text), 'text': text, 'file': f'{voice}/{k}.mp3',
                        'source': item['source'], 'license': item['license'].strip()})

    # Drop clip files no longer referenced (only inside our own output folder).
    keep = {e['file'] for e in entries}
    for voice in VOICES:
        for name in os.listdir(os.path.join(OUT, voice)):
            if f'{voice}/{name}' not in keep and name.endswith('.mp3'):
                os.remove(os.path.join(OUT, voice, name))

    manifest = {'recipe': robotize.RECIPE_VERSION, 'entries': entries}
    json.dump(manifest, open(os.path.join(OUT, 'manifest.json'), 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    total = sum(os.path.getsize(os.path.join(OUT, e['file'])) for e in entries)
    print(f'{len(entries)} clips, {total / 1024:.0f} KB -> {OUT}')


if __name__ == '__main__':
    main()
