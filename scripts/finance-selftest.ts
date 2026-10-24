// Finance desk self-test.
//
//   npx tsx scripts/finance-selftest.ts          offline: schemas, tools, gate, renderer
//   npx tsx scripts/finance-selftest.ts --live   also runs the whole team on a synthetic
//                                                 3-page loan approval PDF (needs ANTHROPIC_API_KEY;
//                                                 costs a few dollars at Opus prices)
//
// The live run is the acceptance gate before any real bank document is sent: it proves
// the API shapes (structured outputs, strict tools, PDF blocks, fallbacks) work end to end.

import { CALCULATOR_TOOLS, executeCalculatorTool, newLedger } from '../lib/finance/tools';
import { DocumentFactSheetSchema, ReportSchema, TriageSchema, VerificationSchema } from '../lib/finance/types';
import { gateReport } from '../lib/finance/provenance';
import { renderReport } from '../lib/finance/render';
import { redactIdentifiers } from '../lib/finance/redact';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';

function ok(label: string, cond: boolean, detail = '') {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${detail ? ' — ' + detail : ''}`);
  if (!cond) process.exitCode = 1;
}

/** Minimal PDF writer: ASCII text lines per page, Helvetica, no dependencies. */
export function makeSimplePdf(pages: string[][]): Buffer {
  const objects: string[] = [];
  const add = (s: string) => objects.push(s) && objects.length;
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const fontId = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const pageIds: number[] = [];
  const pagesId = objects.length + 1 + pages.length * 2; // placeholder index computed below
  const contentIds: number[] = [];
  for (const lines of pages) {
    const stream = ['BT', '/F1 11 Tf', '50 790 Td', '14 TL', ...lines.map((l) => `(${esc(l)}) Tj T*`), 'ET'].join('\n');
    contentIds.push(add(`<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream`));
  }
  const pagesObjIndex = objects.length + pages.length + 1;
  for (let i = 0; i < pages.length; i++) {
    pageIds.push(add(`<< /Type /Page /Parent ${pagesObjIndex} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentIds[i]} 0 R >>`));
  }
  const realPagesId = add(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`);
  if (realPagesId !== pagesObjIndex) throw new Error('pdf writer: object numbering mismatch');
  void pagesId;
  const catalogId = add(`<< /Type /Catalog /Pages ${realPagesId} 0 R >>`);

  let out = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(Buffer.byteLength(out, 'latin1'));
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = Buffer.byteLength(out, 'latin1');
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const o of offsets) out += `${String(o).padStart(10, '0')} 00000 n \n`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
}

const SYNTHETIC_PAGES: string[][] = [
  [
    'DEMO BANK PUBLIC COMPANY LIMITED',
    'Credit Approval Letter (synthetic test document, not a real bank letter)',
    'Date: 1 October 2569 (B.E.)   Ref: approval 2569/0456',
    'To: Planet Furniture (Thailand) Ltd',
    'The bank approves the following facilities:',
    'Facility 1  Term Loan  Limit 15,000,000 THB  Tenor 84 months',
    '  Interest: Year 1 MRR - 1.00% p.a., Year 2 onward MRR + 0.50% p.a.',
    '  Installment: 215,000 THB per month (indicative)',
    'Facility 2  Overdraft  Limit 3,000,000 THB  Interest MOR + 1.00% p.a.',
    'Facility 3  Packing Credit  Limit 5,000,000 THB  Interest Prime + 0.75% p.a.',
    'Front-end fee 0.50% of Facility 1 limit, payable on first drawdown.',
  ],
  [
    'Page 2 - Conditions',
    '5.1 First installment is due at the end of the calendar month of first drawdown.',
    '5.2 The borrower shall maintain a debt service coverage ratio of not less than 1.20 times,',
    '    tested annually on audited financial statements.',
    '5.3 Sales turnover through the bank of not less than 60% of total sales per year.',
    '6.1 No additional borrowing or pledging of assets without prior written consent of the bank.',
    '6.2 Cross default applies to the borrower and to every guarantor.',
    '7.1 Fire insurance on collateral, bank as beneficiary, renewed yearly at borrower cost.',
    'Guarantee: joint and several personal guarantee by two directors, unlimited amount, for the',
    '  life of the facilities.',
  ],
  [
    'Page 3 - Validity',
    'This approval is valid for signing until 30 November 2569. Drawdown must be completed',
    'within 90 days of signing. The repayment schedule will be issued by the bank system after',
    'the first drawdown (Annex B, not attached). Credit report reference: NCB row 4.',
    'Account for repayment: see Annex C (not attached).',
    'Authorised signature: ______________',
  ],
];

