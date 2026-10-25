// Deterministic finance calculators.
//
// House rule: a figure may only be tagged คำนวณ when it was produced by code with its
// inputs shown. Every function here returns the inputs it used, the outputs, and the
// formula in words, so the orchestrator can keep a ledger and the verifier can check
// that every คำนวณ figure in a brief traces back to one of these results.
//
// Pure functions, no I/O, no model calls. Keep them boring and testable.

export class CalcError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'CalcError';
  }
}

export interface CalcResult<I = unknown, O = unknown> {
  tool: string;
  inputs: I;
  outputs: O;
  formula: string;
  notes: string[];
}

const round2 = (x: number) => Math.round(x * 100) / 100;
const round4 = (x: number) => Math.round(x * 10000) / 10000;

function requireFinite(name: string, value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new CalcError(`${name} must be a finite number`);
  }
  return value;
}
function requirePositive(name: string, value: unknown): number {
  const v = requireFinite(name, value);
  if (v <= 0) throw new CalcError(`${name} must be > 0`);
  return v;
}
function requireNonNegative(name: string, value: unknown): number {
  const v = requireFinite(name, value);
  if (v < 0) throw new CalcError(`${name} must be >= 0`);
  return v;
}
function requirePositiveInt(name: string, value: unknown): number {
  const v = requirePositive(name, value);
  if (!Number.isInteger(v)) throw new CalcError(`${name} must be a whole number`);
  return v;
}

/** Monthly payment on a reducing-balance loan (ลดต้นลดดอก), annuity formula. */
export function annuityPayment(principal: number, annualRatePct: number, months: number): number {
  const r = annualRatePct / 100 / 12;
  if (r === 0) return principal / months;
  return (principal * r) / (1 - Math.pow(1 + r, -months));
}

// ---------------------------------------------------------------------------
// 1. Installment on one facility
// ---------------------------------------------------------------------------
export interface AnnuityInstallmentInput {
  principal: number;
  annual_rate_pct: number;
  months: number;
}
export function annuityInstallment(input: AnnuityInstallmentInput): CalcResult<AnnuityInstallmentInput, {
  installment: number;
  total_paid: number;
  total_interest: number;
  monthly_rate_pct: number;
}> {
  const principal = requirePositive('principal', input.principal);
  const rate = requireNonNegative('annual_rate_pct', input.annual_rate_pct);
  const months = requirePositiveInt('months', input.months);
  const pmt = annuityPayment(principal, rate, months);
  const total = pmt * months;
  return {
    tool: 'annuity_installment',
    inputs: { principal, annual_rate_pct: rate, months },
    outputs: {
      installment: round2(pmt),
      total_paid: round2(total),
      total_interest: round2(total - principal),
      monthly_rate_pct: round4(rate / 12),
    },
    formula: 'PMT = P × r / (1 − (1 + r)^−n), r = annual rate ÷ 12, n = months',
    notes: [
      'Reducing-balance approximation. The bank system accrues daily and may differ by a few baht per month; ask for the bank schedule before relying on the exact figure.',
    ],
  };
}

