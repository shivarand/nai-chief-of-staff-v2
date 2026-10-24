// Mechanical provenance gate.
//
// The model can forget a rule; code cannot. Before anything is verified or rendered,
// every line in a report is checked here:
//   bank    → must cite a document id and page that exist in this run, with a quote.
//   told    → must name who and a date.
//   calc    → calc_id must be in this run's calculator ledger, and the line's figure
//             must match one of that calculation's outputs (within rounding).
//   assume  → must say why.
//   conflict→ must list at least two versions and the question for the bank.
// Lines that fail are removed from the report and listed with the reason so the
// Analyst can be given one revision round, and so the count is recorded in the audit.

import type { CalcLedgerEntry, DocumentFactSheet, Line, Report } from './types';
import { containsIdentifier } from './redact';

export interface GateRejection {
  line_id: string;
  reason: string;
}

export interface GateResult {
  report: Report;
  rejected: GateRejection[];
  kept: number;
}

interface GateContext {
  factSheets: DocumentFactSheet[];
  ledger: CalcLedgerEntry[];
}

function numbersIn(value: unknown, out: number[] = []): number[] {
  if (typeof value === 'number' && Number.isFinite(value)) out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => numbersIn(v, out));
  else if (value && typeof value === 'object') Object.values(value as Record<string, unknown>).forEach((v) => numbersIn(v, out));
  return out;
}

function closeEnough(a: number, b: number): boolean {
  const tol = Math.max(0.011, Math.abs(b) * 0.0005); // 0.05 % or one satang, whichever is larger
  return Math.abs(a - b) <= tol;
}

export function checkLine(line: Line, ctx: GateContext): string | null {
  if (!line.text_th || !line.text_th.trim()) return 'empty text';
  if (containsIdentifier(line.text_th)) return 'text contains an account, ID, card or phone number';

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
      if (line.figure) {
        const outs = numbersIn(entry.outputs);
        if (!outs.some((o) => closeEnough(line.figure!.value, o))) return `figure ${line.figure.value} does not match any output of ${ev.calc_id} (${entry.tool})`;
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
      const rm = row.rm_said_line ? (checkLine(row.rm_said_line, ctx) ? null : row.rm_said_line) : null;
      const paper = row.paper_says_line ? (checkLine(row.paper_says_line, ctx) ? null : row.paper_says_line) : null;
      if (row.rm_said_line && !rm) rejected.push({ line_id: row.rm_said_line.id, reason: checkLine(row.rm_said_line, ctx) ?? 'rejected' });
      if (row.paper_says_line && !paper) rejected.push({ line_id: row.paper_says_line.id, reason: checkLine(row.paper_says_line, ctx) ?? 'rejected' });
      if (rm) kept += 1;
      if (paper) kept += 1;
      return { ...row, rm_said_line: rm, paper_says_line: paper };
    }),
  };

  return { report: gated, rejected, kept };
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
