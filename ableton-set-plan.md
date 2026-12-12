# Ableton set plan

Version 2, 12 Dec 2026. Research run 11–12 Dec 2026. Status: **draft, waiting for your approval** (Step 6 starts after that).

What changed in version 2:
- A second reference: `01 LAST DANCE DEC 2026.wav`. Its sound and song selection are now your style target. Your first file stays as the benchmark for mixing quality.
- I measured what makes the new reference sound less clean (section 2.3). Those faults are now checks in the plan.
- The tool list is now the no-compromise stack you asked for (section 4).

## 0. How to read this file

Every fact carries one of these labels.

| Label | Meaning |
|---|---|
| **M** | Measured by me on your reference files |
| **E** | My estimate from a file. Could be wrong. |
| **V** | Seen on the primary source (vendor page, GitHub, YouTube) on 11–12 Dec 2026 |
| **S** | The vendor's or retailer's own page text as returned by web search. The page itself was blocked from this cloud session, so I did not open it. |
| **U** | Unverified: third-party source, conflicting sources, or not checked |
| **You** | You checked it (your note dated 12 Dec 2026) |
| **J** | My judgment |

Prices: USD first, THB in brackets at 1 USD = 33.94 THB (XE mid-market, 11 Dec 2026, **S**). THB is rounded to the nearest 10. It is a conversion, not a Thai checkout price: no vendor published a THB price that I could confirm, and import tax, shipping or card fees may be added. Hardware prices are US retailer prices; Thai dealer prices will differ.

Limits you should know about:
- This session's network blocked most vendor sites, so many prices are **S** or **U**. Section 7 lists the open points.
- I run in a cloud container, not on your PC. Your PC ("Nai") is linked to Claude through Remote Control, but it does not offer its folders to cloud sessions, so I cannot read its specs. Section 8 says how to fix that or send them.

## 1. Your brief

| Question | Your answer |
|---|---|
| Target sound | Progressive-house festival set with melodic-techno moments and emotional passages. Concretely: the sound and song selection of reference 2, adjusted a little. |
| Mixing quality | Much cleaner than reference 2. Reference 1 is the quality benchmark. |
| Content | Other artists' tracks plus your own edits and mashups |
| Computer and gear | Windows + rekordbox setup. Exact PC, controller and rekordbox plan still unknown (section 8). |
| Practice time | 8–12 hours a week (the plan uses 10) |
| Budget | No compromise: the best tools for learning to do this. Free tools flagged where they are equally good. |
| Length | Your first brief said about 60 minutes. Reference 2 runs 1:40:52. The plan assumes 60–66 minutes; see section 5 for what 100 minutes would cost in time. |

## 2. Reference analysis (Step 2)

Both files were downloaded from your Drive links. They were not in this folder, because this session runs on a cloud copy of your repo.

### 2.1 The two files side by side

| Item | Ref 1: `Triple HBD 2026 afrohouse Vol.1` (quality benchmark) | Ref 2: `01 LAST DANCE DEC 2026` (style target) | Label |
|---|---|---|---|
| Embedded tags | None | Artist "DJ S9", album "BROTHERHOOD" | M |
| Length | 66:35 | 1:40:52 | M |
| Format | WAV, 44.1 kHz, 16-bit, stereo | WAV, 44.1 kHz, 16-bit, stereo | M |
| Silence at the start | none | 6.7 s | M |
| Integrated loudness | −10.9 LUFS | −11.9 LUFS | M |
| Loudness range | 6.4 LU | 6.7 LU | M |
| True peak | +1.3 dBTP | +1.7 dBTP | M |
| Samples at full scale (clipping) | about 6,200 | about 2,900 | M |
| Loudness of 5-minute blocks | −11.6 to −10.6 (spread **0.9 LU**) | −13.6 to −10.3 (spread **3.4 LU**) | M |
| Tempo range | 120–126 BPM, median 122 | 126.4–132 BPM, mostly 128–130 | M |
| Tempo values | **100%** of steady time on whole-number BPMs | **64%** on whole numbers; the rest at 128.30, 126.45, 129.15–129.38, and a slow drift 130.02 → 130.20 | M |
| Biggest tempo jumps | 4 BPM (122 → 126, ramped over about 15 s) | 4 BPM (128 → 132) and 3.5 BPM (126.45 → 130) | M |
| Key moves rated as clash risk | **0 of 9** | **10 of 26** | E |
| Level step between neighbouring tracks' drops | max 1.0 LU; none of 1.5 LU or more | max 5.7 LU; **5** of 1.5 LU or more | M on E sections |
| Tonal balance drift (start → end) | no trend; each 10-min block within about ±1.6 dB | high band **+3.6 dB brighter**, sub −1.4 dB by the end | M |
| Estimated track count | about 16 (15–17) | about 30–40 (low confidence) | E |
| Average play time per track | about 4:10 | about 2:30–3:20 | E |
| Kick alignment (flams) | 11.6% of 8-second windows show a strong second kick 15–80 ms away | 12.7% | E |

Read the last row with care: my kick-alignment test gave the same result for both files, so it cannot tell a clean mix from a messy one here. I am not claiming either file has, or lacks, trainwrecks.

### 2.2 Reference 2 in detail (style target)

**Tempo plateaus (M; edges ±8 s):**

| From | To | BPM | Note |
|---|---|---|---|
| 0:07 | 5:00 | 128 | |
| 5:00 | 17:30 | 130 | |
| 17:30 | 23:00 | 128 | |
| 23:00 | 27:20 | 128.30 | fractional |
| 27:30 | 31:35 | **132** | tempo peak, 27–31% of the way through |
| 32:20 | 42:45 | 128 | |
| 43:20 | 46:45 | 126.45 | fractional, the low point |
| 47:45 | 70:30 | 130.0 drifting to 130.2, then back to 129.96 | slow drift |
| 71:20 | 77:50 | 129.37 | fractional |
| 78:00 | 100:05 | 129.15 → 129.28 | slow drift |

