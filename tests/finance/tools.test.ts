import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CALCULATOR_TOOLS, executeCalculatorTool, newLedger, describeLedger } from '../../lib/finance/tools';

test('every tool has a strict schema with all properties required and no $schema key', () => {
  assert.equal(CALCULATOR_TOOLS.length, 12);
  for (const t of CALCULATOR_TOOLS) {
    assert.equal(t.strict, true, t.name);
    const s = t.input_schema as { type: string; properties: Record<string, unknown>; required?: string[]; additionalProperties?: boolean; $schema?: string };
    assert.equal(s.type, 'object');
    assert.equal(s.additionalProperties, false, `${t.name} additionalProperties`);
    assert.equal(s.$schema, undefined);
    assert.deepEqual([...(s.required ?? [])].sort(), Object.keys(s.properties).sort(), `${t.name} required`);
    assert.ok(Object.keys(s.properties).includes('inputs_provenance'), `${t.name} provenance`);
    assert.ok(!/"(minimum|maximum|multipleOf|minLength|maxLength|pattern)":/.test(JSON.stringify(s)), `${t.name} has constraints strict mode rejects`);
    assert.ok((t.description ?? '').length > 40);
  }
});

test('nested objects are strict too', () => {
  const stepped = CALCULATOR_TOOLS.find((t) => t.name === 'stepped_rate_schedule')!;
  const s = stepped.input_schema as { properties: { steps: { items: { additionalProperties?: boolean; required?: string[] } } } };
  assert.equal(s.properties.steps.items.additionalProperties, false);
  assert.deepEqual(s.properties.steps.items.required, ['from_month', 'annual_rate_pct']);
});

test('execute records a ledger entry with a calc_id and provenance', () => {
  const ledger = newLedger();
  const r = executeCalculatorTool('annuity_installment', { principal: 1_000_000, annual_rate_pct: 6, months: 120, inputs_provenance: 'principal=ธนาคารยืนยัน D1 p.2' }, ledger, 'analyst');
  assert.equal(r.is_error, false);
  assert.equal(ledger.entries.length, 1);
  assert.equal(ledger.entries[0].calc_id, 'c1');
  const body = JSON.parse(r.content);
  assert.equal(body.calc_id, 'c1');
  assert.equal(body.outputs.installment, 11102.05);
  assert.equal(body.inputs.inputs_provenance, 'principal=ธนาคารยืนยัน D1 p.2');
  const v = executeCalculatorTool('effective_rate', { base_name: 'MRR', base_rate_pct: 7.05, spread_pct: -1.5, inputs_provenance: 'x' }, ledger, 'verifier');
  assert.equal(JSON.parse(v.content).calc_id, 'v2');
  assert.ok(describeLedger(ledger).includes('c1 annuity_installment'));
});

test('bad input and unknown tools come back as tool errors, not exceptions', () => {
  const ledger = newLedger();
  const bad = executeCalculatorTool('annuity_installment', { principal: 'a lot', annual_rate_pct: 6, months: 120, inputs_provenance: 'x' }, ledger, 'analyst');
  assert.equal(bad.is_error, true);
  assert.ok(JSON.parse(bad.content).issues.length > 0);
  const neg = executeCalculatorTool('annuity_installment', { principal: -5, annual_rate_pct: 6, months: 120, inputs_provenance: 'x' }, ledger, 'analyst');
  assert.equal(neg.is_error, true);
  assert.match(JSON.parse(neg.content).error, /principal/);
  const unknown = executeCalculatorTool('nope', {}, ledger, 'analyst');
  assert.equal(unknown.is_error, true);
  assert.equal(ledger.entries.length, 0);
});