// ---------------------------------------------------------------------------
// 2. Stepped (teaser) rate schedule, e.g. year 1 at X%, then MRR − Y%
// ---------------------------------------------------------------------------
export interface SteppedRateInput {
  principal: number;
  months: number;
  /** Each step starts at from_month (1-based) and runs until the next step. First step must start at month 1. */
  steps: Array<{ from_month: number; annual_rate_pct: number }>;
}
export function steppedRateSchedule(input: SteppedRateInput): CalcResult<SteppedRateInput, {
  phases: Array<{ from_month: number; to_month: number; annual_rate_pct: number; installment: number; interest_in_phase: number }>;
  total_paid: number;
  total_interest: number;
  blended_installment: number;
}> {
  const principal = requirePositive('principal', input.principal);
  const months = requirePositiveInt('months', input.months);
  if (!Array.isArray(input.steps) || input.steps.length === 0) throw new CalcError('steps must have at least one entry');
  const steps = input.steps.map((s, i) => ({
    from_month: requirePositiveInt(`steps[${i}].from_month`, s.from_month),
    annual_rate_pct: requireNonNegative(`steps[${i}].annual_rate_pct`, s.annual_rate_pct),
  }));
  if (steps[0].from_month !== 1) throw new CalcError('first step must start at month 1');
  for (let i = 1; i < steps.length; i++) {
    if (steps[i].from_month <= steps[i - 1].from_month) throw new CalcError('steps must be in ascending month order');
    if (steps[i].from_month > months) throw new CalcError(`steps[${i}].from_month is after the last month`);
  }

  let balance = principal;
  let totalPaid = 0;
  let totalInterest = 0;
  const phases: Array<{ from_month: number; to_month: number; annual_rate_pct: number; installment: number; interest_in_phase: number }> = [];

  for (let i = 0; i < steps.length; i++) {
    const from = steps[i].from_month;
    const to = i + 1 < steps.length ? steps[i + 1].from_month - 1 : months;
    const remainingMonths = months - from + 1;
    const rate = steps[i].annual_rate_pct;
    const pmt = annuityPayment(balance, rate, remainingMonths);
    const r = rate / 100 / 12;
    let interestInPhase = 0;
    for (let m = from; m <= to; m++) {
      const interest = balance * r;
      const principalPart = pmt - interest;
      balance = Math.max(0, balance - principalPart);
      interestInPhase += interest;
    }
    totalPaid += pmt * (to - from + 1);
    totalInterest += interestInPhase;
    phases.push({ from_month: from, to_month: to, annual_rate_pct: rate, installment: round2(pmt), interest_in_phase: round2(interestInPhase) });
  }

  return {
    tool: 'stepped_rate_schedule',
    inputs: { principal, months, steps },
    outputs: {
      phases,
      total_paid: round2(totalPaid),
      total_interest: round2(totalInterest),
      blended_installment: round2(totalPaid / months),
    },
    formula: 'At each rate step, re-amortise the remaining balance over the remaining months with the annuity formula; interest = balance × rate ÷ 12 each month.',
    notes: [
      'Assumes the bank re-prices to keep the original end date. Some banks keep the installment and extend the term instead; ask which.',
      'Floating steps (MRR − x) move when MRR moves; the figures hold only for the base rate used as input.',
    ],
  };
}

// ---------------------------------------------------------------------------
// 3. Amortisation check against a bank-stated installment
// ---------------------------------------------------------------------------
export interface AmortizationInput {
  principal: number;
  annual_rate_pct: number;
  months: number;
  /** Installment the bank stated. Use 0 to compute the annuity installment instead. */
  stated_installment: number;
}
export function amortizationCheck(input: AmortizationInput): CalcResult<AmortizationInput, {
  installment_used: number;
  computed_annuity_installment: number;
  difference_per_month: number;
  balance_after_term: number;
  months_to_clear_at_stated: number | null;
  total_interest: number;
  first_rows: Array<{ month: number; opening: number; interest: number; principal: number; closing: number }>;
  last_rows: Array<{ month: number; opening: number; interest: number; principal: number; closing: number }>;
}> {
  const principal = requirePositive('principal', input.principal);
  const rate = requireNonNegative('annual_rate_pct', input.annual_rate_pct);
  const months = requirePositiveInt('months', input.months);
  const stated = requireNonNegative('stated_installment', input.stated_installment);
  const annuity = annuityPayment(principal, rate, months);
  const pmt = stated > 0 ? stated : annuity;
  const r = rate / 100 / 12;

  const rows: Array<{ month: number; opening: number; interest: number; principal: number; closing: number }> = [];
  let balance = principal;
  let totalInterest = 0;
  for (let m = 1; m <= months && balance > 0.005; m++) {
    const interest = balance * r;
    const principalPart = Math.min(balance, pmt - interest);
    const closing = balance - principalPart;
    rows.push({ month: m, opening: round2(balance), interest: round2(interest), principal: round2(principalPart), closing: round2(Math.max(0, closing)) });
    totalInterest += interest;
    balance = closing;
  }
  const balanceAfterTerm = Math.max(0, balance);

  // Months to clear at the stated installment (null if the installment does not even cover interest).
  let monthsToClear: number | null = null;
  if (pmt > principal * r) {
    if (r === 0) monthsToClear = Math.ceil(principal / pmt);
    else monthsToClear = Math.ceil(-Math.log(1 - (principal * r) / pmt) / Math.log(1 + r));
  }

  const notes: string[] = ['Reducing-balance schedule; bank day-count conventions can shift each row by a few baht.'];
  if (stated > 0 && Math.abs(stated - annuity) > 1) {
    notes.push(`Stated installment differs from the annuity figure by ${round2(stated - annuity)} per month; ask the bank for its own schedule and which rate base it used.`);
  }
  if (balanceAfterTerm > 1) {
    notes.push(`At the stated installment the loan is NOT cleared at month ${months}; a balance of ${round2(balanceAfterTerm)} remains (balloon or longer term).`);
  }
  if (monthsToClear === null) notes.push('The installment does not cover monthly interest: the balance grows. Stop and re-confirm the figures.');

  return {
    tool: 'amortization_check',
    inputs: { principal, annual_rate_pct: rate, months, stated_installment: stated },
    outputs: {
      installment_used: round2(pmt),
      computed_annuity_installment: round2(annuity),
      difference_per_month: round2(pmt - annuity),
      balance_after_term: round2(balanceAfterTerm),
      months_to_clear_at_stated: monthsToClear,
      total_interest: round2(totalInterest),
      first_rows: rows.slice(0, 3),
      last_rows: rows.slice(-3),
    },
    formula: 'Each month: interest = opening × rate ÷ 12; principal = installment − interest; closing = opening − principal.',
    notes,
  };
}

