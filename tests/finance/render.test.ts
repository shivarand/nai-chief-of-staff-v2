import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderReport, splitForLine } from '../../lib/finance/render';
import type { Line, Report, Verification, CalcLedgerEntry } from '../../lib/finance/types';

function line(partial: Partial<Line> & { id: string; tag: Line['tag']; text_th: string }): Line {
  return {
    figure: null,
    bank_evidence: null,
    told_evidence: null,
    calc_evidence: null,
    assume_evidence: null,
    conflict_evidence: null,
    ...partial,
  };
}

const ledger: CalcLedgerEntry[] = [
  { calc_id: 'c1', tool: 'annuity_installment', inputs: { principal: 1_000_000, annual_rate_pct: 6, months: 120, inputs_provenance: 'principal=ธนาคารยืนยัน D1 p.2; rate=สมมติฐาน MRR 7.05' }, outputs: { installment: 11102.05 }, formula: 'PMT', notes: [], called_by: 'analyst' },
];

const report: Report = {
  mode: 'doc_read',
  title_th: 'หนังสืออนุมัติ TTB',
  summary_lines: [line({ id: 'S1', tag: 'bank', text_th: 'วงเงินรวม 3 บรรทัด ดอกเบี้ยไม่เท่ากัน', bank_evidence: { doc_id: 'D1', page: 2, quote: 'วงเงินที่ 1' } })],
  sections: [
    {
      heading_th: 'ตัวเลขที่ใช้ได้',
      lines: [
        line({ id: 'L1', tag: 'calc', text_th: 'ค่างวดวงเงิน 1 ประมาณ', figure: { value: 11102.05, unit: 'บาท/เดือน' }, calc_evidence: { calc_id: 'c1' } }),
        line({ id: 'L2', tag: 'told', text_th: 'MRR-1 ทุกวงเงิน', told_evidence: { who: 'คุณใหม่', date: '18 ต.ค.' } }),
        line({ id: 'L3', tag: 'assume', text_th: 'MRR 7.05%', assume_evidence: { why: 'ยังไม่มีเอกสารระบุ MRR วันที่เบิก' } }),
        line({ id: 'L4', tag: 'bank', text_th: 'บรรทัดที่ผู้ตรวจตัด', bank_evidence: { doc_id: 'D1', page: 9, quote: 'x' } }),
        line({ id: 'L5', tag: 'conflict', text_th: 'อัตราปีที่ 2', conflict_evidence: { versions: [{ who: 'คุณใหม่', date: '18 ต.ค.', value_text: 'MRR-1' }, { who: 'D1 หน้า 6', date: '1 ต.ค.', value_text: 'MRR+0.5' }], ask_bank: 'ปีที่ 2 เป็น MRR+0.5 ใช่ไหมครับ' } }),
      ],
    },
  ],
  rm_said_vs_paper: [
    {
      topic: 'ดอกเบี้ยวงเงิน 1',
      rm_said_line: line({ id: 'R1', tag: 'told', text_th: 'MRR-1 ทุกวงเงิน', told_evidence: { who: 'คุณใหม่', date: '18 ต.ค.' } }),
      paper_says_line: line({ id: 'R2', tag: 'bank', text_th: 'ปีที่ 1 MRR-1.00% ปีที่ 2 MRR+0.50%', bank_evidence: { doc_id: 'D1', page: 6, quote: 'ปีที่ 1' } }),
      question_to_ask_th: 'ขอยืนยันอัตราปีที่ 2 เป็นลายลักษณ์อักษรครับ',
    },
  ],
  missing_documents: ['ตารางผ่อนชำระ'],
  for_lawyer_or_auditor: ['ข้อ 9.2 cross-default รวมผู้ค้ำ'],
  score_out_of_10: null,
  stop_if: [],
  confirm_in_writing_first: [],
  case_file_updates: ['24 ต.ค. 2569: TTB อนุมัติ 3 วงเงิน อัตราต่างกัน (หนังสืออนุมัติ หน้า 2, 6)'],
  needs_from_nai: [],
};

