"""Génère les sons d'alarme (WAV, sans dépendance externe)."""
import math, os, struct, wave
import numpy as np

OUT = os.path.join(os.path.dirname(__file__), '..', 'audio')
os.makedirs(OUT, exist_ok=True)
SR = 22050


def env(n, a=0.008, d=0.06, s=0.75, r=0.05):
    """enveloppe ADSR simple sur n échantillons"""
    a_n = max(1, int(a * SR)); d_n = max(1, int(d * SR)); r_n = max(1, int(r * SR))
    s_n = max(0, n - a_n - d_n - r_n)
    seg = np.concatenate([
        np.linspace(0, 1, a_n, endpoint=False),
        np.linspace(1, s, d_n, endpoint=False),
        np.full(s_n, s),
        np.linspace(s, 0, r_n),
    ])
    if len(seg) < n:
        seg = np.pad(seg, (0, n - len(seg)))
    return seg[:n]


def tone(freq, dur, kind='saw', amp=0.5, detune=0.0, harm=0.35):
    n = int(SR * dur)
    t = np.arange(n) / SR
    f = freq * (1 + detune)
    if kind == 'square':
        w = np.sign(np.sin(2 * np.pi * f * t))
    elif kind == 'saw':
        w = 2 * ((t * f) % 1.0) - 1
    elif kind == 'tri':
        w = 2 * np.abs(2 * ((t * f) % 1.0) - 1) - 1
    else:
        w = np.sin(2 * np.pi * f * t)
    w = w + harm * np.sin(2 * np.pi * f * 2 * t)
    return (amp * w * env(n)).astype(np.float32)


def silence(dur):
    return np.zeros(int(SR * dur), dtype=np.float32)


def mix(*parts):
    n = max(len(p) for p in parts)
    out = np.zeros(n, dtype=np.float32)
    for p in parts:
        out[:len(p)] += p
    return out


def concat(*parts):
    return np.concatenate(parts).astype(np.float32)


def write_wav(name, data, peak=0.92):
    m = float(np.max(np.abs(data))) or 1.0
    d = data / m * peak
    # fondu d'entrée/sortie très court pour éviter les clics
    f = int(0.004 * SR)
    if len(d) > 2 * f:
        d[:f] *= np.linspace(0, 1, f)
        d[-f:] *= np.linspace(1, 0, f)
    pcm = (d * 32767).astype('<i2')
    path = os.path.join(OUT, name)
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print('  ', name, round(len(d) / SR, 2), 's', round(os.path.getsize(path) / 1024), 'KB')


# ---------- alarme douce (par défaut) : double bip clair, boucle 3,2 s ----------
def alarm_soft():
    a = mix(tone(784, 0.16, 'tri', 0.55), tone(1568, 0.16, 'sine', 0.12))
    b = mix(tone(880, 0.16, 'tri', 0.55), tone(1760, 0.16, 'sine', 0.12))
    c = mix(tone(1046, 0.22, 'tri', 0.6), tone(2093, 0.22, 'sine', 0.1))
    return concat(a, silence(0.10), a, silence(0.36), b, silence(0.10), b, silence(0.36),
                  c, silence(0.55))


# ---------- alarme forte : bips carrés insistants ----------
def alarm_hard():
    one = mix(tone(988, 0.09, 'square', 0.42), tone(1976, 0.09, 'sine', 0.08))
    two = mix(tone(1245, 0.09, 'square', 0.45), tone(2490, 0.09, 'sine', 0.08))
    beat = concat(one, silence(0.05), one, silence(0.05), two, silence(0.05), two, silence(0.05))
    return concat(beat, silence(0.20), beat, silence(0.34))


# ---------- gong d'autorité (impact grave avant la voix) ----------
def gong():
    n = int(SR * 2.6)
    t = np.arange(n) / SR
    base = (np.sin(2 * np.pi * 58 * t) * 0.6
            + np.sin(2 * np.pi * 87 * t) * 0.3
            + np.sin(2 * np.pi * 116 * t) * 0.18
            + np.sin(2 * np.pi * 174 * t) * 0.08)
    dec = np.exp(-t * 1.9)
    attack = np.minimum(1, t / 0.012)
    noise = np.random.default_rng(7).normal(0, 0.05, n) * np.exp(-t * 22)
    return ((base * dec * attack) + noise).astype(np.float32)


# ---------- tic-tac pour l'écran d'alarme (boucle 2 s) ----------
def tick():
    def click(f, amp=0.3):
        return tone(f, 0.035, 'tri', amp, harm=0.1)
    return concat(click(1400), silence(0.48), click(1100, 0.2), silence(0.48),
                  click(1400), silence(0.48), click(1500, 0.22), silence(0.44))


if __name__ == '__main__':
    np.random.seed(3)
    write_wav('alarm-soft.wav', alarm_soft())
    write_wav('alarm-hard.wav', alarm_hard())
    write_wav('gong.wav', gong(), peak=0.85)
    write_wav('tick.wav', tick(), peak=0.6)
