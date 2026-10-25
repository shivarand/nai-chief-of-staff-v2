// LINE intake for the finance team: what counts as finance work, the collection
// window for documents, and the launcher that runs the team and pushes results.
//
// Trigger grammar (any of these starts or feeds the finance desk):
//   - a PDF sent as a LINE file message                      → queued, auto-runs after the window
//   - a photo while the desk is armed (recent PDF or #fin)    → queued as a document page
//   - text starting with #fin, /fin, fin:, การเงิน, finance   → question (runs with queued docs)
//   - text starting with รีเชค / recheck                      → re-check mode
//   - text starting with ตัดสินใจ: / decision:                → money-decision mode
//   - plain text while documents are waiting in the inbox     → the question for those documents
//   - #fin สถานะ | ล้าง | ลบ | ช่วย | อ่าน                      → commands
// Everything else stays with the ordinary chief-of-staff bot.

import { createHash } from 'crypto';
import { getLineContentWithMeta, pushMessages } from '../line';
import { saveConversation } from '../memory';
import { RunFailedError, runFinanceTeam, type DocRef, type PriorState } from './team';
import { ModelRefusal, classifyRunError, type RunErrorCode } from './llm';
import { inspectPdf } from './pdf';
import { redactIdentifiers, newRedactionSalt } from './redact';
import type { InputDocument, Mode } from './types';
import { classifyText, isPdfBytes, isPdfFileName, sanitizeLabel, sniffImageMime } from './triggers';
export { classifyText, isPdfFileName, sanitizeLabel, sniffImageMime } from './triggers';
import {
  addToInbox,
  clearInbox,
  countRunsSince,
  createRun,
  deleteAllState,
  drainInbox,
  latestInboxTime,
  loadLatestState,
  newRunId,
  peekInbox,
  saveRunState,
  sumCostSince,
  updateRun,
  type InboxItem,
} from './store';

export const MAX_PDF_BYTES = Number(process.env.FINANCE_MAX_BYTES || 20 * 1024 * 1024);
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_DOCS_PER_RUN = Number(process.env.FINANCE_MAX_DOCS || 12);
export const MAX_PAGES = Number(process.env.FINANCE_MAX_PAGES || 100);
/** Raw bytes of all documents in one run; base64 inflates by 4/3 and the API request cap is 32 MB. */
export const MAX_TOTAL_BYTES = Number(process.env.FINANCE_MAX_TOTAL_BYTES || 22 * 1024 * 1024);
const COLLECT_SECONDS = Number(process.env.FINANCE_COLLECT_SECONDS || 45);
const ARM_MINUTES = Number(process.env.FINANCE_ARM_MINUTES || 30);
const MAX_RUNS_PER_DAY = Number(process.env.FINANCE_MAX_RUNS_PER_DAY || 20);
const DAILY_USD_CAP = Number(process.env.FINANCE_DAILY_USD_CAP || 25);

const INBOX_UNAVAILABLE = 'ระบบคิวของทีมการเงินยังไม่พร้อม (ตาราง finance_* ใน Supabase ยังไม่ได้สร้าง?) แจ้งผู้ดูแลครับ';

export const HELP_TEXT = [
  '🏦 ทีมการเงิน (finance desk)',
  '• ส่ง PDF จากธนาคาร → อ่านอัตโนมัติใน ~45 วินาที (ส่งหลายไฟล์ต่อกันได้)',
  '• ส่งรูปถ่ายเอกสาร → พิมพ์ #fin ก่อน แล้วส่งรูป จากนั้นพิมพ์ #fin อ่าน',
  '• #fin <คำถาม> หรือ การเงิน <คำถาม> → ถามทีม (ใช้เอกสารที่ค้างอยู่ และงานล่าสุดที่เก็บไว้)',
  '• รีเชค <สิ่งที่จะทำ> → รีเชคก่อนเซ็น/เบิก',
  '• ตัดสินใจ: <เรื่อง> → ให้คะแนนการลงทุน/กู้/รีไฟแนนซ์',
  '• #fin สถานะ · #fin ล้าง (ล้างไฟล์ที่ค้าง) · #fin ลบ (ลบข้อมูลที่เก็บไว้ทั้งหมด)',
  'ทุกตัวเลขจะมีแท็ก ธนาคารยืนยัน / คุณแจ้ง / คำนวณ / สมมติฐาน และผ่านผู้ตรวจอิสระก่อนส่ง',
].join('\n');