const verification: Verification = {
  verdicts: [
    { line_id: 'S1', verdict: 'pass', reason_th: 'ตรงหน้า 2', suggested_correction_th: null },
    { line_id: 'L1', verdict: 'fix', reason_th: 'ใช้ 84 งวดตามหน้า 4 ไม่ใช่ 120', suggested_correction_th: 'คำนวณใหม่ด้วย 84 งวด' },
    { line_id: 'L4', verdict: 'strike', reason_th: 'หน้า 9 ไม่มีข้อความนี้', suggested_correction_th: null },
  ],
  missed_by_analyst: ['ค่าธรรมเนียมประกันอัคคีภัย หน้า 7'],
  flattering_choices: [],
  pages_checked: [2, 4, 6, 7, 9],
  score_cap: null,
};

test('renders tags, evidence, verdicts, and drops struck lines', () => {
  const msgs = renderReport({ runId: 'F-0001', report, verification, ledger, documents: [{ doc_id: 'D1', label: 'TTB_approval.pdf', pages_read: 9, pages_total: 9, attached: true, new: true }], droppedByGate: 1, elapsedMs: 123456 });
  const all = msgs.join('\n');
  assert.ok(all.includes('📊 หนังสืออนุมัติ TTB'));
  assert.ok(all.includes('ตรวจซ้ำอิสระ: ผ่าน 1 · แก้ 1 · ตัด 1 · ไม่ได้ตรวจ 5 · ตัดเพราะไม่มีหลักฐาน 1'), all);
  // a bank line the verifier did not pass is never shown with a ✅
  assert.ok(all.includes('☐ ธนาคารยืนยัน (ผู้ตรวจยังไม่ยืนยัน) · ปีที่ 1 MRR-1.00% ปีที่ 2 MRR+0.50% (D1 หน้า 6)'), all);
  assert.ok(all.includes('ห้ามเซ็นจากตัวเลขในไลน์บรรทัดเดียว'));
  assert.ok(all.includes('✅ ธนาคารยืนยัน · วงเงินรวม 3 บรรทัด ดอกเบี้ยไม่เท่ากัน (D1 หน้า 2)'));
  assert.ok(all.includes('🧮 คำนวณ · ค่างวดวงเงิน 1 ประมาณ = 11,102.05 บาท/เดือน [c1 annuity_installment]'), all);
  assert.ok(all.includes('inputs: principal=ธนาคารยืนยัน D1 p.2'));
  assert.ok(all.includes('⚠️ ผู้ตรวจ: ใช้ 84 งวดตามหน้า 4 ไม่ใช่ 120 → คำนวณใหม่ด้วย 84 งวด'));
  assert.ok(all.includes('🟡 คุณแจ้ง · MRR-1 ทุกวงเงิน (คุณใหม่, 18 ต.ค.)'));
  assert.ok(all.includes('🟡 สมมติฐาน · MRR 7.05% — เพราะ'));
  assert.ok(all.includes('⚠️ ขัดกัน · อัตราปีที่ 2'));
  assert.ok(all.includes('→ ถามธนาคาร: ปีที่ 2 เป็น MRR+0.5 ใช่ไหมครับ'));
  assert.ok(!all.includes('บรรทัดที่ผู้ตรวจตัด'));
  assert.ok(all.includes('ตัดออกโดยผู้ตรวจ:'));
  assert.ok(all.includes('ผู้ตรวจพบเพิ่ม:'));
  assert.ok(all.includes('RM บอก | กระดาษว่า | คำถามที่ต้องถาม'));
  assert.ok(all.includes('ถาม: ขอยืนยันอัตราปีที่ 2'));
  assert.ok(all.includes('เอกสารที่ยังขาด:'));
  assert.ok(all.includes('ลงบันทึก case file'));
  assert.ok(all.includes('F-0001 · 123 วินาที · คำนวณ 1 รายการ'));
  for (const m of msgs) assert.ok(m.length <= 2000);
});

test('final scrub removes identifiers that slipped through', () => {
  const leaky: Report = { ...report, sections: [{ heading_th: 'x', lines: [line({ id: 'Z', tag: 'assume', text_th: 'โอนเข้าบัญชี 123-4-56789-0 ก่อน', assume_evidence: { why: 'y' } })] }], rm_said_vs_paper: [], summary_lines: [] };
  const all = renderReport({ runId: 'F-2', report: leaky, verification: null, ledger: [], documents: [], droppedByGate: 0, elapsedMs: 0 }).join('\n');
  assert.ok(!all.includes('123-4-56789-0'));
  assert.ok(all.includes('[ACCT#'));
  assert.ok(all.includes('ยังไม่ได้ตรวจซ้ำอิสระ'));
});

