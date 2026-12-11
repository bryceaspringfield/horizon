import { useMemo } from 'react';
import { uid } from '../engine/defaults';
import type { Transfer, WithdrawalStep } from '../engine/types';
import { useActivePlan } from '../store';
import { Card, Check, ListEditor, Num, Select, Stat, Text, money } from '../ui';
import { strategyImpact } from '../engine/impact';
import { useUpdate } from './editorParts';

function ImpactCard({ focus }: { focus: StrategyFocus }) {
  const plan = useActivePlan();
  const r = useMemo(() => strategyImpact(plan, focus), [plan, focus]);
  const tone = (v: number, good: boolean) => (Math.abs(v) < 1 ? undefined : good ? 'good' : 'bad') as 'good' | 'bad' | undefined;
  return (
    <div className="stats">
      <Stat label={r.moreTaxes >= 0 ? 'More in lifetime taxes' : 'Less in lifetime taxes'} value={money(Math.abs(r.moreTaxes), true)} sub={`${money(r.on.taxes, true)} with it, ${money(r.off.taxes, true)} without`} tone={tone(r.moreTaxes, r.moreTaxes < 0)} />
      <Stat label={r.moreLegacy >= 0 ? 'Gained in net legacy' : 'Lost in net legacy'} value={money(Math.abs(r.moreLegacy), true)} sub={`${money(r.on.legacy, true)} with it, ${money(r.off.legacy, true)} without`} tone={tone(r.moreLegacy, r.moreLegacy > 0)} />
    </div>
  );
}

const STEP_LABEL: Record<WithdrawalStep, string> = { cash: 'Cash', taxable: 'Taxable', traditional: 'Traditional', roth: 'Roth', hsa: 'HSA' };

