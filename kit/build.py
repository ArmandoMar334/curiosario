"""build.py · arma un video de Curiosario a partir de story.json.
Uso:
  python3 build.py STORY.json PROYECTO prompt     -> imprime el texto para ElevenLabs (con etiquetas)
  python3 build.py STORY.json PROYECTO spec [voz.mp3]  -> escribe PROYECTO/spec.json (tiempos de voz o estimados)
  python3 build.py STORY.json PROYECTO mix VIDEO_MUDO.mp4 SALIDA.mp4 [voz.mp3]  -> mezcla voz + música + efectos
STORY: {id, lang, brand, tag, beats:[{text, tag?, head, hl[], bg, vis{...}}]}. vis.counter puede usar at_word/end_word."""
import json, re, subprocess, sys, os
KIT = os.path.dirname(os.path.abspath(__file__))
story = json.load(open(sys.argv[1])); P = os.path.abspath(sys.argv[2]); MODE = sys.argv[3]; os.makedirs(P, exist_ok=True)
FPS = 30
def dur(f): return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]))
def speech_segments(f, D):
    out = subprocess.run(['ffmpeg', '-i', f, '-af', 'silencedetect=noise=-35dB:d=0.18', '-f', 'null', '-'], capture_output=True, text=True).stderr
    S, cur = [], 0.0
    for k, v in re.findall(r'silence_(start|end): ([0-9.]+)', out):
        v = float(v)
        if k == 'start':
            if v - cur > 0.08: S.append((cur, v))
        else: cur = v
    if D - cur > 0.08: S.append((cur, D))
    return S
def words_of(text): return [w for w in re.sub(r'\[[a-z ]+\]', '', text).split() if re.search(r'\w', w)]
def weight(w): return max(2, len(re.sub(r'[^\wáéíóúñü]', '', w.lower()))) + (6 if re.search(r'[.!?…:]$', w) else 3 if w.endswith(',') else 0)

if MODE == 'prompt':
    print('\n'.join(((b.get('tag', '') + ' ') if b.get('tag') else '') + b['text'] for b in story['beats'])); sys.exit()

if MODE == 'spec':
    allw = []
    for bi, b in enumerate(story['beats']):
        for w in words_of(b['text']): allw.append(dict(w=w, beat=bi))
    voz = sys.argv[4] if len(sys.argv) > 4 else None
    if voz:
        D = dur(voz); segs = speech_segments(voz, D)
        def at(x, sg):
            for a, b in sg:
                if x <= b - a: return a + x
                x -= b - a
            return sg[-1][1]
        def place(ws, sg):
            sp = sum(b - a for a, b in sg); tot = sum(weight(w['w']) for w in ws); acc = 0
            for w in ws:
                wt = weight(w['w']); w['s'] = round(at(sp * acc / tot, sg), 3); w['e'] = round(at(sp * (acc + wt * 0.85) / tot, sg), 3); acc += wt
        place(allw, segs)  # primera pasada: proporcional
        # silencios (huecos entre segmentos de habla)
        gaps = [(segs[i][1], segs[i + 1][0]) for i in range(len(segs) - 1) if segs[i + 1][0] - segs[i][1] >= 0.28]
        ends = [i for i, w in enumerate(allw) if re.search(r'[.!?…:]$', w['w']) and i < len(allw) - 1]
        snaps, used = [], -1
        for i in ends:
            pred = (allw[i]['e'] + allw[i + 1]['s']) / 2
            best = None
            for gi, (a, b) in enumerate(gaps):
                if gi <= used: continue
                d = abs((a + b) / 2 - pred)
                if d < 3.0 and (best is None or d < best[0]): best = (d, gi)
            if best: used = best[1]; snaps.append((i, gaps[best[1]]))
        bounds = [(-1, (0.0, segs[0][0]))] + snaps + [(len(allw) - 1, (segs[-1][1], D))]
        for k in range(len(bounds) - 1):
            i0, g0 = bounds[k]; i1, g1 = bounds[k + 1]
            ws = allw[i0 + 1:i1 + 1]; lo, hi = g0[1], g1[0]
            sg = [(max(a, lo), min(b, hi)) for a, b in segs if b > lo and a < hi]
            if ws and sg: place(ws, sg)
        wj = sys.argv[5] if len(sys.argv) > 5 else None
        if wj:  # tiempos exactos por palabra que devuelve ElevenLabs (sin etiquetas [..])
            ew = [x for x in json.load(open(wj)) if not re.match(r'^\[.*\]$', x.get('text', ''))]
            if len(ew) == len(allw):
                for w, x in zip(allw, ew): w['s'] = round(x['start'], 3); w['e'] = round(x['end'], 3)
            else: print(f'aviso: {len(ew)} palabras de ElevenLabs vs {len(allw)} del guion; uso alineación por silencios')
        TOTAL = round(D + 1.2, 2)
    else:  # sin voz: ritmo estimado (vista previa)
        rate = story.get('rate', 2.8); t = 0.25
        for w in allw:
            d = (0.6 * len(re.sub(r'[^\w]', '', w['w'])) / 5 + 0.4) / rate; w['s'] = round(t, 3); w['e'] = round(t + d * 0.9, 3); t += d + (0.35 if re.search(r'[.!?…:]$', w['w']) else 0.12 if w['w'].endswith(',') else 0)
        TOTAL = round(t + 1.0, 2)
    # grupos de subtítulos: hasta 4 palabras, se corta en puntuación
    g, n = 0, 0
    for i, w in enumerate(allw):
        w['g'] = g; n += 1
        if n >= 4 or re.search(r'[.,!?…:;]$', w['w']) or (i + 1 < len(allw) and allw[i + 1]['beat'] != w['beat']): g += 1; n = 0
        w['w'] = re.sub(r'[.,;:]$', '', w['w'])
    beats = []
    for bi, b in enumerate(story['beats']):
        ws = [w for w in allw if w['beat'] == bi]; s = 0.0 if bi == 0 else max(0, ws[0]['s'] - 0.12)
        v = dict(b.get('vis', {}))
        if v.get('type') == 'counter' and v.get('at_word'):
            norm = lambda x: re.sub(r'[^\wáéíóúñ]', '', x.lower())
            wa = next(w for w in ws if norm(w['w']) == norm(v['at_word'])); we = next(w for w in reversed(ws) if norm(w['w']) == norm(v['end_word']))
            v['at'] = round(wa['s'] - s, 2); v['dur'] = round(max(0.8, we['e'] - wa['s']), 2)
        beats.append(dict(s=round(s, 3), head=b.get('head'), hl=b.get('hl', []), bg=b.get('bg', '#FFD23F'), fg=b.get('fg', '#fff'), accent=b.get('accent', '#FFF35C'), vis=v, flash=bi == 0))
    for i in range(len(beats)): beats[i]['e'] = beats[i + 1]['s'] if i + 1 < len(beats) else TOTAL
    spec = dict(fps=FPS, total=TOTAL, brand=story['brand'], tag=story['tag'], lang=story['lang'], beats=beats, words=allw)
    json.dump(spec, open(P + '/spec.json', 'w'), ensure_ascii=False, indent=1)
    print(f'spec listo: {TOTAL} s, {len(beats)} bloques, {len(allw)} palabras'); sys.exit()

