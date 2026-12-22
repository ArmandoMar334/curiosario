"""Música y efectos procedurales (sin licencias). Uso: python3 audio.py OUTDIR SEGUNDOS [seed]
Escribe musica.wav (loop alegre tipo marimba, 112 BPM) y sfx_whoosh.wav, sfx_pop.wav, sfx_ding.wav."""
import numpy as np, sys, wave, os
SR = 44100
def save(p, x):
    x = np.clip(x, -1, 1); y = (x * 32767).astype(np.int16)
    if y.ndim == 1: y = np.stack([y, y], 1)
    with wave.open(p, 'wb') as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(y.tobytes())
def env(n, a=0.005, d=0.3):
    t = np.arange(n) / SR; return np.minimum(1, t / a) * np.exp(-t / d)
def marimba(f, dur=0.5):
    n = int(SR * dur); t = np.arange(n) / SR
    return (np.sin(2*np.pi*f*t) + 0.35*np.sin(2*np.pi*f*4*t)*np.exp(-t/0.05) + 0.15*np.sin(2*np.pi*f*10*t)*np.exp(-t/0.02)) * env(n, 0.002, 0.22)
def kick(): n = int(SR*0.35); t = np.arange(n)/SR; f = 120*np.exp(-t/0.05)+45; return np.sin(2*np.pi*np.cumsum(f)/SR) * env(n, 0.001, 0.12)
def noise(n, seed): return np.random.default_rng(seed).uniform(-1, 1, n)
def clap(seed): n = int(SR*0.2); x = noise(n, seed); x = x - np.convolve(x, np.ones(8)/8, 'same'); return x * env(n, 0.001, 0.06) * 0.6
def hat(seed): n = int(SR*0.06); x = noise(n, seed); x = x - np.convolve(x, np.ones(3)/3, 'same'); return x * env(n, 0.001, 0.015) * 0.35
def bassn(f, dur): n = int(SR*dur); t = np.arange(n)/SR; x = np.sin(2*np.pi*f*t) + 0.3*np.sin(2*np.pi*2*f*t); return x * env(n, 0.004, dur*0.6)
def music(secs, seed=1):
    bpm = 112; beat = 60/bpm; n = int(SR*(secs+2)); out = np.zeros(n)
    def add(x, at, g=1.0):
        i = int(at*SR); j = min(n, i+len(x)); 
        if i < n: out[i:j] += x[:j-i]*g
    N = lambda m: 440*2**((m-69)/12)
    prog = [(60,64,67),(55,59,62),(57,60,64),(53,57,60)]  # C G Am F
    rng = np.random.default_rng(seed); bar = 4*beat; t = 0.0; b = 0
    arp_pat = [0,1,2,1,2,0,1,2]
    while t < secs+1:
        ch = prog[b % 4]
        for i in range(8):
            m = ch[arp_pat[i]] + 12 + (12 if (i == 5 and b % 2) else 0)
            add(marimba(N(m)), t + i*beat/2, 0.22)
        for q in range(4):
            if q in (0, 2): add(kick(), t + q*beat, 0.55)
            if q in (1, 3): add(clap(b*4+q), t + q*beat, 0.35)
            add(hat(b*8+q), t + q*beat + beat/2, 0.5)
        for q in (0, 1.5, 2.5): add(bassn(N(ch[0]-24), beat*0.9), t + q*beat, 0.35)
        t += bar; b += 1
    out = out[:int(SR*secs)]; fade = int(SR*1.5); out[-fade:] *= np.linspace(1, 0, fade)
    return out / (np.abs(out).max()+1e-9) * 0.8
def whoosh():
    n = int(SR*0.45); x = noise(n, 3); t = np.arange(n)/SR; y = np.zeros(n); a = 0.0
    cut = 0.02 + 0.25*np.sin(np.pi*t/0.45)
    for i in range(n): a += cut[i]*(x[i]-a); y[i] = a
    return y * np.sin(np.pi*t/0.45)**2 * 1.6
def pop():
    n = int(SR*0.12); t = np.arange(n)/SR; f = 900*np.exp(-t/0.03)+300; return np.sin(2*np.pi*np.cumsum(f)/SR) * env(n, 0.001, 0.04) * 0.8
def ding():
    n = int(SR*1.0); t = np.arange(n)/SR; return (np.sin(2*np.pi*1318*t) + 0.5*np.sin(2*np.pi*2637*t) + 0.25*np.sin(2*np.pi*3951*t)) * env(n, 0.002, 0.35) * 0.4
if __name__ == '__main__':
    o = sys.argv[1]; s = float(sys.argv[2]); seed = int(sys.argv[3]) if len(sys.argv) > 3 else 1; os.makedirs(o, exist_ok=True)
    save(f'{o}/musica.wav', music(s, seed)); save(f'{o}/sfx_whoosh.wav', whoosh()); save(f'{o}/sfx_pop.wav', pop()); save(f'{o}/sfx_ding.wav', ding())
    print('audio listo')
