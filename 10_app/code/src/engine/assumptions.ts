import market from '../data/market_assumptions.json';
import type { Assumptions } from './types';

export interface HorizonBand { through: number; inflation?: number; stocks?: number; bonds?: number; cash?: number }
export type BandKey = 'inflation' | 'stocks' | 'bonds' | 'cash';

export const MARKET = market;
const SORTED = new WeakMap<HorizonBand[], HorizonBand[]>();

export function assumptionAt(a: Assumptions, key: BandKey, i: number): number {
  if (!a.horizons?.length) return key === 'inflation' ? a.inflation : a.returns[key];
  let sorted = SORTED.get(a.horizons);
  if (!sorted) { sorted = a.horizons.slice().sort((p, q) => p.through - q.through); SORTED.set(a.horizons, sorted); }
  const band = sorted.find((b) => i + 1 <= b.through && b[key] !== undefined);
  if (band) return band[key]!;
  return key === 'inflation' ? a.inflation : a.returns[key];
}

export function consensus(): Pick<Assumptions, 'inflation' | 'returns' | 'volatility' | 'correlation' | 'dividendYield' | 'horizons'> {
  const b = market.base;
  return {
    inflation: b.inflation,
    returns: { stocks: b.stocks, bonds: b.bonds, cash: b.cash },
    volatility: { stocks: b.volStocks, bonds: b.volBonds, cash: 0.01 },
    correlation: b.correlation,
    dividendYield: b.dividendYield,
    horizons: market.bands.map((x) => ({ ...x })),
  };
}