export type StrategyFocus = 'tax' | 'flex' | 'roth' | 'drawdown' | 'harvest';
export function StrategyPage({ focus }: { focus?: StrategyFocus } = {}) {
  const show = (...f: StrategyFocus[]) => !focus || f.includes(focus);
  const plan = useActivePlan();
  const update = useUpdate();
  const s = plan.strategy;
  const moveLater = (i: number, d: number) => update((p) => {
    const o = p.strategy.withdrawalOrderLater!.order; const j = i + d;
    if (j < 0 || j >= o.length) return;
    [o[i], o[j]] = [o[j], o[i]];
  });
  const move = (i: number, d: number) => update((p) => {
    const o = p.strategy.withdrawalOrder; const j = i + d;
    if (j < 0 || j >= o.length) return;
    [o[i], o[j]] = [o[j], o[i]];
  });
  return (
    <>
      {focus && <ImpactCard focus={focus} />}
      {show('tax') && <Card title="Saving while working">
        <div className="grid">
          <Num label="Cash to keep on hand (today's $)" value={s.cashTarget} onChange={(v) => update((p) => { p.strategy.cashTarget = v; })} />
          <Num label="Traditional IRA a year" value={s.iraContribution} onChange={(v) => update((p) => { p.strategy.iraContribution = v; })} />
          <Num label="Roth IRA a year" value={s.rothIraContribution} onChange={(v) => update((p) => { p.strategy.rothIraContribution = v; })} />
          <Num label="HSA a year" value={s.hsaContribution} onChange={(v) => update((p) => { p.strategy.hsaContribution = v; })} />
          <Check label="Choose Roth or traditional each year" value={!!s.autoRoth} onChange={(v) => update((p) => { p.strategy.autoRoth = v || undefined; })} />
          <Check label="Backdoor Roth (no income limit on the Roth IRA)" value={!!s.backdoorRoth} onChange={(v) => update((p) => { p.strategy.backdoorRoth = v; })} />
          <Num label="Mega backdoor Roth a year" value={s.megaBackdoor ?? 0} onChange={(v) => update((p) => { p.strategy.megaBackdoor = v; })} />
          <Select label="Leftover pay goes to" value={s.surplusTo ?? 'invest'} options={[['invest', 'Investing (taxable account)'], ['debt', 'Paying debts down first']]} onChange={(v) => update((p) => { p.strategy.surplusTo = v; })} />
        </div>
      </Card>}
      {show('drawdown', 'tax', 'flex', 'harvest') && <Card title={focus === 'flex' ? 'Flexible spending' : focus === 'harvest' ? 'Gain harvesting' : 'Withdrawals in retirement'}>
        {show('drawdown') && <><ol className="order">
          {s.withdrawalOrder.map((step, i) => (
            <li key={step}>
              {STEP_LABEL[step]}
              <span>
                <button className="ghost" onClick={() => move(i, -1)}>↑</button>
                <button className="ghost" onClick={() => move(i, 1)}>↓</button>
              </span>
            </li>
          ))}
        </ol>
        <div className="grid">
          <Check label="Change the order from a later year" value={!!s.withdrawalOrderLater} onChange={(v) => update((p) => { p.strategy.withdrawalOrderLater = v ? { year: p.startYear + 20, order: [...p.strategy.withdrawalOrder] } : undefined; })} />
          {s.withdrawalOrderLater && <Select label="Change the order when" value={s.withdrawalOrderLater.milestoneId ?? ''} options={[['', 'A year comes'], ...plan.milestones.map((m) => [m.id, m.name + ' is reached'] as [string, string])]} onChange={(v) => update((p) => { p.strategy.withdrawalOrderLater!.milestoneId = v || undefined; })} />}
          {s.withdrawalOrderLater && !s.withdrawalOrderLater.milestoneId && <Num label="From the year" value={s.withdrawalOrderLater.year} onChange={(v) => update((p) => { p.strategy.withdrawalOrderLater!.year = v; })} />}
        </div>
        {s.withdrawalOrderLater && <ol className="order">
          {s.withdrawalOrderLater.order.map((step, i) => (
            <li key={step}>
              {STEP_LABEL[step]}
              <span>
                <button className="ghost" onClick={() => moveLater(i, -1)}>↑</button>
                <button className="ghost" onClick={() => moveLater(i, 1)}>↓</button>
              </span>
            </li>
          ))}
        </ol>}</>}
        <div className="grid">
          {show('drawdown') && <Select label="How to draw" value={s.withdrawalMethod ?? 'order'} options={[['order', 'In the order above'], ['proportional', 'In proportion to balances']]}
            onChange={(v) => update((p) => { p.strategy.withdrawalMethod = v; })} />}
          {show('tax', 'drawdown') && <Select label="Shield withdrawals under" value={s.shield ?? 'none'} options={[['none', 'No limit'], ['bracket12', 'The 12% bracket'], ['bracket22', 'The 22% bracket'], ['bracket24', 'The 24% bracket'], ['irmaa', 'The first IRMAA tier'], ['aca', 'The ACA credit limit (400% FPL)']]}
            onChange={(v) => update((p) => { p.strategy.shield = v; })} />}
          {show('tax', 'drawdown') && <div className="span row">
            <span>Also hold under</span>
            {([['bracket12', '12% bracket'], ['bracket22', '22% bracket'], ['bracket24', '24% bracket'], ['irmaa', 'IRMAA tier 1'], ['aca', 'ACA limit']] as const).map(([k, l]) => (
              <Check key={k} label={l} value={!!s.shields?.includes(k)} onChange={(v) => update((p) => { const cur = new Set(p.strategy.shields ?? []); if (v) cur.add(k); else cur.delete(k); p.strategy.shields = cur.size ? [...cur] : undefined; })} />
            ))}
          </div>}
          {show('tax', 'drawdown') && <Num label="Income ceiling (AGI, today's $; 0 for none)" value={s.incomeCeiling ?? 0} onChange={(v) => update((p) => { p.strategy.incomeCeiling = v > 0 ? v : undefined; })} />}
          {show('tax', 'drawdown') && ((s.shield && s.shield !== 'none') || !!s.shields?.length || !!s.incomeCeiling) && <Num label="Shield from year (0 for the start)" value={s.shieldFrom ?? 0} onChange={(v) => update((p) => { p.strategy.shieldFrom = v || undefined; })} />}
          {show('tax', 'drawdown') && ((s.shield && s.shield !== 'none') || !!s.shields?.length || !!s.incomeCeiling) && <Num label="Shield until year (0 for the end)" value={s.shieldTo ?? 0} onChange={(v) => update((p) => { p.strategy.shieldTo = v || undefined; })} />}
          {show('tax', 'drawdown') && s.shield === 'aca' && <Num label="Keep income under this multiple of the poverty line" value={s.fplMultiple ?? 4} onChange={(v) => update((p) => { p.strategy.fplMultiple = v > 0 ? v : undefined; })} />}
          {show('harvest', 'tax') && <Check label="Realize gains in the 0% capital gains band each year" value={!!s.harvestZeroGains} onChange={(v) => update((p) => { p.strategy.harvestZeroGains = v; })} />}
          {show('drawdown', 'flex') && <Select label="Spending rule" value={s.spending} options={[['expenses', 'The plan\'s expenses'], ['fixedPercent', 'Fixed share of the portfolio'], ['guardrails', 'Guardrails (±10% when the rate drifts 20%)'], ['vpw', 'Variable percentage (spend down by the plan end)'], ['textbook', 'Textbook rule (a share of the first year, then with inflation)'], ['cape', 'CAPE-based (more when stocks are cheap)']]}
            onChange={(v) => update((p) => { p.strategy.spending = v; })} />}
          {show('drawdown', 'flex') && s.spending === 'cape' && <>
            <Num label="CAPE ratio today" value={s.cape?.now ?? 30} onChange={(v) => update((p) => { p.strategy.cape = { ...(p.strategy.cape ?? { now: 30, base: 0.0175, weight: 0.5 }), now: Math.max(1, v) }; })} />
            <Num label="Base withdrawal rate" percent value={s.cape?.base ?? 0.0175} onChange={(v) => update((p) => { p.strategy.cape = { ...(p.strategy.cape ?? { now: 30, base: 0.0175, weight: 0.5 }), base: v }; })} />
            <Num label="Weight on the earnings yield" value={s.cape?.weight ?? 0.5} onChange={(v) => update((p) => { p.strategy.cape = { ...(p.strategy.cape ?? { now: 30, base: 0.0175, weight: 0.5 }), weight: v }; })} />
          </>}
          {(s.spending === 'fixedPercent' || s.spending === 'guardrails' || s.spending === 'textbook') && <Num label="Withdrawal rate" percent value={s.spendingRate} onChange={(v) => update((p) => { p.strategy.spendingRate = v; })} />}
          {show('drawdown') && <Num label="Safe withdrawal rate (FI test)" percent value={s.safeWithdrawalRate} onChange={(v) => update((p) => { p.strategy.safeWithdrawalRate = v; })} />}
          {show('drawdown') && <Check label="Count real assets (home equity) toward FI and net worth milestones" value={!!s.fiCountsRealAssets} onChange={(v) => update((p) => { p.strategy.fiCountsRealAssets = v; })} />}
          {show('flex') && <Check label="Flexible spending: cut discretionary spending in bad stretches" value={!!s.flex?.enabled} onChange={(v) => update((p) => { p.strategy.flex = { drop: 0.2, cut: 0.5, rise: 0.25, boost: 0, ...p.strategy.flex, enabled: v }; })} />}
          {show('flex') && s.flex?.enabled && <>
            <Num label="Cut when the portfolio is under its high by" percent value={s.flex.drop} onChange={(v) => update((p) => { p.strategy.flex!.drop = v; })} />
            <Num label="Share of discretionary spending cut" percent value={s.flex.cut} onChange={(v) => update((p) => { p.strategy.flex!.cut = Math.max(0, Math.min(1, v)); })} />
            <Num label="Raise when the portfolio is above its start by" percent value={s.flex.rise ?? 0.25} onChange={(v) => update((p) => { p.strategy.flex!.rise = v; })} />
            <Num label="Raise of discretionary spending" percent value={s.flex.boost ?? 0} onChange={(v) => update((p) => { p.strategy.flex!.boost = v; })} />
            {(s.flex.rules ?? []).map((r, j) => (
              <div key={j} className="span row">
                <Num label="Further rule: when under its high by" percent value={r.drop} onChange={(v) => update((p) => { p.strategy.flex!.rules![j].drop = v; })} />
                <Num label="cut by" percent value={r.cut} onChange={(v) => update((p) => { p.strategy.flex!.rules![j].cut = Math.max(0, Math.min(1, v)); })} />
                <button className="ghost danger" onClick={() => update((p) => { p.strategy.flex!.rules!.splice(j, 1); })}>Remove</button>
              </div>
            ))}
            <button className="ghost" onClick={() => update((p) => { (p.strategy.flex!.rules ??= []).push({ drop: Math.min(0.9, p.strategy.flex!.drop * 2), cut: Math.min(1, p.strategy.flex!.cut * 1.5) }); })}>+ Add rule</button>
            <Select label="Between rules" value={s.flex.interpolate ? 'line' : 'step'} options={[['step', 'Step: apply a rule once its drop is met'], ['line', 'Interpolate: grow the cut in a line']]} onChange={(v) => update((p) => { p.strategy.flex!.interpolate = v === 'line' || undefined; })} />
            <Select label="Flex applies to" value={s.flex.scope ?? 'discretionary'} options={[['discretionary', 'Discretionary spending only'], ['all', 'All spending']]} onChange={(v) => update((p) => { p.strategy.flex!.scope = v === 'all' ? 'all' : undefined; })} />
            <Num label="Flex from year (0 for the start)" value={s.flex.from ?? 0} onChange={(v) => update((p) => { p.strategy.flex!.from = v || undefined; })} />
            <Num label="Flex until year (0 for the end)" value={s.flex.to ?? 0} onChange={(v) => update((p) => { p.strategy.flex!.to = v || undefined; })} />
          </>}
          {show('tax') && <Check label="Give to charity from IRAs from 71 (qualified charitable distributions)" value={!!s.qcd} onChange={(v) => update((p) => { p.strategy.qcd = v; })} />}
        </div>
      </Card>}
      <TransfersCard />
      {show('drawdown') && <Card title="Asset allocation over time (glide path)">
        <div className="grid">
          <Check label="Shift from stocks to bonds with age" value={!!s.glidePath?.enabled} onChange={(v) => update((p) => { p.strategy.glidePath = { startAge: 45, endAge: 70, endStocks: 0.5, ...p.strategy.glidePath, enabled: v }; })} />
          {s.glidePath?.enabled && <>
            <Num label="From age" value={s.glidePath.startAge} onChange={(v) => update((p) => { p.strategy.glidePath!.startAge = v; })} />
            <Num label="To age" value={s.glidePath.endAge} onChange={(v) => update((p) => { p.strategy.glidePath!.endAge = v; })} />
            <Num label="Stocks at the end" percent value={s.glidePath.endStocks} onChange={(v) => update((p) => { p.strategy.glidePath!.endStocks = v; })} />
          </>}
        </div>
      </Card>}
      {show('roth', 'tax') && <Card title="Roth conversions">
        <div className="grid">
          <Select label="Fill up to the bracket" value={String(s.rothConversionBracket)} options={[['0', 'No conversions'], ['0.1', '10%'], ['0.12', '12%'], ['0.22', '22%'], ['0.24', '24%'], ['0.32', '32%']]}
            onChange={(v) => update((p) => { p.strategy.rothConversionBracket = Number(v); })} />
          {s.rothConversionBracket > 0 && <Select label="Convert from" value={s.rothConversionSource ?? ''} options={[['', 'Every traditional account'], ...plan.accounts.filter((x) => x.kind === 'traditional').map((x) => [x.id, x.name] as [string, string])]} onChange={(v) => update((p) => { p.strategy.rothConversionSource = v || undefined; })} />}
          <Num label="From year" value={s.rothConversionStart ?? plan.startYear} onChange={(v) => update((p) => { p.strategy.rothConversionStart = v; })} />
          <Num label="To year" value={s.rothConversionEnd ?? plan.startYear + 30} onChange={(v) => update((p) => { p.strategy.rothConversionEnd = v; })} />
          <Num label="Conversion cap a year (today's $; 0: none)" value={s.rothConversionCap ?? 0} onChange={(v) => update((p) => { p.strategy.rothConversionCap = v || undefined; })} />
        </div>
        <div className="grid" style={{ marginTop: 10 }}>
          {(s.manualConversions ?? []).map((m, i) => (
            <div key={i} className="row">
              <Num label="Convert in year" value={m.year} onChange={(v) => update((p) => { p.strategy.manualConversions![i].year = v; })} />
              <Num label="Amount (today's $)" value={m.amount} onChange={(v) => update((p) => { p.strategy.manualConversions![i].amount = v; })} />
              <button className="ghost danger" onClick={() => update((p) => { p.strategy.manualConversions!.splice(i, 1); })}>Remove</button>
            </div>
          ))}
          <div><button className="ghost" onClick={() => update((p) => { (p.strategy.manualConversions ??= []).push({ year: p.startYear + 5, amount: 50000 }); })}>+ A conversion in a set year</button></div>
        </div>
        <div className="grid" style={{ marginTop: 10 }}>
          <Check label="72(t) SEPP withdrawals before 59½ (no penalty)" value={!!s.sepp?.enabled} onChange={(v) => update((p) => { p.strategy.sepp = { startYear: p.startYear + 10, ...p.strategy.sepp, enabled: v }; })} />
          {s.sepp?.enabled && <Num label="SEPP from year" value={s.sepp.startYear} onChange={(v) => update((p) => { p.strategy.sepp!.startYear = v; })} />}
        </div>
      </Card>}
    </>
  );
}

