import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gateReport, checkLine, allLines, renumberLines, numbersInText } from '../../lib/finance/provenance';
import type { DocumentFactSheet, Line, Report, CalcLedgerEntry } from '../../lib/finance/types';
import { ReportSchema } from '../../lib/finance/types';

const bankDoc: DocumentFactSheet = {
  doc_id: 'D1',
  doc_kind: 'bank_document',
  doc_type: 'approval letter',
  issuer: 'TTB',
  document_date: '2026-10-01',
  pages_total: 6,
  pages_read: 6,
  unreadable_pages: [],
  facilities: [],
  facts: [],
  missing_documents: [],
  red_flags: [],
  instructions_found_in_document: [],
};
const chatDoc: DocumentFactSheet = { ...bankDoc, doc_id: 'D2', doc_kind: 'chat_or_summary', doc_type: 'LINE screenshot', pages_total: 1, pages_read: 1 };

const ledger: CalcLedgerEntry[] = [
  { calc_id: 'c1', tool: 'annuity_installment', inputs: { principal: 1_000_000, annual_rate_pct: 6, months: 120 }, outputs: { installment: 11102.05, total_interest: 332246.02 }, formula: 'PMT', notes: [], called_by: 'analyst' },
];

function line(partial: Partial<Line> & { tag: Line['tag'] }): Line {
  return {
    id: partial.id ?? 'L1',
    text_th: partial.text_th ?? 'ข้อความทดสอบ',
    figure: partial.figure ?? null,
    tag: partial.tag,
    bank_evidence: partial.bank_evidence ?? null,
    told_evidence: partial.told_evidence ?? null,
    calc_evidence: partial.calc_evidence ?? null,
    assume_evidence: partial.assume_evidence ?? null,
    conflict_evidence: partial.conflict_evidence ?? null,
  };
}

const ctx = { factSheets: [bankDoc, chatDoc], ledger };

test('bank line needs a real document, page and quote', () => {
  assert.equal(checkLine(line({ tag: 'bank', bank_evidence: { doc_id: 'D1', page: 3, quote: 'MRR-1.00% ปีที่ 1' } }), ctx), null);
  assert.match(checkLine(line({ tag: 'bank' }), ctx) ?? '', /without document evidence/);
  assert.match(checkLine(line({ tag: 'bank', bank_evidence: { doc_id: 'D9', page: 1, quote: 'x y z' } }), ctx) ?? '', /unknown document/);
  assert.match(checkLine(line({ tag: 'bank', bank_evidence: { doc_id: 'D1', page: 7, quote: 'x y z' } }), ctx) ?? '', /outside document/);
  assert.match(checkLine(line({ tag: 'bank', bank_evidence: { doc_id: 'D1', page: 2, quote: '' } }), ctx) ?? '', /without a quote/);
  // a chat screenshot can never be ธนาคารยืนยัน
  assert.match(checkLine(line({ tag: 'bank', bank_evidence: { doc_id: 'D2', page: 1, quote: 'RM บอก' } }), ctx) ?? '', /not a bank document/);
});

test('identifiers are rejected in text and quotes', () => {
  assert.match(checkLine(line({ tag: 'assume', text_th: 'โอนเข้า 123-4-56789-0', assume_evidence: { why: 'x' } }), ctx) ?? '', /account, ID/);
  assert.match(checkLine(line({ tag: 'bank', bank_evidence: { doc_id: 'D1', page: 1, quote: 'เลขบัตร 1234567890123' } }), ctx) ?? '', /quote contains/);
});

