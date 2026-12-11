import { bracketTax, type TaxInput, type TaxResult } from './tax';

export const NL_BOX1 = [[0, 0.3575], [38883, 0.3756], [78426, 0.495]];
export const NL_BOX1_AOW = [[0, 0.1785], [38883, 0.3756], [78426, 0.495]];

export function nlGeneralCredit(income: number, aow = false): number {
  const [max, rate] = aow ? [1556, 0.03195] : [3115, 0.06398];
  return income <= 29736 ? max : income <= 78426 ? Math.max(0, max - rate * (income - 29736)) : 0;
}

export function nlWorkCredit(e: number, aow = false): number {
  if (aow) {
    if (e <= 11965) return 0.04156 * e;
    if (e <= 25845) return 498 + 0.15483 * (e - 11965);
    if (e <= 45592) return 2647 + 0.00974 * (e - 25845);
    if (e <= 132920) return Math.max(0, 2840 - 0.0325 * (e - 45592));
    return 0;
  }
  if (e <= 11965) return 0.08324 * e;
  if (e <= 25845) return 996 + 0.31009 * (e - 11965);
  if (e <= 45592) return 5300 + 0.0195 * (e - 25845);
  if (e <= 132920) return Math.max(0, 5685 - 0.0651 * (e - 45592));
  return 0;
}

export function nlBox1(income: number, earnings: number, aow = false): number {
  const elderly = !aow ? 0 : income <= 46002 ? 2067 : Math.max(0, 2067 - 0.15 * (income - 46002));
  return Math.max(0, bracketTax(Math.max(0, income), aow ? NL_BOX1_AOW : NL_BOX1) - nlGeneralCredit(income, aow) - nlWorkCredit(earnings, aow) - elderly);
}

export function nlBox3(cash: number, other: number): number {
  const wealth = Math.max(0, cash) + Math.max(0, other);
  if (wealth <= 59357) return 0;
  const ret = Math.max(0, cash) * 0.0128 + Math.max(0, other) * 0.06;
  return 0.36 * ret * (wealth - 59357) / wealth;
}

export function nlTax(t: TaxInput): TaxResult {
  const n = t.status === 'mfj' ? 2 : 1;
  const earnings = (t.wages + t.selfEmployment - t.preTaxDeductions) / n;
  const income = earnings + (t.otherOrdinary + t.socialSecurity) / n;
  const box1 = n * nlBox1(income, Math.max(0, earnings), (t.over67 ?? 0) >= n);
  const box3 = n * nlBox3((t.wealthCash ?? 0) / n, (t.wealthOther ?? 0) / n);
  const per2 = (t.box2 ?? 0) / n, box2 = n * (Math.min(per2, 68843) * 0.245 + Math.max(0, per2 - 68843) * 0.31);
  const total = box1 + box2 + box3;
  const gross = t.wages + t.selfEmployment + t.otherOrdinary + t.interest + t.qualifiedDividends + Math.max(0, t.longTermGains) + t.socialSecurity;
  const marginal = income > 78426 ? 0.495 : income > 38883 ? 0.3756 : (t.over67 ?? 0) >= n ? 0.1785 : 0.3575;
  return { federal: box1 + box2, capitalGains: box3, niit: 0, fica: 0, state: 0, penalty: 0, total, taxableIncome: income * n, ordinaryTaxable: income * n,
    taxableSocialSecurity: t.socialSecurity, marginalRate: marginal, effectiveRate: gross > 0 ? total / gross : 0, agi: gross - t.preTaxDeductions,
    deduction: 0, itemized: false, credits: 0, amt: 0, local: 0, foreignExclusion: 0, foreignTaxCredit: 0, foreignTaxPaid: 0, seniorDeduction: 0, qbi: 0 };
}
