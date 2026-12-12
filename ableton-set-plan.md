# Ableton set plan

Written 12 Dec 2026. Research run 11 Dec 2026. Status: **draft, waiting for your approval** (Step 6 starts after that).

## 0. How to read this file

Every fact carries one of these labels.

| Label | Meaning |
|---|---|
| **M** | Measured by me on your reference file |
| **E** | My estimate from the file. Could be wrong. |
| **V** | Seen on the primary source (vendor page, GitHub, YouTube) on 11–12 Dec 2026 |
| **S** | The vendor's own page text as returned by web search. The page itself was blocked from this cloud session, so I did not open it. |
| **U** | Unverified: third-party source, conflicting sources, or not checked |
| **You** | You checked it (your note dated 12 Dec 2026) |
| **J** | My judgment |

Prices: USD first, THB in brackets at 1 USD = 33.94 THB (XE mid-market, 11 Dec 2026, **S**). THB is rounded to the nearest 10. It is a conversion, not a Thai checkout price: no vendor published a THB price that I could confirm, and tax or card fees may be added.

Limit you should know about: this session's network blocked most vendor sites (ableton.com, openai.com, udemy.com, beatport.com and others), and the web-search allowance ran out before every check was done. That is why so many rows are **S** or **U** and not **V**. The open points are listed in section 7.

## 1. Your brief

| Question | Your answer |
|---|---|
| Target sound | Progressive-house festival set, with melodic-techno moments and some emotional passages |
| Content | Other artists' tracks plus your own edits and mashups |
| Computer and gear | Windows + rekordbox setup. Exact PC, controller and rekordbox plan not given yet. |
| Practice time | 8–12 hours a week (the plan uses 10) |

## 2. Reference file analysis (Step 2)

File: `Triple HBD 2026 afrohouse Vol.1.wav`, downloaded from your Drive link. It was not in this folder, because this session runs on a cloud copy of your repo and not on your PC.

### 2.1 Measured

| Item | Result | Label |
|---|---|---|
| Length | 66:35.0 (3,995.0 s) | M |
| Format | WAV, PCM, stereo, 44,100 Hz, 16-bit, 1,411 kbps, 704.7 MB | M |
| Embedded info | None. The file holds only audio, with no tag naming the software that made it. | M |
| Integrated loudness | −10.9 LUFS | M |
| Loudness range | 6.4 LU | M |
| True peak | **+1.3 dBTP** (above full scale) | M |
| Samples at full scale | 4,047 left, 2,114 right. The file clips. | M |
| Short-term loudness | Median −10.7, quiet 10% below −15.4, loud 10% above −9.3, max −7.6 LUFS | M |
| Loudness over time | Flat. Every 5-minute block sits between −11.5 and −10.6 LUFS. | M |
| Quiet passages | 11 dips of 4 s or more (at least 4 LU under the local level). Longest: about 20 s at 47:30 and 22 s at 48:25. | M |
| Tempo range | 120 to 126 BPM, median 122.0 | M |
| Tempo behaviour | 11 plateaus, each on an exact whole number. 10 changes of 1 to 4 BPM. | M |

Tempo plateaus (**M**; edges are accurate to about ±8 s):

| From | To | BPM | Note |
|---|---|---|---|
| 0:00 | 4:30 | 120 | |
| 4:30 | 21:20 | 122 | |
| 21:20 | 27:30 | 124 | |
| 27:30 | 31:02 | 122 | |
| 31:02 | 36:57 | 120 | |
| 36:57 | 40:28 | 122 | |
| 40:28 | 42:51 | 126 | tempo peak, 61–64% of the way through |
| 42:51 | 54:25 | 122 | |
| 54:25 | 58:58 | 123 | |
| 58:58 | 63:10 | 121 | |
| 63:10 | 66:35 | 120 | |

Time at each tempo: 122 BPM 53%, 120 BPM 21%, 124 BPM 9%, 123 BPM 7%, 121 BPM 6%, 126 BPM 4% (**M**).

Tempo changes are ramps, not jumps. Measured length is 3 to 50 s, most often 15 to 30 s (**M**, ±4 s at each end).

### 2.2 Estimates

**Keys (E).** Two key-detection methods agreed on 93% of 30-second windows.

| From | To | Likely key | Camelot |
|---|---|---|---|
| 0:00 | 16:15 | F minor | 4A |
| 16:15 | 25:45 | C minor | 5A |
| 25:45 | 30:40 | G minor / C minor | 6A / 5A |
| 30:40 | 41:30 | D minor | 7A |
| 41:30 | 47:10 | A minor | 8A |
| 47:10 | 50:00 | D major / A major / E minor | 10B / 11B / 9A |
| 50:00 | 53:30 | E minor | 9A |
| 53:30 | 62:40 | B minor | 10A |
| 62:40 | 66:35 | D major / A major | 10B / 11B |

The set climbs the Camelot wheel one step at a time: 4A, 5A, 6A, 7A, 8A, 9A, 10A, then 10B/11B. Major and relative minor (for example D major and B minor) cannot be told apart reliably by this method.

**Track count (E): about 16, plausible range 15 to 17.** Average play time about 4:10 per track. Shortest about 2:35 (the 126 BPM track), longest about 5:20.

**Transitions (E).** "Centre" is the point where the old track's material stops recurring. Confidence reflects how many independent signs agree (tempo change, key change, a gap in repeated material).

