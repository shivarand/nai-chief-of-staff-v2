// The finance agent team: orchestration of one run.
//
//   intake (code)  →  triage (model, cheap)  →  reader ×N docs (model, parallel)
//   →  analyst (model + calculator tools)  →  provenance gate (code)
//   →  [one revision if the gate rejected lines]  →  verifier (model + tools, fresh context)
//   →  renderer (code)  →  LINE messages
//
// Code sits between every model stage. Documents exist only in memory for the life
// of this function. Nothing here writes to a database or a log; the caller decides
// what to persist (see store.ts) and gets back scrubbed, structured results.

import type Anthropic from '@anthropic-ai/sdk';
import {
  DocumentFactSheetSchema,
  ReportSchema,
  TriageSchema,
  VerificationSchema,
  type DocumentFactSheet,
  type InputDocument,
  type Mode,
  type Report,
  type StageTiming,
  type Triage,
  type UsageTotals,
  type Verification,
  type CalcLedgerEntry,
} from './types';
import { documentBlock, estimateCostUsd, newUsage, stageModel, structuredCall, toolLoop } from './llm';
import { ANALYST_SYSTEM, READER_SYSTEM, TRIAGE_SYSTEM, VERIFIER_SYSTEM } from './prompts';
import { CALCULATOR_TOOLS, describeLedger, executeCalculatorTool, newLedger } from './tools';
import { allLines, gateReport, type GateRejection } from './provenance';
import { renderReport } from './render';
import { newRedactionSalt, redactIdentifiers, scrubDeep } from './redact';

export interface PriorState {
  factSheets: DocumentFactSheet[];
  report: Report | null;
  ledger: CalcLedgerEntry[];
  renderedSummary: string | null;
}

export interface RunRequest {
  runId: string;
  /** Nai's text, already redacted by the caller or not; it is redacted again here. */
  question: string;
  documents: InputDocument[];
  /** Fact sheets, report and ledger from an earlier run in the same session (follow-ups, re-checks). */
  prior?: PriorState | null;
  /** Force a mode instead of letting triage decide (e.g. the user typed รีเชค). */
  forceMode?: Mode;
  /** Wall-clock budget for the whole run; the verifier is skipped if it cannot fit. */
  budgetMs?: number;
  onProgress?: (text: string) => Promise<void> | void;
}

export interface RunResult {
  runId: string;
  mode: Mode;
  triage: Triage | null;
  factSheets: DocumentFactSheet[];
  report: Report;
  verification: Verification | null;
  ledger: CalcLedgerEntry[];
  gateRejections: GateRejection[];
  messages: string[];
  usage: UsageTotals;
  costUsd: number;
  stages: StageTiming[];
  durationMs: number;
  verifierSkippedReason: string | null;
}

const DEFAULT_BUDGET_MS = 270_000;
const MIN_MS_FOR_VERIFIER = 45_000;

function nowThai(): string {
  return new Date().toLocaleString('th-TH', { timeZone: 'Asia/Bangkok' });
}

function describeDocs(docs: InputDocument[], sheets: DocumentFactSheet[]): string {
  if (!docs.length && !sheets.length) return 'No documents in this run.';
  return sheets
    .map((s) => `- ${s.doc_id}: ${s.doc_type} (${s.doc_kind}), issuer ${s.issuer}, dated ${s.document_date}, ${s.pages_read}/${s.pages_total} pages read`)
    .join('\n');
}