export function isFinanceEnabled(): boolean {
  return (process.env.FINANCE_ENABLED || 'true').toLowerCase() !== 'false';
}

async function isArmed(): Promise<boolean> {
  const t = await latestInboxTime();
  if (!t) return false;
  return Date.now() - new Date(t).getTime() < ARM_MINUTES * 60_000;
}

function actorHash(userId: string): string {
  return createHash('sha256').update(userId).digest('hex').slice(0, 16);
}

export interface IntakeResult {
  /** Text to send back with the reply token, or null to let the ordinary bot handle the event. */
  reply: string | null;
  /** Work to continue after the HTTP response (schedule with next/server after()). */
  background: (() => Promise<void>) | null;
  handled: boolean;
}

interface LineMessageEvent {
  message: { id: string; type: string; text?: string; fileName?: string; fileSize?: number };
  source?: { userId?: string };
}

/**
 * Decide whether a LINE message event belongs to the finance desk, and what to do.
 * `deadline` (epoch ms) is when the hosting function will be killed; background work budgets from it.
 */
export async function intakeLineEvent(event: LineMessageEvent, deadline: number = Date.now() + 285_000): Promise<IntakeResult> {
  const none: IntakeResult = { reply: null, background: null, handled: false };
  if (!isFinanceEnabled()) return none;
  const userId = event.source?.userId ?? '';
  const m = event.message;

  if (m.type === 'file') {
    if (!isPdfFileName(m.fileName)) {
      return { reply: 'ทีมการเงินรับเฉพาะ PDF และรูปภาพครับ (ไฟล์ Excel/Word ให้ส่งเป็น PDF ก่อน)', background: null, handled: true };
    }
    if ((m.fileSize ?? 0) > MAX_PDF_BYTES) {
      return { reply: `ไฟล์ใหญ่เกิน ${Math.round(MAX_PDF_BYTES / 1024 / 1024)} MB ครับ แบ่งไฟล์หรือลดความละเอียดแล้วส่งใหม่`, background: null, handled: true };
    }
    // File names from RMs can carry customer names or account numbers: shown in the reply, never stored.
    const label = redactIdentifiers(sanitizeLabel(m.fileName, 'document.pdf'), newRedactionSalt()).text;
    if (!(await addToInbox({ message_id: m.id, kind: 'file', label: null, text: null }))) return { reply: INBOX_UNAVAILABLE, background: null, handled: true };
    const queued = await peekInbox();
    const docCount = queued.filter((i) => i.kind !== 'text').length;
    return {
      reply: [
        `📄 รับแล้ว: ${label} (ไฟล์ที่ค้างอยู่ ${docCount})`,
        `ส่งไฟล์เพิ่มได้ หรือพิมพ์สิ่งที่ RM บอก/คำถาม ถ้าไม่มีอะไรเพิ่ม ทีมจะเริ่มอ่านเองใน ${COLLECT_SECONDS} วินาที`,
        'ไฟล์ไม่ถูกเก็บในระบบเรา ส่งไปอ่านที่ Anthropic แล้วทิ้ง',
      ].join('\n'),
      background: () => collectThenRun(userId, m.id, deadline),
      handled: true,
    };
  }

  if (m.type === 'image') {
    if (!(await isArmed())) return none; // ordinary photo → existing image handler
    if (!(await addToInbox({ message_id: m.id, kind: 'image', label: null, text: null }))) return { reply: INBOX_UNAVAILABLE, background: null, handled: true };
    const queued = await peekInbox();
    const n = queued.filter((i) => i.kind === 'image').length;
    return {
      reply: `🖼️ รับรูปที่ ${n} แล้ว ส่งต่อได้ หรือพิมพ์ #fin อ่าน เมื่อครบ (เริ่มเองใน ${COLLECT_SECONDS} วินาทีถ้าไม่มีอะไรเพิ่ม)`,
      background: () => collectThenRun(userId, m.id, deadline),
      handled: true,
    };
  }

  if (m.type === 'text') {
    const intent = classifyText(m.text ?? '');
    const waiting = await peekInbox();
    const hasDocs = waiting.some((i) => i.kind !== 'text');

    if (intent.kind === 'none') {
      if (!hasDocs) return none;
      // Documents are waiting: this text is the question for them.
      return startRun(userId, m.text ?? '', undefined, 'คำถามสำหรับเอกสารที่ส่งมา', deadline);
    }
    if (intent.kind === 'arm') {
      // "#fin" while documents are already waiting means "go".
      if (hasDocs) return startRun(userId, '', undefined, 'อ่านเอกสาร', deadline);
      if (!(await addToInbox({ message_id: m.id, kind: 'text', label: null, text: '#fin' }))) return { reply: INBOX_UNAVAILABLE, background: null, handled: true };
      return { reply: `🏦 เปิดโหมดการเงิน ${ARM_MINUTES} นาที: ส่ง PDF หรือรูปถ่ายเอกสารได้เลย แล้วพิมพ์คำถาม หรือ #fin อ่าน\n(#fin ช่วย = วิธีใช้)`, background: null, handled: true };
    }
    if (intent.kind === 'command') {
      switch (intent.command) {
        case 'help':
          return { reply: HELP_TEXT, background: null, handled: true };
        case 'status': {
          const since = new Date(Date.now() - 86400_000).toISOString();
          const [runs, cost] = await Promise.all([countRunsSince(since), sumCostSince(since)]);
          const prior = await loadLatestState();
          return {
            reply: [
              `สถานะทีมการเงิน`,
              `ไฟล์/รูปที่ค้าง: ${waiting.filter((i) => i.kind !== 'text').length}`,
              `งาน 24 ชม.: ${runs}/${MAX_RUNS_PER_DAY} · ค่าใช้จ่ายประมาณ $${cost.toFixed(2)}/${DAILY_USD_CAP}`,
              prior ? `ข้อมูลล่าสุดที่เก็บไว้ (เข้ารหัส): ${prior.runId}` : 'ไม่มีข้อมูลเก็บไว้',
            ].join('\n'),
            background: null,
            handled: true,
          };
        }
        case 'clear': {
          const n = await clearInbox();
          return { reply: `ล้างแล้ว ${n} รายการ`, background: null, handled: true };
        }
        case 'delete': {
          const [n, s] = await Promise.all([clearInbox(), deleteAllState()]);
          return { reply: `ลบแล้ว: ไฟล์ค้าง ${n} รายการ, ข้อมูลที่เก็บไว้ ${s} รายการ`, background: null, handled: true };
        }
        case 'run':
          if (!hasDocs) return { reply: 'ยังไม่มีไฟล์หรือรูปค้างอยู่ครับ ส่ง PDF หรือรูปก่อน', background: null, handled: true };
          return startRun(userId, '', undefined, 'อ่านเอกสาร', deadline);
      }
    }
    if (intent.kind === 'question') {
      return startRun(userId, intent.text, intent.mode, intent.mode === 'recheck' ? 'รีเชค' : intent.mode === 'decision' ? 'ตัดสินใจ' : 'คำถาม', deadline);
    }
  }
  return none;
}