| # | Centre | Tempo move | Key move | Rough overlap | Confidence |
|---|---|---|---|---|---|
| 1 | 3:45 | 120→122, ramp starts 4:22 | 4A→4A | about 40 s (20 bars) | high |
| 2 | 7:25 | none | 4A→4A | unclear, up to 115 s | medium |
| 3 | 11:00 | none | 4A→4A | about 65 s (33 bars) | medium |
| 4 | 16:15 | none | 4A→5A | about 40 s (19 bars) | high |
| 5 | 21:20 | 122→124, ramp 21:05–21:35 | 5A→5A | about 85 s (44 bars) | high |
| 6 | 25:45 | 124→122, ramp 27:09–27:52 | 5A→6A | about 60 s (32 bars) | high |
| 7 | 30:40 | 122→120, fast, 31:02 | 6A→7A | about 75 s (39 bars) | high |
| 8 | 36:00 | 120→122, fast, 36:57 | 7A→7A | 20 to 80 s | high |
| 9 | 40:05 | 122→126, ramp 40:21–40:36 | 7A→8A | about 70 s, weak evidence | high (position) |
| 10 | 42:40 | 126→122, ramp 42:40–43:02 | 8A→8A | about 50 s, weak evidence | high (position) |
| 11 | 47:00 | none | 8A→10B/9A | too smooth to size | medium |
| 12 | 50:25 | none | 10B→9A | too smooth to size | **low**: may be one long track |
| 13 | 53:40 | 122→123, fast, 54:25 | 9A→10A | under 30 s | high |
| 14 | 58:30 | 123→121, 58:54–59:03 | 10A→10A | 20 s or more | high |
| 15 | 62:40 | 121→120, ramp 62:44–63:35 | 10A→10B | about 65 s (34 bars) | high |

Typical overlap: about 1 minute, which is about 32 bars at 122 BPM. Range about 20 s to 2 min. **Treat these lengths as low-confidence.** Overlap length cannot be measured exactly from a finished stereo file, and two thresholds gave different answers for several transitions.

Two patterns (**E**):
- The tempo ramp usually starts 0 to 60 s **after** the new track takes over. The new track comes in at the old tempo, then the set slides to the next whole-number BPM.
- Loudness does not carry the energy arc. Tempo and key do: tempo rises to its 126 BPM peak at about 61–64% of the set, then settles back to 120.

**How it was made (E, inference only).** Exact whole-number tempos, ramps after each handover and a one-step-at-a-time key walk point to a mix planned on a timeline or with sync (a DAW, a DJ-mix timeline app, or synced decks), not free-hand pitch riding. I cannot tell which. If you know how it was made, tell me.

### 2.3 What carries over to your set, and what does not

Your target sound is not afro house, so only part of this transfers.

| Reference value | Use for your set? | Your target |
|---|---|---|
| 66:35 long, one WAV, 44.1 kHz / 16-bit | Yes | 60–66 min. Export a 24-bit WAV master, then a 16-bit WAV and a 320 kbps MP3 copy. |
| −10.9 LUFS, flat within ±0.5 LU per 5 min | Yes | −11 ±1 LUFS integrated, every 5-minute block within ±1 LU |
| True peak +1.3 dBTP, 6,000+ clipped samples | **No. This is a fault.** | True peak −1.0 dBTP or lower, zero samples at full scale |
| Whole-number tempo plateaus, ramps after the handover | Yes | Same method, ramps of 8–16 bars |
| 120–126 BPM | No (genre) | About 122 rising to 128. Descriptive ranges: melodic techno 120–128, progressive house 124–130 (**U**, Wikipedia). |
| Tempo steps of 1–4 BPM | Partly | Steps of 2 BPM or less |
| Key moves one Camelot step at a time | Yes | Every move same key, ±1, or relative major/minor |
| About 16 tracks, about 4:10 each | Partly | 16–18 tracks, 3:30–4:00 each (**J**) |
| Blends of about 32 bars | Partly | Melodic-techno sections 16–32 bars. Festival section 8–16 bars or drop swaps (**U**, descriptive sources). |
| Peak at 61–64% of the set | Yes | Festival peak at 60–65% |
| 11 quiet passages, two of 20 s | Yes | 8–12 breakdowns, two "emotional" ones of 15–25 s |

## 3. Weak assumptions, and the fix for each

1. **The reference is not your target sound.** Its tempo and blend lengths are afro-house numbers. Fix: use it for format, loudness and structure only. Pick one festival set and one melodic-techno set you love and send me their names. If you have a legally obtained audio file of either, I can measure it the same way.
2. **"Garrix festival + melodic techno + emotional" spans about 120–130 BPM.** Thrown together it will sound like three playlists. Fix: one arc. Melodic techno opening at 122–124, progressive at 124–126, festival peak at 126–128 around the 60–65% mark, emotional close.
3. **Festival sets lean on mashups built from stems most people cannot buy.** With legal sources only, 20 mashups is not realistic. Fix: cap the set at 4–6 edits and mashups.
4. **Do not copy the reference's loudness blindly.** It clips. Fix: same loudness, with a limiter ceiling of −1 dB.
5. **Suite is not automatically the right edition.** Its one feature that matters here is stem separation, which runs on the CPU on Windows and can be slow (**S**). Fix: test it on your own PC in week 4 against free UVR before paying $320 (฿10,860) more than Standard.
6. **An edit or mashup of someone else's track is fine to practise with, but you cannot freely publish it.** Fix: publish the finished mix on Mixcloud, which is the only mainstream host found whose own help pages say DJ sets are covered by its licences (**S**). This is not legal advice, and Thai law was not checked.
7. **I cannot see or touch your PC.** This is a cloud session. Fix: Step 6 runs on your screenshots and your confirmations. Nothing gets installed without you doing it yourself.

## 4. Tool table (Step 3)

Rating is for **your** goal. Verdict: **use**, **later**, or **skip**.

### 4.1 AI tutors

