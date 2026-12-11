export interface Offer { store: string; price: number; coupon?: number; portal?: number; card?: number }
export interface PurchaseGoal { id: string; name: string; price: number; by: string; saved: number; offers?: Offer[] }

export function effectivePrice(o: Offer): number {
  const paid = Math.max(0, o.price - (o.coupon ?? 0));
  return paid * (1 - (o.portal ?? 0) - (o.card ?? 0));
}

export function monthsUntil(by: string, from = new Date()): number {
  const d = new Date(by + 'T00:00:00');
  return Math.max(1, (d.getFullYear() - from.getFullYear()) * 12 + d.getMonth() - from.getMonth());
}

export function goalPlan(g: PurchaseGoal, from = new Date()) {
  const ranked = [...(g.offers ?? [])].sort((a, b) => effectivePrice(a) - effectivePrice(b));
  const target = ranked.length ? effectivePrice(ranked[0]) : g.price;
  const months = monthsUntil(g.by, from);
  return { ranked, target, months, monthly: Math.max(0, target - g.saved) / months };
}