// ---------------------------------------------------------------------------
// 4. Debt service coverage
// ---------------------------------------------------------------------------
export interface DscrInput {
  /** Operating cash flow or EBITDA for the period (same period as the debt service below). */
  cash_available_for_debt_service: number;
  interest_due: number;
  principal_due: number;
}
export function debtServiceCoverage(input: DscrInput): CalcResult<DscrInput, {
  debt_service: number;
  dscr: number;
  headroom: number;
  shortfall: number;
}> {
  const cash = requireFinite('cash_available_for_debt_service', input.cash_available_for_debt_service);
  const interest = requireNonNegative('interest_due', input.interest_due);
  const principal = requireNonNegative('principal_due', input.principal_due);
  const service = interest + principal;
  if (service <= 0) throw new CalcError('interest_due + principal_due must be > 0');
  const dscr = cash / service;
  return {
    tool: 'debt_service_coverage',
    inputs: { cash_available_for_debt_service: cash, interest_due: interest, principal_due: principal },
    outputs: {
      debt_service: round2(service),
      dscr: round4(dscr),
      headroom: round2(cash - service),
      shortfall: round2(Math.max(0, service - cash)),
    },
    formula: 'DSCR = cash available for debt service ÷ (interest + principal) for the same period',
    notes: [
      'Thai banks commonly look for DSCR ≥ 1.2; the covenant in the contract decides, read it.',
      'Use the same period for both sides (month with month, year with year).',
    ],
  };
}

// ---------------------------------------------------------------------------
// 5. Labour-to-sales
// ---------------------------------------------------------------------------
export interface LabourToSalesInput {
  labour_cost: number;
  sales: number;
}
export function labourToSales(input: LabourToSalesInput): CalcResult<LabourToSalesInput, { labour_to_sales_pct: number; sales_per_labour_baht: number }> {
  const labour = requireNonNegative('labour_cost', input.labour_cost);
  const sales = requirePositive('sales', input.sales);
  return {
    tool: 'labour_to_sales',
    inputs: { labour_cost: labour, sales },
    outputs: { labour_to_sales_pct: round2((labour / sales) * 100), sales_per_labour_baht: round2(sales / Math.max(labour, 1e-9)) },
    formula: 'labour-to-sales % = labour cost ÷ sales × 100',
    notes: ['Compare like periods and include all labour (wages, OT, social security, subcontract labour).'],
  };
}

