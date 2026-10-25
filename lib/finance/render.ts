// Renders a gated report plus verifier verdicts into LINE text messages.
//
// This is the last enforcement point: a line is printed only with its tag, verifier
// strikes are removed, fixes are shown next to the line, bank lines show ✅ only when an
// independent verifier passed them against the attached pages, and the whole text is
// scrubbed for identifiers once more before it leaves the process.

import type { CalcLedgerEntry, Line, Report, Verification } from './types';
import { TAG_LABEL_TH } from './types';
import { scrubModelOutput } from './redact';

export const LINE_MAX_CHARS = 2000;

const MODE_LABEL_TH: Record<Report['mode'], string> = {
  doc_read: 'อ่านเอกสาร',
  decision: 'ตัดสินใจเรื่องเงิน',
  recheck: 'รีเชค',
  question: 'คำถาม',
  calc: 'คำนวณ',
};

export interface RenderDocument {
  doc_id: string;
  label: string;
  pages_read: number;
  pages_total: number;
  /** True when the pages were attached in this run (the verifier could open them). */
  attached: boolean;
  /** True when this document was read in THIS run (not carried over from an earlier one). */
  new: boolean;
}

export interface RenderInput {
  runId: string;
  report: Report;
  verification: Verification | null;
  ledger: CalcLedgerEntry[];
  documents: RenderDocument[];
  droppedByGate: number;
  elapsedMs: number;
  footerHint?: string;
  /** Models that served after a refusal fallback; disclosed in the header. */
  fallbackModels?: string[];
  /** Instruction-like text the reader found inside documents; disclosed, never followed. */
  injectionWarnings?: string[];
}

type Verdict = Verification['verdicts'][number]['verdict'];
const SEVERITY: Record<Verdict, number> = { pass: 0, fix: 1, strike: 2 };

interface Ctx {
  ledger: CalcLedgerEntry[];
  verification: Verification | null;
  attached: Set<string>;
  unverdicted: number;
}