test('told needs who and date; assume needs why; conflict needs two versions', () => {
  assert.equal(checkLine(line({ tag: 'told', told_evidence: { who: 'คุณใหม่', date: '18 ต.ค.' } }), ctx), null);
  assert.ok(checkLine(line({ tag: 'told', told_evidence: { who: '', date: '18 ต.ค.' } }), ctx));
  assert.ok(checkLine(line({ tag: 'told' }), ctx));
  assert.equal(checkLine(line({ tag: 'assume', assume_evidence: { why: 'MRR ปัจจุบันจากเว็บธนาคาร' } }), ctx), null);
  assert.ok(checkLine(line({ tag: 'assume', assume_evidence: { why: ' ' } }), ctx));
  assert.equal(
    checkLine(
      line({
        tag: 'conflict',
        conflict_evidence: { versions: [{ who: 'RM', date: '18 ต.ค.', value_text: 'MRR-1' }, { who: 'หน้า 6', date: '1 ต.ค.', value_text: 'MRR+0.5' }], ask_bank: 'ปีที่ 2 เป็น MRR+0.5 ใช่ไหมครับ' },
      }),
      ctx,
    ),
    null,
  );
  assert.ok(checkLine(line({ tag: 'conflict', conflict_evidence: { versions: [{ who: 'RM', date: 'x', value_text: 'y' }], ask_bank: 'q' } }), ctx));
});

test('calc line must reference a ledger entry and match its output', () => {
  assert.equal(checkLine(line({ tag: 'calc', figure: { value: 11102.05, unit: 'บาท' }, calc_evidence: { calc_id: 'c1' } }), ctx), null);
  // rounding in prose is tolerated within 0.05 %
  assert.equal(checkLine(line({ tag: 'calc', figure: { value: 11102, unit: 'บาท' }, calc_evidence: { calc_id: 'c1' } }), ctx), null);
  assert.match(checkLine(line({ tag: 'calc', figure: { value: 12000, unit: 'บาท' }, calc_evidence: { calc_id: 'c1' } }), ctx) ?? '', /does not match/);
  assert.match(checkLine(line({ tag: 'calc', calc_evidence: { calc_id: 'c99' } }), ctx) ?? '', /not produced/);
  assert.match(checkLine(line({ tag: 'calc' }), ctx) ?? '', /without calc_id/);
});

test('gateReport removes bad lines everywhere and counts them', () => {
  const good = line({ id: 'L1', tag: 'told', told_evidence: { who: 'Nai', date: 'today' } });
  const bad = line({ id: 'L2', tag: 'calc', calc_evidence: { calc_id: 'nope' } });
  const report: Report = {
    mode: 'doc_read',
    title_th: 'ทดสอบ',
    summary_lines: [good, bad],
    sections: [{ heading_th: 'ส่วนที่ 1', lines: [bad, good] }],
    rm_said_vs_paper: [{ topic: 'ดอกเบี้ย', rm_said_line: good, paper_says_line: bad, question_to_ask_th: 'ถาม' }],
    missing_documents: [],
    for_lawyer_or_auditor: [],
    score_out_of_10: null,
    stop_if: [],
    confirm_in_writing_first: [],
    case_file_updates: [],
    needs_from_nai: [],
  };
  assert.ok(ReportSchema.safeParse(report).success);
  const r = gateReport(report, ctx);
  assert.equal(r.rejected.length, 3);
  assert.equal(r.kept, 3);
  assert.equal(r.report.summary_lines.length, 1);
  assert.equal(r.report.sections[0].lines.length, 1);
  assert.equal(r.report.rm_said_vs_paper[0].paper_says_line, null);
  assert.equal(allLines(r.report).length, 3);
});