if MODE == 'mix':
    spec = json.load(open(P + '/spec.json')); vid, out = sys.argv[4], sys.argv[5]; voz = sys.argv[6] if len(sys.argv) > 6 else None
    A = P + '/audio'
    if not os.path.exists(A + '/musica.wav'): subprocess.run(['python3', KIT + '/audio.py', A, str(spec['total'] + 2)], check=True)
    T = spec['total']; ins = ['-i', vid, '-i', A + '/musica.wav']; filt = []; mixes = []
    idx = 2
    if voz: ins += ['-i', voz]; vi = idx; idx += 1
    sfx = []
    for i, b in enumerate(spec['beats']):
        if i > 0: sfx.append(('whoosh', b['s'], 0.32))
        if b.get('hl'): sfx.append(('pop', b['s'] + 0.35, 0.45))
        if b['vis'].get('type') == 'counter': sfx.append(('ding', b['s'] + b['vis'].get('at', 0.4) + b['vis'].get('dur', 2.2), 0.5))
    for name, t, g in sfx:
        ins += ['-i', f'{A}/sfx_{name}.wav']; filt.append(f'[{idx}:a]adelay={int(t*1000)}|{int(t*1000)},volume={g}[s{idx}]'); mixes.append(f'[s{idx}]'); idx += 1
    if voz:
        filt.append(f'[{vi}:a]adelay=0|0,volume=1.0,asplit=2[v1][v2]')
        filt.append(f'[1:a]volume=0.20[mu]'); filt.append('[mu][v2]sidechaincompress=threshold=0.03:ratio=6:attack=20:release=300[mud]')
        mixes = ['[v1]', '[mud]'] + mixes
    else:
        filt.append('[1:a]volume=0.55[mud]'); mixes = ['[mud]'] + mixes
    filt.append(''.join(mixes) + f'amix=inputs={len(mixes)}:normalize=0:duration=longest,atrim=0:{T},loudnorm=I=-14:TP=-1.5:LRA=11[aout]')
    cmd = ['ffmpeg', '-y', '-v', 'error'] + ins + ['-filter_complex', ';'.join(filt), '-map', '0:v', '-map', '[aout]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-shortest', '-movflags', '+faststart', out]
    subprocess.run(cmd, check=True); print('mezcla lista', out)
