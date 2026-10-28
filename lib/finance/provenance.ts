// Mechanical provenance gate.
//
// The model can forget a rule; code cannot. Before anything is verified or rendered,
// every line in a report is checked here:
//   bank    → must cite a document id and page that exist in this run, with a quote, and
//             every number the line states must appear in that quote; on a page with a real
//             text layer at least one quoted figure must be on that page.
//   told    → must name who and a date.
//   calc    → calc_id must be in this run's calculator ledger; the figure, and every number
//             the line states, must match a computed output (or an input) of that entry.
//   assume  → must say why.
//   conflict→ must list at least two versions and the question for the bank.
// Lines that fail are removed from the report and listed with the reason so the
// Analyst can be given one revision round, and so the count is recorded in the audit.
//
// Free-text lists (stop conditions, case-file lines, ...) are not tagged lines, so they
// may only carry numbers that already appear in a kept line, a quote, or the ledger.

import type { CalcLedgerEntry, DocumentFactSheet, InputDocument, Line, Report } from './types';
import { containsIdentifier } from './redact';
import { quoteDigitsOnPageAny } from './pdf';

export interface GateRejection {
  line_id: string;
  reason: string;
}

export interface GateResult {
  report: Report;
  rejected: GateRejection[];
  kept: number;
}

export interface GateContext {
  factSheets: DocumentFactSheet[];
  ledger: CalcLedgerEntry[];
  /** Attached documents (optional). When a page has a text layer, quoted digits must appear on it. */
  documents?: InputDocument[];
}

// ---------------------------------------------------------------------------
// Number helpers
// ---------------------------------------------------------------------------
const NUMBER_RE = /(?<![A-Za-z\d.])(\d[\d,]*(?:\.\d+)?)(?![\d])\s*(ล้าน|แสน|หมื่น|พัน|million|mn\b|m\b|k\b)?/gi;
const MULTIPLIER: Record<string, number> = { 'ล้าน': 1e6, 'แสน': 1e5, 'หมื่น': 1e4, 'พัน': 1e3, million: 1e6, mn: 1e6, m: 1e6, k: 1e3 };

/** Numbers a reader would take as figures: integers ≥ 100, anything with decimals (rates), and "15 ล้าน"-style amounts (scaled). */
export function numbersInText(text: string): number[] {
  const out: number[] = [];
  for (const m of text.matchAll(NUMBER_RE)) {
    const raw = m[1];
    const unit = (m[2] ?? '').toLowerCase();
    let v = Number(raw.replace(/,/g, ''));
    if (!Number.isFinite(v)) continue;
    if (unit && MULTIPLIER[unit]) v *= MULTIPLIER[unit];
    if (unit || raw.includes('.') || v >= 100) out.push(v);
  }
  return out;
}

function numbersIn(value: unknown, out: number[] = []): number[] {
  if (typeof value === 'number' && Number.isFinite(value)) out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => numbersIn(v, out));
  else if (value && typeof value === 'object') Object.values(value as Record<string, unknown>).forEach((v) => numbersIn(v, out));
  return out;
}

export function closeEnough(a: number, b: number): boolean {
  const tol = Math.max(0.011, Math.abs(b) * 0.0005); // 0.05 % or one satang, whichever is larger
  return Math.abs(a - b) <= tol;
}

function matchesAny(value: number, candidates: number[]): boolean {
  return candidates.some((c) => closeEnough(value, c));
}

function digitString(n: number): string {
  return String(n).replace(/\D/g, '');
}

