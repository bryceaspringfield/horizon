import { ukTax } from './uk';
import { auTax } from './au';
import { caTax } from './ca';
import { deTax } from './de';
import { nlTax } from './nl';
import { esTax } from './es';
import federalYears from '../data/federal.json';
import states from '../data/states.json';
import health from '../data/healthcare.json';
import type { FilingStatus } from './types';

type Bracket = [number, number];
export type Rules = (typeof federalYears)['2026'];
const YEARS = Object.keys(federalYears).map(Number).sort((a, b) => a - b);

export function rulesFor(year: number): { rules: Rules; year: number } {
  let y = YEARS[0];
  for (const k of YEARS) if (k <= year) y = k;
  return { rules: (federalYears as unknown as Record<string, Rules>)[String(y)], year: y };
}

export const rules = rulesFor(YEARS[0]).rules;

export interface TaxInput {
  country?: 'US' | 'UK' | 'AU' | 'CA' | 'DE' | 'NL' | 'ES';
  extraIncomeRate?: number;
  extraGainsRate?: number;
  auNoCover?: boolean;
  ukLumpLeft?: number;
  wealthCash?: number;
  wealthOther?: number;
  wealthHome?: number;
  esRegion?: string;
  deChurch?: number;
  deChildless?: boolean;
  scotland?: boolean;
  ukLumpSum?: boolean;
  over60?: number;
  over67?: number;
  box2?: number;
  province?: string;
  isoSpread?: number;
  foreign?: ForeignInput;
  dependentCare?: number;
  childrenUnder13?: number;
  year: number;
  status: FilingStatus;
  index: number;
  wages: number;
  selfEmployment: number;
  otherOrdinary: number;
  interest: number;
  qualifiedDividends: number;
  longTermGains: number;
  socialSecurity: number;
  preTaxDeductions: number;
  ficaExcluded?: number;
  earlyWithdrawals: number;
  over65: number;
  state: string;
  itemizedOther?: number;
  propertyTax?: number;
  itemize?: boolean;
  children?: number;
  otherDependents?: number;
  collegeStudents?: number;
  saverContributions?: number[];
  local?: { kind: 'none' | 'nyc' | 'wages' | 'income'; rate?: number };
  hsaPenaltyBase?: number;
  serviceBusiness?: boolean;
  flatRate?: number;
}

export interface ForeignInput {
  earned: number;
  earnedBy: number[];
  exclusion: boolean;
  housing: number;
  noUsPayroll: number;
  taxEarned: number;
  generalOther: number;
  taxGeneralOther: number;
  passiveIncome: number;
  taxPassive: number;
  taxOther: number;
  carryGeneral: number;
  carryPassive: number;
}

const FOREIGN = { exclusion: { 2025: 130000, 2026: 132900 } as Record<number, number>, housingBase: 0.16, housingCap: 0.3 };
export function foreignExclusionLimit(year: number, index: number): number {
  return (FOREIGN.exclusion[year] ?? FOREIGN.exclusion[2026]) * (year > 2026 ? index : 1);
}

export interface TaxResult {
  federal: number;
  capitalGains: number;
  niit: number;
  fica: number;
  state: number;
  penalty: number;
  total: number;
  taxableIncome: number;
  ordinaryTaxable: number;
  taxableSocialSecurity: number;
  marginalRate: number;
  effectiveRate: number;
  agi: number;
  deduction: number;
  itemized: boolean;
  credits: number;
  amt: number;
  local: number;
  seniorDeduction: number;
  foreignExclusion: number;
  foreignTaxCredit: number;
  foreignTaxPaid: number;
  ftc?: { usedGeneral: number; usedPassive: number; newGeneral: number; newPassive: number };
  qbi: number;
  ukLumpUsed?: number;
}

const scale = (brackets: number[][], k: number): Bracket[] => brackets.map(([t, r]) => [t * k, r]);