export async function runFinanceTeam(req: RunRequest): Promise<RunResult> {
  const started = Date.now();
  const budgetMs = req.budgetMs ?? DEFAULT_BUDGET_MS;
  const remaining = () => budgetMs - (Date.now() - started);
  const usage = newUsage();
  const stages: StageTiming[] = [];
  const salt = newRedactionSalt();
  const timed = async <T>(stage: string, fn: () => Promise<T>): Promise<T> => {
    const t0 = Date.now();
    try {
      return await fn();
    } finally {
      stages.push({ stage, ms: Date.now() - t0 });
    }
  };
  const progress = async (t: string) => {
    if (req.onProgress) await req.onProgress(t);
  };

  const question = redactIdentifiers(req.question ?? '', salt).text.trim();
  const docs = req.documents;
  const docBlocks: Anthropic.Beta.BetaContentBlockParam[] = docs.map((d) => documentBlock(d));
  const priorSheets = req.prior?.factSheets ?? [];

  // ---- 1. Reader: one call per document, in parallel ---------------------------
  const newSheets: DocumentFactSheet[] = await timed('reader', async () => {
    if (!docs.length) return [];
    const cfg = stageModel('reader');
    const results = await Promise.all(
      docs.map(async (d) => {
        const sheet = await structuredCall({
          config: cfg,
          system: READER_SYSTEM,
          content: [
            documentBlock(d),
            { type: 'text', text: `doc_id: ${d.doc_id}\nlabel: ${d.label}\nRead this document to the last page and return the fact sheet JSON. Today (Thailand): ${nowThai()}.` },
          ],
          schema: DocumentFactSheetSchema,
          usage,
          signal: AbortSignal.timeout(Math.max(10_000, Math.min(remaining() - 60_000, 150_000))),
        });
        const scrubbed = scrubDeep(sheet, salt);
        return { ...scrubbed, doc_id: d.doc_id };
      }),
    );
    return results;
  });
  const factSheets = [...priorSheets, ...newSheets];

  if (newSheets.length) {
    const missing = Array.from(new Set(newSheets.flatMap((s) => s.missing_documents))).slice(0, 4);
    await progress(
      `✅ ${req.runId} อ่านแล้ว ${newSheets.map((s) => `${s.doc_id} ${s.doc_type} ${s.pages_read}/${s.pages_total} หน้า`).join(' · ')}` +
        (missing.length ? `\nขาด: ${missing.join(', ')}` : '') +
        `\nกำลังวิเคราะห์ → คำนวณ → ตรวจซ้ำ`,
    );
  }

  // ---- 2. Triage ---------------------------------------------------------------
  let triage: Triage | null = null;
  let mode: Mode = req.forceMode ?? 'doc_read';
  if (!req.forceMode && question) {
    triage = await timed('triage', () =>
      structuredCall({
        config: stageModel('triage'),
        system: TRIAGE_SYSTEM,
        content: [
          {
            type: 'text',
            text: `Documents in this run:\n${describeDocs(docs, factSheets)}\n\nNai wrote:\n"""\n${question}\n"""\nToday (Thailand): ${nowThai()}. Return the triage JSON.`,
          },
        ],
        schema: TriageSchema,
        usage,
        signal: AbortSignal.timeout(30_000),
      }),
    );
    mode = triage.mode;
  } else if (!req.forceMode && !question) {
    mode = docs.length ? 'doc_read' : 'question';
  }

  // ---- 3. Analyst (with calculator tools) ----------------------------------------
  const ledger = newLedger();
  if (req.prior?.ledger?.length) {
    // Prior calc ids stay valid for follow-ups; keep numbering unique.
    ledger.entries.push(...req.prior.ledger);
    ledger.next = req.prior.ledger.length + 1;
  }
  const analystCfg = stageModel('analyst');
  if (mode === 'recheck' || mode === 'decision') analystCfg.effort = analystCfg.effort === 'low' || analystCfg.effort === 'medium' ? 'high' : analystCfg.effort;

  const analystContext = (revision: { report: Report; rejections: GateRejection[] } | null): Anthropic.Beta.BetaContentBlockParam[] => {
    const parts: string[] = [];
    parts.push(`Mode: ${mode}`);
    parts.push(`Today (Thailand): ${nowThai()}`);
    parts.push(`Documents:\n${describeDocs(docs, factSheets)}`);
    parts.push(`Fact sheets (JSON):\n${JSON.stringify(factSheets)}`);
    if (triage) {
      if (triage.told_claims.length) parts.push(`What Nai relayed from people (told): ${JSON.stringify(triage.told_claims)}`);
      if (triage.needs_from_nai.length) parts.push(`Intake thinks these inputs are missing: ${triage.needs_from_nai.join('; ')}`);
      if (triage.sensitivity_flags.length) parts.push(`Sensitivity flags: ${triage.sensitivity_flags.join('; ')} (aggregate only, no individual personal data)`);
    }
    if (req.prior?.report) parts.push(`Earlier report in this session (for follow-up / re-check; its calc ids are in the ledger):\n${JSON.stringify(req.prior.report)}`);
    if (ledger.entries.length) parts.push(`Calculator ledger so far:\n${describeLedger(ledger)}`);
    parts.push(question ? `Nai asked:\n"""\n${question}\n"""` : 'Nai sent the documents without a question: read them in doc_read mode.');
    if (revision) {
      parts.push(
        `REVISION: the mechanical gate rejected these lines from your previous report; fix or drop them and return the complete corrected report. Rejections: ${JSON.stringify(revision.rejections)}\nPrevious report: ${JSON.stringify(revision.report)}`,
      );
    }
    parts.push('Return the report JSON.');
    return [...docBlocks, { type: 'text', text: parts.join('\n\n') }];
  };

  const callAnalyst = (revision: { report: Report; rejections: GateRejection[] } | null) =>
    toolLoop({
      config: analystCfg,
      system: ANALYST_SYSTEM,
      content: analystContext(revision),
      tools: CALCULATOR_TOOLS,
      onTool: (name, input) => executeCalculatorTool(name, input, ledger, 'analyst'),
      schema: ReportSchema,
      usage,
      maxIterations: 14,
      signal: AbortSignal.timeout(Math.max(20_000, Math.min(remaining() - 30_000, 200_000))),
    });

  let report: Report = scrubDeep((await timed('analyst', () => callAnalyst(null))).value, salt);
  report.mode = mode;

  // ---- 4. Provenance gate (+ one revision) ---------------------------------------
  let gate = gateReport(report, { factSheets, ledger: ledger.entries });
  if (gate.rejected.length > 0 && remaining() > 90_000) {
    const revised = scrubDeep((await timed('analyst_revision', () => callAnalyst({ report, rejections: gate.rejected }))).value, salt);
    revised.mode = mode;
    const gate2 = gateReport(revised, { factSheets, ledger: ledger.entries });
    // Keep the revision only if it is not worse.
    if (gate2.rejected.length <= gate.rejected.length) {
      report = revised;
      gate = gate2;
    }
  }
  report = gate.report;

  // ---- 5. Verifier (fresh context) ------------------------------------------------
  let verification: Verification | null = null;
  let verifierSkippedReason: string | null = null;
  const lines = allLines(report);
  if (mode === 'calc') verifierSkippedReason = 'calc mode';
  else if (!lines.length) verifierSkippedReason = 'no lines to verify';
  else if (remaining() < MIN_MS_FOR_VERIFIER) verifierSkippedReason = 'time budget';
  else {
    try {
      verification = await timed('verifier', async () => {
        const r = await toolLoop({
          config: stageModel('verifier'),
          system: VERIFIER_SYSTEM,
          content: [
            ...docBlocks,
            {
              type: 'text',
              text: [
                `Today (Thailand): ${nowThai()}`,
                `Documents:\n${describeDocs(docs, factSheets)}`,
                docs.length
                  ? `The reader's fact sheets are deliberately withheld so that you read the pages yourself. Document ids: ${docs.map((d) => `${d.doc_id} = ${d.label}`).join('; ')}.`
                  : `The original documents are not attached in this follow-up; check bank lines against the fact sheet quotes.\n\nFact sheets (JSON):\n${JSON.stringify(factSheets)}`,
                `Calculator ledger:\n${describeLedger(ledger)}`,
                `Report lines to verify (JSON):\n${JSON.stringify(lines)}`,
                `Report lists: missing_documents=${JSON.stringify(report.missing_documents)}; for_lawyer_or_auditor=${JSON.stringify(report.for_lawyer_or_auditor)}; score=${report.score_out_of_10}`,
                'Return the verification JSON.',
              ]
                .filter(Boolean)
                .join('\n\n'),
            },
          ],
          tools: CALCULATOR_TOOLS,
          onTool: (name, input) => executeCalculatorTool(name, input, ledger, 'verifier'),
          schema: VerificationSchema,
          usage,
          maxIterations: 10,
          signal: AbortSignal.timeout(Math.max(20_000, Math.min(remaining() - 10_000, 150_000))),
        });
        return scrubDeep(r.value, salt);
      });
    } catch (err) {
      verifierSkippedReason = err instanceof Error ? err.name : 'error';
    }
  }

  // ---- 6. Render -------------------------------------------------------------------
  const durationMs = Date.now() - started;
  const messages = renderReport({
    runId: req.runId,
    report,
    verification,
    ledger: ledger.entries,
    documents: newSheets.map((s) => ({ doc_id: s.doc_id, label: docs.find((d) => d.doc_id === s.doc_id)?.label ?? s.doc_type, pages_read: s.pages_read, pages_total: s.pages_total })),
    droppedByGate: gate.rejected.length,
    elapsedMs: durationMs,
    footerHint: verifierSkippedReason && verifierSkippedReason !== 'calc mode' ? `ผู้ตรวจอิสระไม่ได้รัน (${verifierSkippedReason}) พิมพ์ "รีเชค" เพื่อตรวจซ้ำ` : undefined,
  });

  return {
    runId: req.runId,
    mode,
    triage,
    factSheets,
    report,
    verification,
    ledger: ledger.entries,
    gateRejections: gate.rejected,
    messages,
    usage,
    costUsd: estimateCostUsd(usage, analystCfg.model),
    stages,
    durationMs,
    verifierSkippedReason,
  };
}