/** Does a stated number appear in the quoted evidence (numerically, or as a digit run)? */
function numberInQuote(value: number, quote: string): boolean {
  const quoteNumbers = numbersInText(quote).concat((quote.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((m) => Number(m.replace(/,/g, ''))));
  if (matchesAny(value, quoteNumbers)) return true;
  const digits = digitString(value);
  return digits.length >= 3 && quote.replace(/\D/g, '').includes(digits);
}

// ---------------------------------------------------------------------------
// Line checks
// ---------------------------------------------------------------------------
export function checkLine(line: Line, ctx: GateContext): string | null {
  if (!line.text_th || !line.text_th.trim()) return 'empty text';
  if (containsIdentifier(line.text_th)) return 'text contains an account, ID, card or phone number';
  const stated = numbersInText(line.text_th);

  switch (line.tag) {
    case 'bank': {
      const ev = line.bank_evidence;
      if (!ev) return 'bank line without document evidence';
      const doc = ctx.factSheets.find((d) => d.doc_id === ev.doc_id);
      if (!doc) return `bank line cites unknown document ${ev.doc_id}`;
      if (doc.doc_kind !== 'bank_document') return `document ${ev.doc_id} is ${doc.doc_kind}, not a bank document; tag it คุณแจ้ง`;
      if (!Number.isInteger(ev.page) || ev.page < 1 || ev.page > Math.max(doc.pages_total, 1)) return `page ${ev.page} is outside document ${ev.doc_id} (${doc.pages_total} pages)`;
      if (!ev.quote || ev.quote.trim().length < 3) return 'bank line without a quote';
      if (containsIdentifier(ev.quote)) return 'quote contains an account, ID, card or phone number';
      const toCheck = [...stated, ...(line.figure ? [line.figure.value] : [])];
      for (const n of toCheck) {
        if (!numberInQuote(n, ev.quote)) return `the figure ${n} is not in the quoted evidence from ${ev.doc_id} page ${ev.page}; quote the passage that carries it or change the tag`;
      }
      // Pages with a real text layer: a quote none of whose figures appear on the page is not a quote.
      // (Partial layers and column splits are left to the verifier, which gets the per-line hint.)
      const pageText = ctx.documents?.find((d) => d.doc_id === ev.doc_id)?.pageTexts?.[ev.page - 1];
      if (quoteDigitsOnPageAny(ev.quote, pageText) === false) return `none of the numbers in the quote appear on page ${ev.page} of ${ev.doc_id} (check the page or the figure)`;
      return null;
    }
    case 'told': {
      const ev = line.told_evidence;
      if (!ev || !ev.who.trim() || !ev.date.trim()) return 'told line must name who and when';
      return null;
    }
    case 'calc': {
      const ev = line.calc_evidence;
      if (!ev) return 'calc line without calc_id';
      const entry = ctx.ledger.find((e) => e.calc_id === ev.calc_id);
      if (!entry) return `calc_id ${ev.calc_id} was not produced by a calculator in this run`;
      const outputs = entry.key_outputs ?? numbersIn(entry.outputs);
      const inputs = numbersIn(entry.inputs);
      if (line.figure && !matchesAny(line.figure.value, outputs)) return `figure ${line.figure.value} does not match any computed output of ${ev.calc_id} (${entry.tool})`;
      if (!line.figure && !stated.some((n) => matchesAny(n, outputs))) return `calc line states no computed figure from ${ev.calc_id}; put the computed number in figure`;
      for (const n of stated) {
        if (!matchesAny(n, outputs) && !matchesAny(n, inputs) && !(line.figure && closeEnough(n, line.figure.value))) return `the number ${n} in the text is neither an output nor an input of ${ev.calc_id} (${entry.tool})`;
      }
      return null;
    }
    case 'assume': {
      const ev = line.assume_evidence;
      if (!ev || !ev.why.trim()) return 'assumption without a why';
      return null;
    }
    case 'conflict': {
      const ev = line.conflict_evidence;
      if (!ev || ev.versions.length < 2) return 'conflict line needs at least two versions';
      if (!ev.ask_bank.trim()) return 'conflict line needs the question for the bank';
      return null;
    }
    default:
      return 'unknown tag';
  }
}

// ---------------------------------------------------------------------------
// Report-level helpers
// ---------------------------------------------------------------------------

/** Give every line a unique id in traversal order (S1.., L1.., R1a/R1b) so verdicts cannot collide. */
export function renumberLines(report: Report): Report {
  let s = 0;
  let l = 0;
  let r = 0;
  return {
    ...report,
    summary_lines: report.summary_lines.map((x) => ({ ...x, id: `S${++s}` })),
    sections: report.sections.map((sec) => ({ ...sec, lines: sec.lines.map((x) => ({ ...x, id: `L${++l}` })) })),
    rm_said_vs_paper: report.rm_said_vs_paper.map((row) => {
      r += 1;
      return {
        ...row,
        rm_said_line: row.rm_said_line ? { ...row.rm_said_line, id: `R${r}a` } : null,
        paper_says_line: row.paper_says_line ? { ...row.paper_says_line, id: `R${r}b` } : null,
      };
    }),
  };
}

/** Collect every line in a report (used by the verifier prompt and the renderer). */
export function allLines(report: Report): Line[] {
  const out: Line[] = [...report.summary_lines];
  for (const s of report.sections) out.push(...s.lines);
  for (const row of report.rm_said_vs_paper) {
    if (row.rm_said_line) out.push(row.rm_said_line);
    if (row.paper_says_line) out.push(row.paper_says_line);
  }
  return out;
}

/** Numbers that are backed by something: kept lines, their quotes and versions, the ledger, the fact sheets. */
export function knownNumbers(report: Report, ctx: GateContext): number[] {
  const nums: number[] = [];
  for (const l of allLines(report)) {
    nums.push(...numbersInText(l.text_th));
    if (l.figure) nums.push(l.figure.value);
    if (l.bank_evidence) nums.push(...numbersInText(l.bank_evidence.quote));
    if (l.conflict_evidence) for (const v of l.conflict_evidence.versions) nums.push(...numbersInText(v.value_text));
  }
  for (const e of ctx.ledger) nums.push(...(e.key_outputs ?? numbersIn(e.outputs)), ...numbersIn(e.inputs));
  for (const s of ctx.factSheets) {
    for (const f of s.facts) nums.push(...numbersInText(f.value_text), ...numbersInText(f.quote));
    for (const fac of s.facilities) nums.push(...numbersInText([fac.limit_text, fac.rate_text, fac.tenor_text, fac.installment_text, fac.fees_text].join(' ')));
  }
  return nums;
}

const LIST_FIELDS = ['missing_documents', 'for_lawyer_or_auditor', 'stop_if', 'confirm_in_writing_first', 'case_file_updates', 'needs_from_nai'] as const;

export function gateReport(report: Report, ctx: GateContext): GateResult {
  const rejected: GateRejection[] = [];
  let kept = 0;

  const filter = (lines: Line[]): Line[] =>
    lines.filter((l) => {
      const reason = checkLine(l, ctx);
      if (reason) {
        rejected.push({ line_id: l.id, reason });
        return false;
      }
      kept += 1;
      return true;
    });

  const gated: Report = {
    ...report,
    summary_lines: filter(report.summary_lines),
    sections: report.sections.map((s) => ({ ...s, lines: filter(s.lines) })),
    rm_said_vs_paper: report.rm_said_vs_paper.map((row) => {
      const rmReason = row.rm_said_line ? checkLine(row.rm_said_line, ctx) : null;
      const paperReason = row.paper_says_line ? checkLine(row.paper_says_line, ctx) : null;
      if (row.rm_said_line && rmReason) rejected.push({ line_id: row.rm_said_line.id, reason: rmReason });
      if (row.paper_says_line && paperReason) rejected.push({ line_id: row.paper_says_line.id, reason: paperReason });
      const rm = row.rm_said_line && !rmReason ? row.rm_said_line : null;
      const paper = row.paper_says_line && !paperReason ? row.paper_says_line : null;
      if (rm) kept += 1;
      if (paper) kept += 1;
      return { ...row, rm_said_line: rm, paper_says_line: paper };
    }),
  };

  // Free-text lists: no new numbers that no tagged line, quote or calculation backs.
  const known = knownNumbers(gated, ctx);
  for (const field of LIST_FIELDS) {
    gated[field] = gated[field].filter((item) => {
      if (containsIdentifier(item)) {
        rejected.push({ line_id: `list:${field}`, reason: 'item contains an account, ID, card or phone number' });
        return false;
      }
      const unbacked = numbersInText(item).filter((n) => !matchesAny(n, known));
      if (unbacked.length) {
        rejected.push({ line_id: `list:${field}`, reason: `item states ${unbacked.join(', ')} which no tagged line, quote or calculation in this report backs: "${item.slice(0, 80)}"` });
        return false;
      }
      return true;
    });
  }

  return { report: gated, rejected, kept };
}
