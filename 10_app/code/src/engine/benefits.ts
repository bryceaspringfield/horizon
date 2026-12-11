import mit from '../data/benefits/mit.json';
import type { Income } from './types';

export type MitGroup = 'staff' | 'support';
export type MitPlan = 'ppo' | 'hdhp';
export type MitTier = 'employee' | 'spouse' | 'children' | 'family';
export const MIT = mit;

export function applyMit(inc: Income, group: MitGroup, plan: MitPlan, tier: MitTier): Income {
  const m = mit.medical[plan] as { name: string; premium: Record<MitGroup, Record<MitTier, number>>; hsaEmployer?: Record<MitTier, number> };
  const paychecks = mit.groups[group].paychecks;
  const others = (inc.deductions ?? []).filter((d) => !d.name.startsWith('MIT medical'));
  return {
    ...inc,
    paychecks,
    deductions: [...others, { name: `MIT medical: ${m.name}`, amount: m.premium[group][tier], per: 'paycheck', treatment: 'all' }],
    employerHsa: plan === 'hdhp' ? m.hsaEmployer?.[tier] : undefined,
    employerMatch: mit.retirement401k.matchRate,
    matchLimit: mit.retirement401k.matchLimit,
  };
}