**Key path (E).** Two key-detection methods agreed on 89% of 30-second windows. Sustained keys in Camelot: 8B → 11A → 8B → 6A → 7A ↔ 6A → 8A → 9A → 10A → 4A → 5A ↔ 4A → 5B → 3A → 6A → 9B → 8A → 6A → 7A → 9A → 12A → 1A → 12A/12B → 11A/11B → 8B. The ten clash-risk moves are at about 5:15, 7:55, 9:45, 42:55 (a 6-step jump), 50:55, 55:25, 57:25, 60:35, 74:15 and 94:25. Some may be cut through a breakdown so that nothing clashes in practice; I have not listened to confirm.

**Energy (M):** loudest 5-minute block at 10–15 min (−10.3 LUFS); tempo peak at 27–31 min; 130 BPM held from 47 to 70 min; the last 30 minutes are about 1.5 LU quieter and slightly slower. 19 quiet passages of 4 s or more; the longest are 19–23 s (4:49, 28:43, 29:41). At 29:41 the level drops to about −53 LUFS for under a second, which looks like a deliberate silence before a drop.

**How it was made (E, inference):** fractional tempos, slow drift within long stretches, and loose key moves fit a set played on decks and recorded live, with the pitch faders moved by hand. A DAW timeline would normally sit on exact values. If DJ S9 is you, or you know how it was recorded, tell me.

### 2.3 Why reference 2 sounds less clean: the measurable faults

Ranked by how much each probably affects what you hear (ranking is **J**; each fault is **M** unless marked):

1. **Uneven track levels.** Neighbouring tracks' drops differ by up to 5.7 LU, the 5-minute blocks spread over 3.4 LU, and the last third sags. Reference 1 holds 0.9 LU. This is the biggest single difference I measured.
2. **Key clashes (E).** 10 of 26 key moves are 2–6 Camelot steps apart. Reference 1 has none.
3. **Tonal balance drifts.** By the end the set is 3.6 dB brighter in the 2–10 kHz band and lighter in the sub. That reads as thinner and harsher.
4. **Tempo handled by hand.** Fractional tempos and slow drift do no harm on their own. They do show the tempo was not planned, and they come with 3.5–4 BPM jumps.
5. **Clipping.** True peak +1.7 dBTP with about 2,900 samples at full scale. (Reference 1 clips too, so it is not a perfect benchmark here.)
6. **Small finishing issues.** 6.7 s of silence at the start.

All six are fixable in Ableton with skills in this plan. None needs a plugin you do not already get with Live; the paid tools in section 4 make them faster to see and fix.

### 2.4 What carries over to your set

| Item | Reference 1 | Reference 2 | Your target | Basis |
|---|---|---|---|---|
| Length | 66:35 | 1:40:52 | 60–66 min | Your brief |
| Tracks | about 16 | about 30–40 | 18–22, at about 3:00 each | Ref 2's pace, scaled to 60 min (E/J) |
| Tempo | 120–126 | 126.4–132 | 128–132 on whole-number plateaus | Ref 2's range, ref 1's method |
| Tempo steps | 1–4 BPM, ramped | up to 4 BPM | 2 BPM or less, ramped over 8–16 bars | J |
| Keys | 0 clash moves | 10 of 26 | 0 clash moves; +2 energy boosts allowed | Ref 1 |
| Level between tracks | max 1.0 LU step | max 5.7 LU | every drop within ±1 LU of its neighbours | Ref 1, tightened |
| 5-minute blocks | 0.9 LU spread | 3.4 LU | within ±1 LU | Ref 1 |
| Tonal balance | stable | +3.6 dB drift | every band within ±1.5 dB of the set average per 10 min | J |
| Integrated loudness | −10.9 LUFS | −11.9 LUFS | −11 ±1 LUFS | Both |
| True peak | +1.3 dBTP | +1.7 dBTP | −1.0 dBTP or lower, zero full-scale samples | Fixes both |
| Peak moment | 61–64% | 27–31% | 60–70% | J: a late peak suits a 60-min set |
| Emotional breakdowns | longest 20–22 s | longest 19–23 s | two of 15–25 s | Both |
| Start | no silence | 6.7 s of silence | under 0.5 s | Ref 1 |
| Edits and mashups | n/a | n/a | 4–6 | Scope cap (J) |

## 3. Weak assumptions, and the fix for each

1. **"No compromise" does not mean buy everything.** Most of the cleanness gap in section 2.3 is skill (level matching, key choice, EQ swaps), and the tools for that are already in Live. Fix: buy in the order of section 4.1, each item in the week you can use it.
2. **The best monitoring is not studio speakers in an untreated room.** Speakers in a typical apartment room give a less accurate picture than good, calibrated headphones (J). Fix: calibrated open-back headphones first; speakers only with a room you can treat.
3. **Reference 2 is 100 minutes; your goal is 60.** A 100-minute set is about 35 tracks of preparation and transitions instead of about 20. Fix: build 60 minutes first. Extending to 100 minutes is a sensible month-4 project.
4. **Reference 1 is not perfect either.** It clips. Fix: use it as the target for consistency, not for peak level.
5. **Edits and mashups of other people's tracks are fine to practise, but you cannot freely publish them.** Fix: publish the finished mix on Mixcloud, the only mainstream host found whose own help pages say DJ sets are covered by its licences (S). Not legal advice; Thai law not checked.
6. **I cannot see or touch your PC.** Fix: Step 6 runs on your screenshots and confirmations, plus Producer Pal from week 4 so Claude can read your Ableton set (section 4.3).

## 4. Tools (Step 3)

### 4.1 The no-compromise stack: what to buy and when

This is my answer to "if you were me, with no compromise". Ratings and verdicts are for your goal: learn to make a clean 60-minute festival set yourself in 12 weeks.

