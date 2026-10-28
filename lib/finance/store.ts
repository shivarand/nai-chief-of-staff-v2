// Persistence for the finance team. Metadata in the clear, content only as ciphertext.
//
// Tables (see supabase/migrations/001_finance.sql):
//   finance_runs       one row per run: status, counts, token usage, cost, timings. No content.
//   finance_run_state  the fact sheets / report / ledger of a run, AES-256-GCM encrypted
//                      with FINANCE_ENCRYPTION_KEY, with an expiry. Absent when no key is set.
//   finance_inbox      documents and texts waiting for the collection window to close
//                      (message ids only; bytes are re-pulled from LINE when the run starts).
//   finance_seen       LINE message ids already handled (webhook redelivery guard).

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { decryptString, encryptString, loadEncryptionKey } from './crypto';
import type { Mode, StageTiming, UsageTotals } from './types';
import type { PriorState, RunFailedError, RunResult } from './team';
import { classifyRunError, type RunErrorCode } from './llm';

let client: SupabaseClient | null = null;
function db(): SupabaseClient {
  if (!client) client = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_KEY!);
  return client;
}

export type RunStatus = 'queued' | 'running' | 'done' | 'failed' | 'refused';

export interface RunRow {
  id: string;
  channel: 'line' | 'http';
  status: RunStatus;
  mode: Mode | null;
  doc_count: number;
  doc_sha256: string[];
  pages_total: number | null;
  model: string | null;
  usage: UsageTotals | null;
  cost_usd: number | null;
  duration_ms: number | null;
  stages: StageTiming[] | null;
  gate_dropped: number | null;
  verifier_pass: number | null;
  verifier_fix: number | null;
  verifier_strike: number | null;
  verifier_skipped: string | null;
  error_code: string | null;
  actor_hash: string;
  created_at?: string;
}

export function newRunId(): string {
  const d = new Date();
  const ymd = d.toISOString().slice(2, 10).replace(/-/g, '');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `F-${ymd}-${rand}`;
}

export async function createRun(row: Pick<RunRow, 'id' | 'channel' | 'actor_hash' | 'doc_count' | 'doc_sha256'>, status: RunStatus = 'running'): Promise<void> {
  const { error } = await db().from('finance_runs').insert({ ...row, status });
  if (error) console.error('finance_runs insert error:', error.code ?? error.message);
}

/** Is a run still in flight (started in the last `withinMinutes`)? Used to keep follow-ups from answering against stale context. */
export async function hasActiveRun(withinMinutes = 10): Promise<boolean> {
  const since = new Date(Date.now() - withinMinutes * 60_000).toISOString();
  const { count, error } = await db().from('finance_runs').select('id', { count: 'exact', head: true }).in('status', ['queued', 'running']).gte('created_at', since);
  if (error) {
    console.error('finance_runs active check error:', error.code ?? error.message);
    return false;
  }
  return (count ?? 0) > 0;
}