| Tool | What it does | /10 | Price | Beginner-friendly | Proven or hype | Verdict | Source | Label |
|---|---|---|---|---|---|---|---|---|
| Claude (this tutor) + your screenshots | Step-by-step teaching, reads screenshots, measures your exports | 8 | Free; Pro $20/mo (฿680), or $17/mo billed yearly | Yes | Proven as a general tutor. No independent test of its accuracy on Live 12 menus was found. | **Use** | https://claude.com/pricing | V |
| Ableton Knowledge connector for Claude | Made by Ableton. Searches the Live manual, release notes, knowledge base and video transcripts, so answers come from Ableton's text and not from memory. | 8 | Free with Claude. Plan needed: U. | Yes | New (v0.8.1). Ableton labels it "a prototype and not an official Ableton product". | **Use** from week 1 | https://claude.com/connectors/ableton-knowledge | V |
| ChatGPT | General AI tutor | 6 | Free; Go $8; Plus $20 (฿680). Thai prices ฿259 / ฿699 seen on one reseller site only. | Yes | Proven in general. Live screen sharing on Windows is unclear. | **Skip** for now. Adds nothing over the two rows above. | https://chatgpt.com/pricing | U |
| Gemini | General AI tutor. Can also listen to an audio file. | 6 | Free; AI Plus $7.99; AI Pro $19.99 (฿680). Thai prices ฿189 / ฿750 from Thai news sites only. | Yes | Audio listening is real: 10 min free, 3 h on AI Pro (S). Audio is down-sampled to 16 kbps mono (S), so it can judge track order and transitions, not sound quality. | **Later** (week 10, feedback) | https://ai.google.dev/gemini-api/docs/audio | S / U |
| "AI Ableton tutor" apps (AbletonFlow, Feater, Jamu, GPT Store tutors) | Chat tutors aimed at Ableton | 2 | Free to $19 | Yes | Hype. No independent evidence found for any of them. | **Skip** | search results only | U |

### 4.2 Tools that read or control your Ableton project

**Set one up now or later? Later.** Weeks 1–4 are about warping, blending and listening. None of these tools can warp a track, draw a crossfade or hear the result, and letting an AI move your clips works against "I want to learn to make it myself".

| Tool | What it does | /10 | Price | Beginner-friendly | Proven or hype | Verdict | Source | Label |
|---|---|---|---|---|---|---|---|---|
| Producer Pal 2.6.1 (5 Dec 2026) | Lets Claude Desktop read your set (tracks, clips, devices), place and move Arrangement clips, add locators, write volume automation | 5 | Free, open source | Medium. One file dragged into Claude Desktop. No Windows guide. | Active (about monthly releases) but small (421 GitHub stars). Its own docs say it cannot listen to audio or detect tempo or key, and document no warp-marker or crossfade tool. | **Later**: optional one-session test in week 4. It needs Live 12.3+ with Max for Live, which means Suite or Standard plus the add-on (U). | https://github.com/adamjmurray/producer-pal | V |
| ableton-mcp by ahujasid, 1.5.0 (28 Nov 2026) | Lets Claude read and change a set, mainly tracks, MIDI clips and device settings | 3 | Free, open source | No. Command-line install and a config-file edit. | Popular (3.5k stars). No warp, automation, fades or export. Usage telemetry is on by default, with an opt-out. | **Skip** | https://github.com/ahujasid/ableton-mcp | V |
| LivePilot, ableton-mcp-extended, AbletonOSC servers, ableton-copilot-mcp | Other control servers | 2 | Free | No | Small projects. None documents warp-marker editing. | **Skip** | GitHub READMEs | V |

### 4.3 Ableton Live, editions and lessons

| Tool | What it does | /10 | Price | Beginner-friendly | Proven or hype | Verdict | Source | Label |
|---|---|---|---|---|---|---|---|---|
| Live 12 trial | 30 days, full Suite features | 10 | Free | Yes | Proven | **Use.** Start it on day 1 of week 1, not before. | https://www.ableton.com/en/trial/ | You |
| Live 12 Standard | Unlimited tracks, 12 return tracks | 9 | $279 on sale (฿9,470); regular $349 | Yes | Proven. Third-party tables say Complex and Complex Pro warp are included (U). | **Likely purchase** in week 4 | https://www.ableton.com/en/shop/live/ | You / S |
| Live 12 Suite | Standard plus built-in stem separation, Max for Live, more devices | 8 | $599 on sale (฿20,330); regular $749 | Yes | Proven. Stems run on CPU only on Windows and may be slow on older PCs (S). | **Only if** the week-4 stems test justifies $320 (฿10,860) more | https://help.ableton.com/hc/en-us/articles/23730994755996 | You / S |
| Live 12 Intro | 16 tracks, 2 return tracks | 4 | $79 on sale (฿2,680); regular $99 | Yes | Whether it has Complex warp is unconfirmed (U). 16 tracks is tight for a layered set. | **Skip** | https://www.ableton.com/en/live/compare-editions/ | You / S / U |
| Learn View | Built-in video and text lessons. Replaced Help View in Live 12.4. | 7 | Free, built in | Yes | New, with few modules so far | **Use** in week 1 | https://help.ableton.com/hc/en-us/articles/26963870210076-What-s-new-in-Live-12-4 | S |
| Live 12 manual: warping and Arrangement chapters | The reference for every step we do | 8 | Free | Medium | Proven | **Use** | https://www.ableton.com/en/manual/audio-clips-tempo-and-warping/ | S |
| "The Art of the Mashup" (Ableton classroom project) | 3 lessons plus a Live Set with four licensed songs for warping and mashup practice | 8 | Free | Yes | Official. Written for teachers. | **Use** in week 8 | https://www.ableton.com/en/classroom/support/art-of-mashup/ | S |
| Learn Live videos | Official video series | 6 | Free | Yes | Proven. The Live 12 list seen was mostly MIDI. | **Use** selectively | https://www.ableton.com/en/learn-live/ | S |
| Learning Music, Learning Synths | Composing and synthesis basics | 2 | Free | Yes | Good, but not for mix-building | **Skip** | not checked | U |

Notes:
- The sale runs "until the release of Live 13 in early 2027", with no end date (S). Buy before Live 13 ships to keep the discount and the free upgrade.
- Live 13 was announced on 10 Nov 2026 (S). Press coverage lists nothing that changes a DJ-mix workflow (U). Stay on Live 12 during this course.
- Latest Live 12 build: reports conflict between 12.4.3 and 12.4.16 (U). You will read your exact version from Help > About Live in Step 6.
- "Ableton has no official AI assistant" is still true. The Ableton Knowledge connector above is the nearest thing, and Ableton itself calls it a prototype.