| When | Tool | Why it is the best choice for you | Price | Label |
|---|---|---|---|---|
| Before week 1 (shipping time) | **Neumann NDH 30** open-back headphones | Rated by Sonarworks as among the most neutral headphones measured, with good sub-bass extension. Accurate low end is what you need to hear bass clashes and level steps. | $699 (฿23,720); often $556–615 | S |
| Before week 1 | **Sonarworks SoundID Reference for Headphones** | Corrects your headphones' frequency response to flat. Pairs with the NDH 30. | $99 (฿3,360) list; often sold for less | S |
| Before week 1 (or week 4) | **RME Babyface Pro FS** audio interface | RME's Windows ASIO drivers are the reference for stability, and its headphone output is far better than a typical DJ controller's. Your controller's own ASIO driver will do for weeks 1–3. | $850–999 (฿28,850–33,910) | S / U |
| Week 1 | **Ableton Live 12 trial** | Full Suite features for 30 days | Free | You |
| Week 1 | **Claude Max** + **Ableton Knowledge connector** | This tutor, with answers checked against Ableton's own manual and knowledge base. Max avoids hitting usage limits at 10 hours a week with screenshots. Start on Pro ($20) if you prefer, and upgrade when you hit limits. | Max from $100/mo (฿3,390); Pro $20 (฿680); connector free | V |
| Week 1 | **Mixed In Key 11 Pro** | Key detection for planning a set with zero clash moves (fault 2 in reference 2). rekordbox's key analysis is a free fallback. | $49 one-time (฿1,660) | S |
| Week 1 | **Beatport** (WAV/AIFF purchases) | Best catalogue for this sound, files you own and can edit | About $1.49–2.49 per track plus a lossless charge; about $60–80 (฿2,040–2,720) for 22 tracks plus spares | S / U |
| Week 4, before trial day 30 | **Ableton Live 12 Suite** | Built-in stem separation, Max for Live (needed for Producer Pal), every device. With no budget limit, Suite over Standard. | $599 sale (฿20,330), regular $749; free upgrade to Live 13 | You / S |
| Week 4 | **Producer Pal** | Lets Claude read your Ableton set and audit it: clips, warp settings, devices, locators. You stay the one who edits. | Free | V |
| Weeks 4, 7, 10 | **A human mentor**: an Ableton Certified Trainer or an experienced producer in this genre, 60–90 min per session | The best feedback is a trained ear on your actual export. Choose someone with released progressive or melodic house. | About $50–100 (฿1,700–3,390) a session on marketplaces, so about $150–300 for three | U |
| Week 5 | **Laidback Luke's Bootlegs, Mashups & Re-Edits** (Digital DJ Tips) | Edits and mashups taught by a festival DJ, which is exactly your style | $147 (฿4,990), possibly a sale price | S |
| Week 5 | **FabFilter Pro-Q 4** | Clearer EQ than EQ Eight, with dynamic EQ: it ducks the outgoing bass only when the incoming kick hits. Makes clashes visible. | $199 (฿6,750) | S |
| Week 5 | **Splice Creator** | Risers, impacts and FX, searchable inside Live 12.3+ | $19.99/mo (฿680) | S |
| Week 8 | **UVR 6** with the BS-Roformer / Mel-Roformer models | The cleanest free stem separation available. Use it alongside Suite's stems, which are faster. | Free | V |
| Week 11 | **iZotope Ozone 12 Advanced** (includes Tonal Balance Control) | Mastering with an assistant that explains its choices, plus Tonal Balance Control to match your set's tone to a reference (fault 3) | $499 list (฿16,940); iZotope runs frequent sales | S / U |
| Free, all weeks | **Youlean Loudness Meter 2** | LUFS, true peak and a loudness history graph: exactly the measurements in section 2 | Free | S |

Total for the stack: about $3,550 one-off (about ฿120,500), plus about $120 a month (about ฿4,070) for Claude Max and Splice. About $3,900 (about ฿133,000) over 12 weeks. The cheapest path that reaches the same goal with more effort is about $340–360 (section 4.11).

Deliberately left out, even with no budget limit:
- **DJ.Studio** and other auto-mix tools: they make the transitions for you (section 4.8).
- **Studio monitors** such as Genelec 8331A with GLM room correction (over $5,000 / ฿170,000 a pair with the kit, U): best in a treated room only. Revisit when you have one.
- **ableton-mcp** and similar control servers: no warp, crossfade or automation support (section 4.2).

### 4.2 AI tutors and tools that read your Ableton set

| Tool | What it does | /10 | Price | Beginner-friendly | Proven or hype | Verdict | Source | Label |
|---|---|---|---|---|---|---|---|---|
| Claude + your screenshots | Step-by-step teaching, reads screenshots, measures your exports | 8 | Free; Pro $20/mo; Max from $100/mo | Yes | Proven as a general tutor. No independent test of accuracy on Live 12 menus found. | **Use** | https://claude.com/pricing | V |
| Ableton Knowledge connector | Made by Ableton. Answers from the Live manual, release notes, knowledge base and video transcripts. | 8 | Free with Claude. Plan needed: U. | Yes | New (v0.8.1). Ableton calls it "a prototype and not an official Ableton product". | **Use** from week 1 | https://claude.com/connectors/ableton-knowledge | V |
| Producer Pal 2.6.1 (5 Dec 2026) | Lets Claude Desktop read your set and place, move and split Arrangement clips, add locators, write volume automation | 7 | Free, open source | Medium. One file dragged into Claude Desktop. Needs Live 12.3+ with Max for Live, which Suite has. | Active, about monthly releases; 421 GitHub stars. Cannot listen to audio or detect tempo or key; no warp-marker or crossfade tool documented. | **Use** from week 4, as a reviewer only | https://github.com/adamjmurray/producer-pal | V |
| ChatGPT | General AI tutor | 6 | Free; Plus $20 | Yes | Live screen sharing on Windows unclear | **Skip**. Nothing over Claude plus the connector. | https://chatgpt.com/pricing | U |
| Gemini | General AI tutor that can also listen to audio | 6 | Free; AI Pro $19.99 | Yes | Audio listening is real: 10 min free, 3 h on AI Pro (S). Audio is reduced to 16 kbps mono (S), so it can judge order and transitions, not sound quality. | **Later** (week 10, optional second opinion) | https://ai.google.dev/gemini-api/docs/audio | S / U |
| ableton-mcp (ahujasid) 1.5.0 and similar servers | Lets an AI change a set: tracks, MIDI clips, device settings | 3 | Free | No. Command-line install. | Popular (3.5k stars). No warp, automation, fades or export. Telemetry on by default. | **Skip** | https://github.com/ahujasid/ableton-mcp | V |
| "AI Ableton tutor" apps (AbletonFlow, Feater, Jamu, GPT Store tutors) | Chat tutors aimed at Ableton | 2 | Free to $19 | Yes | No independent evidence for any | **Skip** | search results only | U |