async function startRun(userId: string, question: string, mode: Mode | undefined, labelTh: string, deadline: number): Promise<IntakeResult> {
  const gate = await checkCaps();
  if (gate) return { reply: gate, background: null, handled: true };
  const waiting = await peekInbox();
  const docCount = waiting.filter((i) => i.kind !== 'text').length;
  const runId = newRunId();
  return {
    reply: `🏦 ทีมการเงินรับงาน ${runId} · ${labelTh} · เอกสาร ${docCount}\nอ่าน → คำนวณ → ตรวจซ้ำอิสระ ประมาณ 2–4 นาที ผลจะส่งมาในแชทนี้`,
    background: () => executeRun({ runId, userId, question, mode, deadline }),
    handled: true,
  };
}

export async function checkCaps(): Promise<string | null> {
  const since = new Date(Date.now() - 86400_000).toISOString();
  const [runs, cost] = await Promise.all([countRunsSince(since), sumCostSince(since)]);
  if (runs >= MAX_RUNS_PER_DAY) return `วันนี้รันครบ ${MAX_RUNS_PER_DAY} งานแล้ว (ปรับได้ที่ FINANCE_MAX_RUNS_PER_DAY)`;
  if (cost >= DAILY_USD_CAP) return `ค่าใช้จ่าย 24 ชม. ถึงเพดาน $${DAILY_USD_CAP} แล้ว (ปรับได้ที่ FINANCE_DAILY_USD_CAP)`;
  return null;
}