export function bracketTax(income: number, brackets: number[][]): number {
  let tax = 0;
  for (let i = 0; i < brackets.length; i++) {
    const [lo, rate] = brackets[i];
    const hi = i + 1 < brackets.length ? brackets[i + 1][0] : Infinity;
    if (income <= lo) break;
    tax += (Math.min(income, hi) - lo) * rate;
  }
  return tax;
}

export function marginalRate(income: number, brackets: number[][]): number {
  let rate = brackets[0][1];
  for (const [lo, r] of brackets) if (income > lo) rate = r;
  return rate;
}

export function bracketTop(rate: number, status: FilingStatus, year: number, index: number): number {
  const b = scale(rulesFor(year).rules.brackets[status], index);
  for (let i = 0; i < b.length; i++) if (Math.abs(b[i][1] - rate) < 1e-9) return i + 1 < b.length ? b[i + 1][0] : Infinity;
  return 0;
}

export function zeroGainsTop(status: FilingStatus, year: number, index: number): number {
  return rulesFor(year).rules.capitalGains[status][1][0] * index;
}

export function standardDeduction(status: FilingStatus, year: number, index: number, over65: number): number {
  const r = rulesFor(year).rules;
  const extra = status === 'mfj' ? r.additionalDeduction65.married : r.additionalDeduction65.unmarried;
  return (r.standardDeduction[status] + extra * over65) * index;
}

export function saltCap(year: number, magi: number): number {
  const s = health.salt;
  if (year >= 2030) return s.after2029;
  const y = String(Math.max(2025, Math.min(2029, year)));
  const cap = (s.cap as Record<string, number>)[y];
  const threshold = (s.threshold as Record<string, number>)[y];
  return Math.max(s.floor, cap - s.phaseDownRate * Math.max(0, magi - threshold));
}

export function taxableSocialSecurity(benefits: number, otherIncome: number, status: FilingStatus): number {
  if (benefits <= 0) return 0;
  const [base1, base2] = rules.socialSecurityTaxation[status];
  const provisional = otherIncome + benefits / 2;
  if (provisional <= base1) return 0;
  if (provisional <= base2) return Math.min(0.5 * benefits, 0.5 * (provisional - base1));
  return Math.min(0.85 * benefits, 0.85 * (provisional - base2) + Math.min(0.5 * benefits, 0.5 * (base2 - base1)));
}

export function fica(wages: number, selfEmployment: number, status: FilingStatus, year: number, index: number): number {
  const r = rulesFor(year).rules;
  const f = r.fica;
  const base = f.wageBase * index;
  const ss = Math.min(wages, base) * f.socialSecurityRate;
  const se = selfEmployment * r.selfEmployment.rateShare;
  const seSs = Math.max(0, Math.min(se, base - wages)) * f.socialSecurityRate * 2;
  const medicare = wages * f.medicareRate + se * f.medicareRate * 2;
  const addl = Math.max(0, wages + se - f.additionalMedicareThreshold[status]) * f.additionalMedicareRate;
  return ss + seSs + medicare + addl;
}

interface StateRule {
  brackets: Record<string, number[][]>;
  standardDeduction: Record<string, number>;
  exemption: Record<string, number>;
  taxesSocialSecurity: boolean;
}

export function stateTax(state: string, agi: number, ssTaxable: number, status: FilingStatus, index: number): number {
  const rule = (states as unknown as Record<string, StateRule>)[state];
  if (!rule) return 0;
  const key = status === 'hoh' && !rule.brackets.hoh ? 'single' : status;
  const brackets = rule.brackets[key] ?? rule.brackets.single;
  if (!brackets || brackets.length === 0) return 0;
  const base = rule.taxesSocialSecurity ? agi : agi - ssTaxable;
  const deduction = ((rule.standardDeduction[key] ?? 0) + (rule.exemption[key] ?? 0)) * index;
  return bracketTax(Math.max(0, base - deduction), scale(brackets, index));
}

