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
     A bank line gets ✅ only when the independent verifier opened the page and passed it; otherwise it shows `☐ ธนาคารยืนยัน (ยังไม่ตรวจซ้ำ / ผู้ตรวจยังไม่ยืนยัน / ตรวจจากข้อความที่คัดไว้)`. Lines the verifier did not opine on say so.
  5. Verifier notes: what the analyst missed, flattering readings, lines struck.
  6. Missing documents · points for a lawyer/auditor · score /10 · "จะบอกให้หยุดเมื่อ" · "ต้องได้เป็นลายลักษณ์อักษรก่อน" · what the team needs from you · `ลงบันทึก case file:` lines to copy into the case file.
  7. Footer: run id, seconds, number of calculations.

  On a decision or re-check with any contested line, the message carries `⛔ ห้ามเซ็น/ห้ามโอน จนกว่าจะเคลียร์`.

**Every run continues from the last stored state** (fact sheets, report and calculator ledger, stored encrypted for 7 days by default; the clock runs from the first save, not from the last question). This is the working case file: a second bank letter, a follow-up question or a re-check all see what came before, and the analyst is told to say so and not reuse figures when the stored matter differs from the question. `#fin ลบ` wipes it. For follow-ups and re-checks the original documents are re-fetched from LINE when still available so the verifier can look at the pages again; otherwise it checks against the stored quotes and the header says so. When new documents arrive with a question, the earlier pages are not re-attached (the run stays on the new pages; earlier bank lines then verify against stored quotes). New calculations get new ids. A follow-up typed while another run is still reading is refused with a short message rather than answered against the previous context.

**Failures** are one line with the run id and a reason (refused, timeout, invalid output). Nothing partial is pushed without its verification banner.

---

## 2. The team