// ---------------------------------------------------------------------------
// 6. Cash floor projection (13-week or monthly)
// ---------------------------------------------------------------------------
export interface CashFloorInput {
  opening_cash: number;
  periods: Array<{ label: string; inflows: number; outflows: number }>;
  /** Minimum cash you want to keep at all times (0 if none). */
  minimum_buffer: number;
}
export function cashFloorProjection(input: CashFloorInput): CalcResult<CashFloorInput, {
  rows: Array<{ label: string; opening: number; inflows: number; outflows: number; closing: number }>;
  lowest_closing: number;
  lowest_period: string;
  first_period_below_zero: string | null;
  first_period_below_buffer: string | null;
  ending_cash: number;
  total_inflows: number;
  total_outflows: number;
}> {
  const opening = requireFinite('opening_cash', input.opening_cash);
  const buffer = requireNonNegative('minimum_buffer', input.minimum_buffer);
  if (!Array.isArray(input.periods) || input.periods.length === 0) throw new CalcError('periods must have at least one entry');
  const periods = input.periods.map((p, i) => ({
    label: String(p.label ?? `P${i + 1}`),
    inflows: requireNonNegative(`periods[${i}].inflows`, p.inflows),
    outflows: requireNonNegative(`periods[${i}].outflows`, p.outflows),
  }));

  const rows: Array<{ label: string; opening: number; inflows: number; outflows: number; closing: number }> = [];
  let bal = opening;
  let lowest = Infinity;
  let lowestLabel = '';
  let firstNeg: string | null = null;
  let firstBelowBuffer: string | null = null;
  let totalIn = 0;
  let totalOut = 0;
  for (const p of periods) {
    const closing = bal + p.inflows - p.outflows;
    rows.push({ label: p.label, opening: round2(bal), inflows: round2(p.inflows), outflows: round2(p.outflows), closing: round2(closing) });
    if (closing < lowest) {
      lowest = closing;
      lowestLabel = p.label;
    }
    if (firstNeg === null && closing < 0) firstNeg = p.label;
    if (firstBelowBuffer === null && closing < buffer) firstBelowBuffer = p.label;
    totalIn += p.inflows;
    totalOut += p.outflows;
    bal = closing;
  }
  return {
    tool: 'cash_floor_projection',
    inputs: { opening_cash: opening, periods, minimum_buffer: buffer },
    outputs: {
      rows,
      lowest_closing: round2(lowest),
      lowest_period: lowestLabel,
      first_period_below_zero: firstNeg,
      first_period_below_buffer: firstBelowBuffer,
      ending_cash: round2(bal),
      total_inflows: round2(totalIn),
      total_outflows: round2(totalOut),
    },
    formula: 'closing = opening + inflows − outflows, carried period to period; the cash floor is the lowest closing balance.',
    notes: ['Inflows are receipts, not invoices. Put debt service, payroll and VAT in the period they are actually paid.'],
  };
}

// ---------------------------------------------------------------------------
// 7. Payback on an investment
// ---------------------------------------------------------------------------
export interface PaybackInput {
  investment: number;
  monthly_net_benefit: number;
}
export function paybackMonths(input: PaybackInput): CalcResult<PaybackInput, { payback_months: number; payback_years: number; simple_annual_return_pct: number }> {
  const inv = requirePositive('investment', input.investment);
  const benefit = requirePositive('monthly_net_benefit', input.monthly_net_benefit);
  const months = inv / benefit;
  return {
    tool: 'payback_months',
    inputs: { investment: inv, monthly_net_benefit: benefit },
    outputs: { payback_months: round2(months), payback_years: round2(months / 12), simple_annual_return_pct: round2(((benefit * 12) / inv) * 100) },
    formula: 'payback months = investment ÷ monthly net benefit; simple annual return = monthly benefit × 12 ÷ investment',
    notes: ['Net benefit must be after the extra labour, power, maintenance and financing cost the investment brings.'],
  };
}

