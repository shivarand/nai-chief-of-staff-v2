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
import { runFinanceTeam, type PriorState } from './team';
import { ModelOutputInvalid, ModelRefusal, ModelTruncated } from './llm';
import { redactIdentifiers, newRedactionSalt } from './redact';
import type { InputDocument, Mode } from './types';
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
const COLLECT_SECONDS = Number(process.env.FINANCE_COLLECT_SECONDS || 45);
const ARM_MINUTES = Number(process.env.FINANCE_ARM_MINUTES || 30);
const MAX_RUNS_PER_DAY = Number(process.env.FINANCE_MAX_RUNS_PER_DAY || 20);
const DAILY_USD_CAP = Number(process.env.FINANCE_DAILY_USD_CAP || 25);

import { classifyText, isPdfBytes, isPdfFileName, sanitizeLabel, sniffImageMime } from './triggers';
export { classifyText, isPdfFileName, sanitizeLabel, sniffImageMime } from './triggers';

const INBOX_UNAVAILABLE = 'ระบบคิวของทีมการเงินยังไม่พร้อม (ตาราง finance_* ใน Supabase ยังไม่ได้สร้าง?) แจ้งผู้ดูแลครับ';

export const HELP_TEXT = [
  '🏦 ทีมการเงิน (finance desk)',
  '• ส่ง PDF จากธนาคาร → อ่านอัตโนมัติใน ~45 วินาที (ส่งหลายไฟล์ต่อกันได้)',
  '• ส่งรูปถ่ายเอกสาร → พิมพ์ #fin ก่อน แล้วส่งรูป จากนั้นพิมพ์ #fin อ่าน',
  '• #fin <คำถาม> หรือ การเงิน <คำถาม> → ถามทีม (ใช้เอกสารที่ค้างอยู่ด้วย)',
  '• รีเชค <สิ่งที่จะทำ> → รีเชคก่อนเซ็น/เบิก',
  '• ตัดสินใจ: <เรื่อง> → ให้คะแนนการลงทุน/กู้/รีไฟแนนซ์',
  '• #fin สถานะ · #fin ล้าง (ล้างไฟล์ที่ค้าง) · #fin ลบ (ลบข้อมูลที่เก็บไว้ทั้งหมด)',
  'ทุกตัวเลขจะมีแท็ก ธนาคารยืนยัน / คุณแจ้ง / คำนวณ / สมมติฐาน และผ่านผู้ตรวจอิสระก่อนส่ง',
].join('\n');

function isFinanceEnabled(): boolean {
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

/** Decide whether a LINE message event belongs to the finance desk, and what to do. */
export async function intakeLineEvent(event: LineMessageEvent): Promise<IntakeResult> {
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
    // RMs sometimes name files after account or contract numbers: redact before storing.
    const label = redactIdentifiers(sanitizeLabel(m.fileName, 'document.pdf'), 'label').text;
    if (!(await addToInbox({ message_id: m.id, kind: 'file', label, text: null }))) return { reply: INBOX_UNAVAILABLE, background: null, handled: true };
    const queued = await peekInbox();
    const docCount = queued.filter((i) => i.kind !== 'text').length;
    return {
      reply: [
        `📄 รับแล้ว: ${label} (ไฟล์ที่ค้างอยู่ ${docCount})`,
        `ส่งไฟล์เพิ่มได้ หรือพิมพ์สิ่งที่ RM บอก/คำถาม ถ้าไม่มีอะไรเพิ่ม ทีมจะเริ่มอ่านเองใน ${COLLECT_SECONDS} วินาที`,
        'ไฟล์ไม่ถูกเก็บในระบบเรา ส่งไปอ่านที่ Anthropic แล้วทิ้ง',
      ].join('\n'),
      background: () => collectThenRun(userId, m.id),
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
      background: () => collectThenRun(userId, m.id),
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
      return startRun(userId, m.text ?? '', undefined, 'คำถามสำหรับเอกสารที่ส่งมา');
    }
    if (intent.kind === 'arm') {
      // "#fin" while documents are already waiting means "go".
      if (hasDocs) return startRun(userId, '', undefined, 'อ่านเอกสาร');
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
          return startRun(userId, '', undefined, 'อ่านเอกสาร');
      }
    }
    if (intent.kind === 'question') {
      return startRun(userId, intent.text, intent.mode, intent.mode === 'recheck' ? 'รีเชค' : intent.mode === 'decision' ? 'ตัดสินใจ' : 'คำถาม');
    }
  }
  return none;
}