### 4.4 Stem separation

| Tool | What it does | /10 | Price | Beginner-friendly | Proven or hype | Verdict | Source | Label |
|---|---|---|---|---|---|---|---|---|
| Live 12 Suite stem separation | Splits a clip into vocals, drums, bass, other, inside Live | 8 | Included in Suite | Yes | Proven engine. No official speed figures for Windows. | **Use** during the trial. Test in week 4. | https://www.ableton.com/en/manual/stem-separation/ | You / S |
| Ultimate Vocal Remover (UVR) 6.0.0 | Free offline stem separation with current open models | 8 | Free, open source | Medium. You pick a model. | Proven model family. Version 6.0.0 came out on 11 Dec 2026, so expect early bugs; 5.6 is still available. | **Use** if you buy Standard. Free does the job. | https://github.com/Anjok07/ultimatevocalremovergui/releases/tag/v6.0.0 | V |
| LALAL.AI | Online and desktop stems | 5 | Lite $9.99/mo (฿340) | Yes | Mixed results in one hands-on test (U) | **Skip** | https://www.lalal.ai/pricing/ | S |
| Moises | Online stems | 4 | Free tier: 5 uploads a month, 5 min each | Yes | Proven, but the free tier is too small for full tracks | **Skip** | https://help.moises.ai | S / U |
| rekordbox stems | Live stems on decks | 2 | Plan needed is unclear | Yes | Built for live play, not for exporting stem files (U) | **Skip** for edits | https://rekordbox.com/en/support/faq/stems-7/ | S / U |
| SpectraLayers 13, RipX, Fadr | Other stem tools | 3 | $0 to $360 | Mixed | Fine, but unnecessary here | **Skip** | various | U |

### 4.5 AI sample search

| Tool | What it does | /10 | Price | Beginner-friendly | Proven or hype | Verdict | Source | Label |
|---|---|---|---|---|---|---|---|---|
| Live 12 browser with Sound Similarity Search | Finds similar sounds in your library (risers, impacts, drums) | 7 | Included. Edition limits not confirmed. | Yes | Proven | **Use** | Live manual | U |
| Splice inside Live 12.3+ | Search and preview Splice sounds in Live's browser, including "Search with Sound". Free samples need no subscription. | 7 | Free tier; Sounds+ $12.99/mo (฿440) | Yes | Proven | **Use** the free tier. Pay only if you run out. | https://support.splice.com/en/articles/12062860-faq-splice-integration-with-ableton-live-12-3 | S |
| Loopcloud | Sample store with key and tempo matching | 5 | From $7.99/mo (฿270) | Yes | Proven | **Skip** | https://www.loopmasters.com/cloud/plans | S |
| Sononym, XLN XO, Waves COSMOS | Sample organisers | 3 | About $30 to $149 | Medium | Fine, not needed | **Skip** | various | U |

### 4.6 Mixing and mastering

| Tool | What it does | /10 | Price | Beginner-friendly | Proven or hype | Verdict | Source | Label |
|---|---|---|---|---|---|---|---|---|
| Live's own Limiter, EQ Eight, Utility + Youlean Loudness Meter 2 Free + Voxengo SPAN | Limiting, tone, level, and LUFS / true-peak / spectrum metering | 9 | Free | Yes | Proven | **Use.** Free does the job. | https://youlean.co | S / U |
| iZotope Ozone 12 | Mastering suite with an assistant that proposes a chain | 6 | Elements $55 (฿1,870); Standard $219 (฿7,430) | Yes | Proven, industry standard | **Later**, only if the free chain falls short in week 11 | https://www.izotope.com/collections/ozone | S |
| LANDR | Online AI mastering. Accepts WAV up to 120 min. | 5 | From $8.25/mo (฿280) (U) | Yes | Proven for single songs. Unproven on hour-long mixes. | **Later**, optional comparison | https://support.landr.com/hc/en-us/articles/115009556747 | S / U |
| SetMaster Pro | Online mastering built for DJ mixes | 5 | Free tier: 2 masters up to 3 h; then £4.99/mo | Yes | New in 2026. Unproven. | **Later**, free A/B test in week 11 | https://setmasterpro.com/faq | S |
| Waves Online Mastering, BandLab, eMastered | Online mastering | 1 | Free to paid | Yes | Length limits (12 min, about 15 min, under 60 min) rule out a full set | **Skip** | https://www.waves.com/online-mastering/faq | S / U |

Loudness guidance from platforms: SoundCloud's help page recommends −14 LUFS and true peak under −1 dBTP, and normalises at playback (S). Mixcloud publishes no loudness spec (S). That means a −11 LUFS master is simply turned down on those platforms. It does no harm, as long as the true peak is under −1 dBTP.

### 4.7 AI feedback on your work

| Tool | What it does | /10 | Price | Beginner-friendly | Proven or hype | Verdict | Source | Label |
|---|---|---|---|---|---|---|---|---|
| The measurements in section 2, re-run on your exports | Tempo plateaus, key path, loudness per 5 min, clipping, quiet passages, compared with your targets | 8 | Free. Share a Drive link. | Yes | It worked on your reference in this session | **Use** from week 2 | this file, section 2 | M |
| RoEx Mix Check Studio | Analyses uploaded audio for balance, clarity and loudness | 7 | Free. Limit under 10 min and 173 MB per upload. | Yes | Real audio analysis. Use 5–8 minute excerpts. | **Use** in weeks 10–11 | https://mixcheckstudio.roexaudio.com/help | S |
| Gemini audio | Listens to the mix and comments on order and transitions | 5 | See 4.1 | Yes | Real, but low-fidelity listening | **Later** | see 4.1 | S |
| iZotope Audiolens | Builds a tonal target from a reference to compare against | 5 | Listed free (S) | Medium | Proven | **Later** | https://www.izotope.com/en/shop/audiolens | S |
| Chat tools that never hear the audio (MixingGPT and similar) | Advice from descriptions or screenshots | 2 | Varies | Yes | Hype for this purpose | **Skip** | search results only | U |