// ---------------------------------------------------------------------------
// 8. Refinance comparison
// ---------------------------------------------------------------------------
export interface RefinanceInput {
  principal: number;
  months: number;
  old_annual_rate_pct: number;
  new_annual_rate_pct: number;
  /** All one-off costs of switching: front-end fee, mortgage/transfer fee, insurance, early-settlement penalty. */
  upfront_costs: number;
}
export function refinanceComparison(input: RefinanceInput): CalcResult<RefinanceInput, {
  old_installment: number;
  new_installment: number;
  monthly_saving: number;
  old_total_interest: number;
  new_total_interest: number;
  interest_saved: number;
  net_saving_after_costs: number;
  breakeven_months: number | null;
}> {
  const principal = requirePositive('principal', input.principal);
  const months = requirePositiveInt('months', input.months);
  const oldRate = requireNonNegative('old_annual_rate_pct', input.old_annual_rate_pct);
  const newRate = requireNonNegative('new_annual_rate_pct', input.new_annual_rate_pct);
  const costs = requireNonNegative('upfront_costs', input.upfront_costs);
  const oldPmt = annuityPayment(principal, oldRate, months);
  const newPmt = annuityPayment(principal, newRate, months);
  const oldInterest = oldPmt * months - principal;
  const newInterest = newPmt * months - principal;
  const monthlySaving = oldPmt - newPmt;
  const breakeven = monthlySaving > 0 ? costs / monthlySaving : null;
  return {
    tool: 'refinance_comparison',
    inputs: { principal, months, old_annual_rate_pct: oldRate, new_annual_rate_pct: newRate, upfront_costs: costs },
    outputs: {
      old_installment: round2(oldPmt),
      new_installment: round2(newPmt),
      monthly_saving: round2(monthlySaving),
      old_total_interest: round2(oldInterest),
      new_total_interest: round2(newInterest),
      interest_saved: round2(oldInterest - newInterest),
      net_saving_after_costs: round2(oldInterest - newInterest - costs),
      breakeven_months: breakeven === null ? null : round2(breakeven),
    },
    formula: 'Annuity installment at each rate over the same term; saving = old − new; breakeven months = upfront costs ÷ monthly saving',
    notes: ['Same principal and term on both sides. If the new loan extends the term, lower installments are not the same as lower cost; compare total interest.'],
  };
}

// ---------------------------------------------------------------------------
// 9. Simple interest for a period (bridging, overdraft days, late drawdown)
// ---------------------------------------------------------------------------
export interface SimpleInterestInput {
  principal: number;
  annual_rate_pct: number;
  days: number;
  /** 365 for most Thai bank products; use 360 only if the contract says so. */
  day_basis: number;
}
export function simpleInterest(input: SimpleInterestInput): CalcResult<SimpleInterestInput, { interest: number; per_day: number }> {
  const principal = requirePositive('principal', input.principal);
  const rate = requireNonNegative('annual_rate_pct', input.annual_rate_pct);
  const days = requireNonNegative('days', input.days);
  const basis = requirePositiveInt('day_basis', input.day_basis);
  const perDay = (principal * rate) / 100 / basis;
  return {
    tool: 'simple_interest',
    inputs: { principal, annual_rate_pct: rate, days, day_basis: basis },
    outputs: { interest: round2(perDay * days), per_day: round2(perDay) },
    formula: 'interest = principal × rate ÷ day basis × days',
    notes: [],
  };
}

// ---------------------------------------------------------------------------
// 10. Effective rate from a base (MRR / MOR / MLR / Prime ± spread)
// ---------------------------------------------------------------------------
export interface EffectiveRateInput {
  base_name: string;
  base_rate_pct: number;
  /** Spread in percentage points; negative for a discount (e.g. −1.5 for MRR − 1.5%). */
  spread_pct: number;
}
export function effectiveRate(input: EffectiveRateInput): CalcResult<EffectiveRateInput, { effective_annual_rate_pct: number }> {
  const base = requireNonNegative('base_rate_pct', input.base_rate_pct);
  const spread = requireFinite('spread_pct', input.spread_pct);
  const name = String(input.base_name || 'base');
  return {
    tool: 'effective_rate',
    inputs: { base_name: name, base_rate_pct: base, spread_pct: spread },
    outputs: { effective_annual_rate_pct: round4(base + spread) },
    formula: `effective = ${name} + spread`,
    notes: ['Rate base is per facility; never assume one base for the whole package. Quote the base rate with its date.'],
  };
}