Producer Pal, used the right way: you build; then you ask Claude to audit, for example "list every audio clip with warp off" or "check that track 7 starts on a 16-bar boundary". Claude reports; you fix. Do not ask it to build transitions.

### 4.3 Ableton Live, editions and lessons

| Tool | What it does | /10 | Price | Beginner-friendly | Proven or hype | Verdict | Source | Label |
|---|---|---|---|---|---|---|---|---|
| Live 12 Suite | Everything in Standard, plus built-in stem separation, Max for Live and more devices | 10 | $599 on sale (฿20,330), regular $749 | Yes | Proven. Stem separation runs on the CPU only on Windows and may be slow on older PCs (S). | **Buy** by trial day 30 (week 4) | https://www.ableton.com/en/shop/live/ | You / S |
| Live 12 trial | 30 days, full Suite features | 10 | Free | Yes | Proven | **Use**. Start on day 1 of week 1. | https://www.ableton.com/en/trial/ | You |
| Live 12 Standard | Unlimited tracks, 12 return tracks, no stems, no Max for Live | 7 | $279 on sale | Yes | Proven | **Skip** under a no-compromise budget | https://www.ableton.com/en/shop/live/ | You |
| Live 12 Intro | 16 tracks, 2 return tracks | 3 | $79 on sale | Yes | Too limited for this set | **Skip** | https://www.ableton.com/en/live/compare-editions/ | You / S |
| Learn View | Built-in video and text lessons, replacing Help View since Live 12.4 | 7 | Free | Yes | New, few modules so far | **Use** in week 1 | https://help.ableton.com/hc/en-us/articles/26963870210076-What-s-new-in-Live-12-4 | S |
| Live 12 manual: warping and Arrangement chapters | The reference for every step | 8 | Free | Medium | Proven | **Use** | https://www.ableton.com/en/manual/audio-clips-tempo-and-warping/ | S |
| "The Art of the Mashup" (Ableton classroom project) | 3 lessons plus a Live Set with four licensed songs for mashup practice | 8 | Free | Yes | Official, written for teachers | **Use** in week 8 | https://www.ableton.com/en/classroom/support/art-of-mashup/ | S |
| Ableton Certified Training directory | Find certified trainers, with an "Online" filter | 8 | Trainer's own rates | Yes | Official directory, 390+ trainers (S) | **Use** to find your mentor | https://www.ableton.com/certified-training/ | S |

Notes: the sale runs "until the release of Live 13 in early 2027" (S); buy Suite before then to keep the discount and free upgrade. Live 13 was announced 10 Nov 2026 (S); stay on Live 12 for this course. You will read your exact Live version from Help > About Live in Step 6.

### 4.4 Monitoring and audio interface

| Tool | What it does | /10 | Price | Beginner-friendly | Proven or hype | Verdict | Source | Label |
|---|---|---|---|---|---|---|---|---|
| Neumann NDH 30 | Open-back studio headphones | 9 | $699 (฿23,720) | Yes | Sonarworks measured it among the most neutral headphones; Tape Op notes it is heavy for all-day wear | **Buy** | https://www.sweetwater.com/store/detail/NDH30 ; https://www.sonarworks.com/blog/reviews/neumann-ndh-30-studio-headphone-review | S |
| Sennheiser HD 600 | Long-standing reference open-back headphones | 8 | Cheaper than NDH 30 (price not checked) | Yes | Proven for decades | **Alternative** if the NDH 30 is hard to get in Thailand | https://www.rtings.com/headphones/reviews/sennheiser/hd-600 | S / U |
| Sonarworks SoundID Reference for Headphones | Calibrates headphones to a flat response | 8 | $99 (฿3,360) | Yes | Proven, widely used | **Buy** | https://www.pluginboutique.com/meta_products/13955-Sonarworks-SoundID-Reference | S |
| RME Babyface Pro FS | USB audio interface with RME's ASIO driver | 8 | $850–999 (฿28,850–33,910) | Medium | Proven. RME's forum warns against ASIO4ALL; use RME's own driver. | **Buy** (before week 1 or by week 4) | https://www.soundonsound.com/reviews/rme-babyface-pro-fs | S / U |
| Your DJ controller's ASIO driver | Plays Ableton through your controller | 6 | Owned | Yes | Works for learning; headphone output and latency depend on the model | **Use** until the RME arrives | your controller's driver page | U |
| Genelec 8331A pair + GLM kit | Studio monitors with automatic room correction | 6 now, 9 in a treated room | Over $5,000 (฿170,000+) for a pair with the kit | Medium | Proven, top tier | **Skip** until you have a treatable room | https://www.scan.co.uk/products/genelec-8331apm-grey-studio-monitors-pair-plus-genelec-glm-loudspeaker-manager-user-kit-bundle | S / U |

### 4.5 Stem separation