function fmtNumber(n: number): string {
  if (Number.isInteger(n)) return n.toLocaleString('en-US');
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function worstVerdict(lineId: string, verification: Verification | null) {
  if (!verification) return null;
  const matches = verification.verdicts.filter((v) => v.line_id === lineId);
  if (!matches.length) return null;
  return matches.reduce((a, b) => (SEVERITY[b.verdict] > SEVERITY[a.verdict] ? b : a));
}

function glyphFor(line: Line, ctx: Ctx, verdict: ReturnType<typeof worstVerdict>): { glyph: string; label: string } {
  switch (line.tag) {
    case 'bank': {
      const pageChecked = !!ctx.verification && !!line.bank_evidence && ctx.attached.has(line.bank_evidence.doc_id) && verdict?.verdict === 'pass';
      if (pageChecked) return { glyph: '✅', label: TAG_LABEL_TH.bank };
      const why = !ctx.verification ? 'ยังไม่ตรวจซ้ำ' : line.bank_evidence && !ctx.attached.has(line.bank_evidence.doc_id) ? 'ตรวจจากข้อความที่คัดไว้ ไม่ได้เปิดหน้า' : 'ผู้ตรวจยังไม่ยืนยัน';
      return { glyph: '☐', label: `${TAG_LABEL_TH.bank} (${why})` };
    }
    case 'told':
      return { glyph: '🟡', label: TAG_LABEL_TH.told };
    case 'calc':
      return { glyph: '🧮', label: TAG_LABEL_TH.calc };
    case 'assume':
      return { glyph: '🟡', label: TAG_LABEL_TH.assume };
    case 'conflict':
      return { glyph: '⚠️', label: TAG_LABEL_TH.conflict };
  }
}

function evidenceSuffix(line: Line, ledger: CalcLedgerEntry[]): string[] {
  switch (line.tag) {
    case 'bank':
      return line.bank_evidence ? [`(${line.bank_evidence.doc_id} หน้า ${line.bank_evidence.page})`] : [];
    case 'told':
      return line.told_evidence ? [`(${line.told_evidence.who}, ${line.told_evidence.date})`] : [];
    case 'calc': {
      if (!line.calc_evidence) return [];
      const entry = ledger.find((e) => e.calc_id === line.calc_evidence!.calc_id);
      const prov = entry && typeof (entry.inputs as Record<string, unknown>).inputs_provenance === 'string' ? ((entry.inputs as Record<string, unknown>).inputs_provenance as string) : '';
      const out: string[] = [`[${line.calc_evidence.calc_id}${entry ? ' ' + entry.tool : ''}]`];
      if (prov) out.push(`   inputs: ${prov}`);
      return out;
    }
    case 'assume':
      return line.assume_evidence ? [`— เพราะ ${line.assume_evidence.why}`] : [];
    case 'conflict': {
      if (!line.conflict_evidence) return [];
      const out = line.conflict_evidence.versions.map((v) => `   • ${v.who} (${v.date}): ${v.value_text}`);
      out.push(`   → ถามธนาคาร: ${line.conflict_evidence.ask_bank}`);
      return out;
    }
  }
}

function renderLine(line: Line, ctx: Ctx): string[] | null {
  const verdict = worstVerdict(line.id, ctx.verification);
  if (verdict?.verdict === 'strike') return null;
  if (ctx.verification && !verdict) ctx.unverdicted += 1;
  const { glyph, label } = glyphFor(line, ctx, verdict);
  const figText = line.figure ? `${fmtNumber(line.figure.value)} ${line.figure.unit}`.trim() : '';
  const showFig = figText && !line.text_th.includes(fmtNumber(line.figure!.value));
  const head = `${glyph} ${label} · ${line.text_th}${showFig ? ` = ${figText}` : ''}`;
  const suffix = evidenceSuffix(line, ctx.ledger);
  const out = suffix.length && !suffix[0].startsWith('   ') ? [`${head} ${suffix[0]}`, ...suffix.slice(1)] : [head, ...suffix];
  if (verdict?.verdict === 'fix') {
    out.push(`   ⚠️ ผู้ตรวจ: ${verdict.reason_th}${verdict.suggested_correction_th ? ` → ${verdict.suggested_correction_th}` : ''}`);
  } else if (ctx.verification && !verdict) {
    out.push('   (ผู้ตรวจไม่ได้ให้ความเห็นบรรทัดนี้)');
  }
  return out;
}

function clampScore(n: number | null | undefined): number | null {
  if (n === null || n === undefined || !Number.isFinite(n)) return null;
  return Math.max(0, Math.min(10, Math.round(n * 10) / 10));
}

export function renderReport(input: RenderInput): string[] {
  const { report, verification, ledger } = input;
  const ctx: Ctx = { ledger, verification, attached: new Set(input.documents.filter((d) => d.attached).map((d) => d.doc_id)), unverdicted: 0 };
  const blocks: string[] = [];
  const push = (lines: string[]) => {
    const t = lines.join('\n').trim();
    if (t) blocks.push(t);
  };

  // Body first, so the header can count lines the verifier did not opine on.
  const body: string[][] = [];

  const summary: string[] = [];
  for (const l of report.summary_lines) {
    const r = renderLine(l, ctx);
    if (r) summary.push(...r);
  }
  if (summary.length) body.push(['สรุป', ...summary]);

  if (report.rm_said_vs_paper.length) {
    const rows: string[] = ['RM บอก | กระดาษว่า | คำถามที่ต้องถาม'];
    for (const row of report.rm_said_vs_paper) {
      rows.push(`• ${row.topic}`);
      const rm = row.rm_said_line ? renderLine(row.rm_said_line, ctx) : null;
      const paper = row.paper_says_line ? renderLine(row.paper_says_line, ctx) : null;
      if (rm) rows.push(...rm.map((s, i) => (i === 0 ? `  RM: ${s}` : s)));
      if (paper) rows.push(...paper.map((s, i) => (i === 0 ? `  กระดาษ: ${s}` : s)));
      if (!rm && !paper) rows.push('  (บรรทัดถูกตัดโดยผู้ตรวจ/ไม่มีหลักฐาน)');
      rows.push(`  ถาม: ${row.question_to_ask_th}`);
    }
    body.push(rows);
  }

  for (const s of report.sections) {
    const lines: string[] = [`━━ ${s.heading_th}`];
    let kept = 0;
    for (const l of s.lines) {
      const r = renderLine(l, ctx);
      if (r) {
        lines.push(...r);
        kept += 1;
      }
    }
    if (kept) body.push(lines);
  }

  // Header
  const verdicts = verification?.verdicts ?? [];
  const passed = verdicts.filter((v) => v.verdict === 'pass').length;
  const fixed = verdicts.filter((v) => v.verdict === 'fix').length;
  const struck = verdicts.filter((v) => v.verdict === 'strike').length;
  const header = [`📊 ${report.title_th}`, `${input.runId} · ${MODE_LABEL_TH[report.mode]}`];
  for (const d of input.documents) {
    header.push(`📄 ${d.doc_id} ${d.label} (อ่าน ${d.pages_read}/${d.pages_total} หน้า)${d.new ? '' : ' · จากงานก่อน'}${d.attached ? '' : ' · ตรวจจากข้อความที่คัดไว้ ไม่ได้เปิดหน้า'}`);
  }
  if (verification) {
    header.push(`ตรวจซ้ำอิสระ: ผ่าน ${passed} · แก้ ${fixed} · ตัด ${struck}${ctx.unverdicted ? ` · ไม่ได้ตรวจ ${ctx.unverdicted}` : ''}${input.droppedByGate ? ` · ตัดเพราะไม่มีหลักฐาน ${input.droppedByGate}` : ''}`);
  } else {
    header.push(`⚠️ ยังไม่ได้ตรวจซ้ำอิสระ (บรรทัด ธนาคารยืนยัน แสดงเป็น ☐)${input.droppedByGate ? ` · ตัดเพราะไม่มีหลักฐาน ${input.droppedByGate}` : ''}`);
  }
  if (input.fallbackModels?.length) header.push(`⚠️ โมเดลสำรองถูกใช้: ${Array.from(new Set(input.fallbackModels)).join(', ')}`);
  if (input.injectionWarnings?.length) header.push(`⚠️ พบข้อความสั่ง AI ในเอกสาร (ไม่ได้ทำตาม อ่านบรรทัดที่อ้างถึงด้วยความระวัง): ${input.injectionWarnings.map((w) => w.slice(0, 120)).join(' | ')}`);
  push(header);
  body.forEach(push);

  // Verifier extras
  if (verification) {
    const extra: string[] = [];
    if (verification.missed_by_analyst.length) extra.push('ผู้ตรวจพบเพิ่ม:', ...verification.missed_by_analyst.map((m) => `• ${m}`));
    if (verification.flattering_choices.length) extra.push('ระวัง อ่านแบบเข้าข้างแผน:', ...verification.flattering_choices.map((m) => `• ${m}`));
    const struckLines = verification.verdicts.filter((v) => v.verdict === 'strike');
    if (struckLines.length) extra.push('ตัดออกโดยผู้ตรวจ:', ...struckLines.map((v) => `• ${v.line_id}: ${v.reason_th}`));
    if (extra.length) push(extra);
  }

  // Lists (untagged by nature; the gate allows only numbers that tagged lines back)
  if (report.missing_documents.length) push(['เอกสารที่ยังขาด:', ...report.missing_documents.map((m) => `• ${m}`)]);
  if (report.for_lawyer_or_auditor.length) push(['จุดให้ทนาย/ผู้สอบบัญชีดู:', ...report.for_lawyer_or_auditor.map((m) => `• ${m}`)]);

  // Judgement block; the renderer owns the fixed closing items.
  const closing: string[] = [];
  const contested = verification ? verification.verdicts.filter((v) => v.verdict !== 'pass').length : 0;
  const score = clampScore(report.score_out_of_10);
  const cap = clampScore(verification?.score_cap);
  if (report.mode === 'decision' || report.mode === 'recheck') {
    if (score !== null && cap !== null && cap < score) closing.push(`คะแนน ${cap}/10 (นักวิเคราะห์ให้ ${score} ผู้ตรวจจำกัดที่ ${cap})`);
    else if (score !== null) closing.push(`คะแนน ${score}/10`);
    else if (cap !== null) closing.push(`คะแนน ≤ ${cap}/10 (นักวิเคราะห์ไม่ได้ให้คะแนน ผู้ตรวจจำกัดที่ ${cap})`);
    else closing.push('คะแนน: ไม่ได้ให้ ถือว่ายังตัดสินไม่ได้ ห้ามเซ็น/ห้ามโอน');
  } else if (score !== null) {
    closing.push(`คะแนน ${cap !== null && cap < score ? cap : score}/10`);
  }
  if (report.stop_if.length) closing.push('จะบอกให้หยุดเมื่อ:', ...report.stop_if.map((m) => `• ${m}`));
  if (report.confirm_in_writing_first.length) closing.push('ต้องได้เป็นลายลักษณ์อักษรก่อน:', ...report.confirm_in_writing_first.map((m) => `• ${m}`));
  if ((report.mode === 'decision' || report.mode === 'recheck') && (contested > 0 || !verification)) {
    closing.push(verification ? `⛔ ผู้ตรวจติดใจ ${contested} ข้อ: ห้ามเซ็น/ห้ามโอน จนกว่าจะเคลียร์ข้อโต้แย้งข้างบน` : '⛔ ยังไม่ผ่านผู้ตรวจอิสระ: ห้ามเซ็น/ห้ามโอนจากข้อความนี้');
  }
  if (report.mode === 'recheck') closing.push('ห้ามเซ็นจากข้อความนี้บรรทัดเดียว อ่านเอกสารฉบับเต็มก่อน');
  if (report.mode === 'doc_read') closing.push('ห้ามเซ็นจากตัวเลขในไลน์บรรทัดเดียว');
  if (closing.length) push(closing);

  if (report.needs_from_nai.length) push(['ขอจาก Nai ก่อนไปต่อ (ตอบในข้อความเดียวได้เลย):', ...report.needs_from_nai.map((m, i) => `${i + 1}) ${m}`)]);
  if (report.case_file_updates.length) push(['ลงบันทึก case file (สรุปจากบรรทัดที่มีแท็กข้างบน ตรวจก่อนบันทึก):', ...report.case_file_updates.map((m) => `• ${m}`)]);

  const footer = [`${input.runId} · ${Math.round(input.elapsedMs / 1000)} วินาที · คำนวณ ${ledger.length} รายการ`];
  if (input.footerHint) footer.push(input.footerHint);
  push(footer);

  // Final scrub, then split at block/line boundaries.
  const scrubbed = blocks.map((b) => scrubModelOutput(b).text);
  return splitForLine(scrubbed, LINE_MAX_CHARS);
}

/** Pack blocks into messages of at most max chars, never splitting inside a line. */
export function splitForLine(blocks: string[], max = LINE_MAX_CHARS): string[] {
  const messages: string[] = [];
  let current = '';
  const flush = () => {
    if (current.trim()) messages.push(current.trimEnd());
    current = '';
  };
  for (const block of blocks) {
    const candidate = current ? `${current}\n\n${block}` : block;
    if (candidate.length <= max) {
      current = candidate;
      continue;
    }
    flush();
    if (block.length <= max) {
      current = block;
      continue;
    }
    // Block alone is too long: split by lines, then hard-split any single over-long line.
    for (const line of block.split('\n')) {
      const pieces = line.length <= max ? [line] : (line.match(new RegExp(`[\\s\\S]{1,${max - 1}}`, 'g')) ?? [line]);
      for (const piece of pieces) {
        const c = current ? `${current}\n${piece}` : piece;
        if (c.length <= max) current = c;
        else {
          flush();
          current = piece;
        }
      }
    }
  }
  flush();
  return messages;
}