/** Audit row for a finished run (metadata only). Never throws. */
export async function recordRunDone(result: RunResult): Promise<void> {
  const v = result.verification;
  await updateRun(result.runId, {
    status: 'done',
    mode: result.mode,
    pages_total: result.factSheets.reduce((a, sheet) => a + (sheet.pages_total || 0), 0),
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
}

/** Audit row for a failed run. Spend on a failed run still counts toward the daily cap. Never throws. */
export async function recordRunFailed(runId: string, err: unknown): Promise<{ code: RunErrorCode; cause: unknown }> {
  const failed = err instanceof Error && err.name === 'RunFailedError' ? (err as RunFailedError) : null;
  const code: RunErrorCode = failed ? failed.code : classifyRunError(err);
  const cause = failed ? failed.cause : err;
  console.error('finance run failed:', runId, code, cause instanceof Error ? cause.name : typeof cause);
  await updateRun(runId, {
    status: code === 'refused' ? 'refused' : 'failed',
    error_code: code,
    usage: failed?.usage ?? null,
    cost_usd: failed ? Number(failed.costUsd.toFixed(4)) : null,
    stages: failed?.stages ?? null,
  });
  return { code, cause };
}

export async function updateRun(id: string, patch: Partial<RunRow>): Promise<void> {
  const { error } = await db().from('finance_runs').update(patch).eq('id', id);
  if (error) console.error('finance_runs update error:', error.code ?? error.message);
}

export async function listRuns(limit = 20): Promise<RunRow[]> {
  const { data, error } = await db().from('finance_runs').select('*').order('created_at', { ascending: false }).limit(limit);
  if (error) {
    console.error('finance_runs list error:', error.code ?? error.message);
    return [];
  }
  return (data ?? []) as RunRow[];
}

export async function countRunsSince(sinceIso: string): Promise<number> {
  const { count, error } = await db().from('finance_runs').select('id', { count: 'exact', head: true }).gte('created_at', sinceIso);
  if (error) {
    console.error('finance_runs count error:', error.code ?? error.message);
    return 0;
  }
  return count ?? 0;
}

export async function sumCostSince(sinceIso: string): Promise<number> {
  const { data, error } = await db().from('finance_runs').select('cost_usd').gte('created_at', sinceIso);
  if (error) {
    console.error('finance_runs cost error:', error.code ?? error.message);
    return 0;
  }
  return (data ?? []).reduce((a: number, r: { cost_usd: number | null }) => a + (r.cost_usd ?? 0), 0);
}

// ---------------------------------------------------------------------------
// Encrypted run state (for follow-ups and re-checks)
// ---------------------------------------------------------------------------
export function stateTtlHours(): number {
  const n = Number(process.env.FINANCE_STATE_TTL_HOURS ?? 168);
  return Number.isFinite(n) && n >= 0 ? n : 168;
}

export type SaveStateResult = 'saved' | 'no_key' | 'bad_key' | 'disabled' | 'error';

/** Is FINANCE_ENCRYPTION_KEY usable? Checked before a run starts so a bad key is reported, not discovered after four minutes of model calls. */
export function encryptionKeyStatus(): 'ok' | 'no_key' | 'bad_key' {
  try {
    return loadEncryptionKey() ? 'ok' : 'no_key';
  } catch {
    return 'bad_key';
  }
}

export async function saveRunState(runId: string, state: PriorState): Promise<SaveStateResult> {
  let key: Buffer | null;
  try {
    key = loadEncryptionKey();
  } catch {
    return 'bad_key';
  }
  if (!key) return 'no_key';
  const ttl = stateTtlHours();
  if (ttl === 0) return 'disabled';
  const firstStoredAt = state.firstStoredAt ? new Date(state.firstStoredAt).getTime() : Date.now();
  const toStore: PriorState = { ...state, firstStoredAt: new Date(firstStoredAt).toISOString() };
  const ciphertext = encryptString(JSON.stringify(toStore), key);
  // A follow-up re-saves the whole state; the clock keeps running from the FIRST save, so
  // fact sheets age out on schedule no matter how many questions follow.
  const expires_at = new Date(Math.min(Date.now() + ttl * 3600_000, firstStoredAt + ttl * 3600_000)).toISOString();
  if (new Date(expires_at).getTime() <= Date.now()) return 'disabled';
  try {
    const { error } = await db().from('finance_run_state').insert({ run_id: runId, ciphertext, expires_at });
    if (error) {
      console.error('finance_run_state insert error:', error.code ?? error.message);
      return 'error';
    }
    return 'saved';
  } catch (e) {
    console.error('finance_run_state insert threw:', e instanceof Error ? e.name : 'unknown');
    return 'error';
  }
}

export async function loadLatestState(): Promise<{ runId: string; state: PriorState } | null> {
  let key: Buffer | null;
  try {
    key = loadEncryptionKey();
  } catch {
    return null;
  }
  if (!key) return null;
  const { data, error } = await db()
    .from('finance_run_state')
    .select('run_id, ciphertext, expires_at')
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error || !data) {
    if (error) console.error('finance_run_state read error:', error.code ?? error.message);
    return null;
  }
  try {
    return { runId: data.run_id, state: JSON.parse(decryptString(data.ciphertext, key)) as PriorState };
  } catch {
    return null;
  }
}

export async function deleteAllState(): Promise<number> {
  const { data, error } = await db().from('finance_run_state').delete().gte('created_at', '1970-01-01').select('run_id');
  if (error) {
    console.error('finance_run_state delete error:', error.code ?? error.message);
    return 0;
  }
  return data?.length ?? 0;
}

// ---------------------------------------------------------------------------
// Inbox (collection window) and redelivery guard
// ---------------------------------------------------------------------------
export interface InboxItem {
  message_id: string;
  kind: 'file' | 'image' | 'text';
  label: string | null;
  text: string | null; // redacted text only
  received_at?: string;
}

export async function markSeen(messageId: string): Promise<boolean> {
  const { error } = await db().from('finance_seen').insert({ message_id: messageId });
  if (error) {
    // 23505 = unique violation → already seen
    if (error.code === '23505') return false;
    console.error('finance_seen insert error:', error.code ?? error.message);
  }
  return true;
}

export async function addToInbox(item: InboxItem): Promise<boolean> {
  const { error } = await db().from('finance_inbox').insert(item);
  if (error) {
    console.error('finance_inbox insert error:', error.code ?? error.message);
    return false;
  }
  return true;
}

export async function peekInbox(): Promise<InboxItem[]> {
  const { data, error } = await db().from('finance_inbox').select('*').order('received_at', { ascending: true });
  if (error) {
    console.error('finance_inbox read error:', error.code ?? error.message);
    return [];
  }
  return (data ?? []) as InboxItem[];
}

export async function latestInboxTime(): Promise<string | null> {
  const { data } = await db().from('finance_inbox').select('received_at').order('received_at', { ascending: false }).limit(1).maybeSingle();
  return data?.received_at ?? null;
}

/**
 * Claim inbox items atomically: DELETE ... RETURNING hands each row to exactly one caller, so two
 * concurrent invocations (the collection timer and a typed question) cannot both run the same files.
 * Pass `limit` to claim only the oldest N document items and leave the rest queued.
 */
export async function drainInbox(limit?: number): Promise<InboxItem[]> {
  const items = await peekInbox();
  if (!items.length) return [];
  const docs = items.filter((i) => i.kind !== 'text');
  const markers = items.filter((i) => i.kind === 'text');
  const chosen = [...(limit ? docs.slice(0, limit) : docs), ...markers];
  const { data, error } = await db()
    .from('finance_inbox')
    .delete()
    .in(
      'message_id',
      chosen.map((i) => i.message_id),
    )
    .select('*');
  if (error) {
    console.error('finance_inbox delete error:', error.code ?? error.message);
    return [];
  }
  const claimed = (data ?? []) as InboxItem[];
  claimed.sort((a, b) => String(a.received_at ?? '').localeCompare(String(b.received_at ?? '')));
  return claimed;
}

export async function clearInbox(): Promise<number> {
  const items = await drainInbox();
  return items.length;
}

// ---------------------------------------------------------------------------
// Sweep (cron)
// ---------------------------------------------------------------------------
export async function sweep(): Promise<{ states: number; seen: number; inbox: number; runs: number; lost: number }> {
  const nowIso = new Date().toISOString();
  // Runs killed mid-flight (function timeout, crash) never reach their catch block: close them out.
  const tenMinAgo = new Date(Date.now() - 10 * 60_000).toISOString();
  const lost = await db().from('finance_runs').update({ status: 'failed', error_code: 'lost' }).in('status', ['queued', 'running']).lte('created_at', tenMinAgo).select('id');
  const dayAgo = new Date(Date.now() - 86400_000).toISOString();
  const retentionDays = Number(process.env.FINANCE_RUNS_RETENTION_DAYS ?? 90);
  const runsCutoff = new Date(Date.now() - retentionDays * 86400_000).toISOString();
  const s = await db().from('finance_run_state').delete().lte('expires_at', nowIso).select('run_id');
  const n = await db().from('finance_seen').delete().lte('seen_at', dayAgo).select('message_id');
  const i = await db().from('finance_inbox').delete().lte('received_at', dayAgo).select('message_id');
  const r = await db().from('finance_runs').delete().lte('created_at', runsCutoff).select('id');
  return { states: s.data?.length ?? 0, seen: n.data?.length ?? 0, inbox: i.data?.length ?? 0, runs: r.data?.length ?? 0, lost: lost.data?.length ?? 0 };
}

/** One-line note for Nai when the state could not be kept for follow-ups; null when it was saved. */
export function saveStateNote(saved: SaveStateResult): string | null {
  switch (saved) {
    case 'saved':
      return null;
    case 'no_key':
      return '(ไม่ได้เก็บผลไว้สำหรับถามต่อ เพราะยังไม่ได้ตั้ง FINANCE_ENCRYPTION_KEY)';
    case 'bad_key':
      return '(ไม่ได้เก็บผลไว้สำหรับถามต่อ: FINANCE_ENCRYPTION_KEY ไม่ถูกต้อง ต้องเป็น 32 ไบต์ base64)';
    case 'disabled':
      return '(ไม่ได้เก็บผลไว้สำหรับถามต่อ: การเก็บถูกปิด FINANCE_STATE_TTL_HOURS=0)';
    case 'error':
      return '(⚠️ เก็บผลไว้ไม่สำเร็จ การถามต่อ/รีเชคครั้งหน้าจะไม่เห็นงานนี้ แจ้งผู้ดูแล)';
  }
}