/** Wait for the collection window; if nothing newer arrived, claim the queue atomically and run. */
async function collectThenRun(userId: string, lastMessageId: string, deadline: number): Promise<void> {
  // Never sleep so long that the run cannot finish inside the function's lifetime.
  const sleepMs = Math.max(0, Math.min(COLLECT_SECONDS * 1000, deadline - Date.now() - 150_000));
  await new Promise((r) => setTimeout(r, sleepMs));
  const items = await peekInbox();
  if (!items.length) return; // already claimed (a question arrived)
  const newest = items[items.length - 1];
  if (newest.message_id !== lastMessageId) return; // a newer item will own the run
  if (!items.some((i) => i.kind !== 'text')) return; // only an arm marker; nothing to read
  const gate = await checkCaps();
  if (gate) {
    await safePush([`${gate}\nไฟล์ยังค้างอยู่ในคิว พิมพ์ #fin อ่าน เมื่อพร้อม`]);
    return;
  }
  // DELETE ... RETURNING: only one invocation wins these rows, even if a typed question races us.
  const claimed = await drainInbox(MAX_DOCS_PER_RUN);
  if (!claimed.some((i) => i.kind !== 'text')) return;
  const runId = newRunId();
  await safePush([`🏦 เริ่มอ่าน ${runId} · เอกสาร ${claimed.filter((i) => i.kind !== 'text').length} · ประมาณ 2–4 นาที`]);
  await executeRun({ runId, userId, question: '', mode: undefined, deadline, items: claimed });
}

/** Push that never throws: LINE quota or a 5xx must not kill a run. */
async function safePush(texts: string[]): Promise<boolean> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await pushMessages(texts);
      return true;
    } catch (e) {
      console.error('LINE push failed:', e instanceof Error ? e.message.slice(0, 80) : 'unknown');
      if (attempt === 0) await new Promise((r) => setTimeout(r, 2000));
    }
  }
  return false;
}

export interface ExecuteArgs {
  runId: string;
  userId: string;
  question: string;
  mode: Mode | undefined;
  /** Epoch ms when the hosting function dies; the team budgets from it. */
  deadline?: number;
  /** Inbox rows already claimed by the caller (collection timer). Otherwise claimed here. */
  items?: InboxItem[];
}

