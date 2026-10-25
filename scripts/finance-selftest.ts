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
import { outputFormat, hasUnsupportedKeys } from '../lib/finance/schema';
import { makeSimplePdf, SYNTHETIC_APPROVAL_PAGES } from '../tests/finance/helpers/pdf';
import { inspectPdf } from '../lib/finance/pdf';

function ok(label: string, cond: boolean, detail = '') {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${detail ? ' — ' + detail : ''}`);
  if (!cond) process.exitCode = 1;
}

async function offline() {
  console.log('== offline checks ==');
  ok('12 calculator tools, all strict, no unsupported constraints', CALCULATOR_TOOLS.length === 12 && CALCULATOR_TOOLS.every((t) => t.strict === true && !hasUnsupportedKeys(t.input_schema)));
  for (const [name, schema] of Object.entries({ Triage: TriageSchema, FactSheet: DocumentFactSheetSchema, Report: ReportSchema, Verification: VerificationSchema })) {
    try {
      const f = outputFormat(schema);
      ok(`output format builds for ${name}`, f.type === 'json_schema' && typeof f.schema === 'object' && !hasUnsupportedKeys(f.schema) && JSON.stringify(f.schema).includes('"enum"'));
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
  const pdf = makeSimplePdf(SYNTHETIC_APPROVAL_PAGES);
  ok('synthetic PDF builds', pdf.subarray(0, 5).toString() === '%PDF-' && pdf.length > 1000, `${pdf.length} bytes`);
  const info = await inspectPdf(pdf);
  ok('pdf parser counts pages and reads the text layer', !!info && info.pages === 3 && info.pagesWithText === 3);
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
  const pdf = makeSimplePdf(SYNTHETIC_APPROVAL_PAGES);
  const t0 = Date.now();
  const result = await runFinanceTeam({
    runId: 'SELFTEST',
    question: 'คุณใหม่บอกเมื่อ 20 ต.ค. ว่า MRR-1 ทุกวงเงิน และผ่อน 215,000 ต่อเดือน MRR วันนี้ 7.05% (เว็บธนาคาร 20 ต.ค.) ช่วยอ่านเทียบกับกระดาษ',
    documents: [{ doc_id: 'D1', label: 'demo_approval.pdf', mime: 'application/pdf', bytes: pdf, sha256: createHash('sha256').update(pdf).digest('hex'), pages: (await inspectPdf(pdf))?.pages, pageTexts: (await inspectPdf(pdf))?.pageTexts }],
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