async function startRun(userId: string, question: string, mode: Mode | undefined, labelTh: string): Promise<IntakeResult> {
  const gate = await checkCaps();
  if (gate) return { reply: gate, background: null, handled: true };
  const waiting = await peekInbox();
  const docCount = waiting.filter((i) => i.kind !== 'text').length;
  const runId = newRunId();
  return {
    reply: `🏦 ทีมการเงินรับงาน ${runId} · ${labelTh} · เอกสาร ${docCount}\nอ่าน → คำนวณ → ตรวจซ้ำอิสระ ประมาณ 2–4 นาที ผลจะส่งมาในแชทนี้`,
    background: () => executeRun({ runId, userId, question, mode }),
    handled: true,
  };
}

async function checkCaps(): Promise<string | null> {
  const since = new Date(Date.now() - 86400_000).toISOString();
  const [runs, cost] = await Promise.all([countRunsSince(since), sumCostSince(since)]);
  if (runs >= MAX_RUNS_PER_DAY) return `วันนี้รันครบ ${MAX_RUNS_PER_DAY} งานแล้ว (ปรับได้ที่ FINANCE_MAX_RUNS_PER_DAY)`;
  if (cost >= DAILY_USD_CAP) return `ค่าใช้จ่าย 24 ชม. ถึงเพดาน $${DAILY_USD_CAP} แล้ว (ปรับได้ที่ FINANCE_DAILY_USD_CAP)`;
  return null;
}

/** Wait for the collection window; if nothing newer arrived, run with whatever is queued. */
async function collectThenRun(userId: string, lastMessageId: string): Promise<void> {
  await new Promise((r) => setTimeout(r, COLLECT_SECONDS * 1000));
  const items = await peekInbox();
  if (!items.length) return; // someone else already drained it (a question arrived)
  const newest = items[items.length - 1];
  if (newest.message_id !== lastMessageId) return; // a newer item will own the run
  if (!items.some((i) => i.kind !== 'text')) return; // only an arm marker; nothing to read
  const gate = await checkCaps();
  if (gate) {
    await pushMessages([gate]);
    return;
  }
  const runId = newRunId();
  await pushMessages([`🏦 เริ่มอ่าน ${runId} · เอกสาร ${items.filter((i) => i.kind !== 'text').length} · ประมาณ 2–4 นาที`]);
  await executeRun({ runId, userId, question: '', mode: undefined });
}

export interface ExecuteArgs {
  runId: string;
  userId: string;
  question: string;
  mode: Mode | undefined;
}