export function computeTax(t: TaxInput): TaxResult {
  const r = computeTaxBase(t);
  if (!t.extraIncomeRate && !t.extraGainsRate) return r;
  const ordinary = t.wages + t.selfEmployment + t.otherOrdinary + t.interest + t.socialSecurity - t.preTaxDeductions;
  const extra = Math.max(0, ordinary) * (t.extraIncomeRate ?? 0) + Math.max(0, t.qualifiedDividends + t.longTermGains) * (t.extraGainsRate ?? 0);
  return { ...r, local: r.local + extra, total: r.total + extra, marginalRate: r.marginalRate + (t.extraIncomeRate ?? 0) };
}

function computeTaxBase(t: TaxInput): TaxResult {
  if (t.country === 'UK') return ukTax(t);
  if (t.country === 'AU') return auTax(t);
  if (t.country === 'CA') return caTax(t);
  if (t.country === 'DE') return deTax(t);
  if (t.country === 'NL') return nlTax(t);
  if (t.country === 'ES') return esTax(t);
  if (t.flatRate !== undefined) return flatTax(t, t.flatRate);
  const r = rulesFor(t.year).rules;
  const k = t.index;
  const ordinaryBrackets = scale(r.brackets[t.status], k);
  const gainBrackets = scale(r.capitalGains[t.status], k);

  const seDeduction = t.selfEmployment * r.selfEmployment.rateShare * r.fica.socialSecurityRate;
  const fo = t.foreign;
  let excluded = 0;
  if (fo?.exclusion && fo.earned > 0) {
    const lim = foreignExclusionLimit(t.year, k);
    const housing = Math.max(0, Math.min(fo.housing, FOREIGN.housingCap * lim) - FOREIGN.housingBase * lim);
    excluded = Math.min(fo.earned, fo.earnedBy.reduce((sum, e) => sum + Math.min(e, lim), 0) + housing);
  }
  const ordinaryBeforeSs = t.wages + t.selfEmployment - seDeduction + t.otherOrdinary + t.interest - t.preTaxDeductions - excluded;
  const preferential = t.qualifiedDividends + Math.max(0, t.longTermGains);
  const ssTaxable = taxableSocialSecurity(t.socialSecurity, ordinaryBeforeSs + preferential, t.status);
  const agi = ordinaryBeforeSs + preferential + ssTaxable;

  const state = stateTax(t.state, agi, ssTaxable, t.status, k);
  const standard = standardDeduction(t.status, t.year, k, t.over65);
  let deduction = standard, itemized = false;
  if (t.itemize) {
    const salt = Math.min(state + (t.propertyTax ?? 0), saltCap(t.year, agi));
    const total = salt + (t.itemizedOther ?? 0);
    if (total > standard) { deduction = total; itemized = true; }
  }

  const sd = r.credits.seniorDeduction;
  const senior = t.year >= sd.years[0] && t.year <= sd.years[1]
    ? Math.max(0, sd.amount * t.over65 - sd.rate * Math.max(0, agi - sd.phaseStart[t.status])) : 0;
  const q = r.qbi;
  const beforeQbi = Math.max(0, agi - deduction - senior);
  let qbiDed = 0;
  const qbiIncome = Math.max(0, t.selfEmployment - seDeduction);
  if (q && qbiIncome > 0) {
    const over = Math.max(0, beforeQbi - q.threshold[t.status] * k);
    const keep = Math.max(0, 1 - over / (q.phaseIn[t.status] * k));
    qbiDed = q.rate * qbiIncome * keep;
    if (qbiIncome >= q.minimumIncome * k) qbiDed = Math.max(qbiDed, q.minimumDeduction * k);
    qbiDed = Math.min(qbiDed, q.rate * Math.max(0, beforeQbi - preferential));
  }
  const taxableIncome = Math.max(0, beforeQbi - qbiDed);
  const ordinaryTaxable = Math.max(0, taxableIncome - preferential);
  const ordinaryTax = bracketTax(ordinaryTaxable + excluded, ordinaryBrackets) - bracketTax(excluded, ordinaryBrackets);
  const gainsTaxable = taxableIncome - ordinaryTaxable;
  const capitalGains = bracketTax(ordinaryTaxable + excluded + gainsTaxable, gainBrackets) - bracketTax(ordinaryTaxable + excluded, gainBrackets);

  const investmentIncome = preferential + t.interest;
  const niit = Math.max(0, Math.min(investmentIncome, agi - r.niit.threshold[t.status])) * r.niit.rate;
  const ficaTax = fica(Math.max(0, t.wages - (fo?.noUsPayroll ?? 0) - (t.ficaExcluded ?? 0)), t.selfEmployment, t.status, t.year, k);
  const penalty = t.earlyWithdrawals * r.earlyWithdrawalPenalty + (t.hsaPenaltyBase ?? 0) * 0.2;

  const am = r.amt;
  const amti = agi + (t.isoSpread ?? 0) - qbiDed - (itemized ? deduction - Math.min(state + (t.propertyTax ?? 0), saltCap(t.year, agi)) : 0);
  const exemption = Math.max(0, am.exemption[t.status] * k - am.phaseRate * Math.max(0, amti - am.phaseStart[t.status] * k));
  const amtBase = Math.max(0, amti - exemption);
  const amtPref = Math.min(preferential, amtBase);
  const amtOrd = amtBase - amtPref;
  const brk = am.rate28Above * k;
  const tentative = Math.min(amtOrd, brk) * 0.26 + Math.max(0, amtOrd - brk) * 0.28
    + bracketTax(amtOrd + amtPref, gainBrackets) - bracketTax(amtOrd, gainBrackets);
  const amt = Math.max(0, tentative - (ordinaryTax + capitalGains));

  const c = r.credits;
  const kids = t.children ?? 0, others = t.otherDependents ?? 0, students = t.collegeStudents ?? 0;
  const ctcPhase = Math.ceil(Math.max(0, agi - c.childTaxCredit_phaseOut[t.status]) / 1000) * c.childTaxCredit_phaseOut.per1000;
  const ctcTotal = Math.max(0, kids * c.ctc * k + others * c.otherDependentCredit - ctcPhase);
  const [aLo, aHi] = c.aotc.phaseOut[t.status];
  const aotcEach = c.aotc.max * Math.max(0, Math.min(1, (aHi - agi) / (aHi - aLo)));
  const aotc = students * aotcEach;
  const tiers = (c.saversTiers as Record<string, number[]>)[t.status] ?? c.saversTiers.single;
  const saverRate = agi <= tiers[0] * k ? c.saversCreditRates[0] : agi <= tiers[1] * k ? c.saversCreditRates[1] : agi <= tiers[2] * k ? c.saversCreditRates[2] : 0;
  const saver = saverRate * (t.saverContributions ?? []).reduce((sum, x) => sum + Math.min(x, c.saversCreditPerPerson), 0);
  let ftcCredit = 0, ftc: TaxResult['ftc'];
  if (fo) {
    const regular = ordinaryTax + capitalGains;
    const kept = fo.earned > 0 ? Math.max(0, fo.earned - excluded) / fo.earned : 0;
    const newGeneral = fo.taxEarned * kept + fo.taxGeneralOther, newPassive = fo.taxPassive;
    const share = (x: number) => (agi > 0 ? Math.min(1, Math.max(0, x) / agi) : 0);
    let usedGeneral = Math.min(newGeneral + fo.carryGeneral, regular * share(fo.earned - excluded + fo.generalOther));
    let usedPassive = Math.min(newPassive + fo.carryPassive, regular * share(fo.passiveIncome));
    const over = usedGeneral + usedPassive > regular ? regular / (usedGeneral + usedPassive) : 1;
    usedGeneral *= over; usedPassive *= over;
    ftcCredit = usedGeneral + usedPassive;
    ftc = { usedGeneral, usedPassive, newGeneral, newPassive };
  }
  const foreignPaid = fo ? fo.taxEarned + fo.taxGeneralOther + fo.taxPassive + fo.taxOther : 0;
  const incomeTax = ordinaryTax + capitalGains + amt - ftcCredit;
  const careKids = t.childrenUnder13 ?? 0;
  const care = careKids > 0 ? 0.2 * Math.min(t.dependentCare ?? 0, careKids >= 2 ? 6000 : 3000, t.wages + t.selfEmployment) : 0;
  const nonrefundablePool = ctcTotal + aotc * (1 - c.aotc.refundableShare) + saver + care;
  const nonrefundable = Math.min(incomeTax, nonrefundablePool);
  const earned = t.wages + t.selfEmployment;
  const ctcLeft = Math.max(0, Math.min(ctcTotal, ctcTotal - Math.max(0, nonrefundable - aotc * (1 - c.aotc.refundableShare) - saver)));
  const actc = Math.min(ctcLeft, kids * c.ctcRefundable * k, 0.15 * Math.max(0, earned - 2500));
  const e = c.eitc, n = Math.min(3, kids + students);
  const statusKey = t.status === 'mfj' ? 'mfj' : 'single';
  let eitc = 0;
  if (preferential + t.interest <= e.investmentLimit * k && earned > 0) {
    const phaseIn = Math.min(1, earned / (e.earnedAmount[n] * k)) * e.max[n] * k;
    const x = Math.max(agi, earned), lo = e.phaseStart[statusKey][n] * k, hi = e.phaseEnd[statusKey][n] * k;
    const phaseOut = x <= lo ? e.max[n] * k : Math.max(0, e.max[n] * k * (hi - x) / (hi - lo));
    eitc = Math.max(0, Math.min(phaseIn, phaseOut));
  }
  const credits = nonrefundable + actc + aotc * c.aotc.refundableShare + eitc;

  let local = 0;
  const lt = t.local;
  if (lt?.kind === 'nyc') {
    const nyc = (health.local.nyc as Record<string, number[][]>)[t.status];
    local = bracketTax(taxableIncome, scale(nyc, k));
  } else if (lt?.kind === 'wages') local = (lt.rate ?? 0) * (t.wages + t.selfEmployment);
  else if (lt?.kind === 'income') local = (lt.rate ?? 0) * taxableIncome;

  let waGains = 0;
  if (t.state === 'WA' && t.longTermGains > 0) {
    const w = health.waCapitalGains;
    const ex = w.exemption2025 * k * Math.pow(1.025, Math.max(0, rulesFor(t.year).year - 2025));
    const g = Math.max(0, t.longTermGains - ex);
    waGains = g * w.rate + Math.max(0, t.longTermGains - w.surchargeAbove) * w.surcharge;
  }

  const total = ordinaryTax + capitalGains + amt + niit + ficaTax + state + waGains + local + penalty - credits - ftcCredit + foreignPaid;
  const gross = t.wages + t.selfEmployment + t.otherOrdinary + t.interest + preferential + t.socialSecurity;
  return {
    federal: ordinaryTax,
    capitalGains,
    niit,
    fica: ficaTax,
    state: state + waGains,
    penalty,
    total,
    taxableIncome,
    ordinaryTaxable,
    taxableSocialSecurity: ssTaxable,
    marginalRate: marginalRate(ordinaryTaxable + excluded, ordinaryBrackets),
    effectiveRate: gross > 0 ? total / gross : 0,
    agi,
    deduction,
    itemized,
    credits,
    amt,
    local,
    seniorDeduction: senior,
    foreignExclusion: excluded,
    foreignTaxCredit: ftcCredit,
    foreignTaxPaid: foreignPaid,
    ftc,
    qbi: qbiDed,
  };
}

