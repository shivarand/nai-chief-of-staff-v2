// Pure helpers for LINE intake: trigger grammar, file-name checks, image sniffing.
// No I/O and no environment access, so they can be unit-tested in isolation.

import type { InputDocument, Mode } from './types';

export type TextIntent =
  | { kind: 'none' }
  | { kind: 'command'; command: 'status' | 'clear' | 'delete' | 'help' | 'run' }
  | { kind: 'arm' }
  | { kind: 'question'; text: string; mode?: Mode };

const PREFIX = /^\s*(?:#\s*fin\b|\/fin\b|fin:|การเงิน\s*[:：]?|finance\s*[:：]?)\s*/i;
const RECHECK = /^\s*(?:รีเชค|รีเช็ค|re-?check)(?=\s|[:：]|$)\s*[:：]?\s*/i;
const DECISION = /^\s*(?:ตัดสินใจ|decision)\s*[:：]\s*/i;
const LABEL_STRIP = new RegExp('[^\\p{L}\\p{M}\\p{N}._ -]', 'gu');

export function classifyText(raw: string): TextIntent {
  const text = (raw ?? '').trim();
  if (!text) return { kind: 'none' };
  if (RECHECK.test(text)) return { kind: 'question', text: text.replace(RECHECK, '').trim() || 'รีเชค', mode: 'recheck' };
  if (DECISION.test(text)) return { kind: 'question', text: text.replace(DECISION, '').trim(), mode: 'decision' };
  if (!PREFIX.test(text)) return { kind: 'none' };
  const rest = text.replace(PREFIX, '').trim();
  if (!rest) return { kind: 'arm' };
  const cmd = rest.toLowerCase();
  if (/^(status|สถานะ)$/.test(cmd)) return { kind: 'command', command: 'status' };
  if (/^(clear|cancel|ล้าง|ยกเลิก)$/.test(cmd)) return { kind: 'command', command: 'clear' };
  if (/^(delete|purge|ลบ|ลบทั้งหมด)$/.test(cmd)) return { kind: 'command', command: 'delete' };
  if (/^(help|\?|ช่วย|วิธีใช้)$/.test(cmd)) return { kind: 'command', command: 'help' };
  if (/^(run|go|start|อ่าน|เริ่ม|วิเคราะห์)$/.test(cmd)) return { kind: 'command', command: 'run' };
  return { kind: 'question', text: rest };
}

export function isPdfFileName(name: string | undefined): boolean {
  return /\.pdf$/i.test((name ?? '').trim());
}

export function sanitizeLabel(name: string | undefined, fallback: string): string {
  const base = (name ?? '').split(/[\\/]/).pop() ?? '';
  const cleaned = base.replace(LABEL_STRIP, '').slice(0, 60).trim();
  return cleaned || fallback;
}

export function sniffImageMime(buffer: Buffer, contentType: string): InputDocument['mime'] | null {
  const head = buffer.subarray(0, 12);
  if (head[0] === 0xff && head[1] === 0xd8) return 'image/jpeg';
  if (head.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (head.subarray(0, 4).toString('latin1') === 'RIFF' && head.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  if (head.subarray(0, 3).toString('latin1') === 'GIF') return 'image/gif';
  const ct = contentType.toLowerCase();
  if (ct.includes('jpeg') || ct.includes('jpg')) return 'image/jpeg';
  if (ct.includes('png')) return 'image/png';
  return null;
}

export function isPdfBytes(buffer: Buffer): boolean {
  return buffer.subarray(0, 5).toString('latin1') === '%PDF-';
}
