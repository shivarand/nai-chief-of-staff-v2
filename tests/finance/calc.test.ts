import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  annuityInstallment,
  steppedRateSchedule,
  amortizationCheck,
  debtServiceCoverage,
  labourToSales,
  cashFloorProjection,
  paybackMonths,
  refinanceComparison,
  simpleInterest,
  effectiveRate,
  dateGap,
  runCalculator,
  sumItems,
  CalcError,
} from '../../lib/finance/calc';

test('annuity installment matches the textbook figure', () => {
  // 1,000,000 at 6% over 120 months → 11,102.05
  const r = annuityInstallment({ principal: 1_000_000, annual_rate_pct: 6, months: 120 });
  assert.equal(r.outputs.installment, 11102.05);
  assert.equal(r.outputs.total_interest, 332246.02);
  assert.ok(r.formula.includes('PMT'));
});

test('annuity installment at 0% is straight-line', () => {
  const r = annuityInstallment({ principal: 120_000, annual_rate_pct: 0, months: 12 });
  assert.equal(r.outputs.installment, 10000);
  assert.equal(r.outputs.total_interest, 0);
});

test('annuity installment rejects bad input', () => {
  assert.throws(() => annuityInstallment({ principal: -1, annual_rate_pct: 6, months: 12 }), CalcError);
  assert.throws(() => annuityInstallment({ principal: 100, annual_rate_pct: 6, months: 12.5 }), CalcError);
  assert.throws(() => annuityInstallment({ principal: NaN, annual_rate_pct: 6, months: 12 }), CalcError);
});

test('stepped schedule clears the loan and reports each phase', () => {
  const r = steppedRateSchedule({ principal: 1_000_000, months: 60, steps: [{ from_month: 1, annual_rate_pct: 3 }, { from_month: 13, annual_rate_pct: 7 }] });
  assert.equal(r.outputs.phases.length, 2);
  assert.equal(r.outputs.phases[0].from_month, 1);
  assert.equal(r.outputs.phases[0].to_month, 12);
  assert.equal(r.outputs.phases[1].to_month, 60);
  // phase 2 installment at a higher rate must be higher than phase 1
  assert.ok(r.outputs.phases[1].installment > r.outputs.phases[0].installment);
  // total interest is between the all-3% and all-7% cases
  const lo = annuityInstallment({ principal: 1_000_000, annual_rate_pct: 3, months: 60 }).outputs.total_interest;
  const hi = annuityInstallment({ principal: 1_000_000, annual_rate_pct: 7, months: 60 }).outputs.total_interest;
  assert.ok(r.outputs.total_interest > lo && r.outputs.total_interest < hi);
});

test('stepped schedule validates the step list', () => {
  assert.throws(() => steppedRateSchedule({ principal: 1, months: 12, steps: [] }), CalcError);
  assert.throws(() => steppedRateSchedule({ principal: 1, months: 12, steps: [{ from_month: 2, annual_rate_pct: 1 }] }), CalcError);
  assert.throws(() => steppedRateSchedule({ principal: 1, months: 12, steps: [{ from_month: 1, annual_rate_pct: 1 }, { from_month: 13, annual_rate_pct: 2 }] }), CalcError);
});

test('amortization check with the annuity installment clears to zero', () => {
  const r = amortizationCheck({ principal: 500_000, annual_rate_pct: 8, months: 36, stated_installment: 0 });
  assert.ok(r.outputs.balance_after_term < 1);
  assert.equal(r.outputs.installment_used, r.outputs.computed_annuity_installment);
  assert.equal(r.outputs.first_rows.length, 3);
  assert.equal(r.outputs.first_rows[0].month, 1);
});

test('amortization check flags a stated installment that leaves a balloon', () => {
  const r = amortizationCheck({ principal: 500_000, annual_rate_pct: 8, months: 36, stated_installment: 10_000 });
  assert.ok(r.outputs.balance_after_term > 1000);
  assert.ok(r.notes.some((n) => n.includes('NOT cleared')));
  assert.ok(typeof r.outputs.months_to_clear_at_stated === 'number' && r.outputs.months_to_clear_at_stated > 36);
});

test('amortization check flags an installment that does not cover interest', () => {
  const r = amortizationCheck({ principal: 500_000, annual_rate_pct: 12, months: 36, stated_installment: 1_000 });
  assert.equal(r.outputs.months_to_clear_at_stated, null);
  assert.ok(r.notes.some((n) => n.includes('does not cover')));
});

test('DSCR', () => {
  const r = debtServiceCoverage({ cash_available_for_debt_service: 1_200_000, interest_due: 400_000, principal_due: 600_000 });
  assert.equal(r.outputs.dscr, 1.2);
  assert.equal(r.outputs.headroom, 200_000);
  assert.equal(r.outputs.shortfall, 0);
  const short = debtServiceCoverage({ cash_available_for_debt_service: 800_000, interest_due: 400_000, principal_due: 600_000 });
  assert.equal(short.outputs.shortfall, 200_000);
  assert.throws(() => debtServiceCoverage({ cash_available_for_debt_service: 1, interest_due: 0, principal_due: 0 }), CalcError);
});