| Tool | What it does | /10 | Price | Beginner-friendly | Proven or hype | Verdict | Source | Label |
|---|---|---|---|---|---|---|---|---|
| Live 12 Suite stem separation | Vocals, drums, bass, other, inside Live | 8 | Included in Suite | Yes | Proven engine; no official Windows speed figures | **Use** | https://www.ableton.com/en/manual/stem-separation/ | You / S |
| UVR 6.0.0 with BS-Roformer / Mel-Roformer models | Free offline separation with the models that top public benchmarks | 9 | Free, open source | Medium: you pick a model | BS-Roformer leads MVSEP's public quality board (S). 6.0.0 was released on 11 Dec 2026, so expect early bugs; 5.6 is still available. | **Use** for the cleanest acapellas. Free is the best here. | https://github.com/Anjok07/ultimatevocalremovergui/releases/tag/v6.0.0 | V |
| LALAL.AI, Moises, Fadr, RipX, SpectraLayers, rekordbox stems | Other stem tools | 2–5 | $0 to $360 | Mixed | Nothing over the two above for this job | **Skip** | various | S / U |

### 4.6 Mixing, mastering and measuring

| Tool | What it does | /10 | Price | Beginner-friendly | Proven or hype | Verdict | Source | Label |
|---|---|---|---|---|---|---|---|---|
| Live's EQ Eight, Utility, Auto Filter, Limiter | The core tools for every transition and level match | 9 | Included | Yes | Proven | **Use** from week 2 | Live manual | U |
| FabFilter Pro-Q 4 | EQ with dynamic bands and a clear spectrum display | 8 | $199 (฿6,750) | Yes | Industry standard | **Buy** in week 5 | https://www.pluginboutique.com/meta_products/14132 | S |
| iZotope Ozone 12 Advanced | Mastering suite with an assistant; includes Tonal Balance Control | 8 | $499 list (฿16,940) | Yes | Industry standard. Whether it bundles Tonal Balance Control 2 or 3 is unclear (U). | **Buy** in week 11 | https://www.soundonsound.com/reviews/izotope-ozone-12-advanced | S / U |
| FabFilter Pro-L 2 | Mastering limiter with true-peak and loudness metering | 7 | $199 (฿6,750) | Yes | Industry standard | **Optional**: Ozone's Maximizer covers this job | https://www.pluginboutique.com/manufacturers/56-FabFilter | S |
| Youlean Loudness Meter 2 | LUFS, true peak, loudness history | 9 | Free | Yes | Widely used | **Use**. Free does the job. | https://youlean.co | S |
| ADPTR Metric AB | Loudness-matched A/B against up to 16 references | 6 | About $99–199, often on sale | Yes | Proven. v1.5.0, 29 Jul 2026. | **Later**: Ozone's referencing covers most of it | https://www.plugin-alliance.com/products/metric-ab | S |
| SetMaster Pro, LANDR | Online mastering that accepts full-length mixes | 5 | Free tier / from $8.25/mo | Yes | SetMaster Pro is new (2026) and unproven | **Later**, a free comparison in week 11 | https://setmasterpro.com/faq | S |

### 4.7 Feedback on your work

| Tool | What it does | /10 | Price | Beginner-friendly | Proven or hype | Verdict | Source | Label |
|---|---|---|---|---|---|---|---|---|
| A human mentor (section 4.1) | Listens to your export and tells you what to fix | 9 | About $50–100 a session | Yes | Depends on the person; check their releases | **Use** in weeks 4, 7, 10 | https://www.ableton.com/certified-training/ | S / U |
| The measurements in section 2, re-run on your exports | Tempo plateaus, key moves, level steps, tonal drift, clipping, compared with your targets | 9 | Free. Share a Drive link. | Yes | Worked on both references in this session | **Use** from week 2 | this file, section 2 | M |
| RoEx Mix Check Studio | Analyses uploaded audio for balance, clarity and loudness | 7 | Free; under 10 min and 173 MB per upload | Yes | Real audio analysis. Use 5–8 minute excerpts. | **Use** in week 10 | https://mixcheckstudio.roexaudio.com/help | S |
| Tonal Balance Control (with Ozone 12 Advanced) | Shows whether your tone matches a target curve or reference | 7 | Included with Ozone 12 Advanced (U) | Yes | Proven | **Use** in weeks 10–11 | see 4.6 | S / U |
| Gemini audio | Listens and comments on order and transitions | 5 | See 4.2 | Yes | Real, but low-fidelity listening | **Later**, optional | see 4.2 | S |

### 4.8 Track preparation, samples and auto-mix

| Tool | What it does | /10 | Price | Beginner-friendly | Proven or hype | Verdict | Source | Label |
|---|---|---|---|---|---|---|---|---|
| rekordbox (owned) | BPM and key analysis, playlists, rehearsing transitions on decks | 8 | Owned. Plan details unknown. | Yes | Proven. Cannot record streaming tracks (S). | **Use** | https://rekordbox.com/en/support/faq/streaming-7 | S |
| Mixed In Key 11 Pro | Key and energy analysis | 7 | $49 (฿1,660) | Yes | Proven | **Buy** in week 1 | https://mixedinkey.com/pro/ | S |
| Splice (inside Live 12.3+) | Search and audition samples in Live's browser, including "Search with Sound" | 7 | Free tier; Creator $19.99/mo | Yes | Proven | **Use** from week 5 | https://support.splice.com/en/articles/12062860-faq-splice-integration-with-ableton-live-12-3 | S |
| Live 12 browser with Sound Similarity Search | Finds similar sounds in your library | 7 | Included | Yes | Proven | **Use** | Live manual | U |
| DJ.Studio 5.0 | Builds a DJ mix on a timeline with automatic transitions; exports a Live project | 4 for learning | $99–209 one-time or $29/mo | Yes | Proven product (Trustpilot 4.5, U). It does the part you want to learn. | **Skip** | https://dj.studio/pricing | S |

### 4.9 Courses and tutorials

For the YouTube rows I confirmed the video, title and channel (V). I have not watched them, so the description of what they cover is U.

