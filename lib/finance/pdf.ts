// PDF inspection in code, before any model sees the file.
//
// Gives the pipeline three things the model cannot be trusted to report about itself:
//   - the true page count (used by the provenance gate to validate page references),
//   - whether the PDF is encrypted (we refuse those; the model would just see nothing),
//   - the text layer per page, when there is one (scanned bank letters have none), used for
//     a cheap digits-on-page check of quoted evidence.
// unpdf is a serverless-friendly build of pdf.js. Any failure degrades to "unknown"
// rather than blocking the run.

import { extractText, getDocumentProxy } from 'unpdf';

export interface PdfInspection {
  pages: number;
  encrypted: boolean;
  /** Text per page (1-based page = index + 1); empty string when the page has no text layer. */
  pageTexts: string[];
  /** Pages with a usable text layer (more than a few characters). */
  pagesWithText: number;
}

export function looksEncrypted(buffer: Buffer): boolean {
  // Cheap pre-check: the trailer of an encrypted PDF names an /Encrypt dictionary.
  const tail = buffer.subarray(Math.max(0, buffer.length - 4096)).toString('latin1');
  if (tail.includes('/Encrypt')) return true;
  return buffer.toString('latin1').includes('/Encrypt ');
}

export async function inspectPdf(buffer: Buffer): Promise<PdfInspection | null> {
  try {
    const pdf = await getDocumentProxy(new Uint8Array(buffer));
    const { totalPages, text } = await extractText(pdf, { mergePages: false });
    const pageTexts = (text as string[]).map((t) => (t ?? '').replace(/​/g, ''));
    return {
      pages: totalPages,
      encrypted: false,
      pageTexts,
      pagesWithText: pageTexts.filter((t) => t.trim().length > 20).length,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : '';
    if (msg.includes('password') || msg.includes('encrypt')) {
      return { pages: 0, encrypted: true, pageTexts: [], pagesWithText: 0 };
    }
    if (looksEncrypted(buffer)) return { pages: 0, encrypted: true, pageTexts: [], pagesWithText: 0 };
    return null;
  }
}

const DIGIT_GROUP = /\d[\d,.\-/ ]*\d|\d/g;

function digitGroups(s: string): string[] {
  const out: string[] = [];
  for (const m of s.match(DIGIT_GROUP) ?? []) {
    const digits = m.replace(/\D/g, '');
    if (digits.length >= 3) out.push(digits);
  }
  return out;
}

/**
 * Soft evidence check: do the digit groups of a quoted passage appear on the page's text
 * layer? Returns null when the page has no usable text or the quote has no digits, so a
 * scanned page never fails the check by default.
 */
export function quoteDigitsOnPage(quote: string, pageText: string | undefined): boolean | null {
  if (!pageText || pageText.trim().length < 20) return null;
  const groups = digitGroups(quote);
  if (!groups.length) return null;
  const haystack = pageText.replace(/\D/g, '');
  return groups.every((g) => haystack.includes(g));
}