// ---------------------------------------------------------------------------
// 11. Date gap (drawdown → first payment, validity deadlines)
// ---------------------------------------------------------------------------
export interface DateGapInput {
  /** ISO date YYYY-MM-DD */
  from_date: string;
  /** ISO date YYYY-MM-DD */
  to_date: string;
}
/** Parses YYYY-MM-DD. A Buddhist-era year (พ.ศ., 2400 or later) is converted to CE by subtracting 543. */
function parseIsoDate(name: string, s: unknown): { date: Date; iso: string; convertedFromBE: boolean } {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new CalcError(`${name} must be YYYY-MM-DD`);
  let [y, m, d] = s.split('-').map(Number);
  let convertedFromBE = false;
  if (y >= 2400) {
    y -= 543;
    convertedFromBE = true;
  }
  const iso = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) throw new CalcError(`${name} is not a valid date`);
  return { date, iso, convertedFromBE };
}
export function dateGap(input: DateGapInput): CalcResult<DateGapInput, { days: number; weeks: number; same_calendar_month: boolean; to_weekday: string; from_date_ce: string; to_date_ce: string; converted_from_buddhist_era: boolean }> {
  const fromP = parseIsoDate('from_date', input.from_date);
  const toP = parseIsoDate('to_date', input.to_date);
  const from = fromP.date;
  const to = toP.date;
  const days = Math.round((to.getTime() - from.getTime()) / 86400000);
  const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const sameMonth = from.getUTCFullYear() === to.getUTCFullYear() && from.getUTCMonth() === to.getUTCMonth();
  const notes: string[] = [];
  if (sameMonth) notes.push('Both dates fall in the same calendar month: a first installment due at month-end after a drawdown in that month is a classic trap. Confirm the first payment date in writing.');
  if (days < 0) notes.push('to_date is before from_date.');
  if (fromP.convertedFromBE || toP.convertedFromBE) notes.push('A Buddhist-era year (พ.ศ.) was converted to CE by subtracting 543; check the printed year.');
  return {
    tool: 'date_gap',
    inputs: { from_date: input.from_date, to_date: input.to_date },
    outputs: {
      days,
      weeks: round2(days / 7),
      same_calendar_month: sameMonth,
      to_weekday: weekdays[to.getUTCDay()],
      from_date_ce: fromP.iso,
      to_date_ce: toP.iso,
      converted_from_buddhist_era: fromP.convertedFromBE || toP.convertedFromBE,
    },
    formula: 'days = to_date − from_date (calendar days, UTC midnight)',
    notes,
  };
}

// ---------------------------------------------------------------------------
// 12. Sum of items (facility limits, fees, monthly debt service across facilities)
// ---------------------------------------------------------------------------
export interface SumItemsInput {
  items: Array<{ label: string; amount: number; include: boolean }>;
  unit: string;
}
export function sumItems(input: SumItemsInput): CalcResult<SumItemsInput, { total: number; included_count: number; excluded: Array<{ label: string; amount: number }>; unit: string }> {
  if (!Array.isArray(input.items) || input.items.length === 0) throw new CalcError('items must have at least one entry');
  const items = input.items.map((it, i) => ({ label: String(it.label ?? `item ${i + 1}`), amount: requireFinite(`items[${i}].amount`, it.amount), include: it.include !== false }));
  const included = items.filter((it) => it.include);
  const total = included.reduce((a, it) => a + it.amount, 0);
  return {
    tool: 'sum_items',
    inputs: { items, unit: String(input.unit ?? '') },
    outputs: { total: round2(total), included_count: included.length, excluded: items.filter((it) => !it.include).map(({ label, amount }) => ({ label, amount })), unit: String(input.unit ?? '') },
    formula: 'total = Σ amount of items with include = true; excluded items are listed, not summed',
    notes: ['Sum only like with like (same currency, same period). An FX or pre-settlement line often counts only for a small limit; exclude and list it.'],
  };
}

// ---------------------------------------------------------------------------
// Registry used by the agent tool layer
// ---------------------------------------------------------------------------
export type CalculatorName =
  | 'annuity_installment'
  | 'stepped_rate_schedule'
  | 'amortization_check'
  | 'debt_service_coverage'
  | 'labour_to_sales'
  | 'cash_floor_projection'
  | 'payback_months'
  | 'refinance_comparison'
  | 'simple_interest'
  | 'effective_rate'
  | 'date_gap'
  | 'sum_items';

export const CALCULATORS: Record<CalculatorName, (input: never) => CalcResult> = {
  annuity_installment: annuityInstallment,
  stepped_rate_schedule: steppedRateSchedule,
  amortization_check: amortizationCheck,
  debt_service_coverage: debtServiceCoverage,
  labour_to_sales: labourToSales,
  cash_floor_projection: cashFloorProjection,
  payback_months: paybackMonths,
  refinance_comparison: refinanceComparison,
  simple_interest: simpleInterest,
  effective_rate: effectiveRate,
  date_gap: dateGap,
  sum_items: sumItems,
};

export function runCalculator(name: string, input: unknown): CalcResult {
  if (!(name in CALCULATORS)) throw new CalcError(`unknown calculator: ${name}`);
  if (typeof input !== 'object' || input === null) throw new CalcError('input must be an object');
  return CALCULATORS[name as CalculatorName](input as never);
}