| Tool | What it does | /10 | Price | Beginner-friendly | Proven or hype | Verdict | Source | Label |
|---|---|---|---|---|---|---|---|---|
| "How to DJ in Ableton Live 12 - Part 1" by MNB | Described as building a progressive-house DJ set for studio recording in Live 12 | 9 on paper | Free | Yes | Unrated by me | **Use** in week 1 | https://www.youtube.com/watch?v=UhHItr2dgNs | V / U |
| "Creating a DJ Mix in Ableton Live's Arrangement View" by Anna Fruit | Described as rekordbox plus Live 12 | 8 on paper | Free | Yes | Unrated by me | **Use** in week 1 | https://www.youtube.com/watch?v=2QBzRf89HE4 | V / U |
| "I Watched Martin Garrix DJ in 0.25x Speed & Here's What I Found" by DJ Carlo | One DJ's breakdown of Garrix-style transitions | 7 | Free | Yes | One person's analysis | **Use** in week 5 | https://www.youtube.com/watch?v=BGSCLtDztDg | V / U |
| "DJs: Ableton 12.3 Finally Added Stems (Edits, Mashups & Remixes)" by Tweak Music Tips | Stems for DJ edits | 7 | Free | Yes | Unrated by me | **Use** in week 8 | https://www.youtube.com/watch?v=GziJqSbUokg | V / U |
| Laidback Luke's Bootlegs, Mashups & Re-Edits (Digital DJ Tips) | 41 lessons from a festival DJ | 8 | $147 (฿4,990) | Medium | Reputable school. Made in 2020, so menus pre-date Live 12. | **Buy** in week 5 | https://www.digitaldjtips.com/all-access/ | S |
| Udemy "Making DJ Edits, Mashups & Remixes in Ableton" (Richard Atkins) | About 8 h on edits and mashups | 7 | $29.99 list (฿1,020) | Yes | 4.5 from 841 ratings (S); Live version unconfirmed | **Buy** in week 6 as a second angle | https://www.udemy.com/course/making-dj-edits-mashups-remixes-in-ableton/ | S / U |
| Crossfader written guides on edits and mashups | Free walkthroughs | 7 | Free | Yes | Reputable school | **Use** in weeks 6 and 8 | https://wearecrossfader.co.uk/blog/how-to-make-dj-edits/ | S |
| Crossfader "DJ to Producer Course" | Warping, edits, mashups, remixes | 6 | $259 (฿8,790) | Yes | Reputable; details conflict between sources | **Skip**: overlaps with Laidback Luke plus a mentor | https://wearecrossfader.co.uk/app/online-dj-courses/The-DJ-to-Producer-Course | S / U |

### 4.10 Legal music sources and publishing

| Tool | What it does | /10 | Price | Beginner-friendly | Proven or hype | Verdict | Source | Label |
|---|---|---|---|---|---|---|---|---|
| Beatport store | Buy WAV or AIFF; best catalogue for this sound | 9 | About $1.49–2.49 a track plus lossless charge; prices conflict | Yes | Proven | **Use** | https://support.beatport.com/hc/en-us/articles/8980748912020 | S / U |
| Beatport Streaming | Streaming in DJ software | 1 | From $10.99/mo | Yes | Streams are "for your personal use only" (S); rekordbox cannot record them (S) | **Skip** for this project | https://support.beatport.com/hc/en-us/articles/4412639493012 | S |
| Bandcamp | Buy direct from artists, lossless included | 7 | Artist-set | Yes | Proven | **Use** where available | https://bandcamp.com | U |
| Official acapellas, remix-contest stems, licensed sample-pack vocals | Material for mashups | 7 | Varies | Medium | Avoid free "community acapella" sites (legal status unclear) | **Use** legal sources only | https://wearecrossfader.co.uk/blog/where-do-djs-get-acapellas/ | U |
| Mixcloud | Hosts DJ mixes under its own licences | 8 | Free tier: 10 shows (S) | Yes | Its help centre says DJ sets over 15 minutes are covered; it has per-artist limits | **Use** in week 12 | https://help.mixcloud.com/hc/en-us/articles/360004031080 | S |
| SoundCloud, YouTube | General hosts | 3 | Free | Yes | SoundCloud requires permission for every track in a mix (S); YouTube applies Content ID (S) | **Skip** for the full mix | https://help.soundcloud.com/hc/en-us/articles/115003447327 | S |

### 4.11 Cost summary

| Path | Cost |
|---|---|
| No-compromise stack (4.1) | About $3,550 one-off + about $120/mo ≈ **$3,900 over 12 weeks (≈ ฿133,000)** |
| Same goal, minimum spend: trial → Standard, UVR, free meters, Claude free or Pro, about 22 tracks | About $340–360 (฿11,540–12,220) |

## 5. Options (Step 4)

Time assumes 8–12 hours a week. Ratings are for your goal: learn to make a clean set in reference 2's style yourself in 3 months.

| # | Option | /10 | Time needed | Cost | What you learn | Main risk | Realistic in 3 months? |
|---|---|---|---|---|---|---|---|
| A | Studio mix in Arrangement View, others' tracks, straight transitions | 8 | 5–7 weeks | Stack minus courses | Warping, arrangement, automation, level matching, key planning, export | Sounds static; no festival moments | Yes |
| B | Studio mix plus your own edits and mashups | **9** | 12 weeks | Full stack | Everything in A plus edits, stems, mashups, transition effects | Scope creep: too many edits, never finishing | Yes, capped at 4–6 edits |
| B-100 | Option B at reference 2's full 100 minutes | 6 | About 16 weeks (J) | Full stack + about 15 more tracks | Same as B | About 35 tracks to prepare and blend; quality drops to hit the date | **No** in 12 weeks. Closest: 60 min by week 12, extended to 100 min in month 4. |
| C | Record the set live on your decks, then master it in Ableton | 4 | 1–2 weeks | $0 to Suite | Mastering only | You repeat reference 2's method and most of its faults (section 2.3) | Yes, but it misses your goal |
| D | Option B plus 1–2 of your own original tracks | 4 | 6+ months (J) | Stack + production course | Composition, sound design | Two projects at once | **No.** Closest: one original 16–32 bar intro as a week-12 stretch task |
| E | All-original set | 1 | Years (J) | Much more | Full production | Not achievable by a beginner in 12 weeks | **No.** Closest: option B now, first original by month 6–9 (J) |
| F | AI auto-mix (DJ.Studio or similar) | 2 | 1–2 weeks | $99–209 | Track ordering | The tool builds the transitions | Yes, but it misses your goal |
| G | Rehearse each transition on your decks, then rebuild it in Ableton | n/a | No extra time | $0 | Uses the skill you already have | None | A working method inside B |

