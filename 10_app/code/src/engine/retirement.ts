import { rules } from './tax';

export function benefitAtClaim(pia: number, claimAge: number): number {
  const b = rules.socialSecurityBenefit;
  const months = Math.round((claimAge - b.fullRetirementAge) * 12);
  if (months >= 0) {
    const delayed = Math.min(months, (b.maxDelayAge - b.fullRetirementAge) * 12);
    return pia * (1 + (delayed / 12) * b.delayedCreditPerYear);
  }
  const early = -months;
  const first = Math.min(early, 36), rest = Math.max(0, early - 36);
  return pia * (1 - first * b.earlyReductionFirst36 - rest * b.earlyReductionAfter36);
}

export function spousalAtClaim(partnerPia: number, claimAge: number): number {
  const b = rules.socialSecurityBenefit;
  const early = Math.max(0, Math.round((b.fullRetirementAge - claimAge) * 12));
  const first = Math.min(early, 36), rest = Math.max(0, early - 36);
  return 0.5 * partnerPia * (1 - first * (25 / 36 / 100) - rest * (5 / 12 / 100));
}

export function piaFromAime(aime: number, index = 1): number {
  const [b1, b2] = rules.socialSecurityBenefit.bendPoints.map((x) => x * index);
  return 0.9 * Math.min(aime, b1) + 0.32 * Math.max(0, Math.min(aime, b2) - b1) + 0.15 * Math.max(0, aime - b2);
}

export function rmdStartAge(birthYear: number): number {
  const a = rules.rmdStartAge;
  if (birthYear < 1951) return a.bornBefore1951;
  if (birthYear < 1960) return a.born1951to1959;
  return a.born1960orLater;
}

export function estimatePia(realSalary: number, yearsWorked: number, wageBase = rules.fica.wageBase): number {
  const covered = Math.min(realSalary, wageBase);
  const aime = (covered * Math.min(35, yearsWorked)) / 35 / 12;
  return piaFromAime(aime);
}