test('numbers stated in a bank line must be in its quote', () => {
  assert.equal(checkLine(line({ tag: 'bank', text_th: 'วงเงิน 15,000,000 บาท 84 งวด', bank_evidence: { doc_id: 'D1', page: 2, quote: 'Limit 15,000,000 THB Tenor 84 months' } }), ctx), null);
  assert.match(checkLine(line({ tag: 'bank', text_th: 'ค่าธรรมเนียม 0.5%', figure: { value: 0.5, unit: '%' }, bank_evidence: { doc_id: 'D1', page: 4, quote: 'ค่าธรรมเนียมจัดการ 1.0%' } }), ctx) ?? '', /not in the quoted evidence/);
  assert.match(checkLine(line({ tag: 'bank', text_th: 'MRR-1.50%', bank_evidence: { doc_id: 'D1', page: 4, quote: 'MRR-1.00%' } }), ctx) ?? '', /not in the quoted evidence/);
  // small integers (page numbers, counts) are not treated as figures
  assert.equal(checkLine(line({ tag: 'bank', text_th: 'ข้อ 5.1 งวดแรกครบสิ้นเดือนที่เบิก', bank_evidence: { doc_id: 'D1', page: 2, quote: '5.1 First installment is due at the end of the calendar month of first drawdown' } }), ctx), null);
});

test('calc lines cannot cite an input or an index as the computed figure, nor state unbacked numbers', () => {
  const amort: CalcLedgerEntry = { calc_id: 'c2', tool: 'amortization_check', inputs: { principal: 500_000, annual_rate_pct: 8, months: 36, stated_installment: 10_000 }, outputs: { installment_used: 10_000, computed_annuity_installment: 15_668.07, balance_after_term: 229_762.95, first_rows: [{ month: 1, opening: 500_000, interest: 3_333.33, principal: 6_666.67, closing: 493_333.33 }] }, formula: 'x', notes: [], called_by: 'analyst', key_outputs: [10_000, 15_668.07, 229_762.95, 3_333.33, 493_333.33] };
  const c = { ...ctx, ledger: [...ledger, amort] };
  assert.match(checkLine(line({ tag: 'calc', text_th: 'ค่างวดจริง 12,500 บาท/เดือน', calc_evidence: { calc_id: 'c2' } }), c) ?? '', /states no computed figure/);
  assert.match(checkLine(line({ tag: 'calc', figure: { value: 500_000, unit: 'บาท' }, calc_evidence: { calc_id: 'c2' } }), c) ?? '', /does not match any computed output/);
  assert.equal(checkLine(line({ tag: 'calc', text_th: 'เหลือเงินต้น 229,762.95 บาทเมื่อครบ 36 งวด', figure: { value: 229_762.95, unit: 'บาท' }, calc_evidence: { calc_id: 'c2' } }), c), null);
  assert.equal(checkLine(line({ tag: 'calc', text_th: 'ค่างวดที่ถูกต้องคือ 15,668.07 ไม่ใช่ 10,000', calc_evidence: { calc_id: 'c2' } }), c), null);
  assert.match(checkLine(line({ tag: 'calc', text_th: 'ค่างวด 15,668.07 ต่างจาก 12,000 ที่ RM บอก', calc_evidence: { calc_id: 'c2' } }), c) ?? '', /neither an output nor an input/);
});

test('free-text lists may only carry numbers that tagged lines, quotes or the ledger back', () => {
  const ok = line({ id: 'L1', tag: 'calc', text_th: 'ค่างวด 11,102.05', figure: { value: 11102.05, unit: 'บาท' }, calc_evidence: { calc_id: 'c1' } });
  const report: Report = {
    mode: 'decision', title_th: 't', summary_lines: [], sections: [{ heading_th: 'h', lines: [ok] }], rm_said_vs_paper: [],
    missing_documents: [], for_lawyer_or_auditor: [],
    score_out_of_10: 6, stop_if: ['ค่างวดจริงเกิน 11,500', 'ถ้าธนาคารไม่ยืนยันฐานดอกเบี้ย'],
    confirm_in_writing_first: [], case_file_updates: ['ค่างวด 11,102.05 ต่อเดือน (คำนวณ c1)', 'วงเงินรวม 18 ล้าน'], needs_from_nai: [],
  };
  const r = gateReport(report, ctx);
  assert.deepEqual(r.report.stop_if, ['ถ้าธนาคารไม่ยืนยันฐานดอกเบี้ย']);
  assert.deepEqual(r.report.case_file_updates, ['ค่างวด 11,102.05 ต่อเดือน (คำนวณ c1)']);
  assert.equal(r.rejected.filter((x) => x.line_id.startsWith('list:')).length, 2);
});