function flatTax(t: TaxInput, rate: number): TaxResult {
  const r = rulesFor(t.year).rules;
  const base = Math.max(0, t.wages + t.selfEmployment + t.otherOrdinary + t.interest + t.qualifiedDividends
    + Math.max(0, t.longTermGains) + 0.85 * t.socialSecurity - t.preTaxDeductions);
  const penalty = t.earlyWithdrawals * r.earlyWithdrawalPenalty + (t.hsaPenaltyBase ?? 0) * 0.2;
  const income = base * rate;
  const gross = t.wages + t.selfEmployment + t.otherOrdinary + t.interest + t.qualifiedDividends + Math.max(0, t.longTermGains) + t.socialSecurity;
  return { federal: income, capitalGains: 0, niit: 0, fica: 0, state: 0, penalty, total: income + penalty, taxableIncome: base,
    ordinaryTaxable: base, taxableSocialSecurity: 0.85 * t.socialSecurity, marginalRate: rate, effectiveRate: gross > 0 ? (income + penalty) / gross : 0,
    agi: base, deduction: 0, itemized: false, credits: 0, amt: 0, local: 0, foreignExclusion: 0, foreignTaxCredit: 0, foreignTaxPaid: 0, seniorDeduction: 0, qbi: 0 };
}

type MedicareYear = (typeof health.medicare)['2026'];