### 4.8 DJ-mix timeline and auto-mix tools

| Tool | What it does | /10 | Price | Beginner-friendly | Proven or hype | Verdict | Source | Label |
|---|---|---|---|---|---|---|---|---|
| rekordbox (you have it) | BPM and key analysis, playlists, trying transitions on decks. Automix can audition a track order. | 8 | Already owned. Plan details not confirmed. | Yes | Proven. Cannot record streaming tracks (S). | **Use** for prep and rehearsal | https://rekordbox.com/en/support/faq/streaming-7 | S |
| DJ.Studio 5.0 (11 Nov 2026) | Builds a DJ mix on a timeline: automatic ordering, automatic transitions, stems. Exports an Ableton Live project. | 5 for learning (it would be 9 if you only wanted a finished file) | One-time $99 / $129 / $169 / $209 (฿3,360 to ฿7,090), or $29/mo. 7-day trial with export disabled. | Yes | Proven product (Trustpilot 4.5 from 746 reviews, U). Which tier includes Ableton export is unconfirmed. | **Skip** for now. It builds the transitions for you. | https://dj.studio/pricing | S / U |
| Mixed In Key 11 Pro | Key and energy analysis | 4 | $49 one-time (฿1,660) (S); another source says about $58 (U) | Yes | Proven | **Skip.** rekordbox already gives key. | https://mixedinkey.com/pro/ | S / U |
| djay Pro Automix, RaveDJ | Automatic mixing | 2 | Free to $6.99/mo | Yes | Live-play or novelty tools, no DAW export | **Skip** | search results only | U |

### 4.9 Courses and tutorials

For the four YouTube rows I confirmed today that the video exists, with its title and channel (**V**). I have not watched them, so what they cover comes from search descriptions (**U**).

| Tool | What it does | /10 | Price | Beginner-friendly | Proven or hype | Verdict | Source | Label |
|---|---|---|---|---|---|---|---|---|
| "How to DJ in Ableton Live 12 - Part 1" by MNB | Described as building a progressive-house DJ set for studio recording in Live 12 | 9 on paper | Free | Yes | Unrated by me | **Use** in week 1 | https://www.youtube.com/watch?v=UhHItr2dgNs | V / U |
| "Creating a DJ Mix in Ableton Live's Arrangement View" by Anna Fruit | Described as rekordbox plus Live 12, no DJ hardware | 8 on paper | Free | Yes | Unrated by me | **Use** in week 1 | https://www.youtube.com/watch?v=2QBzRf89HE4 | V / U |
| "DJs: Ableton 12.3 Finally Added Stems (Edits, Mashups & Remixes)" by Tweak Music Tips | Stems for DJ edits in Live 12.3 | 7 on paper | Free | Yes | Unrated by me | **Use** in week 8 | https://www.youtube.com/watch?v=GziJqSbUokg | V / U |
| "I Watched Martin Garrix DJ in 0.25x Speed & Here's What I Found" by DJ Carlo | One DJ's breakdown of Garrix-style transitions | 7 | Free | Yes | One person's analysis, not measured data | **Use** in week 5 | https://www.youtube.com/watch?v=BGSCLtDztDg | V / U |
| Crossfader guides: "How to Make DJ Edits in Ableton Live", "How to Create a DJ Mashup in Ableton Live" | Written walkthroughs | 7 | Free | Yes | Reputable DJ school. Live version not stated. | **Use** in weeks 6 and 8 | https://wearecrossfader.co.uk/blog/how-to-make-dj-edits/ | S |
| Udemy "Making DJ Edits, Mashups & Remixes in Ableton" (Richard Atkins) | About 8 h on edits and mashups | 7 | $29.99 list (฿1,020) | Yes | 4.5 from 841 ratings (S). Live version unconfirmed. | **Later** (week 6), only if the free guides are not enough | https://www.udemy.com/course/making-dj-edits-mashups-remixes-in-ableton/ | S / U |
| Udemy "Ableton Live - DJ Mixtape & Podcast Production Course" | 3 h on the mixtape workflow | 6 | $29.99 list (฿1,020) | Yes | 4.58 from 257 reviews (U) | **Later**, optional | https://www.udemy.com/course/how-to-make-a-dj-mixtape-in-ableton-step-by-step-course/ | U |
| Digital DJ Tips "Laidback Luke's Bootlegs, Mashups & Re-Edits" | 41 lessons from a festival DJ | 7 | $147 (฿4,990), possibly a sale price | Medium | Reputable school. Made in 2020, so menus pre-date Live 12. | **Later** (after week 8), optional | https://www.digitaldjtips.com/all-access/ | S |
| Crossfader "DJ to Producer Course" | Warping, edits, mashups, remixes | 6 | $259 (฿8,790) | Yes | Reputable. Course details conflict between sources. | **Skip** for now | https://wearecrossfader.co.uk/app/online-dj-courses/The-DJ-to-Producer-Course | S / U |
| Production Music Live, Sonic Academy, Point Blank | Track production courses | 3 | €47 and up | Mixed | Good for producing originals, not for mix-building. PML's melodic techno course uses Live 11. | **Skip** until you start originals | https://www.productionmusiclive.com | S |

Best free route: Learn View, the manual's warping chapter, the MNB and Anna Fruit videos, the Crossfader guides. Free probably covers the whole plan (**J**).

### 4.10 Legal music sources and publishing

