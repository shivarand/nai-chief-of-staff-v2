# Measuring your exports

`measure_mix.py` checks a DJ-mix export against the targets in `../ableton-set-plan.md` (section 8). It is the same method used for the two reference mixes in section 3, combined into one script. On reference 1 it reproduces the plan's figures: −10.9 LUFS, LRA 6.4 LU, true peak +1.3 dBTP, 5-minute spread 0.89 LU, 100% whole-number tempo, and 0 clash moves out of 9.

## How to run (a Claude Code cloud session on this repository)

1. Share the export from Google Drive. The "Begin" cloud environment can download from Drive.
2. Install what it needs: `pip install numpy scipy soundfile librosa essentia`. `ffmpeg` must be on PATH.
3. Run:

```
python3 -I measure/measure_mix.py EXPORT.wav --cuts 3:05,6:10,9:02 --json week07.json
```

`--cuts` is optional: the track-change times from your set map. It turns on the per-track drop level and the largest level step between neighbouring tracks.

A 66-minute file takes about 4 minutes.

## What it reports, mapped to the targets

| Output | Target in section 8 |
|---|---|
| `integrated_lufs`, `true_peak_dbtp`, `full_scale_samples` | Integrated loudness; peaks |
| `leading_silence_s` | Start |
| `blocks_5min_spread_without_first_last` | 5-minute blocks |
| `tone_10min_db_vs_average`, `tone_max_abs_deviation_db` | Tonal balance (±2 dB) |
| `tempo_plateaus`, `tempo_whole_number_share_pct`, `tempo_steps_bpm` | Tempo |
| `key_moves`, `key_clash_moves`, `key_energy_boosts` | Keys (estimates: essentia, EDM profile) |
| `drop_level_per_track`, `max_level_step_lu` (with `--cuts`) | Track levels |

It does not measure:
- overlap loudness during blends (the plan does this with Youlean);
- the join checklist (ears only).
