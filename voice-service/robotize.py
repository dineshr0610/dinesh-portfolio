"""
Original robotic voice designs for the portfolio assistant (no movie audio involved).
Base speech comes from Kokoro-82M (Apache-2.0); these are plain DSP effects (numpy/scipy/soxr).

Changing any number here changes the sound: bump RECIPE_VERSION so cached audio is not reused.
"""
import numpy as np
import soxr
from scipy.signal import butter, sosfilt, lfilter

SR = 24000
RECIPE_VERSION = '1'


# ---------- building blocks ----------
def biquad_peak(f0, gain_db, q, sr=SR):
    a = 10 ** (gain_db / 40)
    w0 = 2 * np.pi * f0 / sr
    alpha = np.sin(w0) / (2 * q)
    b = [1 + alpha * a, -2 * np.cos(w0), 1 - alpha * a]
    den = [1 + alpha / a, -2 * np.cos(w0), 1 - alpha / a]
    return np.array(b) / den[0], np.array(den) / den[0]


def eq(x, hp=None, lp=None, peaks=()):
    if hp:
        x = sosfilt(butter(2, hp, 'highpass', fs=SR, output='sos'), x)
    if lp:
        x = sosfilt(butter(2, lp, 'lowpass', fs=SR, output='sos'), x)
    for f0, g, q in peaks:
        b, a = biquad_peak(f0, g, q)
        x = lfilter(b, a, x)
    return x


def ring_mod(x, freq, mix):
    t = np.arange(len(x)) / SR
    return (1 - mix) * x + mix * x * np.sin(2 * np.pi * freq * t)


def comb(x, delay_ms, feedback, mix):
    d = max(1, int(SR * delay_ms / 1000))
    a = np.zeros(d + 1); a[0] = 1; a[d] = -feedback          # y[n] = x[n] + fb * y[n-d]
    y = lfilter([1.0], a, x)
    y /= (np.max(np.abs(y)) + 1e-9) / (np.max(np.abs(x)) + 1e-9)
    return (1 - mix) * x + mix * y


def bitcrush(x, bits, mix):
    q = 2 ** (bits - 1)
    return (1 - mix) * x + mix * (np.round(x * q) / q)


def saturate(x, drive):
    return np.tanh(x * drive) / np.tanh(drive)


def small_room(x, seconds, mix, seed=7):
    rng = np.random.default_rng(seed)
    n = int(SR * seconds)
    ir = rng.standard_normal(n) * np.exp(-np.linspace(0, 6, n))
    ir[0] = 0
    wet = np.convolve(x, ir)[: len(x)]
    wet /= (np.max(np.abs(wet)) + 1e-9) / (np.max(np.abs(x)) + 1e-9)
    return (1 - mix) * x + mix * wet


def normalize(x, peak=0.9):
    return x / (np.max(np.abs(x)) + 1e-9) * peak


def resample(x, orig_sr, target_sr):
    # Same resampler librosa uses by default (soxr "HQ"), without the librosa/numba dependency.
    return soxr.resample(np.asarray(x, dtype=np.float32), orig_sr, target_sr, quality='HQ').astype(np.float32)


def resample_pitch(x, semitones):
    """Pitch (and formants) by resampling. Pair with Kokoro speed=1/ratio so the tempo ends up unchanged."""
    if not semitones:
        return x
    ratio = 2 ** (semitones / 12)                              # >1 raises pitch
    return resample(x, SR, SR / ratio)


PITCH = {'chitti': 1.0, '2point0': -4.0}


# ---------- the two original voice identities ----------
def chitti(x):
    """Crisp, bright, friendly machine: slight lift, fine metallic shimmer, clean edges."""
    y = comb(x, delay_ms=6.5, feedback=0.45, mix=0.28)       # metallic body
    y = ring_mod(y, freq=38, mix=0.16)                        # subtle electronic buzz
    y = bitcrush(y, bits=11, mix=0.12)                        # digital grain
    y = eq(y, hp=140, lp=9500, peaks=[(3200, 4, 1.0), (900, -2, 1.2)])
    y = small_room(y, 0.18, 0.12)
    return normalize(y)


def two_point_o(x):
    """Heavier upgraded machine: lowered, reinforced low body, harder metal edge."""
    y = x + 0.22 * eq(x, lp=400)
    y = comb(y, delay_ms=10.5, feedback=0.55, mix=0.34)
    y = ring_mod(y, freq=72, mix=0.28)
    y = saturate(y, drive=2.2)                                # hard edge
    y = bitcrush(y, bits=9, mix=0.15)
    y = eq(y, hp=70, lp=7500, peaks=[(180, 3, 0.9), (2400, 3, 1.1)])
    y = small_room(y, 0.35, 0.18)
    return normalize(y)


def render(say, text, voice_id):
    """`say(text, speed)` returns float32 mono audio at SR. Pitch = Kokoro speed + resample (tempo unchanged)."""
    ratio = 2 ** (PITCH[voice_id] / 12)
    x = say(text, 1.0 / ratio)
    if x is None or len(x) == 0:
        return None
    x = resample_pitch(np.asarray(x, dtype=np.float32), PITCH[voice_id])
    fx = chitti if voice_id == 'chitti' else two_point_o
    return fx(x).astype(np.float32)
