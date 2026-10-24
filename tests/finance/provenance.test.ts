import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gateReport, checkLine, allLines } from '../../lib/finance/provenance';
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
