// JSON Schema generation for strict tools and structured outputs.
//
// The Claude API's strict mode (strict tools and output_config.format) accepts only a
// subset of JSON Schema: no numeric or string constraints, additionalProperties:false
// on every object, a short list of string formats. zod 4 emits minimum/maximum for
// every .int(), and the SDK's own output-format helper (1.3.0) moves `enum` into the
// description instead of keeping it, which would leave tags and verdicts unconstrained
// on the wire. So we build the schema here: keep what strict mode supports (including
// enum/const and $defs/$ref), drop the rest, and validate the real constraints with
// zod on our side.

import { z } from 'zod';
import type Anthropic from '@anthropic-ai/sdk';

const SUPPORTED_STRING_FORMATS = new Set(['date-time', 'time', 'date', 'duration', 'email', 'hostname', 'uri', 'ipv4', 'ipv6', 'uuid']);
export const UNSUPPORTED_KEYS = ['minimum', 'maximum', 'exclusiveMinimum', 'exclusiveMaximum', 'multipleOf', 'minLength', 'maxLength', 'pattern', 'default', 'examples', '$schema'];

type J = Record<string, unknown>;

function sanitize(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(sanitize);
  if (!node || typeof node !== 'object') return node;
  const src = node as J;
  const out: J = {};
  for (const [k, v] of Object.entries(src)) {
    switch (k) {
      case 'type':
      case 'enum':
      case 'const':
      case 'description':
      case 'title':
      case 'required':
      case '$ref':
        out[k] = v;
        break;
      case 'anyOf':
      case 'oneOf':
        out.anyOf = (v as unknown[]).map(sanitize);
        break;
      case 'allOf':
        out.allOf = (v as unknown[]).map(sanitize);
        break;
      case 'properties':
        out.properties = Object.fromEntries(Object.entries(v as J).map(([pk, pv]) => [pk, sanitize(pv)]));
        break;
      case 'items':
        out.items = sanitize(v);
        break;
      case '$defs':
      case 'definitions':
        out.$defs = Object.fromEntries(Object.entries(v as J).map(([dk, dv]) => [dk, sanitize(dv)]));
        break;
      case 'format':
        if (typeof v === 'string' && SUPPORTED_STRING_FORMATS.has(v)) out.format = v;
        break;
      case 'minItems':
        if (v === 0 || v === 1) out.minItems = v;
        break;
      default:
        // dropped: numeric/string constraints, additionalProperties (re-added below), $schema, defaults
        break;
    }
  }
  if (out.type === 'object' || out.properties) {
    out.additionalProperties = false;
    if (out.properties && !out.required) out.required = Object.keys(out.properties as J);
  }
  return out;
}

/** Strict-mode JSON Schema for a zod schema (tools and output formats). */
export function toStrictJsonSchema(schema: z.ZodType, opts: { reused?: 'inline' | 'ref' } = {}): J {
  const json = z.toJSONSchema(schema, { target: 'draft-2020-12', io: 'output', reused: opts.reused ?? 'ref', unrepresentable: 'any' }) as J;
  return sanitize(json) as J;
}

export function outputFormat(schema: z.ZodType): Anthropic.Beta.BetaJSONOutputFormat {
  return { type: 'json_schema', schema: toStrictJsonSchema(schema) };
}

/** An enum that tolerates case and whitespace slips from the model while keeping `enum` in the schema. */
export function looseEnum<const T extends readonly [string, ...string[]]>(values: T) {
  return z.preprocess((v) => (typeof v === 'string' ? v.trim().toLowerCase() : v), z.enum(values));
}

/** True when a schema still contains a key strict mode rejects (used by tests and the self-test). */
export function hasUnsupportedKeys(schema: unknown): boolean {
  const s = JSON.stringify(schema);
  return UNSUPPORTED_KEYS.some((k) => s.includes(`"${k}":`));
}
