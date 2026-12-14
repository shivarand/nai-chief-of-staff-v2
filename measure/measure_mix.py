"""Measure a DJ-mix export against the targets in ableton-set-plan.md (section 8).

Usage:
    python3 -I measure/measure_mix.py EXPORT.wav [--cuts 3:05,6:10,...] [--json out.json]

--cuts  optional track-change times from your set map (m:ss or h:mm:ss); enables the
        "level step between neighbouring drops" check.
Needs: ffmpeg on PATH; Python packages numpy, scipy, soundfile, librosa, essentia.
Labels: every number here is a measurement (M); key results are estimates (E).
"""
import argparse, json, os, re, subprocess, sys, tempfile
import numpy as np, soundfile as sf

BANDS = {'sub 30-100 Hz': (30, 100), 'bass 100-250 Hz': (100, 250),
         'mids 250 Hz-2 kHz': (250, 2000), 'highs 2-10 kHz': (2000, 10000)}
MAJ = ['B', 'F#', 'C#', 'G#', 'D#', 'A#', 'F', 'C', 'G', 'D', 'A', 'E']
MIN = ['G#', 'D#', 'A#', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#']
ENH = {'Db': 'C#', 'Eb': 'D#', 'Gb': 'F#', 'Ab': 'G#', 'Bb': 'A#'}


def mmss(t):
    t = int(round(t)); return '%d:%02d' % (t // 60, t % 60)


def parse_time(x):
    p = [int(v) for v in x.split(':')]
    return p[0] * 60 + p[1] if len(p) == 2 else p[0] * 3600 + p[1] * 60 + p[2]


def loudness(path, tmp):
    """Integrated LUFS, LRA, true peak and the short-term (3 s) series at 10 Hz, via ffmpeg ebur128."""
    st_file = os.path.join(tmp, 'st.txt')
    cmd = ['ffmpeg', '-nostats', '-hide_banner', '-i', path, '-filter_complex',
           'ebur128=peak=true:metadata=1,ametadata=mode=print:key=lavfi.r128.S:file=' + st_file.replace(':', '\\:'),
           '-f', 'null', '-']
    err = subprocess.run(cmd, capture_output=True, text=True).stderr
    summ = err[err.rfind('Summary:'):]
    i_lufs = float(re.search(r'I:\s+(-?[\d.]+) LUFS', summ).group(1))
    lra = float(re.search(r'LRA:\s+([\d.]+) LU', summ).group(1))
    tp = float(re.search(r'True peak:\s+Peak:\s+(-?[\d.]+|-inf) dBFS', summ).group(1))
    st = [float(l.split('=')[1]) for l in open(st_file) if l.startswith('lavfi.r128.S=')]
    return i_lufs, lra, tp, np.array(st)


def sample_checks(path):
    """Full-scale samples and leading silence, read in blocks from the original file."""
    info = sf.info(path); clip = 0; lead = None; pos = 0
    for blk in sf.blocks(path, blocksize=1 << 20, dtype='float32', always_2d=True):
        a = np.abs(blk).max(axis=1)
        clip += int((np.abs(blk) >= 0.99996).sum())   # at full scale (16-bit: +32767 or -32768)
        if lead is None:
            nz = np.nonzero(a > 1e-3)[0]           # first sample above -60 dBFS
            if len(nz): lead = (pos + nz[0]) / info.samplerate
        pos += len(blk)
    return info, clip, (lead or 0.0)


def blocks5(st):
    """Loudness of each 5-minute block (energy mean of short-term LUFS above -70)."""
    n = len(st) // 3000; out = []
    for i in range(n):
        b = st[i * 3000:(i + 1) * 3000]; b = b[b > -70]
        out.append(10 * np.log10(np.mean(10 ** (b / 10))) if len(b) else np.nan)
    return np.array(out)


def tone(y, sr):
    """Each band's share of total energy, per 10-minute block, in dB relative to the set average."""
    import librosa
    n_fft, hop = 4096, 2048; freqs = librosa.fft_frequencies(sr=sr, n_fft=n_fft)
    blk = 600 * sr; rows = []
    for s in range(0, len(y) - sr * 120, blk):     # skip a final block shorter than 2 min
        S = np.abs(librosa.stft(y[s:s + blk], n_fft=n_fft, hop_length=hop)) ** 2
        e = np.array([S[(freqs >= a) & (freqs < b)].sum() for a, b in BANDS.values()])
        rows.append(10 * np.log10(e / e.sum()))
    R = np.array(rows); return R - R.mean(axis=0)


def tempo_curve(y, sr):
    """Tempo every second over 16 s windows (110-145 BPM), from a comb/Fourier scan of the onset envelope."""
    import librosa
    env = librosa.onset.onset_strength(y=y, sr=sr, hop_length=256, n_fft=1024, aggregate=np.median)
    fps = sr / 256; win = 16.0

    def scan(seg, bpms):
        seg = (seg - seg.mean()) * np.hanning(len(seg)); t = np.arange(len(seg)) / fps; sc = np.zeros(len(bpms))
        for h, wt in ((1, 1.0), (2, 0.8), (4, 0.6)):
            sc += wt * np.abs(np.exp(-2j * np.pi * np.outer(bpms / 60.0 * h, t)) @ seg)
        return sc
    coarse = np.arange(110, 145, 0.1); T = int(len(env) / fps - win); ft = np.full(T, np.nan)
    for i in range(T):
        seg = env[int(i * fps):int((i + win) * fps)]
        if seg.std() <= 1e-6: continue
        b0 = coarse[np.argmax(scan(seg, coarse))]; fine = np.arange(b0 - 0.12, b0 + 0.12, 0.01)
        ft[i] = fine[np.argmax(scan(seg, fine))]
    return ft                                       # index i is centred at i + 8 s


def plateaus(ft):
    t = np.arange(len(ft)) + 8.0; W = 30; segs = []; i = 0
    ok = np.array([k + W <= len(ft) and np.nanstd(ft[k:k + W]) < 0.06 for k in range(len(ft))])
    while i < len(ok):
        if ok[i]:
            j = i
            while j < len(ok) and ok[j] and abs(np.nanmedian(ft[j:j + W]) - np.nanmedian(ft[i:i + W])) < 0.08: j += 1
            a, b = t[i], t[min(j + W - 1, len(t) - 1)]
            if b - a >= 60: segs.append((a, b, float(np.nanmedian(ft[i:j + W]))))
            i = j + 1
        else: i += 1
    return segs


def keys(y, sr):
    """Key every 10 s over 30 s windows (essentia, EDM profile), merged into sustained runs of 60 s or more."""
    import essentia, essentia.standard as es
    essentia.log.warningActive = False
    ke = es.KeyExtractor(sampleRate=sr, profileType='edma'); seq = []; i = 0
    while i * 10 + 30 <= len(y) / sr:
        seg = y[int(i * 10 * sr):int((i * 10 + 30) * sr)]
        if np.abs(seg).max() >= 1e-4:
            k, sc, _ = ke(essentia.array(seg)); k = ENH.get(k, k)
            seq.append((i * 10 + 15, (MAJ.index(k) + 1, 'B') if sc == 'major' else (MIN.index(k) + 1, 'A')))
        i += 1
    runs = []
    for t, (n, l) in seq:
        if runs and runs[-1][2] == n: runs[-1][1] = t; runs[-1][3].add(l)
        else: runs.append([t, t, n, {l}])
    runs = [r for r in runs if r[1] - r[0] >= 50]; merged = []
    for r in runs:
        if merged and merged[-1][2] == r[2]: merged[-1][1] = r[1]; merged[-1][3] |= r[3]
        else: merged.append(r)
    moves = []
    for p, q in zip(merged[:-1], merged[1:]):
        d = abs(p[2] - q[2]) % 12; d = min(d, 12 - d); up2 = (q[2] - p[2]) % 12 == 2
        kind = 'compatible' if d <= 1 else ('energy boost +2' if up2 else 'CLASH RISK (%d steps)' % d)
        moves.append((q[0], '%d%s' % (p[2], ''.join(sorted(p[3]))), '%d%s' % (q[2], ''.join(sorted(q[3]))), kind))
    return moves


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('wav'); ap.add_argument('--cuts'); ap.add_argument('--json')
    a = ap.parse_args(); R = {}
    with tempfile.TemporaryDirectory() as tmp:
        info, clip, lead = sample_checks(a.wav)
        R['length'] = mmss(info.frames / info.samplerate); R['format'] = '%d Hz, %s, %d ch' % (info.samplerate, info.subtype, info.channels)
        i_lufs, lra, tp, st = loudness(a.wav, tmp)
        mono = os.path.join(tmp, 'mono22k.wav')
        subprocess.run(['ffmpeg', '-nostats', '-hide_banner', '-loglevel', 'error', '-i', a.wav, '-ac', '1', '-ar', '22050', mono], check=True)
        y, sr = sf.read(mono, dtype='float32')
    R.update(integrated_lufs=i_lufs, lra_lu=lra, true_peak_dbtp=tp, full_scale_samples=clip, leading_silence_s=round(lead, 2))
    b5 = blocks5(st); inner = b5[1:-1] if len(b5) > 2 else b5
    R['blocks_5min_lufs'] = [round(float(v), 2) for v in b5]
    R['blocks_5min_spread_all'] = round(float(np.nanmax(b5) - np.nanmin(b5)), 2)
    R['blocks_5min_spread_without_first_last'] = round(float(np.nanmax(inner) - np.nanmin(inner)), 2)
    T = tone(y, sr)
    R['tone_10min_db_vs_average'] = {name: [round(float(v), 2) for v in T[:, j]] for j, name in enumerate(BANDS)}
    R['tone_max_abs_deviation_db'] = round(float(np.abs(T).max()), 2)
    ft = tempo_curve(y, sr); segs = plateaus(ft)
    tot = sum(b - a for a, b, v in segs) or 1.0
    R['tempo_plateaus'] = [(mmss(a), mmss(b), round(v, 2)) for a, b, v in segs]
    R['tempo_whole_number_share_pct'] = round(100 * sum(b - a for a, b, v in segs if abs(v - round(v)) <= 0.05) / tot)
    R['tempo_steps_bpm'] = [round(segs[k + 1][2] - segs[k][2], 2) for k in range(len(segs) - 1)]
    mv = keys(y, sr)
    R['key_moves'] = [(mmss(t), p, q, k) for t, p, q, k in mv]
    R['key_clash_moves'] = sum(1 for m in mv if m[3].startswith('CLASH'))
    R['key_energy_boosts'] = sum(1 for m in mv if m[3].startswith('energy'))
    if a.cuts:
        cuts = [0] + [parse_time(x) for x in a.cuts.split(',')] + [len(st) / 10]; t = np.arange(len(st)) * 0.1; lv = []
        for s0, s1 in zip(cuts[:-1], cuts[1:]):
            seg = st[(t >= s0 + 20) & (t < s1 - 20)]
            if len(seg) >= 300: lv.append((mmss(s0), round(float(np.percentile(seg, 80)), 2)))
        d = np.abs(np.diff([v for _, v in lv]))
        R['drop_level_per_track'] = lv; R['max_level_step_lu'] = round(float(d.max()), 2) if len(d) else None
    for k, v in R.items(): print('%-40s %s' % (k, v))
    if a.json: json.dump(R, open(a.json, 'w'), indent=1)


if __name__ == '__main__':
    main()