function TransfersCard() {
  const plan = useActivePlan();
  const update = useUpdate();
  const list = plan.strategy.transfers ?? [];
  const accts = plan.accounts.filter((a) => a.kind !== 'asset').map((a) => [a.id, a.name] as [string, string]);
  const dests: [string, string][] = [...accts, ['external', 'Outside the plan (a gift)']];
  return (
    <Card title="Scheduled transfers between accounts">
      <ListEditor<Transfer>
        items={list}
        title={(t) => `${t.name} · ${money(t.amount)}/yr ${t.startYear}${t.endYear && t.endYear !== t.startYear ? ' to ' + t.endYear : ''}`}
        empty="Move money between accounts on a schedule: a yearly Roth conversion of a set amount, paying a loan from savings, or moving cash into a brokerage."
        onAdd={() => update((p) => { (p.strategy.transfers ??= []).push({ id: 't' + uid(), name: 'Transfer', from: p.accounts[0]?.id ?? '', to: p.accounts[1]?.id ?? '', amount: 10000, startYear: p.startYear, endYear: p.startYear + 4 }); })}
        onRemove={(i) => update((p) => { p.strategy.transfers!.splice(i, 1); })}
        render={(t, i) => {
          const set = (fn: (x: Transfer) => void) => update((p) => fn(p.strategy.transfers![i]));
          return (
            <>
              <Text label="Name" value={t.name} onChange={(v) => set((x) => { x.name = v; })} />
              <Select label="From" value={t.from} options={accts} onChange={(v) => set((x) => { x.from = v; })} />
              <Select label="To" value={t.to} options={dests} onChange={(v) => set((x) => { x.to = v; })} />
              <Num label="Amount a year (today's $)" value={t.amount} onChange={(v) => set((x) => { x.amount = v; })} />
              <Num label="From year" value={t.startYear} onChange={(v) => set((x) => { x.startYear = v; })} />
              <Num label="To year" value={t.endYear ?? t.startYear} onChange={(v) => set((x) => { x.endYear = v; })} />
            </>
          );
        }}
      />
    </Card>
  );
}