| Stage | Kind | Model / effort | Input | Output | Why it is separate |
|---|---|---|---|---|---|
| Intake gate | code (`intake.ts`, `triggers.ts`, `pdf.ts`) | – | LINE event | queue / reply / run | Identity, dedupe, caps and "is this finance?" are decided by code, never by a model. PDFs are parsed in code first: true page count (ground truth for page references), encrypted PDFs refused, page and size caps, text layer kept for evidence checks. |
| Triage | model (`TRIAGE_SYSTEM`) | claude-opus-5-5, effort low | redacted question + document list | mode, relayed claims (who/date), what is missing, sensitivity flags | Cheap, keeps intent and told-claims out of the analyst's cacheable prompt. Only runs after code has already decided the message is finance. |
| Reader | model (`READER_SYSTEM`), one call per document, in parallel | claude-opus-5-5, effort medium | one PDF or image set | `DocumentFactSheet`: facilities, facts with page + verbatim quote, missing documents, red flags, doc_kind | Extraction is where invented numbers are born; isolating it behind a strict schema with page+quote per fact makes verification mechanical. |
| Calculator tools | code (`calc.ts`, `tools.ts`, `schema.ts`) | – | tool calls from analyst/verifier | `calc_id`, outputs, formula, inputs with provenance | The only legal source of a คำนวณ figure, totals included (`sum_items`). Twelve strict tools; every call is recorded in a ledger. Schemas are built by our own strict-mode generator (zod's raw output carries `minimum`/`maximum`, which strict mode rejects). |
| Analyst | model (`ANALYST_SYSTEM`) + tools | claude-opus-5-5, effort high | documents, fact sheets, question, relayed claims, prior run | `Report`: tagged lines in the house order, score, stop conditions, case-file lines | The only place judgement lives. It can call calculators but cannot mint a number without one. |
| Provenance gate | code (`provenance.ts`) | – | report + fact sheets + ledger + parsed pages | report with bad lines removed + reasons | Mechanical "no tag, no line": bank lines need a real document/page/quote, every number the line states must be in that quote (15 ล้าน matches 15,000,000), and on a page with a substantial text layer (not a stamped scan with an OCR'd header) at least one quoted figure must appear on that page, otherwise the quote is treated as fabricated (partial matches and column splits are left to the verifier, which gets a per-line digits-on-page hint); calc lines need a ledger id whose computed result matches the figure (echoed inputs and row indices do not count) and may state no number the calculation does not back; told lines need who+date, assumptions a why, conflicts two versions. Untagged lists (stop conditions, case-file lines, …) may only carry numbers already backed by a tagged line, a quote or the ledger. Line ids are renumbered so verdicts cannot collide. One revision round if anything was rejected. |
| Verifier | model (`VERIFIER_SYSTEM`) + tools, fresh context | claude-opus-5-5, effort high | the documents (not the reader's fact sheets), the report lines, the ledger, code hints on quoted digits | pass / fix / strike per line, what the analyst missed, flattering choices, a score cap | Told to assume one line is wrong and find it. Sees the pages itself so a shared reader misread is caught; re-runs calculators (its ids start with `v`). The displayed score is the lower of the analyst's and the verifier's cap. |
| Renderer | code (`render.ts`) | – | report, verdicts, ledger | LINE messages ≤2000 chars | Prints the tag on every line, drops struck lines, shows fixes inline, scrubs identifiers once more, never splits inside a line. |

All stages default to `claude-opus-5-5` (one model, one prompt-cache namespace); effort per stage and model per stage are env-tunable. Thinking is left on (the model decides). Server-side refusal fallback (`fallbacks: "default"`) is on by default so a classifier false-positive does not become an outage; any fallback that actually ran is printed in the result header and recorded in the run row. Set `FINANCE_FALLBACKS=off` to fail closed instead. Requests stream (`finalMessage()`); the prompt cache gets one breakpoint on the system prompt, one on the last document, and one moving breakpoint on the newest tool result (earlier tool-result breakpoints are removed each round; the API allows four per request).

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

Caps and budgets: analyst tool loop ≤14 turns, verifier ≤10, one schema retry per call, one gate revision; the run budget is derived from the hosting function's deadline (webhook: 300 s minus the reply and the collection wait; the verifier is skipped and every bank line shows ☐ when it cannot fit); per-request timeouts derived from the remaining budget; daily run and USD caps checked before every run and the HTTP call, with failed runs' spend counted. Runs killed mid-flight are closed out as `lost` by the nightly sweep.

Stop reasons: `refusal` fails closed (category reported to Nai, nothing stored); `max_tokens` fails with a message; tool results always go back in one user message; the history is append-only (preserved-thinking safe). Inbox rows are claimed with `DELETE … RETURNING`, so the collection timer and a typed question can never both run the same files. The finished report is persisted before it is pushed, progress pushes are best effort, and a LINE push failure is recorded (`push_failed`) instead of failing the run.

## 4. Sensitive-data model

**Trust boundaries**

1. **LINE** already holds the documents (the RM sent them there) and will hold the analysis text. The output is written to be safe if read: no account/ID numbers, tags instead of raw document dumps.
2. **Vercel function**: bytes exist only in memory for the life of one run. Not written to disk, Supabase, or logs. Logs carry run ids, stage names, error classes and counts.
3. **Anthropic API**: receives the document (base64 block) and the redacted question; no user ids. API inputs are not used for training; retention follows the organisation's setting. Zero-data-retention needs to be requested on the org and confirmed for `claude-opus-5-5` before relying on it.
4. **Supabase**: metadata only in the clear (`finance_runs`), and ciphertext for the fact sheets/report/ledger (`finance_run_state`) under `FINANCE_ENCRYPTION_KEY`, which exists only in the Vercel environment. Without the key, nothing is stored and follow-ups are disabled; a malformed key is reported before the run starts (and in the result), never discovered after the model has been paid for. A failed save never discards a finished report: the report is delivered with a one-line warning.

**What is never stored anywhere we control**: document bytes, extracted text, the unredacted question, account / ID / card / phone numbers (redacted before the model, scrubbed after the model, scrubbed again before rendering and before encryption), guarantor identifiers, LINE user ids in the clear (hashed).

**Access**: only `LINE_ALLOWED_USER_IDS` (default `LINE_USER_ID`) can talk to the bot at all; results, progress and errors are pushed only to `LINE_USER_ID` (Nai); a second allow-listed sender (e.g. น้องเนย) may send documents and use `#fin สถานะ/ช่วย`, gets a one-line receipt, and is refused questions, re-checks, decisions, `#fin ล้าง` and `#fin ลบ`; the LINE signature check is constant-time; redeliveries are dropped (`finance_seen`); the HTTP channel needs `FINANCE_API_SECRET`.

**Guard rails** (both channels): `FINANCE_ENABLED` kill switch, `FINANCE_MAX_RUNS_PER_DAY`, `FINANCE_DAILY_USD_CAP` (failed runs count their spend too), 20 MB per PDF and 22 MB raw per run (base64 inflation keeps the request under the 32 MB API limit), 100 pages per PDF, 12 documents per run, 7-day state TTL counted from the first save (`#fin ลบ` deletes now), 90-day metadata retention, nightly sweep from the morning cron. The bot answers only in 1:1 chats; group and room events are ignored.

**Prompt injection**: documents are declared data. Instruction-like text the reader finds is listed in the result header as a warning, handed to the verifier (which strikes lines that echo it), and never acted on.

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
| `sum_items` | Σ of included amounts (facility limits, fees, monthly debt service); excluded items listed, not summed |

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
  schema.ts       strict-mode JSON Schema builder (tools + output formats), tolerant enums
  pdf.ts          page count, encrypted-PDF detection, text layer, digits-on-page check (unpdf)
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
lib/auth.ts                     constant-time bearer check for cron routes
tests/finance/*.test.ts         53 tests: calculators, redaction, crypto, gate, tools, schemas, pdf, renderer, triggers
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
- Voice notes and non-PDF file attachments are not finance input (they keep their old route through AssemblyAI); a non-PDF file sent while the desk is armed gets a "PDF only" reply.
- File names are redacted of account numbers, then kept in the inbox until the run claims them and afterwards only inside the encrypted state, so the report can say "D1 TTB_approval.pdf".

## 10. Decisions only Nai can make

1. Anthropic retention: request zero-data-retention for the org/workspace, and confirm `claude-opus-5-5` is served under it.
2. Keep encrypted run state 7 days (default `FINANCE_STATE_TTL_HOURS=168`), longer to cover the turnaround, or not at all (`FINANCE_STATE_TTL_HOURS=0`).
3. Whether `น้องเนย` is allow-listed while covering finance (code: she can send documents, which auto-run after the collection window with results to Nai; she cannot ask, re-check, decide, clear or delete).
4. Whether to strip the loan amounts from `lib/facts.ts` now (recommended; the finance desk never reads that file, but the general bot does).
5. Which real document set is the calibration run.