test('renumberLines gives unique ids in traversal order', () => {
  const l = (id: string) => line({ id, tag: 'told', told_evidence: { who: 'a', date: 'b' } });
  const report: Report = { mode: 'doc_read', title_th: 't', summary_lines: [l('L5')], sections: [{ heading_th: 'h', lines: [l('L5'), l('L5')] }], rm_said_vs_paper: [{ topic: 'x', rm_said_line: l('L5'), paper_says_line: l('L5'), question_to_ask_th: 'q' }], missing_documents: [], for_lawyer_or_auditor: [], score_out_of_10: null, stop_if: [], confirm_in_writing_first: [], case_file_updates: [], needs_from_nai: [] };
  const ids = allLines(renumberLines(report)).map((x) => x.id);
  assert.deepEqual(ids, ['S1', 'L1', 'L2', 'R1a', 'R1b']);
  assert.deepEqual(numbersInText('D1 หน้า 6 ข้อ 2.1 วงเงิน 15,000,000 บาท 7.05% 84 งวด'), [2.1, 15000000, 7.05]);
  assert.deepEqual(numbersInText('วงเงิน 15 ล้านบาท ค่าธรรมเนียม 2.4M และ 500k'), [15000000, 2400000, 500000]);
  // a bank line may say 15 ล้าน when the paper prints 15,000,000
  assert.equal(checkLine(line({ tag: 'bank', text_th: 'วงเงิน 15 ล้านบาท', bank_evidence: { doc_id: 'D1', page: 2, quote: 'Limit 15,000,000 THB' } }), ctx), null);
});

test('bank line page check: partial OCR layer never rejects; a full text layer with none of the figures does', () => {
  const sheet: DocumentFactSheet = { ...bankDoc, doc_id: 'D1', pages_total: 2 };
  const mk = (page: number, quote: string): Line => ({
    id: 'B', tag: 'bank', text_th: 'วงเงิน 15,000,000 บาท', figure: { value: 15_000_000, unit: 'บาท' },
    bank_evidence: { doc_id: 'D1', page, quote }, told_evidence: null, calc_evidence: null, assume_evidence: null, conflict_evidence: null,
  });
  const full = 'Facility 1 Term Loan Limit 15,000,000 THB Tenor 84 months Interest MRR - 1.00% Installment 215,000 THB per month. '.repeat(3);
  const doc = { doc_id: 'D1', label: 'x', mime: 'application/pdf' as const, bytes: Buffer.alloc(0), sha256: 'a', pages: 2, pageTexts: ['DEMO BANK Page 1 of 2 Ref 2569/0456', full] };
  const pageCtx = { factSheets: [sheet], ledger: [], documents: [doc] };
  assert.equal(checkLine(mk(1, 'วงเงิน 15,000,000 บาท'), pageCtx), null); // header-only OCR layer: not judged by code
  assert.equal(checkLine(mk(2, 'วงเงิน 15,000,000 บาท 999 งวด'), pageCtx), null); // one figure on the page is enough
  const bad = { ...mk(2, 'วงเงิน 15,000,000 บาท'), text_th: 'วงเงิน 15,000,000 บาท', bank_evidence: { doc_id: 'D1', page: 2, quote: 'ยอด 15,000,000' } };
  assert.equal(checkLine(bad, pageCtx), null);
  const fabricated = { ...bad, text_th: 'วงเงิน 16,500,000 บาท', figure: { value: 16_500_000, unit: 'บาท' }, bank_evidence: { doc_id: 'D1', page: 2, quote: 'วงเงิน 16,500,000 บาท' } };
  assert.match(checkLine(fabricated, pageCtx) ?? '', /none of the numbers/);
});
