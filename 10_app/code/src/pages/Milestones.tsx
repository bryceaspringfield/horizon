import { uid } from '../engine/defaults';
import type { Milestone } from '../engine/types';
import { useActivePlan } from '../store';
import { Card, Check, ListEditor, Num, Select, Text } from '../ui';
import { useUpdate } from './editorParts';

export function MilestonesPage() {
  const plan = useActivePlan();
  const update = useUpdate();
  return (
    <Card title="Milestones">
      <ListEditor<Milestone>
        items={plan.milestones}
        title={(m) => m.name}
        empty="Add milestones to mark on the charts."
        onAdd={() => update((p) => { p.milestones.push({ id: 'm' + uid(), name: 'New milestone', kind: 'year', year: p.startYear + 10 }); })}
        onRemove={(i) => update((p) => { p.milestones.splice(i, 1); })}
        render={(m, i) => {
          const set = (fn: (v: Milestone) => void) => update((p) => fn(p.milestones[i]));
          return (
            <>
              <Text label="Name" value={m.name} onChange={(v) => set((y) => { y.name = v; })} />
              <Select label="When" value={m.kind} options={[['year', 'A year'], ['age', 'An age'], ['financialIndependence', 'Financial independence'], ['netWorth', 'A net worth'], ['liquidNetWorth', 'Invested assets of an amount'], ['coastFi', 'Coast FI'], ['debtFree', 'Debt-free'], ['all', 'All of several conditions']]} onChange={(v) => set((y) => { y.kind = v; })} />
              {m.kind === 'year' && <Num label="Year" value={m.year} onChange={(v) => set((y) => { y.year = v; })} />}
              {m.kind === 'age' && <>
                <Select label="Person" value={m.personId ?? plan.people[0].id} options={plan.people.map((p) => [p.id, p.name] as [string, string])} onChange={(v) => set((y) => { y.personId = v; })} />
                <Num label="Age" value={m.age} onChange={(v) => set((y) => { y.age = v; })} />
              </>}
              {(m.kind === 'netWorth' || m.kind === 'liquidNetWorth') && <Num label="Amount (today's $)" value={m.netWorth} onChange={(v) => set((y) => { y.netWorth = v; })} />}
              {m.kind === 'all' && <div className="span">
                {(m.conditions ?? []).map((c, j) => (
                  <div key={j} className="row">
                    <Select label="Condition" value={c.kind} options={[['year', 'From a year'], ['age', 'From an age'], ['financialIndependence', 'Once financially independent'], ['netWorth', 'Net worth at least'], ['liquidNetWorth', 'Invested assets at least'], ['coastFi', 'Once at Coast FI'], ['debtFree', 'Once debt-free']]}
                      onChange={(v) => set((y) => { y.conditions![j] = { kind: v, personId: plan.people[0].id }; })} />
                    {c.kind === 'year' && <Num label="Year" value={c.year} onChange={(v) => set((y) => { y.conditions![j].year = v; })} />}
                    {c.kind === 'age' && <>
                      <Select label="Person" value={c.personId ?? plan.people[0].id} options={plan.people.map((p) => [p.id, p.name] as [string, string])} onChange={(v) => set((y) => { y.conditions![j].personId = v; })} />
                      <Num label="Age" value={c.age} onChange={(v) => set((y) => { y.conditions![j].age = v; })} />
                    </>}
                    {(c.kind === 'netWorth' || c.kind === 'liquidNetWorth') && <Num label="Amount (today's $)" value={c.netWorth} onChange={(v) => set((y) => { y.conditions![j].netWorth = v; })} />}
                    <button className="ghost danger" onClick={() => set((y) => { y.conditions!.splice(j, 1); })}>Remove</button>
                  </div>
                ))}
                <button className="ghost" onClick={() => set((y) => { (y.conditions ??= []).push({ kind: 'age', personId: plan.people[0].id, age: 55 }); })}>+ Condition</button>
              </div>}
              <div className="span">
                {plan.people.map((p) => (
                  <Check key={p.id} label={`${p.name} retires when this is reached`} value={(m.retires ?? []).includes(p.id)}
                    onChange={(v) => set((y) => { y.retires = v ? [...(y.retires ?? []), p.id] : (y.retires ?? []).filter((x) => x !== p.id); })} />
                ))}
              </div>
            </>
          );
        }}
      />
    </Card>
  );
}