/** Fetch queued documents from LINE, run the team, push the result, persist metadata. */
export async function executeRun(args: ExecuteArgs): Promise<void> {
  const { runId, userId } = args;
  const items = args.items ?? (await drainInbox(MAX_DOCS_PER_RUN));
  const salt = newRedactionSalt();
  const question = redactIdentifiers(args.question, salt).text;
  const newItems = items.filter((i) => i.kind !== 'text');
  const leftover = (await peekInbox()).filter((i) => i.kind !== 'text').length;

  // Follow-ups and re-checks continue from the last stored run.
  const prior = newItems.length === 0 || args.mode === 'recheck' ? (await loadLatestState())?.state ?? null : null;
  const idOffset = prior?.factSheets.length ?? 0;

  const docs: InputDocument[] = [];
  const problems: string[] = [];
  let n = idOffset;
  let totalBytes = 0;
  for (const item of newItems) {
    n += 1;
    const r = await fetchInboxDocument(item, `D${n}`);
    if (r.doc && totalBytes + r.doc.bytes.length > MAX_TOTAL_BYTES) {
      problems.push(`${r.doc.label}: เกินงบรวม ${Math.round(MAX_TOTAL_BYTES / 1024 / 1024)} MB ต่อรอบ ส่งแยกรอบ`);
      n -= 1;
      continue;
    }
    if (r.doc) {
      docs.push(r.doc);
      totalBytes += r.doc.bytes.length;
    } else {
      problems.push(`${item.kind === 'file' ? 'PDF' : 'รูป'}: ${r.problem}`);
      n -= 1;
    }
  }

  // Re-attach the earlier run's documents (if LINE still serves them) so the verifier sees pages, not just quotes.
  const priorDocuments: InputDocument[] = [];
  for (const ref of prior?.docRefs ?? []) {
    if (!ref.line_message_id) continue;
    try {
      const { buffer, contentType } = await getLineContentWithMeta(ref.line_message_id);
      const sha256 = createHash('sha256').update(buffer).digest('hex');
      if (sha256 !== ref.sha256) continue;
      if (totalBytes + buffer.length > MAX_TOTAL_BYTES) continue; // verifier falls back to stored quotes for this one
      const doc = await buildDocument(buffer, contentType, ref.doc_id, ref.label, ref.line_message_id);
      if (doc.doc) {
        priorDocuments.push(doc.doc);
        totalBytes += buffer.length;
      }
    } catch {
      // Content expired at LINE; the verifier will fall back to the stored fact-sheet quotes.
    }
  }

  if (leftover > 0) problems.push(`อีก ${leftover} ไฟล์ยังค้างอยู่ในคิว (สูงสุด ${MAX_DOCS_PER_RUN} ต่อรอบ) พิมพ์ #fin อ่าน เพื่อรอบถัดไป`);

  if (!docs.length && !prior && !question) {
    // Nothing claimed and nothing to answer: a racing invocation already took the files.
    if (!args.items) await safePush([`${runId}: ไม่มีเอกสารหรือคำถามให้ทำครับ${problems.length ? `\nปัญหา: ${problems.join(', ')}` : ''}`]);
    return;
  }

  await createRun({ id: runId, channel: 'line', actor_hash: actorHash(userId), doc_count: docs.length, doc_sha256: docs.map((d) => d.sha256) });
  await updateRun(runId, { status: 'running' });

  try {
    const result = await runFinanceTeam({
      runId,
      question,
      documents: docs,
      priorDocuments,
      prior,
      forceMode: args.mode,
      budgetMs: args.deadline ? Math.max(60_000, args.deadline - Date.now() - 25_000) : undefined,
      onProgress: async (t) => {
        await safePush([t]); // progress is best effort
      },
    });

    // Persist first, push second: a LINE hiccup must not lose a finished report.
    const state: PriorState = {
      factSheets: result.factSheets,
      report: result.report,
      ledger: result.ledger,
      renderedSummary: result.messages[0] ?? null,
      docRefs: result.docRefs,
      firstStoredAt: prior?.firstStoredAt,
    };
    const saved = await saveRunState(runId, state);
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

    const out = [...result.messages];
    if (problems.length) out.push(`⚠️ ไม่ได้อ่าน: ${problems.join(' · ')}`);
    if (saved === 'no_key') out.push('(ไม่ได้เก็บผลไว้สำหรับถามต่อ เพราะยังไม่ได้ตั้ง FINANCE_ENCRYPTION_KEY)');
    if (!(await safePush(out))) await updateRun(runId, { error_code: 'push_failed' });

    // The ordinary chief-of-staff memory gets a stub only: no figures, no document content.
    await saveConversation(
      `[finance ${runId}] ${result.mode}, ${docs.length} document(s)`,
      `[finance ${runId}] delivered${result.report.score_out_of_10 !== null ? `, score ${result.report.score_out_of_10}/10` : ''}; details stay in the finance desk`,
      'finance',
      'planet',
    );
  } catch (err) {
    const failed = err instanceof RunFailedError ? err : null;
    const code: RunErrorCode = failed ? failed.code : classifyRunError(err);
    const cause = failed ? failed.cause : err;
    console.error('finance run failed:', runId, code, cause instanceof Error ? cause.name : typeof cause);
    // Spend on a failed run still counts toward the daily cap.
    await updateRun(runId, { status: code === 'refused' ? 'refused' : 'failed', error_code: code, usage: failed?.usage ?? null, cost_usd: failed ? Number(failed.costUsd.toFixed(4)) : null, stages: failed?.stages ?? null });
    const why =
      code === 'refused'
        ? `โมเดลปฏิเสธ (${cause instanceof ModelRefusal ? cause.category ?? 'ไม่ระบุหมวด' : 'ไม่ระบุหมวด'}) ลองส่งเฉพาะหน้าที่เกี่ยวข้อง`
        : code === 'timeout'
          ? 'หมดเวลา ลองแบ่งเอกสารเป็นไฟล์เล็กลง'
          : code === 'truncated'
            ? 'คำตอบยาวเกิน ลองถามให้แคบลง'
            : code === 'invalid_output'
              ? 'ผลลัพธ์ไม่ผ่านโครงสร้างที่กำหนด ลองส่งใหม่'
              : code === 'rate_limited'
                ? 'API ถูกจำกัดอัตราชั่วคราว รอสักครู่แล้วส่งใหม่'
                : 'ข้อผิดพลาดภายใน ลองส่งใหม่';
    await safePush([`❌ ${runId} ไม่สำเร็จ: ${why}`]);
  }
}