/** Fetch queued documents from LINE, run the team, push the result, persist metadata. */
export async function executeRun(args: ExecuteArgs): Promise<void> {
  const { runId, userId } = args;
  const items = await drainInbox();
  const salt = newRedactionSalt();
  const question = redactIdentifiers(args.question, salt).text;

  const docs: InputDocument[] = [];
  const problems: string[] = [];
  let n = 0;
  for (const item of items.filter((i) => i.kind !== 'text').slice(0, MAX_DOCS_PER_RUN)) {
    n += 1;
    try {
      const doc = await fetchInboxDocument(item, `D${n}`);
      if (doc) docs.push(doc);
      else problems.push(`${item.label ?? item.kind} (รูปแบบไฟล์ไม่รองรับหรือใหญ่เกิน)`);
    } catch {
      problems.push(`${item.label ?? item.kind} (ดึงจาก LINE ไม่ได้ ส่งใหม่อีกครั้ง)`);
    }
  }

  const prior = docs.length === 0 || args.mode === 'recheck' ? (await loadLatestState())?.state ?? null : null;

  await createRun({ id: runId, channel: 'line', actor_hash: actorHash(userId), doc_count: docs.length, doc_sha256: docs.map((d) => d.sha256) });
  await updateRun(runId, { status: 'running' });

  if (!docs.length && !prior && !question) {
    await updateRun(runId, { status: 'failed', error_code: 'nothing_to_do' });
    await pushMessages([`${runId}: ไม่มีเอกสารหรือคำถามให้ทำครับ${problems.length ? `\nปัญหา: ${problems.join(', ')}` : ''}`]);
    return;
  }

  try {
    const result = await runFinanceTeam({
      runId,
      question,
      documents: docs,
      prior,
      forceMode: args.mode,
      onProgress: (t) => pushMessages([t]),
    });

    const out = [...result.messages];
    if (problems.length) out.push(`⚠️ ไม่ได้อ่าน: ${problems.join(', ')}`);
    await pushMessages(out);

    const state: PriorState = { factSheets: result.factSheets, report: result.report, ledger: result.ledger, renderedSummary: result.messages[0] ?? null };
    const saved = await saveRunState(runId, state);
    if (saved === 'no_key') await pushMessages(['(ไม่ได้เก็บผลไว้สำหรับถามต่อ เพราะยังไม่ได้ตั้ง FINANCE_ENCRYPTION_KEY)']);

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

    // The ordinary chief-of-staff memory gets a stub only: no figures, no document content.
    await saveConversation(
      `[finance ${runId}] ${result.mode}, ${docs.length} document(s)`,
      `[finance ${runId}] delivered${result.report.score_out_of_10 !== null ? `, score ${result.report.score_out_of_10}/10` : ''}; details stay in the finance desk`,
      'finance',
      'planet',
    );
  } catch (err) {
    const code = err instanceof ModelRefusal ? 'refused' : err instanceof ModelTruncated ? 'truncated' : err instanceof ModelOutputInvalid ? 'invalid_output' : err instanceof Error && err.name === 'TimeoutError' ? 'timeout' : 'error';
    console.error('finance run failed:', runId, code, err instanceof Error ? err.name : typeof err);
    await updateRun(runId, { status: code === 'refused' ? 'refused' : 'failed', error_code: code });
    const why =
      code === 'refused'
        ? `โมเดลปฏิเสธ (${(err as ModelRefusal).category ?? 'ไม่ระบุหมวด'}) ลองส่งเฉพาะหน้าที่เกี่ยวข้อง`
        : code === 'timeout'
          ? 'หมดเวลา ลองแบ่งเอกสารเป็นไฟล์เล็กลง'
          : code === 'truncated'
            ? 'คำตอบยาวเกิน ลองถามให้แคบลง'
            : code === 'invalid_output'
              ? 'ผลลัพธ์ไม่ผ่านโครงสร้างที่กำหนด ลองส่งใหม่'
              : 'ข้อผิดพลาดภายใน ลองส่งใหม่';
    await pushMessages([`❌ ${runId} ไม่สำเร็จ: ${why}`]);
  }
}

async function fetchInboxDocument(item: InboxItem, docId: string): Promise<InputDocument | null> {
  const { buffer, contentType } = await getLineContentWithMeta(item.message_id);
  const sha256 = createHash('sha256').update(buffer).digest('hex');
  if (item.kind === 'file') {
    if (buffer.length > MAX_PDF_BYTES) return null;
    if (!isPdfBytes(buffer)) return null;
    return { doc_id: docId, label: item.label ?? 'document.pdf', mime: 'application/pdf', bytes: buffer, sha256 };
  }
  if (buffer.length > MAX_IMAGE_BYTES) return null;
  const mime = sniffImageMime(buffer, contentType);
  if (!mime) return null;
  return { doc_id: docId, label: item.label ?? `image ${docId}`, mime, bytes: buffer, sha256 };
}