| Tool | What it does | /10 | Price | Beginner-friendly | Proven or hype | Verdict | Source | Label |
|---|---|---|---|---|---|---|---|---|
| Beatport store | Buy tracks as WAV or AIFF. Best catalogue for this sound. | 9 | About $1.49–$2.49 a track plus a lossless surcharge. Prices conflict between sources. Budget $45–60 (฿1,530–2,040) for 18 tracks (E). | Yes | Proven | **Use** | https://support.beatport.com/hc/en-us/articles/8980748912020 | S / U |
| Beatport Streaming | Streaming inside DJ software | 1 | From $10.99/mo | Yes | Cannot be used in Ableton: streams are "for your personal use only" (S), and rekordbox will not record them (S) | **Skip** for this project | https://support.beatport.com/hc/en-us/articles/4412639493012 | S |
| Bandcamp | Buy direct from artists, lossless included | 7 | Artist-set prices | Yes | Proven | **Use** where a track is sold there | https://bandcamp.com | U |
| Record pools (DJcity, BPM Supreme) | Monthly download pools with DJ edits | 3 | $24.99–$34.99/mo (฿850–1,190) | Yes | Proven, but aimed at open-format DJs (J) | **Skip** | https://support.djcity.com/hc/en-us/articles/230488808 | S |
| Acapellas and stems | Official acapellas sold on Beatport (U), remix-contest stems, licensed sample-pack vocals, stems you split yourself from tracks you bought (private use) | 7 | Varies | Medium | Avoid free "community acapella" sites: their legal status is unclear | **Use** legal sources only | https://wearecrossfader.co.uk/blog/where-do-djs-get-acapellas/ | U |
| Mixcloud | Hosts DJ mixes under its own licences | 8 | Free tier: 10 shows (S) | Yes | Its help centre says uploads over 15 minutes, DJ sets included, are covered by its licensing deals. It has per-artist limits; check them before uploading. | **Use** in week 12 | https://help.mixcloud.com/hc/en-us/articles/360004031080 | S |
| SoundCloud, YouTube | General hosts | 3 | Free | Yes | SoundCloud's help page says you need permission for every track in a mix and scans uploads (S). YouTube applies Content ID claims (S). | **Skip** for the full mix | https://help.soundcloud.com/hc/en-us/articles/115003447327 | S |

Juno Download closed on 1 June 2026 (S).

### 4.11 What this costs

| Path | One-off cost |
|---|---|
| Weeks 1–4 | $0 for software (trial) plus about $15–20 (฿510–680) for the first 6 tracks |
| Cheapest full path: Standard + UVR + free tools + about 18 tracks | About $325–340 (฿11,030–11,540) |
| Suite path | About $645–660 (฿21,890–22,400) |
| Optional | Claude Pro $20/mo, Ozone Elements $55, one Udemy course $30 |

## 5. Options (Step 4)

Time assumes 8–12 hours a week. Ratings are for your stated goal: learn to make it yourself in 3 months.

| # | Option | /10 | Time needed | Cost | What you learn | Main risk | Realistic in 3 months? |
|---|---|---|---|---|---|---|---|
| A | Studio mix in Arrangement View, others' tracks, straight transitions | 8 | 5–7 weeks | Standard $279 + music $45–60 | Warping, arrangement, automation, EQ blends, tempo automation, export, basic mastering | Sounds too clean and static. Warping errors go unnoticed. | Yes |
| B | Studio mix plus your own edits and mashups | **9** | 12 weeks | As A; or Suite $599 if you want built-in stems | Everything in A, plus edits, stems, mashups, transition effects | Scope creep: too many edits, never finishing. Stem artifacts. | Yes, if capped at 4–6 edits |
| C | Record the set live on your decks, then polish and master in Ableton | 5 | 1–2 weeks | $0–279 | Mastering and export only | You learn very little Ableton. One mistake means a full re-take. rekordbox cannot record streaming tracks (S). | Yes, but it misses your goal |
| D | Option B plus 1–2 of your own original tracks | 4 | 6+ months (J) | As B, plus possibly a production course | Sound design, composing, arranging, mixing a track | Two projects at once; neither gets finished | **No.** Closest goal: one original 16–32 bar intro or interlude built from samples, as a stretch task in week 12 |
| E | All-original set | 1 | Years (J) | Much more | Full music production | A first-time producer does not write 15+ festival-grade tracks in 12 weeks | **No.** Closest goal: option B now, a first full original by about month 6–9 (J) |
| F | AI auto-mix (DJ.Studio or similar) | 3 | 1–2 weeks | $99–209 | Track selection and ordering | The tool builds the transitions. You get a file, not the skill. | Yes, but it misses your goal |
| G | Rehearse each transition on your decks first, then rebuild it in Ableton | n/a | No extra time | $0 | Uses the DJ skill you already have to make decisions faster | None | It is a working method inside B, not a separate route |

### Recommendation: option B, staged, using method G

- Weeks 1–7 deliver option A: a complete, plain 60-minute mix. That is your safety net.
- Weeks 8–10 add 4–6 edits and mashups on top.
- Weeks 11–12 master and release.

Why this one:
1. It is the content you chose: others' tracks plus your own edits.
2. It leans on what you can already do. You know phrasing and track selection from DJing, so the new skill is Ableton, not music.
3. The staging removes the main risk. If the edits slip, you still finish with a full set.
4. It prepares you for originals later, because edits use the same tools.

Fallback rule, agreed in advance: if the full rough mix is not exported by the end of week 8, cut the edit count to 3 and keep the release date.

## 6. 12-week plan (Step 5)

Sized for 10 hours a week, as four sessions of 2.5 hours. At 8 hours, drop the items marked *stretch*. At 12 hours, add them.

Feature names below (Warp From Here, EQ Eight, Limiter and so on) come from my own knowledge of Live 12, not from a page I opened today (**U**). In Step 6 I will confirm each one against your screen and Ableton's manual before giving you clicks.

### Your targets

