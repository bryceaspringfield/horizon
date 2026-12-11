import { bracketTax, type TaxInput, type TaxResult } from './tax';
import regionsData from '../data/es_regions.json';

export const ES_REGIONS = regionsData.regions as Record<string, number[][]>;

const STATE_GENERAL = [[0, 0.095], [12450, 0.12], [20200, 0.15], [35200, 0.185], [60000, 0.225], [300000, 0.245]];
const STATE_SAVINGS = [[0, 0.095], [6000, 0.105], [50000, 0.115], [200000, 0.135], [300000, 0.15]];
export const ES_GENERAL = STATE_GENERAL.map(([a, r]) => [a, 2 * r]);
export const ES_SAVINGS = STATE_SAVINGS.map(([a, r]) => [a, 2 * r]);
const WEALTH = [[0, 0.002], [167129.45, 0.003], [334252.88, 0.005], [668499.75, 0.009], [1336999.51, 0.013], [2673999.01, 0.017], [5347998.03, 0.021], [10695996.06, 0.035]];

export function esIncomeTax(general: number, savings: number, over65 = false, region?: string): number {
  const min = 5550 + (over65 ? 1150 : 0);
  const reg = region ? ES_REGIONS[region] : undefined;
  const scale = (x: number) => (reg ? bracketTax(x, STATE_GENERAL) + bracketTax(x, reg) : bracketTax(x, ES_GENERAL));
  const g = Math.max(0, scale(general) - scale(Math.min(min, general)));
  const left = Math.max(0, min - general);
  const s = Math.max(0, bracketTax(savings, ES_SAVINGS) - bracketTax(Math.min(left, savings), ES_SAVINGS));
  return g + s;
}

export function esWealthTax(wealth: number, home = 0): number {
  return bracketTax(Math.max(0, wealth - Math.min(home, 300000) - 700000), WEALTH);
}

export function esTax(t: TaxInput): TaxResult {
  const n = t.status === 'mfj' ? 2 : 1;
  const wages = t.wages + t.selfEmployment, social = n * Math.min(wages / n, 61214.4) * 0.065;
  const general = Math.max(0, wages - social - t.preTaxDeductions + t.otherOrdinary + t.socialSecurity) / n;
  const savings = (t.interest + t.qualifiedDividends + Math.max(0, t.longTermGains)) / n;
  const income = esIncomeTax(general, savings, (t.over65 ?? 0) >= n, t.esRegion);
  const rawWealth = esWealthTax(((t.wealthCash ?? 0) + (t.wealthOther ?? 0)) / n, (t.wealthHome ?? 0) / n);
  const capRoom = Math.max(0, 0.6 * (general + savings) - income);
  const wealth = rawWealth > capRoom ? Math.max(rawWealth * 0.2, capRoom) : rawWealth;
  const total = n * (income + wealth) + social;
  const gross = wages + t.otherOrdinary + t.interest + t.qualifiedDividends + Math.max(0, t.longTermGains) + t.socialSecurity;
  const rate = [...ES_GENERAL].reverse().find(([a]) => general > a)?.[1] ?? 0;
  return { federal: n * income, capitalGains: n * wealth, niit: 0, fica: social, state: 0, penalty: 0, total, taxableIncome: n * (general + savings),
    ordinaryTaxable: n * general, taxableSocialSecurity: t.socialSecurity, marginalRate: rate, effectiveRate: gross > 0 ? total / gross : 0, agi: gross - t.preTaxDeductions,
    deduction: 0, itemized: false, credits: 0, amt: 0, local: 0, foreignExclusion: 0, foreignTaxCredit: 0, foreignTaxPaid: 0, seniorDeduction: 0, qbi: 0 };
}
