import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyText, isPdfFileName, sanitizeLabel, sniffImageMime } from '../../lib/finance/triggers';

test('trigger grammar', () => {
  assert.deepEqual(classifyText('สวัสดีครับ วันนี้เหนื่อย'), { kind: 'none' });
  assert.deepEqual(classifyText('#fin'), { kind: 'arm' });
  assert.deepEqual(classifyText('/fin'), { kind: 'arm' });
  assert.deepEqual(classifyText('การเงิน'), { kind: 'arm' });
  assert.deepEqual(classifyText('#fin ควรรับเงื่อนไข TTB ไหม'), { kind: 'question', text: 'ควรรับเงื่อนไข TTB ไหม' });
  assert.deepEqual(classifyText('การเงิน: คุณใหม่บอก MRR-1 ทุกวงเงิน'), { kind: 'question', text: 'คุณใหม่บอก MRR-1 ทุกวงเงิน' });
  assert.deepEqual(classifyText('finance what is the DSCR'), { kind: 'question', text: 'what is the DSCR' });
  assert.deepEqual(classifyText('รีเชค ก่อนเซ็นสัญญาพรุ่งนี้'), { kind: 'question', text: 'ก่อนเซ็นสัญญาพรุ่งนี้', mode: 'recheck' });
  assert.deepEqual(classifyText('รีเชค'), { kind: 'question', text: 'รีเชค', mode: 'recheck' });
  assert.deepEqual(classifyText('ตัดสินใจ: ซื้อ CNC มือสอง 2.4M'), { kind: 'question', text: 'ซื้อ CNC มือสอง 2.4M', mode: 'decision' });
  assert.deepEqual(classifyText('#fin สถานะ'), { kind: 'command', command: 'status' });
  assert.deepEqual(classifyText('#fin ล้าง'), { kind: 'command', command: 'clear' });
  assert.deepEqual(classifyText('#fin ลบ'), { kind: 'command', command: 'delete' });
  assert.deepEqual(classifyText('#fin help'), { kind: 'command', command: 'help' });
  assert.deepEqual(classifyText('#fin อ่าน'), { kind: 'command', command: 'run' });
  // a word that merely contains "fin" is not a trigger
  assert.deepEqual(classifyText('finished the CNC job today'), { kind: 'none' });
  assert.deepEqual(classifyText('define the plan'), { kind: 'none' });
});

test('file name and label handling', () => {
  assert.equal(isPdfFileName('TTB_approval.PDF'), true);
  assert.equal(isPdfFileName('budget.xlsx'), false);
  assert.equal(isPdfFileName(undefined), false);
  assert.equal(sanitizeLabel('../../etc/passwd', 'x'), 'passwd');
  assert.equal(sanitizeLabel('สัญญา TTB (final) <v2>.pdf', 'x'), 'สัญญา TTB final v2.pdf');
  assert.equal(sanitizeLabel('', 'document.pdf'), 'document.pdf');
});

test('image sniffing', () => {
  assert.equal(sniffImageMime(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]), ''), 'image/jpeg');
  assert.equal(sniffImageMime(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]), ''), 'image/png');
  assert.equal(sniffImageMime(Buffer.from('RIFF....WEBP'), ''), 'image/webp');
  assert.equal(sniffImageMime(Buffer.from('%PDF-1.4 ....'), 'application/pdf'), null);
  assert.equal(sniffImageMime(Buffer.alloc(12), 'image/jpeg'), 'image/jpeg');
});
