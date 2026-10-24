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
import { createHash, timingSafeEqual } from 'crypto';
import { runFinanceTeam, type PriorState } from '@/lib/finance/team';
import { ModelOutputInvalid, ModelRefusal, ModelTruncated } from '@/lib/finance/llm';
import { createRun, listRuns, loadLatestState, newRunId, saveRunState, updateRun } from '@/lib/finance/store';
import { MAX_DOCS_PER_RUN, MAX_IMAGE_BYTES, MAX_PDF_BYTES } from '@/lib/finance/intake';
import { isPdfBytes, sanitizeLabel, sniffImageMime } from '@/lib/finance/triggers';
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
  if (!process.env.FINANCE_API_SECRET) return NextResponse.json({ error: 'FINANCE_API_SECRET not set' }, { status: 503 });
  if (!authorized(req)) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  if (body.mode && !MODES.includes(body.mode)) return NextResponse.json({ error: `mode must be one of ${MODES.join(', ')}` }, { status: 400 });

  const docs: InputDocument[] = [];
  const problems: string[] = [];
  const inputDocs = (body.documents ?? []).slice(0, MAX_DOCS_PER_RUN);
  inputDocs.forEach((d, i) => {
    const docId = `D${i + 1}`;
    let bytes: Buffer;
    try {
      bytes = Buffer.from(d.base64 ?? '', 'base64');
    } catch {
      problems.push(`${docId}: bad base64`);
      return;
    }
    if (!bytes.length) {
      problems.push(`${docId}: empty`);
      return;
    }
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    if (isPdfBytes(bytes)) {
      if (bytes.length > MAX_PDF_BYTES) {
        problems.push(`${docId}: PDF over ${MAX_PDF_BYTES} bytes`);
        return;
      }
      docs.push({ doc_id: docId, label: sanitizeLabel(d.label, `${docId}.pdf`), mime: 'application/pdf', bytes, sha256 });
      return;
    }
    const mime = sniffImageMime(bytes, d.mime ?? '');
    if (!mime) {
      problems.push(`${docId}: unsupported type (PDF, JPEG, PNG, WEBP, GIF only)`);
      return;
    }
    if (bytes.length > MAX_IMAGE_BYTES) {
      problems.push(`${docId}: image over ${MAX_IMAGE_BYTES} bytes`);
      return;
    }
    docs.push({ doc_id: docId, label: sanitizeLabel(d.label, docId), mime, bytes, sha256 });
  });

  const question = (body.question ?? '').toString().slice(0, 8000);
  let prior: PriorState | null = null;
  if (body.use_prior) prior = (await loadLatestState())?.state ?? null;
  if (!docs.length && !question && !prior) return NextResponse.json({ error: 'nothing to do', problems }, { status: 400 });

  const runId = newRunId();
  await createRun({ id: runId, channel: 'http', actor_hash: 'http', doc_count: docs.length, doc_sha256: docs.map((d) => d.sha256) });
  await updateRun(runId, { status: 'running' });

  try {
    const result = await runFinanceTeam({ runId, question, documents: docs, prior, forceMode: body.mode, budgetMs: 280_000 });
    const saved = await saveRunState(runId, { factSheets: result.factSheets, report: result.report, ledger: result.ledger, renderedSummary: result.messages[0] ?? null });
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
    const code = err instanceof ModelRefusal ? 'refused' : err instanceof ModelTruncated ? 'truncated' : err instanceof ModelOutputInvalid ? 'invalid_output' : err instanceof Error && err.name === 'TimeoutError' ? 'timeout' : 'error';
    console.error('finance http run failed:', runId, code, err instanceof Error ? err.name : typeof err);
    await updateRun(runId, { status: code === 'refused' ? 'refused' : 'failed', error_code: code });
    return NextResponse.json({ runId, error: code, category: err instanceof ModelRefusal ? err.category : undefined }, { status: 500 });
  }
}