### Recommendation: option B, staged, using method G

- Weeks 1–7 deliver option A: a complete, plain 60-minute mix in reference 2's style that already passes the cleanness targets. That is your safety net.
- Weeks 8–10 add 4–6 edits and mashups.
- Weeks 11–12 master and release.

Why: it is the content you chose; it uses the DJ skill you have; the staging protects the deadline; and each of reference 2's faults becomes a check you must pass. Fallback rule, agreed in advance: if the full rough mix is not exported by the end of week 8, cut the edits to 3 and keep the release date.

## 6. 12-week plan (Step 5)

Sized for 10 hours a week, as four sessions of 2.5 hours. At 8 hours, drop the items marked *stretch*; at 12, add them.

Feature names (Warp From Here, EQ Eight, Limiter and so on) come from my knowledge of Live 12, not from a page I opened today (U). In Step 6 I confirm each one against your screen and Ableton's manual before giving clicks.

### Your targets

These come from section 2.4. Every check below is measured against them.

| Target | Value |
|---|---|
| Length | 60–66 min, one file |
| Tracks | 18–22, about 3:00 each |
| Tempo | 128–132 BPM on whole-number plateaus; steps of 2 BPM or less, ramped over 8–16 bars |
| Keys | 0 clash moves; +2 energy boosts allowed |
| Track levels | every drop within ±1 LU of its neighbours |
| 5-minute blocks | within ±1 LU |
| Tonal balance | every band within ±1.5 dB of the set average per 10 min |
| Integrated loudness | −11 ±1 LUFS |
| Peaks | true peak −1.0 dBTP or lower; zero full-scale samples |
| Peak moment | 60–70% of the way through |
| Breakdowns | two emotional ones of 15–25 s |
| Start | under 0.5 s of silence |
| Edits | 4–6 |

### Week 1: Set up properly and warp your first tracks
- **Goal:** a calibrated listening setup, Live 12 trial running, and tracks locked to the grid.
- **Drills:**
  1. Set up headphones with SoundID Reference. Connect the RME, or your controller, as the ASIO audio device in Live's settings.
  2. Install the Live 12 trial. Create a project folder. Add the Ableton Knowledge connector to Claude.
  3. Learn View starter lessons (about 1 h). Watch the MNB and Anna Fruit videos (about 1.5 h); note three things to copy.
  4. Buy 6 tracks in reference 2's style as WAV or AIFF. Analyse them in Mixed In Key and rekordbox; write down BPM and key.
  5. Warp all 6: warp on, first downbeat set, grid straightened, warp mode chosen. Check with the metronome at the start, middle and last 16 bars.
- **Check:** screenshots of 6 warped clips; the click sits on the kick at all three points; the sixth track takes 5 minutes or less. A screenshot of Live's audio settings showing the ASIO device.

### Week 2: Clean blends and level matching
- **Goal:** join two tracks with no audible seam and no level step.
- **Drills:**
  1. Line up two tracks on a phrase boundary, with locators every 8 or 16 bars.
  2. Gain-match the two drops with Utility, reading short-term LUFS in Youlean, to within 0.5 LU.
  3. Make a 32-bar blend with volume automation and a bass swap on EQ Eight at the midpoint.
  4. Make a 16-bar version of the same join.
  5. Automate a 2 BPM tempo ramp over 8 bars, after the handover.
  6. Export a 3-track mini-mix of about 8 minutes.
- **Check:** I measure the export. Pass: whole-number tempo plateaus, every drop within ±1 LU of its neighbour, zero full-scale samples.

### Week 3: Plan the set
- **Goal:** a complete set map, every track bought and warped.
- **Drills:**
  1. Choose 18–22 tracks in reference 2's style. Tag each with BPM, key (Mixed In Key) and energy 1–5.
  2. Order them on the tempo arc (128 rising to 132 around 60–70%, then settling) and around the Camelot wheel.
  3. Fill in the set map: number, track, BPM, key, mix-in, mix-out, transition type, bars.
  4. Rehearse the five hardest joins on your decks; reorder if a join fails.
  5. Warp the remaining tracks.
- **Check:** the map shows 60–66 min, zero clash moves, every tempo step 2 BPM or less, the peak at 60–70%. I pick three tracks at random; you show their warp is locked.

### Week 4: First 20 minutes, Suite, Producer Pal, first mentor review
- **Goal:** tracks 1–7 mixed and exported; Suite bought; first outside feedback.
- **Drills:**
  1. Build the first 20 minutes with three join types: 32-bar blend, 16-bar bass swap, quick exit of 4 bars or less with an echo tail.
  2. Set up two return tracks: reverb and delay.
  3. Buy Live 12 Suite before trial day 30.
  4. Install Producer Pal. Ask Claude to audit the set (warp status, clip start positions, gain); fix what it finds yourself.
  5. Book and hold mentor session 1 on the 20-minute export.
- **Check:** the 20-minute WAV passes the level, tempo and clipping targets. You send me the mentor's top three notes.

### Week 5: Festival transition vocabulary
- **Goal:** six transition types on demand, each 8–16 bars.
- **Drills:**
  1. Drop swap: B's build-up over A's break, switching at B's drop.
  2. Filter sweep exit (Auto Filter).
  3. Reverb or echo wash-out.
  4. Riser and impact from Splice to mark a change.
  5. Loop exit: loop the last bar, then halve it twice.
  6. Breakdown-to-breakdown swap.
  7. Install Pro-Q 4. Rebuild one bass swap with a dynamic band so the outgoing bass ducks only under the incoming kick.
  8. Laidback Luke course: the transition and bootleg modules. Watch the DJ Carlo video; log 10 transitions from one festival set you like.
- **Check:** six 60–90 s clips, one per type. No short-term loudness jump above 2 LU at any join.