test('labour to sales', () => {
  const r = labourToSales({ labour_cost: 2_100_000, sales: 7_000_000 });
  assert.equal(r.outputs.labour_to_sales_pct, 30);
  assert.throws(() => labourToSales({ labour_cost: 1, sales: 0 }), CalcError);
});

test('cash floor projection finds the lowest point and the first breach', () => {
  const r = cashFloorProjection({
    opening_cash: 1_000_000,
    minimum_buffer: 300_000,
    periods: [
      { label: 'W1', inflows: 500_000, outflows: 900_000 }, // 600k
      { label: 'W2', inflows: 100_000, outflows: 500_000 }, // 200k  (below buffer)
      { label: 'W3', inflows: 0, outflows: 400_000 }, // -200k (below zero)
      { label: 'W4', inflows: 1_500_000, outflows: 300_000 }, // 1.0m
    ],
  });
  assert.equal(r.outputs.lowest_closing, -200_000);
  assert.equal(r.outputs.lowest_period, 'W3');
  assert.equal(r.outputs.first_period_below_buffer, 'W2');
  assert.equal(r.outputs.first_period_below_zero, 'W3');
  assert.equal(r.outputs.ending_cash, 1_000_000);
  assert.equal(r.outputs.rows.length, 4);
});

test('payback months', () => {
  const r = paybackMonths({ investment: 2_400_000, monthly_net_benefit: 100_000 });
  assert.equal(r.outputs.payback_months, 24);
  assert.equal(r.outputs.payback_years, 2);
  assert.equal(r.outputs.simple_annual_return_pct, 50);
});

test('refinance comparison', () => {
  const r = refinanceComparison({ principal: 10_000_000, months: 120, old_annual_rate_pct: 8, new_annual_rate_pct: 6, upfront_costs: 150_000 });
  assert.ok(r.outputs.monthly_saving > 0);
  assert.ok(r.outputs.interest_saved > r.outputs.net_saving_after_costs);
  assert.equal(r.outputs.net_saving_after_costs, Math.round((r.outputs.interest_saved - 150_000) * 100) / 100);
  assert.ok(typeof r.outputs.breakeven_months === 'number' && r.outputs.breakeven_months > 0);
  const worse = refinanceComparison({ principal: 10_000_000, months: 120, old_annual_rate_pct: 6, new_annual_rate_pct: 8, upfront_costs: 0 });
  assert.equal(worse.outputs.breakeven_months, null);
});

test('simple interest', () => {
  const r = simpleInterest({ principal: 1_000_000, annual_rate_pct: 7.3, days: 10, day_basis: 365 });
  assert.equal(r.outputs.interest, 2000);
  assert.equal(r.outputs.per_day, 200);
});

test('effective rate', () => {
  const r = effectiveRate({ base_name: 'MRR', base_rate_pct: 7.05, spread_pct: -1.5 });
  assert.equal(r.outputs.effective_annual_rate_pct, 5.55);
});

test('date gap flags same-month first payment', () => {
  const r = dateGap({ from_date: '2026-11-05', to_date: '2026-11-30' });
  assert.equal(r.outputs.days, 25);
  assert.equal(r.outputs.same_calendar_month, true);
  assert.ok(r.notes.some((n) => n.includes('same calendar month')));
  const ok = dateGap({ from_date: '2026-11-05', to_date: '2026-12-31' });
  assert.equal(ok.outputs.same_calendar_month, false);
  assert.throws(() => dateGap({ from_date: '5/11/2026', to_date: '2026-12-31' }), CalcError);
  assert.throws(() => dateGap({ from_date: '2026-02-30', to_date: '2026-12-31' }), CalcError);
  // Buddhist-era years are converted (2569 = 2026)
  const be = dateGap({ from_date: '2569-11-05', to_date: '2569-11-30' });
  assert.equal(be.outputs.days, 25);
  assert.equal(be.outputs.from_date_ce, '2026-11-05');
  assert.equal(be.outputs.converted_from_buddhist_era, true);
  assert.ok(be.notes.some((n) => n.includes('Buddhist')));
});

test('registry dispatch and unknown tool', () => {
  const r = runCalculator('annuity_installment', { principal: 1000, annual_rate_pct: 12, months: 12 });
  assert.equal(r.tool, 'annuity_installment');
  assert.throws(() => runCalculator('nope', {}), CalcError);
  assert.throws(() => runCalculator('annuity_installment', null), CalcError);
});

test('sum_items adds included items and lists excluded ones', () => {
  const r = sumItems({ items: [{ label: 'T/L', amount: 15_000_000, include: true }, { label: 'OD', amount: 3_000_000, include: true }, { label: 'FX pre-settlement', amount: 2_000_000, include: false }], unit: 'บาท' });
  assert.equal(r.outputs.total, 18_000_000);
  assert.equal(r.outputs.included_count, 2);
  assert.deepEqual(r.outputs.excluded, [{ label: 'FX pre-settlement', amount: 2_000_000 }]);
  assert.throws(() => sumItems({ items: [], unit: 'บาท' }), CalcError);
  assert.throws(() => sumItems({ items: [{ label: 'x', amount: NaN, include: true }], unit: 'บาท' }), CalcError);
});