async function offline() {
  console.log('== offline checks ==');
  ok('11 calculator tools, all strict', CALCULATOR_TOOLS.length === 11 && CALCULATOR_TOOLS.every((t) => t.strict === true));
  for (const [name, schema] of Object.entries({ Triage: TriageSchema, FactSheet: DocumentFactSheetSchema, Report: ReportSchema, Verification: VerificationSchema })) {
    try {
      const f = betaZodOutputFormat(schema);
      ok(`output format builds for ${name}`, f.type === 'json_schema' && typeof f.schema === 'object');
    } catch (e) {
      ok(`output format builds for ${name}`, false, (e as Error).message);
    }
  }
  const ledger = newLedger();
  const r = executeCalculatorTool('annuity_installment', { principal: 15_000_000, annual_rate_pct: 6.05, months: 84, inputs_provenance: 'test' }, ledger, 'analyst');
  ok('calculator tool runs', !r.is_error && ledger.entries.length === 1, r.content.slice(0, 80));
  const red = redactIdentifiers('acct 123-4-56789-0 id 1-2345-67890-12-3 amount 15,000,000 บาท', 'x');
  ok('redaction', red.total === 2 && red.text.includes('15,000,000'));
  const gated = gateReport(
    {
      mode: 'calc',
      title_th: 't',
      summary_lines: [],
      sections: [{ heading_th: 'h', lines: [{ id: 'L1', text_th: 'x', figure: { value: 1, unit: 'บาท' }, tag: 'calc', bank_evidence: null, told_evidence: null, calc_evidence: { calc_id: 'c1' }, assume_evidence: null, conflict_evidence: null }] }],
      rm_said_vs_paper: [],
      missing_documents: [],
      for_lawyer_or_auditor: [],
      score_out_of_10: null,
      stop_if: [],
      confirm_in_writing_first: [],
      case_file_updates: [],
      needs_from_nai: [],
    },
    { factSheets: [], ledger: ledger.entries },
  );
  ok('gate rejects a calc figure that does not match the ledger', gated.rejected.length === 1);
  const pdf = makeSimplePdf(SYNTHETIC_PAGES);
  ok('synthetic PDF builds', pdf.subarray(0, 5).toString() === '%PDF-' && pdf.length > 1000, `${pdf.length} bytes`);
  const msgs = renderReport({ runId: 'SELFTEST', report: gated.report, verification: null, ledger: ledger.entries, documents: [], droppedByGate: 1, elapsedMs: 0 });
  ok('renderer produces LINE-sized messages', msgs.length >= 1 && msgs.every((m) => m.length <= 2000));
}

async function live() {
  console.log('== live run (synthetic PDF) ==');
  if (!process.env.ANTHROPIC_API_KEY) {
    ok('ANTHROPIC_API_KEY present', false, 'set it to run the live test');
    return;
  }
  const { runFinanceTeam } = await import('../lib/finance/team');
  const { createHash } = await import('crypto');
  const pdf = makeSimplePdf(SYNTHETIC_PAGES);
  const t0 = Date.now();
  const result = await runFinanceTeam({
    runId: 'SELFTEST',
    question: 'คุณใหม่บอกเมื่อ 20 ต.ค. ว่า MRR-1 ทุกวงเงิน และผ่อน 215,000 ต่อเดือน MRR วันนี้ 7.05% (เว็บธนาคาร 20 ต.ค.) ช่วยอ่านเทียบกับกระดาษ',
    documents: [{ doc_id: 'D1', label: 'demo_approval.pdf', mime: 'application/pdf', bytes: pdf, sha256: createHash('sha256').update(pdf).digest('hex') }],
    onProgress: async (t) => console.log('[progress]', t),
  });
  console.log(`-- mode ${result.mode}, ${Math.round((Date.now() - t0) / 1000)}s, calls ${result.usage.model_calls}, cost ~$${result.costUsd.toFixed(2)}, gate dropped ${result.gateRejections.length}, verifier ${result.verification ? 'ran' : 'skipped: ' + result.verifierSkippedReason}`);
  for (const m of result.messages) console.log('\n' + m);
  if (result.gateRejections.length) console.log('\nGate rejections:', JSON.stringify(result.gateRejections, null, 2));
  ok('live run produced messages', result.messages.length > 0);
  ok('every bank line survived the gate with page+quote', result.gateRejections.every((g) => !g.reason.includes('without document evidence')));
  ok('verifier ran', !!result.verification, result.verifierSkippedReason ?? '');
}

(async () => {
  await offline();
  if (process.argv.includes('--live')) await live();
})().catch((e) => {
  console.error('selftest crashed:', e);
  process.exitCode = 1;
});