### Week 6: First edits
- **Goal:** three DJ edits of tracks in your set.
- **Drills:**
  1. Intro edit: add a 16-bar mix-friendly intro.
  2. Cut-down edit: shorten a 5–6 minute track to about 3:00, with no audible splice.
  3. Breakdown edit: extend a breakdown into one of your two emotional moments.
  4. Export each as 24-bit WAV and load it in rekordbox.
  5. Udemy edits course, as a second angle on the same skills.
- **Check:** all three load in rekordbox on a straight grid; the cut-down is 3:15 or shorter; I find no level or tempo glitch at the splices you name.

### Week 7: Full rough mix (option A complete), second mentor review
- **Goal:** all tracks laid out and exported as one 60–66 minute file.
- **Drills:**
  1. Lay out the remaining tracks from the set map.
  2. Draft every transition at its planned length.
  3. Draw the full tempo automation.
  4. Gain-match every drop to its neighbours.
  5. Export; listen once without stopping; write timestamped notes.
  6. Producer Pal audit of the whole set. Mentor session 2.
- **Check:** I measure the export against every target in the table. You list your five weakest joins.

### Week 8: Stems and mashups
- **Goal:** two mashups: a vocal over another track's instrumental.
- **Drills:**
  1. Work through Ableton's "Art of the Mashup" project.
  2. Separate a vocal with Suite's stems and with UVR 6 (BS-Roformer). Keep the cleaner one.
  3. Pick an instrumental in the same key or one Camelot step away; transpose by 2 semitones at most.
  4. Align the vocal phrase by phrase; carve space for it with Pro-Q 4.
  5. Tweak Music Tips stems video; Crossfader mashup guide.
- **Check:** each mashup keeps the vocal in time for at least 32 bars; my key check on your export shows no clash.

### Week 9: Edits into the set
- **Goal:** version 0.8 with 4–6 edits and mashups in place.
- **Drills:**
  1. Place the week 6 edits and week 8 mashups.
  2. Make 1–2 more where the set needs them; the peak section is the usual place.
  3. *Stretch:* a re-drum: your own kick and percussion under one breakdown-to-drop.
  4. Re-export.
- **Check:** v0.8 export, plus a list of every edit with its timestamp. If the set runs over 66 minutes, you decide which track to cut.

### Week 10: Flow, tone and outside ears; third mentor review
- **Goal:** version 0.9: flows, five weakest joins fixed, tone consistent.
- **Drills:**
  1. I measure v0.8 against the targets, including tonal drift per 10 minutes.
  2. Rework the five weakest transitions.
  3. Fix any track whose tone stands out (usually too bright or too light in the sub) with Pro-Q 4.
  4. Upload three 5–8 minute excerpts to RoEx Mix Check Studio.
  5. Play the set to one listener of this music; ask where their attention dropped.
  6. Mentor session 3. *Stretch:* Gemini review of the full mix.
- **Check:** v0.9 export, plus five fixes with before and after timestamps. Tonal-drift target met.

### Week 11: Mastering
- **Goal:** the set hits every loudness, peak and tone target.
- **Drills:**
  1. Final level pass on every track (Utility, Youlean).
  2. Install Ozone 12 Advanced. Run Master Assistant, then read each module it chose and adjust by ear. Set the ceiling to −1.0 dBTP.
  3. Compare with reference 1 in Tonal Balance Control and by ear, at matched loudness.
  4. Fix any 5-minute block more than 1 LU off.
  5. *Stretch:* a free SetMaster Pro master as a comparison.
- **Check:** my measurement: −11 ±1 LUFS, all 5-minute blocks within ±1 LU, true peak −1.0 dBTP or lower, zero full-scale samples, tonal drift within target.

### Week 12: Final export and release
- **Goal:** the finished file exists and is published.
- **Drills:**
  1. Export a 24-bit WAV master, a 16-bit WAV and a 320 kbps MP3. Trim the start to under 0.5 s of silence.
  2. Listen on three systems: headphones, a speaker, a car or phone.
  3. Write the tracklist with timestamps.
  4. Upload to Mixcloud.
  5. Review what took longest and what you would change.
  6. *Stretch:* an original 16–32 bar intro built from samples.
- **Check:** the final file passes every row of the targets table, and you can explain, for any transition I name, why you chose that type and length.

## 7. Still unverified

| Point | Why it is open | How to close it |
|---|---|---|
| Your PC specs | I cannot see your PC from this cloud session | Section 8 |
| Thai availability and prices of NDH 30 and Babyface Pro FS | US retailer prices only | A Thai dealer, or I search for one if you want |
| Current prices of Ozone 12 Advanced, Pro-Q 4, Mixed In Key and SoundID | Retailer pages; sales change weekly | The checkout page |
| Which Tonal Balance Control version comes with Ozone 12 Advanced | Retailer pages disagree | iZotope's product page |
| Mentor prices and quality | Marketplace listings only | Your own shortlist; I can help you vet one |
| How fast and clean Suite's stems are on your PC | No official Windows figures | Your own test in week 8 |
| Track count and transition lengths in both references | Estimates only | Tracklists, if you have them |
| Whether reference 2's key jumps actually clash | My key check is an estimate and I have not listened | Your ears, at the timestamps in 2.2 |
| What the YouTube tutorials cover | Confirmed they exist; not watched | Week 1 |
| Thai law on private-use edits and publishing mixes | Not researched | Outside my remit |

## 8. What I need from you before Step 6

1. Approve this plan, or tell me what to change.
2. Your PC specs. Either: press Windows+R, type `dxdiag`, press Enter, and send screenshots of the System tab and the Display tab. Or let me read them myself: update the Claude desktop app on your PC, then look under Settings > Claude Code > Remote Control for an option that lets cloud sessions use it. I am not certain that option is offered; if it is not, use the screenshots.
3. Your DJ controller model and rekordbox plan.
4. Length: keep 60–66 minutes, or plan for 100 minutes like reference 2?
5. If you have it: reference 2's tracklist, and whether DJ S9 is you.
