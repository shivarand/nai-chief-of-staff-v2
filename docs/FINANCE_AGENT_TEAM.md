# Finance agent team (Planet finance desk)

A team of Claude agents and deterministic code inside the existing LINE chief-of-staff bot that reads
sensitive bank and finance documents for Planet Furniture, computes every figure in code, tags every
line with where it came from, has an independent verifier check it, and delivers the result to Nai's
phone. Nothing from a document is stored in the clear.

Code lives in `lib/finance/`. Entry points: `app/api/webhook/route.ts` (LINE), `app/api/finance/route.ts` (HTTP).

---

## 1. How it works, from Nai's side

**Start a run**

| You do | What happens |
|---|---|
| Forward a bank PDF into the LINE chat | Queued. Reply within seconds: file received, send more or type the question. If nothing else arrives for 45 s the team starts reading on its own. |
| Type `#fin` (or `/fin`, `การเงิน`) then send photos of a paper document | Photos are queued as document pages for 30 minutes. Type `#fin อ่าน` to start, or just type the question. |
| `#fin <question>` / `การเงิน <question>` | Question for the team, using any queued documents and the last stored run. |
| `รีเชค <what you are about to do>` | Re-check mode (before signing, drawing down, closing a loan, moving a deed). |
| `ตัดสินใจ: <investment / loan / refinance>` | Money-decision mode, answered in the fixed six-step order with a score out of 10. |
| Plain text while documents are waiting | Treated as the question for those documents (e.g. "คุณใหม่บอก MRR-1 ทุกวงเงิน"). |
| `#fin สถานะ` · `#fin ล้าง` · `#fin ลบ` · `#fin ช่วย` | Status · clear the queue · delete all stored state now · help |

Everything else goes to the ordinary chief-of-staff bot, which now points money questions to `#fin`.

**What you see**

- **Within 5 s**: a receipt with the run id (`F-261024-AB12`), the mode and the document count.
- **After reading (~40–90 s)**: "อ่านแล้ว D1 approval letter 6/6 หน้า · ขาด: ตารางผ่อนชำระ, ภาคผนวก ข" so you can chase the RM for missing pieces while the analysis runs.
- **After 2–4 min**: the result, as 2–5 LINE messages in a fixed order:
  1. Header: title, run id, documents read, independent-check tally (`ผ่าน 14 · แก้ 1 · ตัด 0`).
  2. Summary (≤3 lines).
  3. `RM บอก | กระดาษว่า | คำถามที่ต้องถาม` blocks, one per topic (document reads with relayed claims).
  4. Sections in the house order for the mode. Every line starts with its tag:
     `✅ ธนาคารยืนยัน (D1 หน้า 6)` · `🟡 คุณแจ้ง (คุณใหม่, 18 ต.ค.)` · `🧮 คำนวณ [c3 annuity_installment]` + `inputs: …` · `🟡 สมมติฐาน — เพราะ …` · `⚠️ ขัดกัน` with every version and the one question for the bank.
  5. Verifier notes: what the analyst missed, flattering readings, lines struck.
  6. Missing documents · points for a lawyer/auditor · score /10 · "จะบอกให้หยุดเมื่อ" · "ต้องได้เป็นลายลักษณ์อักษรก่อน" · what the team needs from you · `ลงบันทึก case file:` lines to copy into the case file.
  7. Footer: run id, seconds, number of calculations.

  On a decision or re-check with any contested line, the message carries `⛔ ห้ามเซ็น/ห้ามโอน จนกว่าจะเคลียร์`.

**Follow-ups and re-checks** reuse the last run's fact sheets, report and calculator ledger (stored encrypted for 24 h by default). New calculations get new ids. A re-check with documents attached re-reads them.

**Failures** are one line with the run id and a reason (refused, timeout, invalid output). Nothing partial is pushed without its verification banner.

---

## 2. The team

