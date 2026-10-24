// Renders a gated report plus verifier verdicts into LINE text messages.
//
// This is the last enforcement point: a line is printed only with its tag, verifier
// strikes are removed, fixes are shown next to the line, and the whole text is
// scrubbed for identifiers once more before it leaves the process.

import type { CalcLedgerEntry, Line, Report, Verification } from './types';
import { TAG_LABEL_TH } from './types';
import { scrubModelOutput } from './redact';

export const LINE_MAX_CHARS = 2000;

const GLYPH: Record<Line['tag'], string> = {
  bank: '✅',
  told: '🟡',
  calc: '🧮',
  assume: '🟡',
  conflict: '⚠️',
};

const MODE_LABEL_TH: Record<Report['mode'], string> = {
  doc_read: 'อ่านเอกสาร',
  decision: 'ตัดสินใจเรื่องเงิน',
  recheck: 'รีเชค',
  question: 'คำถาม',
  calc: 'คำนวณ',
};

export interface RenderInput {
  runId: string;
  report: Report;
  verification: Verification | null;
  ledger: CalcLedgerEntry[];
  documents: Array<{ doc_id: string; label: string; pages_read: number; pages_total: number }>;
  droppedByGate: number;
  elapsedMs: number;
  footerHint?: string;
}

function fmtNumber(n: number): string {
  if (Number.isInteger(n)) return n.toLocaleString('en-US');
  return n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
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

function renderLine(line: Line, ledger: CalcLedgerEntry[], verification: Verification | null): string[] | null {
  const verdict = verification?.verdicts.find((v) => v.line_id === line.id);
  if (verdict?.verdict === 'strike') return null;
  const figText = line.figure ? `${fmtNumber(line.figure.value)} ${line.figure.unit}`.trim() : '';
  const showFig = figText && !line.text_th.includes(fmtNumber(line.figure!.value));
  const head = `${GLYPH[line.tag]} ${TAG_LABEL_TH[line.tag]} · ${line.text_th}${showFig ? ` = ${figText}` : ''}`;
  const suffix = evidenceSuffix(line, ledger);
  const out = suffix.length && !suffix[0].startsWith('   ') ? [`${head} ${suffix[0]}`, ...suffix.slice(1)] : [head, ...suffix];
  if (verdict?.verdict === 'fix') {
    out.push(`   ⚠️ ผู้ตรวจ: ${verdict.reason_th}${verdict.suggested_correction_th ? ` → ${verdict.suggested_correction_th}` : ''}`);
  }
  return out;
}

export function renderReport(input: RenderInput): string[] {
  const { report, verification, ledger } = input;
  const blocks: string[] = [];
  const push = (lines: string[]) => {
    const t = lines.join('\n').trim();
    if (t) blocks.push(t);
  };

  // Header
  const verdicts = verification?.verdicts ?? [];
  const passed = verdicts.filter((v) => v.verdict === 'pass').length;
  const fixed = verdicts.filter((v) => v.verdict === 'fix').length;
  const struck = verdicts.filter((v) => v.verdict === 'strike').length;
  const header = [`📊 ${report.title_th}`, `${input.runId} · ${MODE_LABEL_TH[report.mode]}`];
  if (input.documents.length) header.push(...input.documents.map((d) => `📄 ${d.doc_id} ${d.label} (อ่าน ${d.pages_read}/${d.pages_total} หน้า)`));
  if (verification) header.push(`ตรวจซ้ำอิสระ: ผ่าน ${passed} · แก้ ${fixed} · ตัด ${struck}${input.droppedByGate ? ` · ตัดเพราะไม่มีหลักฐาน ${input.droppedByGate}` : ''}`);
  else header.push(`⚠️ ยังไม่ได้ตรวจซ้ำอิสระ${input.droppedByGate ? ` · ตัดเพราะไม่มีหลักฐาน ${input.droppedByGate}` : ''}`);
  push(header);

  // Summary
  const summary: string[] = [];
  for (const l of report.summary_lines) {
    const r = renderLine(l, ledger, verification);
    if (r) summary.push(...r);
  }
  if (summary.length) push(['สรุป', ...summary]);

  // RM said vs paper
  if (report.rm_said_vs_paper.length) {
    const rows: string[] = ['RM บอก | กระดาษว่า | คำถามที่ต้องถาม'];
    for (const row of report.rm_said_vs_paper) {
      rows.push(`• ${row.topic}`);
      const rm = row.rm_said_line ? renderLine(row.rm_said_line, ledger, verification) : null;
      const paper = row.paper_says_line ? renderLine(row.paper_says_line, ledger, verification) : null;
      if (rm) rows.push(...rm.map((s, i) => (i === 0 ? `  RM: ${s}` : s)));
      if (paper) rows.push(...paper.map((s, i) => (i === 0 ? `  กระดาษ: ${s}` : s)));
      if (!rm && !paper) rows.push('  (บรรทัดถูกตัดโดยผู้ตรวจ/ไม่มีหลักฐาน)');
      rows.push(`  ถาม: ${row.question_to_ask_th}`);
    }
    push(rows);
  }

  // Sections
  for (const s of report.sections) {
    const lines: string[] = [`━━ ${s.heading_th}`];
    let kept = 0;
    for (const l of s.lines) {
      const r = renderLine(l, ledger, verification);
      if (r) {
        lines.push(...r);
        kept += 1;
      }
    }
    if (kept) push(lines);
  }

  // Verifier extras
  if (verification) {
    const extra: string[] = [];
    if (verification.missed_by_analyst.length) extra.push('ผู้ตรวจพบเพิ่ม:', ...verification.missed_by_analyst.map((m) => `• ${m}`));
    if (verification.flattering_choices.length) extra.push('ระวัง อ่านแบบเข้าข้างแผน:', ...verification.flattering_choices.map((m) => `• ${m}`));
    const struckLines = verification.verdicts.filter((v) => v.verdict === 'strike');
    if (struckLines.length) extra.push('ตัดออกโดยผู้ตรวจ:', ...struckLines.map((v) => `• ${v.line_id}: ${v.reason_th}`));
    if (extra.length) push(extra);
  }

  // Lists
  if (report.missing_documents.length) push(['เอกสารที่ยังขาด:', ...report.missing_documents.map((m) => `• ${m}`)]);
  if (report.for_lawyer_or_auditor.length) push(['จุดให้ทนาย/ผู้สอบบัญชีดู:', ...report.for_lawyer_or_auditor.map((m) => `• ${m}`)]);

  // Decision / recheck closing
  const closing: string[] = [];
  const contested = verification ? verification.verdicts.filter((v) => v.verdict !== 'pass').length : 0;
  if (report.score_out_of_10 !== null && report.score_out_of_10 !== undefined) closing.push(`คะแนน ${report.score_out_of_10}/10`);
  if ((report.mode === 'decision' || report.mode === 'recheck') && (contested > 0 || !verification)) closing.push(verification ? `⛔ ผู้ตรวจติดใจ ${contested} ข้อ: ห้ามเซ็น/ห้ามโอน จนกว่าจะเคลียร์ข้อโต้แย้งข้างบน` : '⛔ ยังไม่ผ่านผู้ตรวจอิสระ: ห้ามเซ็น/ห้ามโอนจากข้อความนี้');
  if (report.mode === 'recheck') closing.push('ห้ามเซ็นจากข้อความนี้บรรทัดเดียว อ่านเอกสารฉบับเต็มก่อน');
  if (report.stop_if.length) closing.push('จะบอกให้หยุดเมื่อ:', ...report.stop_if.map((m) => `• ${m}`));
  if (report.confirm_in_writing_first.length) closing.push('ต้องได้เป็นลายลักษณ์อักษรก่อน:', ...report.confirm_in_writing_first.map((m) => `• ${m}`));
  if (closing.length) push(closing);

  if (report.needs_from_nai.length) push(['ขอจาก Nai ก่อนไปต่อ (ตอบในข้อความเดียวได้เลย):', ...report.needs_from_nai.map((m, i) => `${i + 1}) ${m}`)]);
  if (report.case_file_updates.length) push(['ลงบันทึก case file:', ...report.case_file_updates.map((m) => `• ${m}`)]);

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