| Target | Value | Comes from |
|---|---|---|
| Length | 60–66 min, one file | Reference: 66:35 (M) |
| Tracks | 16–18, about 3:30–4:00 each | Reference: about 16 (E), adjusted for a denser festival style (J) |
| Tempo | Whole-number plateaus from 122 rising to 128; steps of 2 BPM or less | Reference method (M), your genre (U) |
| Tempo ramps | 8–16 bars, placed just after the new track takes over | Reference: 3–50 s, usually 15–30 s (M) |
| Keys | Every move is same key, ±1 Camelot, or relative | Reference key walk (E) |
| Transitions | 16–32 bars in melodic-techno sections; 8–16 bars or a drop swap in the festival section | Reference: about 32 bars (E); genre sources (U) |
| Peak | Highest-energy section at 60–65% of the set | Reference: 61–64% (M) |
| Breakdowns | 8–12 quiet moments, two "emotional" ones of 15–25 s | Reference: 11, longest 20–22 s (M) |
| Loudness | −11 ±1 LUFS integrated; each 5-minute block within ±1 LU | Reference: −10.9, ±0.5 (M) |
| Peaks | True peak −1.0 dBTP or lower; zero clipped samples | Fixes the reference's fault (M) |
| Edits | 4–6 edits and mashups | Scope cap (J) |

### Week 1: Get in and warp your first tracks
- **Goal:** Live 12 trial installed and making sound. You can lock a track to the grid and prove it.
- **Drills:**
  1. Install the trial, set up audio output, create a project folder.
  2. Add the Ableton Knowledge connector to Claude.
  3. Do the Learn View starter lessons (about 1 hour).
  4. Watch the MNB and Anna Fruit videos (about 1.5 hours). Note three things you want to copy.
  5. Buy 6 tracks in your sound as WAV or AIFF. Analyse them in rekordbox and write down BPM and key.
  6. Warp all 6: turn warp on, set the first downbeat, straighten the grid, choose a warp mode. Check each with the metronome at the start, the middle and the last 16 bars.
- **Tools:** Live 12 trial, rekordbox, Beatport, Claude with the Ableton connector, the two videos.
- **Check:** Screenshots of 6 warped clips. On each, the metronome click sits on the kick at all three check points. The sixth track takes you 5 minutes or less.

### Week 2: First blends
- **Goal:** Join two tracks in Arrangement View so the join cannot be heard.
- **Drills:**
  1. Line up two tracks on a phrase boundary, using locators every 8 or 16 bars.
  2. Make a 32-bar blend with volume automation.
  3. Add a bass swap: cut the lows of the outgoing track with EQ Eight automation at the midpoint.
  4. Make a 16-bar version of the same join.
  5. Automate a 2 BPM tempo ramp over 8 bars, placed after the handover.
  6. Export a 3-track mini-mix of about 8 minutes.
- **Tools:** Live (Arrangement View, automation, EQ Eight, export), Youlean meter.
- **Check:** I measure your 8-minute export. Pass means: tempo plateaus on whole numbers, zero clipped samples, and no doubled kicks when you listen to the overlaps on headphones.

### Week 3: Plan the whole set
- **Goal:** A complete set map, with every track bought and warped.
- **Drills:**
  1. Choose 16–18 tracks. Tag each in rekordbox with BPM, key and an energy score from 1 to 5.
  2. Order them along the tempo arc (122 to 128 and back) and around the Camelot wheel.
  3. Fill in a set map: number, track, BPM, key, mix-in point, mix-out point, transition type, bars.
  4. Rehearse the five hardest joins on your decks. Change the order if a join does not work.
  5. Warp the remaining tracks.
- **Tools:** rekordbox, your decks, a spreadsheet, Live.
- **Check:** The set map shows 60–66 minutes, every key move legal, every tempo step 2 BPM or less, and the peak track at 60–65%. I pick 3 tracks at random and you show their warp is locked.

### Week 4: A 20-minute mix, and the purchase decision
- **Goal:** Tracks 1–6 mixed, exported and measured. Edition bought before day 30 of the trial.
- **Drills:**
  1. Build the first 20 minutes with three join types: 32-bar blend, 16-bar bass swap, quick exit of 4 bars or less with an echo tail.
  2. Set up two return tracks (one reverb, one delay) for echo tails.
  3. Stems test: separate 3 tracks with Live's stem separation. Time it. Run the same 3 through UVR. Compare speed and sound.
  4. *Stretch:* one session testing Producer Pal with Claude Desktop.
  5. Decide Standard or Suite, and buy.
- **Tools:** Live, UVR, Youlean.
- **Check:** A 20-minute WAV. My measurement shows whole-number plateaus, no clipping, and 5-minute blocks within ±1.5 LU before mastering. Your Ableton account shows the licence.

### Week 5: Festival transition vocabulary
- **Goal:** Six transition types you can make on demand, each 8–16 bars.
- **Drills:**
  1. Drop swap: bring track B's build-up in over track A's break, then switch to B's drop.
  2. Filter sweep exit with Auto Filter.
  3. Reverb or echo wash-out.
  4. Riser and impact from samples (Live's library or Splice's free sounds) to mark a change.
  5. Loop exit: loop the last bar, then halve it twice.
  6. Breakdown-to-breakdown: swap tracks while both are in a quiet section.
  7. Study: watch the DJ Carlo video. Then follow one festival set with its tracklist and log 10 transitions (type and length in bars).
- **Tools:** Live (Auto Filter, return tracks, samples), YouTube, 1001Tracklists.
- **Check:** Six clips of 60–90 seconds, one per type. I measure each: no short-term loudness jump above 2 LU at the join.

### Week 6: First edits
- **Goal:** Three DJ edits of tracks from your set.
- **Drills:**
  1. Intro edit: add a 16-bar mix-friendly intro to a track that starts too abruptly.
  2. Cut-down edit: shorten a 5–6 minute track to about 3:30 with no audible splice.
  3. Breakdown edit: extend or loop a breakdown to create one of your two "emotional" moments.
  4. Export each as a 24-bit WAV and load it in rekordbox.
