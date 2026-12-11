import type { TaxInput, TaxResult } from './tax';

export function deTariff(income: number): number {
  const x = Math.floor(Math.max(0, income));
  let t: number;
  if (x <= 12348) t = 0;
  else if (x <= 17799) { const y = (x - 12348) / 10000; t = (914.51 * y + 1400) * y; }
  else if (x <= 69878) { const z = (x - 17799) / 10000; t = (173.1 * z + 2397) * z + 1034.87; }
  else if (x <= 277825) t = 0.42 * x - 11135.63;
  else t = 0.45 * x - 19470.38;
  return Math.floor(t);
}

export function deSoli(tax: number, joint: boolean): number {
  const free = joint ? 40700 : 20350;
  return tax <= free ? 0 : Math.min(0.055 * tax, 0.119 * (tax - free));
}

export function deSocial(wages: number, childless = false): number {
  const w = Math.max(0, wages);
  return Math.min(w, 101400) * (0.093 + 0.013) + Math.min(w, 69750) * (0.0875 + 0.018 + (childless ? 0.006 : 0));
}

export function deTax(t: TaxInput): TaxResult {
  const joint = t.status === 'mfj', n = joint ? 2 : 1;
  const church = t.deChurch ?? 0;
  const wages = t.wages + t.selfEmployment, social = n * deSocial(wages / n, !!t.deChildless);
  const capital = t.interest + t.qualifiedDividends + Math.max(0, t.longTermGains);
  const pensions = 0.84 * t.socialSecurity, pensionAllowance = Math.min(pensions, 102 * n);
  const taxable = Math.max(0, wages - Math.min(wages, 1230 * n) - social - t.preTaxDeductions + t.otherOrdinary + pensions - pensionAllowance);
  const income = joint ? 2 * deTariff(taxable / 2) : deTariff(taxable);
  const soli = deSoli(income, joint);
  const flatBase = 0.25 / (1 + 0.25 * church), flat = Math.max(0, capital - 1000 * n) * flatBase * (1 + 0.055 + church);
  const churchTax = church * income;
  const total = income + soli + churchTax + flat + social;
  const gross = wages + t.otherOrdinary + capital + t.socialSecurity;
  const per = taxable / n, marginal = per > 277825 ? 0.45 : per > 69878 ? 0.42 : per > 12348 ? (deTariff(per + 100) - deTariff(per)) / 100 : 0;
  return { federal: income + soli + churchTax, capitalGains: flat, niit: 0, fica: social, state: 0, penalty: 0, total, taxableIncome: taxable, ordinaryTaxable: taxable,
    taxableSocialSecurity: 0.84 * t.socialSecurity, marginalRate: marginal * (soli > 0 ? 1.055 : 1), effectiveRate: gross > 0 ? total / gross : 0, agi: gross - t.preTaxDeductions,
    deduction: social + Math.min(wages, 1230 * n), itemized: false, credits: 0, amt: 0, local: 0, foreignExclusion: 0, foreignTaxCredit: 0, foreignTaxPaid: 0, seniorDeduction: 0, qbi: 0 };
}