| Stage | Kind | Model / effort | Input | Output | Why it is separate |
|---|---|---|---|---|---|
| Intake gate | code (`intake.ts`, `triggers.ts`) | – | LINE event | queue / reply / run | Identity, dedupe, caps and "is this finance?" are decided by code, never by a model. |
| Triage | model (`TRIAGE_SYSTEM`) | claude-opus-5-5, effort low | redacted question + document list | mode, relayed claims (who/date), what is missing, sensitivity flags | Cheap, keeps intent and told-claims out of the analyst's cacheable prompt. Only runs after code has already decided the message is finance. |
| Reader | model (`READER_SYSTEM`), one call per document, in parallel | claude-opus-5-5, effort medium | one PDF or image set | `DocumentFactSheet`: facilities, facts with page + verbatim quote, missing documents, red flags, doc_kind | Extraction is where invented numbers are born; isolating it behind a strict schema with page+quote per fact makes verification mechanical. |
| Calculator tools | code (`calc.ts`, `tools.ts`) | – | tool calls from analyst/verifier | `calc_id`, outputs, formula, inputs with provenance | The only legal source of a คำนวณ figure. Eleven strict tools; every call is recorded in a ledger. |
| Analyst | model (`ANALYST_SYSTEM`) + tools | claude-opus-5-5, effort high | documents, fact sheets, question, relayed claims, prior run | `Report`: tagged lines in the house order, score, stop conditions, case-file lines | The only place judgement lives. It can call calculators but cannot mint a number without one. |
| Provenance gate | code (`provenance.ts`) | – | report + fact sheets + ledger | report with bad lines removed + reasons | Mechanical "no tag, no line": bank lines need a real document/page/quote, calc lines need a ledger id whose output matches the figure, told lines need who+date, assumptions need a why, conflicts need two versions. One revision round if anything was rejected. |
| Verifier | model (`VERIFIER_SYSTEM`) + tools, fresh context | claude-opus-5-5, effort high | the documents (not the reader's fact sheets), the report lines, the ledger | pass / fix / strike per line, what the analyst missed, flattering choices | Told to assume one line is wrong and find it. Sees the pages itself so a shared reader misread is caught; re-runs calculators (its ids start with `v`). |
| Renderer | code (`render.ts`) | – | report, verdicts, ledger | LINE messages ≤2000 chars | Prints the tag on every line, drops struck lines, shows fixes inline, scrubs identifiers once more, never splits inside a line. |

All stages default to `claude-opus-5-5` (one model, one prompt-cache namespace); effort per stage and model per stage are env-tunable. Thinking is left on (the model decides). Server-side refusal fallback (`fallbacks: "default"`) is on by default so a classifier false-positive does not become an outage; set `FINANCE_FALLBACKS=off` to fail closed instead.

## 3. Orchestration (`team.ts`)

```
LINE event ──► intake gate (allowlist, dedupe, trigger grammar, queue)
                 │ reply ≤5 s, then next/server after():
                 ▼
         fetch bytes from LINE (in memory only; %PDF- / image sniff; size caps)
                 ▼
   ┌── Reader D1 ──┐
   ├── Reader D2 ──┤  parallel, structured output          ──► progress push ("อ่านแล้ว … ขาด …")
   └── Reader Dn ──┘
                 ▼
            Triage (if a question was typed)
                 ▼
   Analyst ◄──► calculator tools (ledger c1..cn)           ──► Report (zod-validated)
                 ▼
        Provenance gate ── rejected lines? ──► one Analyst revision ──► gate again
                 ▼
   Verifier ◄──► calculator tools (ledger v…)              ──► verdicts (fresh context, sees pages)
                 ▼
            Renderer ──► LINE push (2–5 messages)
                 ▼
   store: metadata row (no content) + AES-GCM state for follow-ups + one stub line in the chat memory
```

Caps and budgets: analyst tool loop ≤14 turns, verifier ≤10, one schema retry per call, one gate revision, whole run budget 270 s (the verifier is skipped and the header says so when it cannot fit), per-request timeouts derived from the remaining budget, daily run and USD caps checked before every run.

Stop reasons: `refusal` fails closed (category reported to Nai, nothing stored); `max_tokens` fails with a message; tool results always go back in one user message; the history is append-only (preserved-thinking safe).

## 4. Sensitive-data model

**Trust boundaries**

1. **LINE** already holds the documents (the RM sent them there) and will hold the analysis text. The output is written to be safe if read: no account/ID numbers, tags instead of raw document dumps.
2. **Vercel function**: bytes exist only in memory for the life of one run. Not written to disk, Supabase, or logs. Logs carry run ids, stage names, error classes and counts.
3. **Anthropic API**: receives the document (base64 block) and the redacted question; no user ids. API inputs are not used for training; retention follows the organisation's setting. Zero-data-retention needs to be requested on the org and confirmed for `claude-opus-5-5` before relying on it.
4. **Supabase**: metadata only in the clear (`finance_runs`), and ciphertext for the fact sheets/report/ledger (`finance_run_state`) under `FINANCE_ENCRYPTION_KEY`, which exists only in the Vercel environment. Without the key, nothing is stored and follow-ups are disabled.

**What is never stored anywhere we control**: document bytes, extracted text, the unredacted question, account / ID / card / phone numbers (redacted before the model, scrubbed after the model, scrubbed again before rendering and before encryption), guarantor identifiers, LINE user ids in the clear (hashed).

**Access**: only `LINE_ALLOWED_USER_IDS` (default `LINE_USER_ID`) can talk to the bot at all; results are pushed only to `LINE_USER_ID`, never to the event's sender id; the LINE signature check is constant-time; redeliveries are dropped (`finance_seen`); the HTTP channel needs `FINANCE_API_SECRET`.

**Guard rails**: `FINANCE_ENABLED` kill switch, `FINANCE_MAX_RUNS_PER_DAY`, `FINANCE_DAILY_USD_CAP`, 20 MB per PDF (base64 inflation keeps the request under the 32 MB API limit), 12 documents per run, 24 h state TTL (`#fin ลบ` deletes now), 90-day metadata retention, nightly sweep from the morning cron.

**Memory isolation**: the chief-of-staff memory (`conversations`) gets one stub line per run (`[finance F-…] doc_read, 1 document(s)`), so bank figures never enter the 30-message context of ordinary chats or the morning/evening/weekly briefings.

**PDPA notes (Thailand)**: guarantor names, directors' details and payroll aggregates leave Thailand to a foreign processor. Keep a record of processing, rely on Anthropic's DPA/standard terms as the transfer basis, and send individual payroll rows only once an aggregate-only mode exists (triage flags them; the reader schema has no field for a name + salary pair).

**Day-one hygiene recommended alongside this deploy** (not done by this change): rotate `LINE_CHANNEL_SECRET`, `LINE_CHANNEL_ACCESS_TOKEN` and `SUPABASE_SERVICE_KEY` (the bot accepted any LINE user until now); purge historic rows in `conversations`, `daily_summaries` and `open_loops` that carry bank figures (backups keep them for the backup window); scope finance secrets to the Production environment only so preview deployments are not a second live webhook; review LINE Developers console collaborators and enable 2FA; move the loan amounts out of `lib/facts.ts` into the case file (the general bot still injects them into every call, which is the "second drifting copy" the house rules forbid).

## 5. House rules → where they are enforced

| Rule | Schema | Gate (code) | Verifier (model) | Renderer (code) |
|---|---|---|---|---|
| No tag, no line | tag enum required, evidence per tag | missing/invalid evidence → line removed | – | prints the tag glyph + label on every line |
| ธนาคารยืนยัน only from a bank document | `bank_evidence {doc_id, page, quote}` | doc must exist and be `bank_document`; page in range; quote present | opens the page, checks the quote supports the figure | shows `(D1 หน้า 6)` |
| คำนวณ = computed in code, inputs shown | `calc_evidence {calc_id}` | calc_id must be in this run's ledger; figure must match an output (0.05 %) | re-runs with the same tools, compares | shows `[c3 tool]` + `inputs: …` provenance |
| คุณแจ้ง carries who and date | `told_evidence {who, date}` | both non-empty | claim not presented as confirmed | `(คุณใหม่, 18 ต.ค.)` |
| Two sources disagree → show both, ask the bank | `conflict_evidence {versions[], ask_bank}` | ≥2 versions + question | flags flattering choices | `⚠️ ขัดกัน` block |
| Never write account / ID numbers | reader instructed; no fields for them | text/quote with an identifier → line removed | – | final scrub |
| Decision order (6 steps), re-check order (6 parts), score /10, stop conditions, in-writing list | report fields | – | checks coverage | closing block; `⛔ ห้ามเซ็น` when contested |
| Reading a Thai bank document checklist | reader schema (facilities, fees, covenants, consents, guarantee, deadlines, missing docs) | – | `missed_by_analyst` | missing documents + lawyer/auditor sections |
| Buddhist-era dates | reader keeps dates as printed | `date_gap` converts พ.ศ. and says so | – | – |

## 6. Calculators (`lib/finance/calc.ts`)

| Tool | Formula |
|---|---|
| `annuity_installment` | PMT = P·r / (1 − (1+r)^−n), r = annual % / 12 |
| `stepped_rate_schedule` | re-amortise the remaining balance at each rate step, keep the end date |
| `amortization_check` | month by month at a stated installment; reports balance left after the term, months to clear, interest-not-covered |
| `debt_service_coverage` | cash available ÷ (interest + principal), headroom, shortfall |
| `labour_to_sales` | labour ÷ sales × 100 |
| `cash_floor_projection` | running closing balance; lowest point; first period below zero / below buffer |
| `payback_months` | investment ÷ monthly net benefit; simple annual return |
| `refinance_comparison` | old vs new annuity, interest saved, net of costs, breakeven months |
| `simple_interest` | P × rate ÷ day basis × days |
| `effective_rate` | base + spread (per facility, with the base named) |
| `date_gap` | calendar days, same-month trap, weekday; พ.ศ. → ค.ศ. conversion reported |

Every tool call requires `inputs_provenance` (where each input came from) and returns inputs, outputs, formula and notes. Unit tests: `tests/finance/calc.test.ts`.

## 7. Files

```
lib/finance/
  triggers.ts     trigger grammar, file/image sniffing (pure, tested)
  intake.ts       LINE intake: queue, collection window, commands, run launcher
  team.ts         orchestration of one run
  llm.ts          Claude API layer: structured calls, tool loop, refusal handling, usage
  prompts.ts      system prompts (triage, reader, analyst, verifier)
  types.ts        zod schemas: fact sheet, triage, report lines with tag evidence, verdicts
  tools.ts        calculator tool definitions (strict) + ledger
  calc.ts         deterministic finance math
  provenance.ts   mechanical gate
  render.ts       LINE renderer
  redact.ts       identifier redaction / output scrub
  crypto.ts       AES-256-GCM for stored state
  store.ts        Supabase: runs, encrypted state, inbox, dedupe, sweep
app/api/webhook/route.ts        LINE webhook (allowlist, dedupe, finance routing, after())
app/api/finance/route.ts        HTTP channel (bearer token), GET = recent runs
app/api/cron/finance-sweep/route.ts  manual sweep endpoint (the morning cron also sweeps)
supabase/migrations/001_finance.sql
scripts/finance-selftest.ts     offline checks; --live runs the team on a synthetic PDF
tests/finance/*.test.ts         44 tests: calculators, redaction, crypto, gate, tools, renderer, triggers
```

## 8. Setup

1. **Supabase**: run `supabase/migrations/001_finance.sql` in the SQL editor.
2. **Environment** (see `.env.example`): at minimum `FINANCE_ENCRYPTION_KEY` (32 random bytes, base64) if you want follow-ups, `FINANCE_API_SECRET` if you want the HTTP channel, `LINE_ALLOWED_USER_IDS` if anyone besides `LINE_USER_ID` may use the bot. Scope them to Production.
3. **Vercel plan**: the webhook and the HTTP route declare `maxDuration = 300`. Confirm the project allows 300 s functions (Pro, or Fluid Compute on the current plan). On a 60 s limit the team cannot finish; use the HTTP route from a machine with its own timeout or raise the plan.
4. **Deploy**, then `npm test`, `npm run selftest`, and once with a key: `npm run selftest -- --live` (a few dollars) to prove the API shapes end to end.
5. **Calibration before trusting a card**: take one already-signed, already-understood document set (approval letter + contract + the bank's own repayment schedule), run it, and score misreads per facility. Keep it as the golden file to re-run after any prompt change.

## 9. Limits and what comes later

- LINE is a poor place for tables; v1 keeps a fixed message order instead of a web page (a brief page would be a second authenticated surface; if added later it needs a store-backed rate limit, one-time short links and no plaintext columns).
- Documents are re-fetched from LINE when a run starts (up to the 30-minute window); LINE's content availability for files should be measured on day one.
- Quotes are reader-produced; a text-layer exact-substring check would make ธนาคารยืนยัน stronger (later).
- Base rates (MRR/MOR) are not in contracts; a small dated table supplied by Nai per bank would turn assumption-based installments into dated inputs (later).
- Excel/CSV inputs, a bank-message drafting mode with the eight pre-send checks, a printable sheet, a second allow-listed user (น้องเนย), the Files API for long sessions, and a redacted golden set are all designed but not built.
- Voice notes are not finance input (they would route bank figures through AssemblyAI).

## 10. Decisions only Nai can make

1. Anthropic retention: request zero-data-retention for the org/workspace, and confirm `claude-opus-5-5` is served under it.
2. Keep encrypted run state 24 h (default), longer, or not at all (`FINANCE_STATE_TTL_HOURS=0`).
3. Whether `น้องเนย` is allow-listed while covering finance, and whether she may start runs or only ask follow-ups.
4. Whether to strip the loan amounts from `lib/facts.ts` now (recommended; the finance desk never reads that file, but the general bot does).
5. Which real document set is the calibration run.
