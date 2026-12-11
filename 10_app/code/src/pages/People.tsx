import { uid } from '../engine/defaults';
import type { Person } from '../engine/types';
import statesJson from '../data/states.json';
import { useActivePlan, useStore } from '../store';
import { Card, Check, ListEditor, Num, Select, Text } from '../ui';
import { CONDITIONS, RACES, expectedDeathDate } from '../engine/lifespan';
import { DIETS, FOOD_PLANS } from '../engine/food';
import { useUpdate } from './editorParts';

function lifeOf(q: Person) {
  return expectedDeathDate(q.birthDate ?? q.birthYear + '-07-01', q.sex ?? 'unknown', q.race ?? 'all', q.conditions ?? []);
}
function lifeFill(q: Person) {
  if (!q.ownLife) q.lifeExpectancy = Math.round(lifeOf(q).age);
}

export function PeoplePage() {
  const plan = useActivePlan();
  const update = useUpdate();
  const mainId = useStore((s) => s.settings.mainPlanId);
  const main = useStore((s) => s.plans.find((p) => p.id === mainId));
  return (
    <>
      <Card title="Plan">
        <div className="grid">
          <Text label="Plan name" value={plan.name} onChange={(v) => update((p) => { p.name = v; })} />
          <Num label="First year" value={plan.startYear} onChange={(v) => update((p) => { p.startYear = v; })} />
          <Select label="Filing status" value={plan.assumptions.filingStatus} options={[['mfj', 'Married filing jointly'], ['single', 'Single'], ['hoh', 'Head of household']]}
            onChange={(v) => update((p) => { p.assumptions.filingStatus = v; })} />
          <Select label="State" value={plan.assumptions.state} options={Object.keys(statesJson).sort().map((k) => [k, k] as [string, string])}
            onChange={(v) => update((p) => { p.assumptions.state = v; })} />
          {main && main.id !== plan.id && <div className="span">
            <Check label="Start the plan from the current year" value={!!plan.rollingStart} onChange={(v) => update((p) => { p.rollingStart = v || undefined; })} />
            <Check label={`Starting finances follow the main plan (${main.name}): its people, first year, and accounts`} value={!!plan.followsMain}
              onChange={(v) => update((p) => { p.followsMain = v; if (v) { p.people = structuredClone(main.people); p.startYear = main.startYear; p.accounts = structuredClone(main.accounts); } })} />
          </div>}
        </div>
        <p className="muted">{plan.followsMain ? 'Edits to the main plan\'s people and accounts carry over to this plan.' : 'This plan has custom starting conditions: its own first year, people, and balances, which can describe a hypothetical start (a later year, other balances).'}</p>
      </Card>
      <Card title="Defaults for everyone">
        <div className="grid">
          <Select label="Plan everyone to" value={plan.assumptions.planTo?.mode ?? 'person'} options={[['person', "Each person's own age"], ['age', 'One age'], ['year', 'A year']]} onChange={(v) => update((p) => { p.assumptions.planTo = v === 'person' ? undefined : { mode: v, age: p.assumptions.planTo?.age ?? 95, year: p.assumptions.planTo?.year ?? p.startYear + 60 }; })} />
          {plan.assumptions.planTo?.mode === 'age' && <Num label="Plan to age (everyone)" value={plan.assumptions.planTo.age ?? 95} onChange={(v) => update((p) => { p.assumptions.planTo = { ...p.assumptions.planTo!, age: v }; })} />}
          {plan.assumptions.planTo?.mode === 'year' && <Num label="Plan to year" value={plan.assumptions.planTo.year ?? plan.startYear + 60} onChange={(v) => update((p) => { p.assumptions.planTo = { ...p.assumptions.planTo!, year: v }; })} />}
          <Num label="Retirement age for everyone (0: set each person's)" value={plan.assumptions.retirementAgeAll ?? 0} onChange={(v) => update((p) => { p.assumptions.retirementAgeAll = v || undefined; })} />
        </div>
      </Card>
      <Card title="People">
        <ListEditor
          items={plan.people}
          title={(p) => `${p.name}, born ${p.birthYear}`}
          empty="Add yourself first."
          onAdd={() => update((p) => { const q: Person = { id: 'p' + uid(), name: '', birthYear: p.startYear - 30, lifeExpectancy: 0 }; lifeFill(q); p.people.push(q); })}
          onRemove={(i) => update((p) => { if (p.people.length > 1) p.people.splice(i, 1); })}
          render={(person, i) => (
            <>
              <Text label="Name" value={person.name} onChange={(v) => update((p) => { p.people[i].name = v; })} />
              <label className="field"><span>Birth date</span><div className="input"><input type="date" value={person.birthDate ?? person.birthYear + '-07-01'} onChange={(e) => { const d = e.target.value; if (d) update((p) => { const q = p.people[i]; q.birthDate = d; q.birthYear = Number(d.slice(0, 4)); lifeFill(q); }); }} /></div></label>
              <Select label="Sex" value={person.sex ?? 'unknown'} options={[['unknown', 'Not given'], ['female', 'Female'], ['male', 'Male']]} onChange={(v) => update((p) => { p.people[i].sex = v; lifeFill(p.people[i]); })} />
              <Select label="Race or Hispanic origin" value={person.race ?? 'all'} options={RACES} onChange={(v) => update((p) => { p.people[i].race = v; lifeFill(p.people[i]); })} />
              <div className="field span"><span>Health</span><div className="pills">
                {CONDITIONS.map((c) => {
                  const on = (person.conditions ?? []).includes(c.key);
                  return <button type="button" key={c.key} title={c.source} className={on ? 'on' : ''} onClick={() => update((p) => { const q = p.people[i]; q.conditions = on ? (q.conditions ?? []).filter((k) => k !== c.key) : [...(q.conditions ?? []), c.key]; lifeFill(q); })}>{c.label}</button>;
                })}
              </div></div>
              <Select label="Food spending" value={person.foodPlan ?? 'moderate'} options={FOOD_PLANS} onChange={(v) => update((p) => { p.people[i].foodPlan = v; })} />
              <Select label="Diet" value={person.diet ?? 'omnivore'} options={DIETS} onChange={(v) => update((p) => { p.people[i].diet = v; })} />
              <label className="field"><span>Joins the household</span><div className="input"><input type="date" value={person.joins ?? ''} onChange={(e) => update((p) => { p.people[i].joins = e.target.value || undefined; })} /></div></label>
              <label className="field"><span>Leaves the household</span><div className="input"><input type="date" value={person.leaves ?? ''} onChange={(e) => update((p) => { p.people[i].leaves = e.target.value || undefined; })} /></div></label>
              {<div className="field"><span>Expected death</span><div className="muted">{lifeOf(person).date} (age {lifeOf(person).age.toFixed(1)})</div></div>}
              {(() => {
                const allPlan = plan.assumptions.planTo?.mode === 'age' ? plan.assumptions.planTo.age ?? 95 : undefined;
                const ownPlan = allPlan === undefined || !!person.ownPlanTo;
                const allRet = plan.assumptions.retirementAgeAll;
                const ownRet = !allRet || !!person.ownRetirementAge;
                return <>
                  {plan.assumptions.planTo?.mode !== 'year' && <Num label="Plan to age" value={ownPlan ? person.lifeExpectancy : allPlan!} onChange={(v) => update((p) => { p.people[i].lifeExpectancy = v; p.people[i].ownLife = true; if (allPlan !== undefined) p.people[i].ownPlanTo = v !== allPlan || undefined; })} />}
                  {allPlan === undefined && person.ownLife && <button className="ghost" onClick={() => update((p) => { p.people[i].ownLife = undefined; lifeFill(p.people[i]); })}>Use the life tables ({lifeOf(person).age.toFixed(0)})</button>}
    {allPlan !== undefined && person.ownPlanTo && <button className="ghost" onClick={() => update((p) => { p.people[i].ownPlanTo = undefined; })}>Use the plan's ({allPlan})</button>}
                  <Num label="Retirement age" value={ownRet ? plan.strategy.retirementAge[person.id] : allRet!} onChange={(v) => update((p) => { p.strategy.retirementAge[person.id] = v; if (allRet) p.people[i].ownRetirementAge = v !== allRet || undefined; })} />
                  {!!allRet && person.ownRetirementAge && <button className="ghost" onClick={() => update((p) => { p.people[i].ownRetirementAge = undefined; })}>Use the plan's ({allRet})</button>}
                </>;
              })()}
            </>
          )}
        />
      </Card>
    </>
  );
}
