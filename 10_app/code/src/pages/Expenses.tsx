import { uid } from '../engine/defaults';
import type { Expense, ExpenseKind } from '../engine/types';
import { useProjection } from '../useProjection';
import { useActivePlan } from '../store';
import { Card, Check, ListEditor, Num, Select, Stat, Text, money } from '../ui';
import { SPEND_CATEGORIES, categoryOf, type SpendCategory } from '../engine/cards';
import { CurrencySelect, StepsEditor, WhenField, useUpdate } from './editorParts';

const EXPENSE_KINDS: [ExpenseKind, string][] = [
  ['living', 'Living expenses'], ['housing', 'Housing'], ['healthcare', 'Healthcare'], ['education', 'Education'], ['travel', 'Travel'], ['insurance', 'Insurance'], ['longTermCare', 'Long-term care'], ['childcare', 'Childcare (counts toward the care credit)'], ['transportation', 'Transportation'], ['pets', 'Pets'], ['homeProjects', 'Home projects'], ['oneTime', 'One-time'], ['other', 'Other'],
];

function PaidByEditor({ list, start, onChange }: { list?: { from: string; to?: string; share: number; who?: string }[]; start: number; onChange: (l: { from: string; to?: string; share: number; who?: string }[]) => void }) {
  const ps = list ?? [];
  const put = (j: number, f: (x: (typeof ps)[number]) => (typeof ps)[number]) => onChange(ps.map((x, k) => (k === j ? f(x) : x)));
  return (
    <div className="span steps">
      {!!ps.length && <strong>Paid by someone else</strong>}
      {ps.map((b, j) => (
        <div key={j} className="row">
          <Text label="Who pays" value={b.who ?? ''} onChange={(v) => put(j, (x) => ({ ...x, who: v || undefined }))} />
          <Num label="Share they pay" percent value={b.share} onChange={(v) => put(j, (x) => ({ ...x, share: Math.max(0, Math.min(1, v)) }))} />
          <label className="field"><span>From</span><div className="input"><input type="date" value={b.from} onChange={(e) => e.target.value && put(j, (x) => ({ ...x, from: e.target.value }))} /></div></label>
          <label className="field"><span>Until (blank: for good)</span><div className="input"><input type="date" value={b.to ?? ''} onChange={(e) => put(j, (x) => ({ ...x, to: e.target.value || undefined }))} /></div></label>
          <button className="ghost danger" onClick={() => onChange(ps.filter((_, k) => k !== j))}>Remove</button>
        </div>
      ))}
      <button className="ghost" onClick={() => onChange([...ps, { from: start + '-01-01', share: 1 }])}>+ Paid by someone else</button>
    </div>
  );
}

const ADD_TILES: [ExpenseKind, string, number, string][] = [
  ['living', 'Living expenses', 0, 'Groceries, bills, and everyday costs'], ['housing', 'Rent', 0, 'Rent for the home you live in'],
  ['transportation', 'Transportation', 0, 'Gas, transit, and getting around'], ['insurance', 'Insurance', 0, 'Life, disability, and umbrella policies'],
  ['homeProjects', 'Home projects', 0, 'Renovations, repairs, and upgrades'], ['pets', 'Pets', 0, 'Food, vet visits, and pet care'],
  ['oneTime', 'Emergency', 0, 'An unexpected one-time cost'], ['healthcare', 'Healthcare', 0, 'Premiums, copays, and prescriptions'],
  ['childcare', 'Childcare', 0, 'Daycare and care while you work'], ['education', 'Education', 0, 'Tuition, books, and fees'],
  ['travel', 'Travel', 0, 'Trips and vacations'], ['other', 'Other', 0, 'Anything else'],
];

