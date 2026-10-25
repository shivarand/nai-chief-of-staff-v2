// Minimal dependency-free PDF writer for tests and the self-test: ASCII text lines per
// page, Helvetica, one content stream per page.

export function makeSimplePdf(pages: string[][]): Buffer {
  const objects: string[] = [];
  const add = (s: string) => objects.push(s) && objects.length;
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const fontId = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const contentIds: number[] = [];
  for (const lines of pages) {
    const stream = ['BT', '/F1 11 Tf', '50 790 Td', '14 TL', ...lines.map((l) => `(${esc(l)}) Tj T*`), 'ET'].join('\n');
    contentIds.push(add(`<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream`));
  }
  const pagesObjIndex = objects.length + pages.length + 1;
  const pageIds: number[] = [];
  for (let i = 0; i < pages.length; i++) {
    pageIds.push(add(`<< /Type /Page /Parent ${pagesObjIndex} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentIds[i]} 0 R >>`));
  }
  const realPagesId = add(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`);
  if (realPagesId !== pagesObjIndex) throw new Error('pdf writer: object numbering mismatch');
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

export const SYNTHETIC_APPROVAL_PAGES: string[][] = [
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