test('splitForLine never breaks a line and respects the cap', () => {
  const blocks = ['a'.repeat(1500), 'b'.repeat(1500), Array.from({ length: 25 }, (_, i) => `line ${i} ${'x'.repeat(60)}`).join('\n'), 'z'.repeat(2500)];
  const msgs = splitForLine(blocks, 2000);
  for (const m of msgs) assert.ok(m.length <= 2000, String(m.length));
  assert.equal(msgs[0], 'a'.repeat(1500));
  assert.equal(msgs[1], 'b'.repeat(1500));
  // the 25-line block fits in one message
  assert.ok(msgs[2].startsWith('line 0 '));
  assert.ok(msgs[2].endsWith('x'.repeat(60)));
  // over-long single line is hard-split
  assert.ok(msgs.slice(3).join('').length === 2500);
});

test('score is capped by the verifier and fallbacks are disclosed', () => {
  const decision: Report = { ...report, mode: 'decision', rm_said_vs_paper: [], score_out_of_10: 8, stop_if: ['ค่างวดจริงเกิน 130,000'] };
  const v: Verification = { ...verification, score_cap: 5 };
  const all = renderReport({ runId: 'F-3', report: decision, verification: v, ledger, documents: [], droppedByGate: 0, elapsedMs: 1000, fallbackModels: ['claude-opus-5-5→claude-opus-4-8'] }).join('\n');
  assert.ok(all.includes('คะแนน 5/10 (นักวิเคราะห์ให้ 8 ผู้ตรวจจำกัดที่ 5)'), all);
  assert.ok(all.includes('⚠️ โมเดลสำรองถูกใช้: claude-opus-5-5→claude-opus-4-8'));
  assert.ok(all.includes('⛔ ผู้ตรวจติดใจ 2 ข้อ'));
});

test('unattached documents and missing verification downgrade bank lines', () => {
  const all = renderReport({ runId: 'F-4', report, verification, ledger, documents: [{ doc_id: 'D1', label: 'TTB_approval.pdf', pages_read: 9, pages_total: 9, attached: false, new: false }], droppedByGate: 0, elapsedMs: 0 }).join('\n');
  assert.ok(all.includes('จากงานก่อน · ตรวจจากข้อความที่คัดไว้ ไม่ได้เปิดหน้า'));
  assert.ok(all.includes('☐ ธนาคารยืนยัน (ตรวจจากข้อความที่คัดไว้ ไม่ได้เปิดหน้า) · วงเงินรวม 3 บรรทัด'), all);
  const none = renderReport({ runId: 'F-5', report: { ...report, mode: 'decision', score_out_of_10: null }, verification: null, ledger, documents: [], droppedByGate: 0, elapsedMs: 0 }).join('\n');
  assert.ok(none.includes('คะแนน: ไม่ได้ให้ ถือว่ายังตัดสินไม่ได้ ห้ามเซ็น/ห้ามโอน'), none);
  assert.ok(none.includes('⛔ ยังไม่ผ่านผู้ตรวจอิสระ'));
});

test('duplicate ids: the harsher verdict wins', () => {
  const dup: Report = { ...report, rm_said_vs_paper: [], summary_lines: [line({ id: 'X', tag: 'told', text_th: 'ซ้ำ id', told_evidence: { who: 'Nai', date: 'today' } })], sections: [] };
  const v: Verification = { ...verification, verdicts: [{ line_id: 'X', verdict: 'pass', reason_th: 'ok', suggested_correction_th: null }, { line_id: 'X', verdict: 'strike', reason_th: 'bad', suggested_correction_th: null }] };
  const all = renderReport({ runId: 'F-6', report: dup, verification: v, ledger: [], documents: [], droppedByGate: 0, elapsedMs: 0 }).join('\n');
  assert.ok(!all.includes('ซ้ำ id'));
});