export function ExpensesPage() {
  const plan = useActivePlan();
  const update = useUpdate();
  const funds = [['', 'Cash flow'], ...plan.accounts.filter((a) => a.kind === 'college529').map((a) => [a.id, a.name])] as [string, string][];
  const { proj } = useProjection();
  const add = (kind: ExpenseKind, name: string, amount: number) => update((p) => { p.expenses.push({ id: 'e' + uid(), name, kind, amount, startYear: p.startYear, growth: 0 }); });
  const first = proj.years[0];
  const retireYear = Math.min(...plan.people.map((q) => q.birthYear + (plan.strategy.retirementAge[q.id] ?? 65)));
  const inRetirement = proj.years.find((y) => y.year === retireYear);
  const lifetime = proj.years.reduce((t, y) => t + y.totalExpenses, 0);
  const last = proj.years[proj.years.length - 1];
  return (
    <>
    <div className="stats">
      <Stat icon="trend" label="Spending this year" value={money(first?.totalExpenses ?? 0)} />
      <Stat icon="trend" label="In retirement" value={money(inRetirement?.totalExpenses ?? 0)} sub={'a year, from ' + retireYear} />
      <Stat icon="trend" label="Lifetime" value={money(lifetime, true)} />
      <Stat icon="trend" label="Legacy" value={money(last?.netWorth ?? 0, true)} sub={last ? 'at the end, ' + last.year : ''} />
    </div>
    <Card title="Add an expense">
      <div className="tiles">
        {ADD_TILES.map(([kind, name, amount, sub]) => (
          <button key={name} className="tile" onClick={() => add(kind, name, amount)}><b>{name}</b><small>{sub}</small></button>
        ))}
      </div>
    </Card>
    <Card title="Expenses">
      <ListEditor<Expense>
        items={plan.expenses}
        title={(x) => `${x.name} · ${money(x.amount)}${x.kind === 'oneTime' ? ' once in ' + x.startYear : '/yr'}`}
        empty="Add living expenses, healthcare, travel, and one-time costs."
        onAdd={() => update((p) => { p.expenses.push({ id: 'e' + uid(), name: 'New expense', kind: 'other', amount: 5000, startYear: p.startYear, growth: 0 }); })}
        onRemove={(i) => update((p) => { p.expenses.splice(i, 1); })}
        render={(x, i) => {
          const set = (fn: (v: Expense) => void) => update((p) => fn(p.expenses[i]));
          return (
            <>
              <Text label="Name" value={x.name} onChange={(v) => set((y) => { y.name = v; })} />
              <CurrencySelect value={x.currency} onChange={(v) => set((y) => { y.currency = v; })} />
              {x.kind === 'healthcare' && <Check label="Bills paid through a health plan" value={!!x.coverage} onChange={(v) => set((y) => { y.coverage = v ? { deductible: 1700, coinsurance: 0.2, oopMax: 5000 } : undefined; })} />}
              {x.kind === 'healthcare' && x.coverage && <>
                <Num label="Deductible" value={x.coverage.deductible} onChange={(v) => set((y) => { y.coverage = { ...y.coverage!, deductible: v }; })} />
                <Num label="Coinsurance after the deductible" percent value={x.coverage.coinsurance} onChange={(v) => set((y) => { y.coverage = { ...y.coverage!, coinsurance: v }; })} />
                <Num label="Out-of-pocket maximum" value={x.coverage.oopMax} onChange={(v) => set((y) => { y.coverage = { ...y.coverage!, oopMax: v }; })} />
              </>}
              <Num label="Shared with how many others" value={x.sharedWith ?? 0} onChange={(v) => set((y) => { y.sharedWith = Math.max(0, Math.round(v)) || undefined; })} />
              {!!x.sharedWith && <Num label="Own plan would cost a year" value={x.soloPrice ?? 0} onChange={(v) => set((y) => { y.soloPrice = v > 0 ? v : undefined; })} />}
              <Check label="Shared cost: grows with the household" value={!!x.scalesWithHousehold} onChange={(v) => set((y) => { y.scalesWithHousehold = v || undefined; })} />
              <Select label="Spender" value={x.spender ?? ''} options={[['', 'Household'], ...plan.people.map((q) => [q.id, q.name] as [string, string])]} onChange={(v) => set((y) => { y.spender = v || undefined; })} />
              {x.kind !== 'oneTime' && <Num label="Repeats every (years)" value={x.everyYears ?? 1} onChange={(v) => set((y) => { y.everyYears = Math.round(v) > 1 ? Math.round(v) : undefined; })} />}
              <Num label="Discretionary share" percent value={x.discretionary ?? 0} hint="The part which could be cut in a bad stretch. Flexible spending (Strategy) uses it." onChange={(v) => set((y) => { y.discretionary = Math.max(0, Math.min(1, v)) || undefined; })} />
              <Num label="As a share of income (0: a fixed amount)" percent value={x.incomeShare ?? 0} onChange={(v) => set((y) => { y.incomeShare = v || undefined; })} />
              {!!x.incomeShare && <Select label="Share of" value={x.incomeBasis ?? 'pay'} options={[['pay', 'Pay'], ['all', 'All income']]} onChange={(v) => set((y) => { y.incomeBasis = v; })} />}
              <Select label="Card spending category" value={categoryOf(x)} options={SPEND_CATEGORIES.map(([k, l]) => [k, l] as [SpendCategory, string])} onChange={(v) => set((y) => { y.spendCategory = v; })} />
              <PaidByEditor list={x.paidBy} start={x.startYear} onChange={(l) => set((y) => { y.paidBy = l.length ? l : undefined; })} />
              <Num label="Paid back to you" percent value={x.reimbursedShare ?? 0} onChange={(v) => set((y) => { y.reimbursedShare = v ? Math.min(1, v) : undefined; })} />
              {!!x.reimbursedShare && <Num label="Paid back after (years; 0 the same year)" value={x.reimbursedAfterYears ?? 0} onChange={(v) => set((y) => { y.reimbursedAfterYears = Math.max(0, v); })} />}
              {(x.kind === 'healthcare' || x.kind === 'childcare') && <Check label="Paid through a workplace FSA" value={!!x.fsa} onChange={(v) => set((y) => { y.fsa = v || undefined; })} />}
              <Select label="Type" value={x.kind} options={EXPENSE_KINDS} onChange={(v) => set((y) => { y.kind = v; })} />
              <Num label={(x.kind === 'oneTime' ? 'Amount' : 'Yearly amount') + (x.nominal ? " (that year's $)" : " (today's $)")} value={x.amount} onChange={(v) => set((y) => { y.amount = v; })} />
              <WhenField label={x.kind === 'oneTime' ? 'When' : 'Starts'} value={x.start} year={x.startYear} onChange={(r) => set((y) => { y.start = r; })} onYear={(v) => set((y) => { y.startYear = v ?? y.startYear; })} />
              {x.kind !== 'oneTime' && <WhenField label="Ends" value={x.end} year={x.endYear} defaultLabel="For life" onChange={(r) => set((y) => { y.end = r; })} onYear={(v) => set((y) => { y.endYear = v; })} />}
              <Num label="Growth above inflation" percent value={x.growth} onChange={(v) => set((y) => { y.growth = v; })} />
              <Check label="Amounts in future dollars of their year" value={!!x.nominal} onChange={(v) => set((y) => { y.nominal = v; })} />
              {x.kind !== 'oneTime' && <StepsEditor steps={x.steps} nominal={x.nominal} onChange={(st) => set((y) => { y.steps = st; })} />}
              {x.kind === 'education' && <Select label="Paid from" value={x.fundedBy ?? ''} options={funds} onChange={(v) => set((y) => { y.fundedBy = v || undefined; })} />}
            </>
          );
        }}
      />
    </Card>
    </>
  );
}