- **Tools:** Live (split, duplicate, consolidate, clip fades), the Crossfader edits guide, rekordbox.
- **Check:** All three load in rekordbox with a straight grid. The cut-down is 3:45 or shorter. You tell me the bar numbers of the splices, and I cannot find a loudness or tempo glitch at them.

### Week 7: Full rough mix (option A complete)
- **Goal:** All 16–18 tracks laid out with basic transitions and exported as one 60–66 minute file.
- **Drills:**
  1. Lay out the remaining tracks from the set map.
  2. Draft every transition at its planned length. Do not polish yet.
  3. Draw the full tempo automation.
  4. Export, then listen to the whole thing once without stopping. Write notes with timestamps.
- **Tools:** Live, your set map.
- **Check:** The export exists and runs 60–66 minutes. I measure it against the targets table. You send a list of your five weakest joins.

### Week 8: Stems and mashups
- **Goal:** Two mashups: a vocal from one track over the instrumental of another.
- **Drills:**
  1. Work through Ableton's "Art of the Mashup" project.
  2. Separate a vocal (Live Suite stems or UVR).
  3. Pick an instrumental in the same key or one Camelot step away. Transpose by 2 semitones at most.
  4. Line the vocal up phrase by phrase. Clear space for it with EQ.
  5. Watch the Tweak Music Tips stems video.
- **Tools:** Live or UVR, the Crossfader mashup guide.
- **Check:** In each mashup the vocal stays in time for at least 32 bars. I run a key check on your export, and it shows no clash.

### Week 9: Put the edits in
- **Goal:** Version 0.8 of the set, with 4–6 edits and mashups in place.
- **Drills:**
  1. Drop the week 6 edits and week 8 mashups into the set.
  2. Make 1–2 more where the set needs them. The peak section is the usual place.
  3. *Stretch:* a re-drum: layer your own kick and percussion loop under one breakdown-to-drop.
  4. Re-export.
- **Tools:** Live, samples.
- **Check:** A v0.8 export, plus a list of every edit with its timestamp. If the edits pushed the length over 66 minutes, you decide which track to cut.

### Week 10: Flow, energy and outside ears
- **Goal:** Version 0.9. The set flows, and the five weakest joins are fixed.
- **Drills:**
  1. I measure v0.8. Compare the tempo arc, key path and breakdown count with your targets.
  2. Rework the five weakest transitions.
  3. Confirm the two emotional breakdowns (15–25 s each) and the peak at 60–65%.
  4. Upload three excerpts of 5–8 minutes to RoEx Mix Check Studio.
  5. Play the set to one person who listens to this music. Ask where their attention dropped.
  6. *Stretch:* give the full mix to Gemini and ask for the three roughest transitions with timestamps.
- **Tools:** Live, RoEx, optionally Gemini.
- **Check:** A v0.9 export, and a list of the five fixes with before and after timestamps.

### Week 11: Mixdown and mastering
- **Goal:** The set hits the loudness and peak targets.
- **Drills:**
  1. Level every track against its neighbours with clip gain or Utility, by ear and by the short-term loudness reading.
  2. Build the master chain: EQ Eight only if needed, Limiter with a −1 dB ceiling.
  3. Read integrated loudness and true peak in Youlean. Adjust until both are on target.
  4. Fix any 5-minute block that is more than 1 LU off.
  5. Compare against your reference at matched loudness.
  6. *Stretch:* run a free SetMaster Pro master and compare it with yours.
- **Tools:** Live (Utility, EQ Eight, Limiter), Youlean, SPAN.
- **Check:** My measurement of your master: −11 ±1 LUFS integrated, all 5-minute blocks within ±1 LU, true peak −1.0 dBTP or lower, zero full-scale samples.

### Week 12: Final export, checks and release
- **Goal:** The finished file exists and is published.
- **Drills:**
  1. Export the 24-bit WAV master, a 16-bit WAV and a 320 kbps MP3.
  2. Listen on three systems: headphones, a speaker, a car or phone.
  3. Write the tracklist with timestamps.
  4. Upload to Mixcloud.
  5. Review: what took longest, what you would do differently.
  6. *Stretch:* build an original 16–32 bar intro from samples and place it at the front.
- **Tools:** Live, Mixcloud.
- **Check:** The final file passes every row of the targets table. You can explain, for any transition I name, why you chose that type and length.

## 7. Still unverified

These do not change the recommendation, but you should know they are open.

| Point | Why it is open | How to close it |
|---|---|---|
| Whether Live Intro has Complex and Complex Pro warp | Sources conflict; ableton.com was blocked | https://www.ableton.com/en/live/compare-editions/ (moot if you buy Standard or Suite) |
| Latest Live 12 build number | Reports range from 12.4.3 to 12.4.16 | Help > About Live after you install |
| How fast and clean Live's stem separation is on your PC | No official Windows figures | Your own test in week 4 |
| ChatGPT and Gemini prices, including Thai prices | Vendor pages blocked | Their pricing pages |
| Beatport per-track prices in Thailand | Conflicting sources | The Beatport cart |
| Course prices on the day you buy, and the Live version each course uses | Sale prices change; pages blocked | The course page |
| Which DJ.Studio tier exports to Ableton | Secondary source only | https://dj.studio/pricing |
| Whether your rekordbox plan allows recording, stems and Automix | Your plan is unknown | Tell me your plan |
| What the four YouTube tutorials really cover, and how good they are | I confirmed they exist; I did not watch them | Week 1, drill 4 |
| Transition lengths and exact track count in the reference | Estimates only | A tracklist for the reference, if you have one |
| Thai law on private-use edits and on publishing mixes | Not researched | Outside my remit; platform rules are in 4.10 |

## 8. What I need from you before Step 6

1. Approve this plan, or tell me what to change.
2. Your PC model (CPU, RAM, graphics card), your controller or decks, and your rekordbox plan.
3. One festival set and one melodic-techno set you want yours to feel like.
4. If you know it: how the reference mix was made, and its tracklist.
