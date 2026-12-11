import healthJson from '../data/healthcare.json';
import type { LocalTax, Step } from '../engine/types';
import { useActivePlan, useStore } from '../store';
import { Num, Select } from '../ui';
import { CURRENCIES, planCurrency } from '../engine/currency';
import { refLabel, type DateRef } from '../engine/dates';

export function CurrencySelect({ value, onChange }: { value: string | undefined; onChange: (v: string | undefined) => void }) {
  const home = planCurrency(useActivePlan());
  const update = useUpdate();
  const options: [string, string][] = [[home, `${home} (the plan's currency)`], ...CURRENCIES.filter(([c]) => c !== home).map(([c, n]) => [c, `${c}: ${n}`] as [string, string])];
  if (value && !options.some(([c]) => c === value)) options.push([value, value]);
  return <Select label="Currency" value={value ?? home} options={options} onChange={(v) => {
    onChange(v === home ? undefined : v);
    if (v !== home) update((p) => { p.assumptions.fx = { [v]: { rate: 1, drift: 0 }, ...p.assumptions.fx }; });
  }} />;
}

export function useUpdate() {
  return useStore((s) => s.update);
}

export function WhenField({ label, value, year, onChange, onYear, defaultLabel }: {
  label: string; value?: DateRef; year?: number; onChange: (r: DateRef | undefined) => void; onYear: (y: number | undefined) => void; defaultLabel?: string;
}) {
  const plan = useActivePlan();
  const mode = value?.kind ?? (defaultLabel && !year ? 'default' : 'year');
  const events = (plan.events ?? []).map((e) => [e.id, e.name] as [string, string]);
  const people = plan.people.map((p) => [p.id, p.name] as [string, string]);
  const modes: [string, string][] = [...(defaultLabel ? [['default', defaultLabel]] as [string, string][] : []), ['year', 'Year'], ['date', 'Date'], ['event', 'Life event'], ['milestone', 'Milestone'], ['age', 'Age'], ['retirement', 'Retirement']];
  const pick = (m: string) => {
    if (m === 'default') { onChange(undefined); onYear(undefined); }
    else if (m === 'year') { onChange(undefined); onYear(year ?? plan.startYear + 5); }
    else if (m === 'date') onChange({ kind: 'date', date: (year ?? plan.startYear) + '-01-01' });
    else if (m === 'event') onChange(events.length ? { kind: 'event', eventId: events[0][0] } : undefined);
    else if (m === 'milestone') onChange(plan.milestones.length ? { kind: 'milestone', milestoneId: plan.milestones[0].id } : undefined);
    else if (m === 'age') onChange({ kind: 'age', personId: people[0][0], age: 65 });
    else onChange({ kind: 'retirement', personId: people[0][0] });
  };
  return (
    <div className="field when span">
      <span>{label}</span>
      <div className="whenrow">
        <Select label="" value={mode} options={modes} onChange={pick} />
        {mode === 'year' && <Num label="" value={year ?? plan.startYear} onChange={(v) => onYear(v)} />}
        {value?.kind === 'date' && (
          <label className="field"><div className="input"><input type="date" value={value.date} onChange={(e) => { onChange({ kind: 'date', date: e.target.value }); if (e.target.value) onYear(Number(e.target.value.slice(0, 4))); }} /></div></label>
        )}
        {value?.kind === 'event' && <>
          <Select label="" value={value.eventId} options={events} onChange={(v) => onChange({ ...value, eventId: v })} />
          <Select label="" value={value.at ?? 'start'} options={[['start', 'Its start'], ['end', 'Its end']]} onChange={(v) => onChange({ ...value, at: v })} />
        </>}
        {value?.kind === 'milestone' && <Select label="" value={value.milestoneId} options={plan.milestones.map((m) => [m.id, m.name] as [string, string])} onChange={(v) => onChange({ ...value, milestoneId: v })} />}
        {(value?.kind === 'age' || value?.kind === 'retirement') && <Select label="" value={value.personId} options={people} onChange={(v) => onChange({ ...value, personId: v })} />}
        {value?.kind === 'age' && <Num label="" value={value.age} onChange={(v) => onChange({ ...value, age: v })} />}
      </div>
      {mode === 'event' && !events.length && <small className="muted">Add a life event first.</small>}
      {mode === 'milestone' && !plan.milestones.length && <small className="muted">Add a milestone first.</small>}
      {value && value.kind !== 'year' as string && value.kind !== 'date' && <small className="muted">{refLabel(value, plan)}</small>}
    </div>
  );
}

export function StepsEditor({ steps, nominal, onChange }: { steps?: Step[]; nominal?: boolean; onChange: (s: Step[]) => void }) {
  const list = steps ?? [];
  const put = (j: number, f: (x: Step) => Step) => onChange(list.map((x, k) => (k === j ? f(x) : x)));
  return (
    <div className="span steps">
      {list.map((st, j) => (
        <div key={j} className="row">
          <label className="field"><span>Changes on</span><div className="input"><input type="date" value={st.date ?? st.year + '-01-01'} onChange={(e) => { const d = e.target.value; if (d) put(j, (x) => ({ ...x, date: d.endsWith('-01-01') ? undefined : d, year: Number(d.slice(0, 4)) })); }} /></div></label>
          <Num label="New yearly amount" value={st.amount} onChange={(v) => put(j, (x) => ({ ...x, amount: v }))} />
          <Select label="In" value={(st.nominal ?? nominal) ? 'nominal' : 'today'} options={[['today', "Today's dollars"], ['nominal', 'Dollars of that date']]} onChange={(v) => put(j, (x) => ({ ...x, nominal: v === 'nominal' }))} />
          <button className="ghost danger" onClick={() => onChange(list.filter((_, k) => k !== j))}>Remove</button>
        </div>
      ))}
      <button className="ghost" onClick={() => onChange([...list, { year: new Date().getFullYear() + 1, amount: 0 }])}>+ A change in amount</button>
    </div>
  );
}

export function LocalTaxFields({ value, onChange }: { value?: LocalTax; onChange: (v: LocalTax) => void }) {
  const v = value ?? { kind: 'none' as const };
  const presets = healthJson.local.presets as [string, number, 'wages' | 'income'][];
  return (
    <div className="grid">
      <Select label="Local tax" value={v.kind} options={[['none', 'None'], ['nyc', 'New York City (resident brackets)'], ['wages', 'A flat rate on wages'], ['income', 'A flat rate on taxable income']]}
        onChange={(k) => onChange({ ...v, kind: k })} />
      {(v.kind === 'wages' || v.kind === 'income') && <>
        <Select label="Preset" value={v.name ?? ''} options={[['', 'Custom'], ...presets.map(([n]) => [n, n] as [string, string])]}
          onChange={(n) => { const pr = presets.find((x) => x[0] === n); onChange(pr ? { kind: pr[2], rate: pr[1], name: pr[0] } : { ...v, name: undefined }); }} />
        <Num label="Rate" percent step={0.01} value={v.rate ?? 0} onChange={(r) => onChange({ ...v, rate: r })} />
      </>}
    </div>
  );
}
