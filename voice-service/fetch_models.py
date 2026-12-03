"""Build-time: download the Kokoro int8 ONNX model + voice pack and verify SHA-256 (no curl needed).
Usage: python fetch_models.py <dest_dir>
"""
import hashlib
import os
import sys
import urllib.request

BASE = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/'
FILES = {
    'kokoro-v1.0.int8.onnx': '6e742170d309016e5891a994e1ce1559c702a2ccd0075e67ef7157974f6406cb',
    'voices-v1.0.bin': 'bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d',
}

dest = sys.argv[1] if len(sys.argv) > 1 else 'models'
os.makedirs(dest, exist_ok=True)
for name, digest in FILES.items():
    path = os.path.join(dest, name)
    if not os.path.isfile(path):
        print('downloading', name, flush=True)
        urllib.request.urlretrieve(BASE + name, path + '.part')
        os.replace(path + '.part', path)
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for block in iter(lambda: f.read(1 << 20), b''):
            h.update(block)
    if h.hexdigest() != digest:
        os.remove(path)
        sys.exit(f'checksum mismatch for {name}')
    print('ok', name, flush=True)
