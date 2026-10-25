// Calculator tools exposed to the Analyst and Verifier models.
//
// Each tool wraps one deterministic function from calc.ts. The model never does
// arithmetic itself: it calls a tool, gets a calc_id back, and may then write a line
// tagged คำนวณ that cites that calc_id. provenance.ts later checks that every calc
// line's figure matches an output of the ledger entry it cites.
//
// Every tool takes one extra required field, inputs_provenance: a sentence naming
// where each input came from (bank document + page, who told us, or an assumption).
// It is stored in the ledger and printed under the line, which is what makes a
// คำนวณ figure "computed in code, inputs shown".

import { z } from 'zod';
import type Anthropic from '@anthropic-ai/sdk';
import { runCalculator, CalcError } from './calc';
import { toStrictJsonSchema } from './schema';
import type { CalcLedgerEntry } from './types';

const PROVENANCE = z
  .string()
  .describe('Where each input came from, one clause per input, e.g. "principal=ธนาคารยืนยัน D1 p.2; rate=สมมติฐาน MRR 7.05% (bank website, 20 Oct); months=คุณแจ้ง Nai 21 Oct"');

const schemas = {
  annuity_installment: z
    .object({
      principal: z.number().describe('Loan principal in baht'),
      annual_rate_pct: z.number().describe('Effective annual rate in percent, e.g. 5.55 for MRR 7.05 − 1.5'),
      months: z.number().int().describe('Number of monthly installments'),
      inputs_provenance: PROVENANCE,
    })
    .strict(),
  stepped_rate_schedule: z
    .object({
      principal: z.number(),
      months: z.number().int(),
      steps: z
        .array(
          z
            .object({
              from_month: z.number().int().describe('1-based month this rate starts; first step must be 1'),
              annual_rate_pct: z.number(),
            })
            .strict(),
        )
        .describe('Each rate step in order'),
      inputs_provenance: PROVENANCE,
    })
    .strict(),
  amortization_check: z
    .object({
      principal: z.number(),
      annual_rate_pct: z.number(),
      months: z.number().int(),
      stated_installment: z.number().describe('The installment the bank stated; 0 to compute the annuity installment instead'),
      inputs_provenance: PROVENANCE,
    })
    .strict(),
  debt_service_coverage: z
    .object({
      cash_available_for_debt_service: z.number().describe('Operating cash flow or EBITDA for the period'),
      interest_due: z.number().describe('Interest due in the same period'),
      principal_due: z.number().describe('Principal due in the same period'),
      inputs_provenance: PROVENANCE,
    })
    .strict(),
  labour_to_sales: z
    .object({
      labour_cost: z.number(),
      sales: z.number(),
      inputs_provenance: PROVENANCE,
    })
    .strict(),
  cash_floor_projection: z
    .object({
      opening_cash: z.number(),
      periods: z.array(z.object({ label: z.string(), inflows: z.number(), outflows: z.number() }).strict()).describe('Weeks or months in order; receipts and payments, not invoices'),
      minimum_buffer: z.number().describe('Cash buffer to keep at all times; 0 if none'),
      inputs_provenance: PROVENANCE,
    })
    .strict(),
  payback_months: z
    .object({
      investment: z.number(),
      monthly_net_benefit: z.number().describe('Monthly saving or extra margin after the extra costs the investment brings'),
      inputs_provenance: PROVENANCE,
    })
    .strict(),
  refinance_comparison: z
    .object({
      principal: z.number(),
      months: z.number().int(),
      old_annual_rate_pct: z.number(),
      new_annual_rate_pct: z.number(),
      upfront_costs: z.number().describe('All one-off switching costs: fees, mortgage/transfer fees, insurance, early-settlement penalty'),
      inputs_provenance: PROVENANCE,
    })
    .strict(),
  simple_interest: z
    .object({
      principal: z.number(),
      annual_rate_pct: z.number(),
      days: z.number(),
      day_basis: z.number().int().describe('365 unless the contract says 360'),
      inputs_provenance: PROVENANCE,
    })
    .strict(),
  effective_rate: z
    .object({
      base_name: z.string().describe('MRR, MOR, MLR, Prime, fixed'),
      base_rate_pct: z.number().describe('The base rate value used, in percent'),
      spread_pct: z.number().describe('Spread in percentage points; negative for a discount'),
      inputs_provenance: PROVENANCE,
    })
    .strict(),
  date_gap: z
    .object({
      from_date: z.string().describe('YYYY-MM-DD (a Buddhist-era year such as 2569 is converted to CE)'),
      to_date: z.string().describe('YYYY-MM-DD (a Buddhist-era year such as 2569 is converted to CE)'),
      inputs_provenance: PROVENANCE,
    })
    .strict(),
  sum_items: z
    .object({
      items: z.array(z.object({ label: z.string(), amount: z.number(), include: z.boolean().describe('false to list the item without adding it (e.g. an FX line that does not count toward the total)') }).strict()),
      unit: z.string().describe('e.g. บาท, บาท/เดือน'),
      inputs_provenance: PROVENANCE,
    })
    .strict(),
} as const;

export type CalculatorToolName = keyof typeof schemas;

