// HTTP channel for the finance desk: run an analysis from a laptop or a script
// without going through LINE. Protected by FINANCE_API_SECRET (bearer token).
//
//   POST /api/finance
//   { "question": "...", "mode": "doc_read|decision|recheck|question|calc" (optional),
//     "documents": [{ "label": "TTB_approval.pdf", "mime": "application/pdf", "base64": "..." }],
//     "use_prior": true (optional: continue from the last stored run) }
//   → { runId, mode, messages[], report, verification, ledger, usage, costUsd, ... }
//
//   GET /api/finance   → recent runs (metadata only)
//
// Vercel caps request bodies at about 4.5 MB, so this is for small documents; large
// scans go through LINE.

import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'crypto';
import { RunFailedError, runFinanceTeam, type PriorState } from '@/lib/finance/team';
import { ModelRefusal, classifyRunError } from '@/lib/finance/llm';
import { createRun, listRuns, loadLatestState, newRunId, saveRunState, updateRun } from '@/lib/finance/store';
import { MAX_DOCS_PER_RUN, MAX_TOTAL_BYTES, buildDocument, checkCaps, isFinanceEnabled } from '@/lib/finance/intake';
import { sanitizeLabel } from '@/lib/finance/triggers';
import { MODES, type InputDocument, type Mode } from '@/lib/finance/types';

export const maxDuration = 300;

function authorized(req: NextRequest): boolean {
  const secret = process.env.FINANCE_API_SECRET;
  if (!secret) return false;
  const header = req.headers.get('authorization') || '';
  const given = header.startsWith('Bearer ') ? header.slice(7) : '';
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(req: NextRequest) {
  if (!process.env.FINANCE_API_SECRET) return NextResponse.json({ error: 'FINANCE_API_SECRET not set' }, { status: 503 });
  if (!authorized(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const runs = await listRuns(20);
  return NextResponse.json({ runs });
}

interface Body {
  question?: string;
  mode?: Mode;
  documents?: Array<{ label?: string; mime?: string; base64?: string }>;
  use_prior?: boolean;
}

export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  if (!process.env.FINANCE_API_SECRET) return NextResponse.json({ error: 'FINANCE_API_SECRET not set' }, { status: 503 });
  if (!authorized(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  if (body.mode && !MODES.includes(body.mode)) return NextResponse.json({ error: `mode must be one of ${MODES.join(', ')}` }, { status: 400 });
  // Same guard rails as the LINE channel.
  if (!isFinanceEnabled()) return NextResponse.json({ error: 'finance desk disabled (FINANCE_ENABLED=false)' }, { status: 503 });
  const capped = await checkCaps();
  if (capped) return NextResponse.json({ error: capped }, { status: 429 });

  let prior: PriorState | null = null;
  if (body.use_prior) prior = (await loadLatestState())?.state ?? null;
  const idOffset = prior?.factSheets.length ?? 0;

  const docs: InputDocument[] = [];
  const problems: string[] = [];
  const inputDocs = (body.documents ?? []).slice(0, MAX_DOCS_PER_RUN);
  let n = idOffset;
  let totalBytes = 0;
  for (const d of inputDocs) {
    const docId = `D${n + 1}`;
    let bytes: Buffer;
    try {
      bytes = Buffer.from(d.base64 ?? '', 'base64');
    } catch {
      problems.push(`${docId}: bad base64`);
      continue;
    }
    if (!bytes.length) {
      problems.push(`${docId}: empty`);
      continue;
    }
    const r = await buildDocument(bytes, d.mime ?? '', docId, sanitizeLabel(d.label, docId));
    if (r.doc && totalBytes + r.doc.bytes.length > MAX_TOTAL_BYTES) {
      problems.push(`${docId}: over the per-run total of ${MAX_TOTAL_BYTES} raw bytes`);
      continue;
    }
    if (r.doc) {
      docs.push(r.doc);
      totalBytes += r.doc.bytes.length;
      n += 1;
    } else problems.push(`${docId}: ${r.problem}`);
  }

  const question = (body.question ?? '').toString().slice(0, 8000);
  if (!docs.length && !question && !prior) return NextResponse.json({ error: 'nothing to do', problems }, { status: 400 });

  const runId = newRunId();
  await createRun({ id: runId, channel: 'http', actor_hash: 'http', doc_count: docs.length, doc_sha256: docs.map((d) => d.sha256) });
  await updateRun(runId, { status: 'running' });

  try {
    const result = await runFinanceTeam({ runId, question, documents: docs, prior, forceMode: body.mode, budgetMs: Math.max(60_000, startedAt + (maxDuration - 20) * 1000 - Date.now()) });
    const saved = await saveRunState(runId, { factSheets: result.factSheets, report: result.report, ledger: result.ledger, renderedSummary: result.messages[0] ?? null, docRefs: result.docRefs, firstStoredAt: prior?.firstStoredAt });
    const v = result.verification;
    await updateRun(runId, {
      status: 'done',
      mode: result.mode,
      pages_total: result.factSheets.reduce((a, s) => a + (s.pages_total || 0), 0),
      model: process.env.FINANCE_MODEL || 'claude-opus-5-5',
      usage: result.usage,
      cost_usd: Number(result.costUsd.toFixed(4)),
      duration_ms: result.durationMs,
      stages: result.stages,
      gate_dropped: result.gateRejections.length,
      verifier_pass: v ? v.verdicts.filter((x) => x.verdict === 'pass').length : null,
      verifier_fix: v ? v.verdicts.filter((x) => x.verdict === 'fix').length : null,
      verifier_strike: v ? v.verdicts.filter((x) => x.verdict === 'strike').length : null,
      verifier_skipped: result.verifierSkippedReason,
    });
    return NextResponse.json({
      runId,
      mode: result.mode,
      messages: result.messages,
      report: result.report,
      verification: result.verification,
      factSheets: result.factSheets,
      ledger: result.ledger,
      gateRejections: result.gateRejections,
      usage: result.usage,
      costUsd: result.costUsd,
      durationMs: result.durationMs,
      stages: result.stages,
      verifierSkippedReason: result.verifierSkippedReason,
      stateSaved: saved,
      problems,
    });
  } catch (err) {
    const failed = err instanceof RunFailedError ? err : null;
    const code = failed ? failed.code : classifyRunError(err);
    const cause = failed ? failed.cause : err;
    console.error('finance http run failed:', runId, code, cause instanceof Error ? cause.name : typeof cause);
    await updateRun(runId, { status: code === 'refused' ? 'refused' : 'failed', error_code: code, usage: failed?.usage ?? null, cost_usd: failed ? Number(failed.costUsd.toFixed(4)) : null, stages: failed?.stages ?? null });
    return NextResponse.json({ runId, error: code, category: cause instanceof ModelRefusal ? cause.category : undefined }, { status: code === 'rate_limited' ? 429 : 500 });
  }
}