function latest<T>(table: Record<string, T>, year: number): T {
  const keys = Object.keys(table).map(Number).sort((a, b) => a - b);
  let y = keys[0];
  for (const k of keys) if (k <= year) y = k;
  return table[String(y)];
}

export function medicarePremium(year: number, magiTwoYearsBack: number, status: FilingStatus, partDBase: number, index: number, healthIndex: number): number {
  const m = latest(health.medicare as unknown as Record<string, MedicareYear>, year);
  const tiers = status === 'mfj' ? m.tiers.mfj : m.tiers.single;
  let tier = 0;
  for (let i = 0; i < tiers.length; i++) if (magiTwoYearsBack > tiers[i] * index) tier = i + 1;
  return (m.partB * healthIndex + m.partBSurcharge[tier] * index + partDBase * healthIndex + m.partDSurcharge[tier] * index) * 12;
}

type AcaYear = (typeof health.aca)['2026'];

export function acaNetPremium(year: number, magi: number, householdSize: number, covered: number, benchmarkEach: number, index: number): number {
  if (covered <= 0) return 0;
  const a = latest(health.aca as unknown as Record<string, AcaYear>, year);
  const poverty = (a.povertyLine.first + a.povertyLine.each * (householdSize - 1)) * index;
  const ratio = magi / poverty;
  const benchmark = benchmarkEach * covered;
  if (ratio > 4) return benchmark; // no credit above 400% of the poverty line
  let pct = a.applicable[0][2];
  for (const [lo, hi, p0, p1] of a.applicable) if (ratio >= lo && ratio < hi) pct = p0 + ((p1 - p0) * (ratio - lo)) / (hi - lo);
  return Math.min(benchmark, Math.max(0, magi) * pct);
}

export function rulesTiers(status: FilingStatus): number {
  const m = latest(health.medicare as unknown as Record<string, MedicareYear>, 9999);
  return (status === 'mfj' ? m.tiers.mfj : m.tiers.single)[0];
}

export function acaLimit(householdSize: number, multiple = 4): number {
  const a = latest(health.aca as unknown as Record<string, AcaYear>, 9999);
  return multiple * (a.povertyLine.first + a.povertyLine.each * (householdSize - 1));
}

export function estateTax(estate: number, year: number, index: number, people: number): number {
  const e = (rulesFor(year).rules as unknown as { estate: { exemption: number; rate: number } }).estate;
  const exempt = e.exemption * index * Math.max(1, people);
  return Math.max(0, estate - exempt) * e.rate;
}