async function fetchInboxDocument(item: InboxItem, docId: string): Promise<{ doc: InputDocument | null; problem: string }> {
  try {
    const { buffer, contentType } = await getLineContentWithMeta(item.message_id);
    return buildDocument(buffer, contentType, docId, item.label ?? (item.kind === 'file' ? 'document.pdf' : `image ${docId}`), item.message_id);
  } catch {
    return { doc: null, problem: 'ดึงจาก LINE ไม่ได้ ส่งใหม่อีกครั้ง' };
  }
}

/** Validate bytes, inspect PDFs in code, and build the in-memory document. */
export async function buildDocument(buffer: Buffer, contentType: string, docId: string, label: string, sourceMessageId?: string): Promise<{ doc: InputDocument | null; problem: string }> {
  const sha256 = createHash('sha256').update(buffer).digest('hex');
  if (isPdfBytes(buffer)) {
    if (buffer.length > MAX_PDF_BYTES) return { doc: null, problem: `PDF ใหญ่เกิน ${Math.round(MAX_PDF_BYTES / 1024 / 1024)} MB` };
    const info = await inspectPdf(buffer);
    if (info?.encrypted) return { doc: null, problem: 'PDF มีรหัสผ่าน ส่งไฟล์ที่ไม่มีรหัส' };
    if (info && info.pages > MAX_PAGES) return { doc: null, problem: `PDF ${info.pages} หน้า เกิน ${MAX_PAGES} หน้า แบ่งไฟล์ก่อน` };
    return { doc: { doc_id: docId, label, mime: 'application/pdf', bytes: buffer, sha256, pages: info?.pages, pageTexts: info?.pageTexts, sourceMessageId }, problem: '' };
  }
  if (buffer.length > MAX_IMAGE_BYTES) return { doc: null, problem: 'รูปใหญ่เกิน 5 MB' };
  const mime = sniffImageMime(buffer, contentType);
  if (!mime) return { doc: null, problem: 'รูปแบบไฟล์ไม่รองรับ (PDF, JPEG, PNG, WEBP)' };
  return { doc: { doc_id: docId, label, mime, bytes: buffer, sha256, sourceMessageId }, problem: '' };
}

export type { DocRef };