const DESCRIPTIONS: Record<CalculatorToolName, string> = {
  annuity_installment:
    'Monthly installment on a reducing-balance loan at one fixed effective rate. Call this whenever you need to state or check an installment, total interest or total paid for a facility; never estimate these in your head.',
  stepped_rate_schedule:
    'Installments and interest when the rate changes by period (teaser rate year 1, then MRR − x). Call this for any facility whose rate has more than one step.',
  amortization_check:
    'Compare an installment the bank stated against the computed schedule and report the balance left at the end of the term. Call this whenever the bank or RM quoted an installment figure, before you repeat it.',
  debt_service_coverage:
    'Debt service coverage ratio and headroom for one period. Call this when judging whether cash flow can carry existing plus new debt.',
  labour_to_sales: 'Labour cost as a percentage of sales. Call this for any statement about labour-to-sales.',
  cash_floor_projection:
    'Running cash balance over weeks or months, lowest point, first period below zero or below the buffer. Call this for any claim about the lowest cash point, cash runway or a payroll gap.',
  payback_months: 'Payback period and simple annual return on an investment. Call this for any capex or machine decision.',
  refinance_comparison:
    'Old versus new installment, total interest saved, and breakeven months on the switching costs. Call this for any refinance or rate-change decision.',
  simple_interest: 'Interest for a number of days at a simple annual rate. Call this for bridging periods, overdraft days or interest between drawdown and first payment.',
  effective_rate: 'Base rate plus spread. Call this once per facility so the effective rate used is on the record with its base and date.',
  date_gap: 'Days between two dates and whether they fall in the same calendar month. Call this for drawdown → first payment and for any validity or signing deadline. Thai documents print Buddhist-era years (พ.ศ.); pass them as printed in YYYY-MM-DD and the tool converts.',
  sum_items: 'Total of several amounts: facility limits, fees in year one, monthly debt service across facilities. Call this for every total you state; never add numbers yourself. Items you exclude are listed, not summed.',
};

function toInputSchema(schema: z.ZodType): Anthropic.Beta.BetaTool.InputSchema {
  // Strict tools reject numeric/string constraints; zod enforces them client-side in executeCalculatorTool.
  return toStrictJsonSchema(schema, { reused: 'inline' }) as unknown as Anthropic.Beta.BetaTool.InputSchema;
}

/** Tool definitions in the order they are declared on every request (stable order keeps the prompt cache warm). */
export const CALCULATOR_TOOLS: Anthropic.Beta.BetaTool[] = (Object.keys(schemas) as CalculatorToolName[]).map((name) => ({
  name,
  description: DESCRIPTIONS[name],
  input_schema: toInputSchema(schemas[name]),
  strict: true,
}));

export const CALCULATOR_TOOL_NAMES: readonly string[] = Object.keys(schemas);

/** Output keys that echo inputs or are indices, never results a line may cite as computed. */
const NON_RESULT_KEYS = new Set(['month', 'opening', 'inflows', 'outflows', 'from_month', 'to_month', 'included_count', 'label', 'unit', 'amount', 'annual_rate_pct', 'principal']);
const NON_RESULT_ARRAYS = new Set(['excluded', 'items']);

export function keyOutputs(outputs: unknown): number[] {
  const out: number[] = [];
  const walk = (v: unknown, key: string | null) => {
    if (typeof v === 'number' && Number.isFinite(v)) {
      if (!key || !NON_RESULT_KEYS.has(key)) out.push(v);
    } else if (Array.isArray(v)) {
      if (key && NON_RESULT_ARRAYS.has(key)) return;
      v.forEach((x) => walk(x, key));
    } else if (v && typeof v === 'object') {
      for (const [k, x] of Object.entries(v as Record<string, unknown>)) walk(x, k);
    }
  };
  walk(outputs, null);
  return out;
}

export interface CalcLedger {
  entries: CalcLedgerEntry[];
  next: number;
}

export function newLedger(): CalcLedger {
  return { entries: [], next: 1 };
}

export interface ToolExecution {
  content: string;
  is_error: boolean;
  entry: CalcLedgerEntry | null;
}

/** Validate, run and record one calculator call. Never throws: errors go back to the model as tool errors. */
export function executeCalculatorTool(name: string, rawInput: unknown, ledger: CalcLedger, calledBy: CalcLedgerEntry['called_by']): ToolExecution {
  if (!(name in schemas)) {
    return { content: JSON.stringify({ error: `unknown tool ${name}` }), is_error: true, entry: null };
  }
  const parsed = schemas[name as CalculatorToolName].safeParse(rawInput);
  if (!parsed.success) {
    return { content: JSON.stringify({ error: 'invalid input', issues: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) }), is_error: true, entry: null };
  }
  const { inputs_provenance, ...calcInput } = parsed.data as Record<string, unknown> & { inputs_provenance: string };
  try {
    const result = runCalculator(name, calcInput);
    const calc_id = `${calledBy === 'verifier' ? 'v' : 'c'}${ledger.next++}`;
    const entry: CalcLedgerEntry = {
      calc_id,
      tool: result.tool,
      inputs: { ...(result.inputs as Record<string, unknown>), inputs_provenance },
      outputs: result.outputs,
      formula: result.formula,
      notes: result.notes,
      called_by: calledBy,
      key_outputs: keyOutputs(result.outputs),
    };
    ledger.entries.push(entry);
    return {
      content: JSON.stringify({ calc_id, outputs: result.outputs, formula: result.formula, notes: result.notes, inputs: entry.inputs }),
      is_error: false,
      entry,
    };
  } catch (err) {
    const message = err instanceof CalcError ? err.message : 'calculation failed';
    return { content: JSON.stringify({ error: message }), is_error: true, entry: null };
  }
}

/** Compact ledger text for prompts (verifier, renderer). */
export function describeLedger(ledger: CalcLedger): string {
  if (ledger.entries.length === 0) return '(no calculations were run)';
  return ledger.entries
    .map((e) => `${e.calc_id} ${e.tool} [${e.called_by}]\n  inputs: ${JSON.stringify(e.inputs)}\n  outputs: ${JSON.stringify(e.outputs)}\n  formula: ${e.formula}`)
    .join('\n');
}
