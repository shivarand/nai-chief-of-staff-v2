import { test } from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { toStrictJsonSchema, outputFormat, looseEnum, hasUnsupportedKeys } from '../../lib/finance/schema';
import { CALCULATOR_TOOLS } from '../../lib/finance/tools';
import { ReportSchema, VerificationSchema, TriageSchema, DocumentFactSheetSchema, LineSchema } from '../../lib/finance/types';

test('tool schemas carry no constraints strict mode rejects', () => {
  for (const t of CALCULATOR_TOOLS) assert.equal(hasUnsupportedKeys(t.input_schema), false, t.name);
  const months = (CALCULATOR_TOOLS.find((t) => t.name === 'annuity_installment')!.input_schema as { properties: { months: unknown } }).properties.months;
  assert.deepEqual(months, { type: 'integer', description: 'Number of monthly installments' } as unknown);
  assert.ok(!JSON.stringify(CALCULATOR_TOOLS).includes('$ref'), 'tool schemas are inlined');
});

test('output formats keep enums and additionalProperties:false everywhere', () => {
  for (const [name, schema] of Object.entries({ ReportSchema, VerificationSchema, TriageSchema, DocumentFactSheetSchema })) {
    const f = outputFormat(schema);
    assert.equal(f.type, 'json_schema');
    assert.equal(hasUnsupportedKeys(f.schema), false, name);
    const s = JSON.stringify(f.schema);
    assert.ok(s.includes('"enum"'), `${name} enum`);
    // every object node is strict
    const walk = (n: unknown): void => {
      if (Array.isArray(n)) return n.forEach(walk);
      if (n && typeof n === 'object') {
        const o = n as Record<string, unknown>;
        if (o.type === 'object') assert.equal(o.additionalProperties, false);
        Object.values(o).forEach(walk);
      }
    };
    walk(f.schema);
  }
  const line = toStrictJsonSchema(LineSchema) as { properties: { tag: { enum?: string[]; $ref?: string } }; $defs?: Record<string, { enum?: string[] }> };
  const tagEnum = line.properties.tag.enum ?? (line.properties.tag.$ref ? line.$defs?.[line.properties.tag.$ref.split('/').pop()!]?.enum : undefined);
  assert.deepEqual(tagEnum, ['bank', 'told', 'calc', 'assume', 'conflict']);
});

test('looseEnum tolerates case and whitespace but still rejects unknown values', () => {
  const e = looseEnum(['pass', 'fix', 'strike']);
  assert.equal(e.parse(' Pass '), 'pass');
  assert.equal(e.parse('STRIKE'), 'strike');
  assert.throws(() => e.parse('maybe'));
  const s = toStrictJsonSchema(z.object({ v: e }).strict()) as { properties: { v: { enum: string[] } } };
  assert.deepEqual(s.properties.v.enum, ['pass', 'fix', 'strike']);
});
