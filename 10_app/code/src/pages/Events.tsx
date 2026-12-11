import { uid } from '../engine/defaults';
import type { LifeEvent } from '../engine/types';
import statesJson from '../data/states.json';
import { useActivePlan } from '../store';
import { Card, Check, ListEditor, Num, Select, Text, money } from '../ui';
import { ADOPTION_ROUTES, ADOPTION_SOURCE, BIRTH_SOURCE, WEDDING_SOURCES, WEDDING_STYLES, adoptionCost, birthCost, weddingCost } from '../engine/lifeCosts';
import { LocalTaxFields, useUpdate } from './editorParts';

const EVENT_KINDS: [LifeEvent['kind'], string][] = [['wedding', 'Wedding'], ['birth', 'Pregnancy and birth'], ['adoption', 'Adoption'], ['homePurchase', 'Buy a home'], ['rentalProperty', 'Buy a rental property'], ['child', 'Have a child'], ['careerBreak', 'Career break'], ['payChange', 'Pay change'], ['move', 'Move to another state'], ['inheritance', 'Inheritance'], ['annuity', 'Buy an annuity'], ['recurring', 'Recurring purchase'], ['separation', 'Separation or divorce']];

function newEvent(kind: LifeEvent['kind'], year: number, personId: string): LifeEvent {
  const id = uid();
  if (kind === 'homePurchase') return { id, kind, name: 'New home', year, price: 600000, downPayment: 0.2, rate: 0.065, termYears: 30, appreciation: 0.03, closingCosts: 0.03 };
  if (kind === 'child') return { id, kind, name: 'Child', year, yearlyCost: 15000, collegeYearly: 30000, collegeYears: 4 };
  if (kind === 'wedding') return { id, kind, name: 'Wedding', year, style: 'midsize', guests: 0, days: 1, locations: 1, destination: 'home' };
  if (kind === 'birth') return { id, kind, name: 'Baby', year, cover: 'employer', cesarean: false, yearlyCost: 0, collegeYearly: 0, collegeYears: 4 };
  if (kind === 'adoption') return { id, kind, name: 'Adoption', year, route: 'foster', yearlyCost: 0, collegeYearly: 0, collegeYears: 4 };
  if (kind === 'careerBreak') return { id, kind, name: 'Career break', personId, year, endYear: year + 1 };
  if (kind === 'payChange') return { id, kind, name: 'Promotion', personId, year, factor: 1.2 };
  if (kind === 'move') return { id, kind, name: 'Move', year, state: 'TX' };
  if (kind === 'inheritance') return { id, kind, name: 'Inheritance', year, amount: 200000, asIra: false };
  if (kind === 'annuity') return { id, kind, name: 'Income annuity', year, premium: 0, payoutRate: 0.07, payoutYear: year, personId };
  if (kind === 'separation') return { id, kind, name: 'Separation', year, personId, keepShare: 0.5, expenseFactor: 0.65, support: 0, supportYears: 0 };
  if (kind === 'recurring') return { id, kind, name: 'New car', year, amount: 40000, everyYears: 8, endYear: year + 40 };
  return { id, kind: 'rentalProperty', name: 'Rental', year, price: 350000, downPayment: 0.25, rate: 0.07, termYears: 30, rent: 30000, vacancy: 0.05, costs: 0.35, appreciation: 0.03 };
}

export function EventsPage() {
  const plan = useActivePlan();
  const update = useUpdate();
  const events = plan.events ?? [];
  const people = plan.people.map((p) => [p.id, p.name] as [string, string]);
  const label = (e: LifeEvent) => EVENT_KINDS.find((k) => k[0] === e.kind)?.[1];
  return (
    <Card title="Life events">
      <ListEditor<LifeEvent>
        items={events}
        title={(e) => `${e.year} · ${e.name} (${label(e)})`}
        empty="Add a home purchase, a child, a career break, or a pay change."
        onAdd={() => update((p) => { (p.events ??= []).push(newEvent('homePurchase', p.startYear + 3, p.people[0].id)); })}
        onRemove={(i) => update((p) => { p.events!.splice(i, 1); })}
        render={(e, i) => {
          const set = (fn: (x: LifeEvent) => void) => update((p) => fn(p.events![i]));
          return (
            <>
              <Select label="Event" value={e.kind} options={EVENT_KINDS} onChange={(v) => update((p) => { p.events![i] = { ...newEvent(v, e.year, p.people[0].id), id: e.id }; })} />
              <Text label="Name" value={e.name} onChange={(v) => set((x) => { x.name = v; })} />
              <label className="field"><span>Date</span><div className="input"><input type="date" value={e.date ?? e.year + '-01-01'} onChange={(ev) => { const d = ev.target.value; if (d) set((x) => { x.date = d; x.year = Number(d.slice(0, 4)); }); }} /></div></label>
              {'endYear' in e && <label className="field"><span>End date</span><div className="input"><input type="date" value={e.endDate ?? ''} onChange={(ev) => set((x) => { x.endDate = ev.target.value || undefined; if (ev.target.value && 'endYear' in x) (x as { endYear: number }).endYear = Number(ev.target.value.slice(0, 4)); })} /></div></label>}
              {e.kind === 'homePurchase' && <>
                <Num label="Price (today's $)" value={e.price} onChange={(v) => set((x) => { if (x.kind === 'homePurchase') x.price = v; })} />
                <Num label="Down payment" percent value={e.downPayment} onChange={(v) => set((x) => { if (x.kind === 'homePurchase') x.downPayment = v; })} />
                <Num label="Closing costs" percent value={e.closingCosts} onChange={(v) => set((x) => { if (x.kind === 'homePurchase') x.closingCosts = v; })} />
                <Num label="Mortgage rate" percent value={e.rate} onChange={(v) => set((x) => { if (x.kind === 'homePurchase') x.rate = v; })} />
                <Num label="Term (years)" value={e.termYears} onChange={(v) => set((x) => { if (x.kind === 'homePurchase') x.termYears = v; })} />
                <Num label="Yearly appreciation" percent value={e.appreciation} onChange={(v) => set((x) => { if (x.kind === 'homePurchase') x.appreciation = v; })} />
              </>}
              {e.kind === 'wedding' && <>
                <Select label="Style" value={e.style} options={WEDDING_STYLES} onChange={(v) => set((x) => { if (x.kind === 'wedding') x.style = v; })} />
                <Num label="Guests (0: the average for the style)" value={e.guests} onChange={(v) => set((x) => { if (x.kind === 'wedding') x.guests = Math.max(0, Math.round(v)); })} />
                <Num label="Days" value={e.days} onChange={(v) => set((x) => { if (x.kind === 'wedding') x.days = Math.max(1, Math.round(v)); })} />
                <Num label="Locations" value={e.locations} onChange={(v) => set((x) => { if (x.kind === 'wedding') x.locations = Math.max(1, Math.round(v)); })} />
                <Select label="Where" value={e.destination} options={[['home', 'Near home'], ['domestic', 'A destination in the US'], ['international', 'Abroad']]} onChange={(v) => set((x) => { if (x.kind === 'wedding') x.destination = v; })} />
                <Num label="Cost (0: the estimate)" value={e.cost ?? 0} hint={WEDDING_SOURCES.join(' ')} onChange={(v) => set((x) => { if (x.kind === 'wedding') x.cost = v || undefined; })} />
                <div className="field"><span>Estimate</span><div className="muted">{money(weddingCost(e))}</div></div>
              </>}
              {e.kind === 'birth' && <>
                <Select label="Coverage" value={e.cover} options={[['employer', 'Employer or marketplace insurance'], ['medicaid', 'Medicaid'], ['uninsured', 'No insurance']]} onChange={(v) => set((x) => { if (x.kind === 'birth') x.cover = v; })} />
                <Check label="Cesarean" value={e.cesarean} onChange={(v) => set((x) => { if (x.kind === 'birth') x.cesarean = v; })} />
                <Num label="Cost (0: the estimate)" value={e.cost ?? 0} hint={BIRTH_SOURCE} onChange={(v) => set((x) => { if (x.kind === 'birth') x.cost = v || undefined; })} />
                <div className="field"><span>Estimate</span><div className="muted">{money(birthCost(e.cover, e.cesarean))} out of pocket</div></div>
              </>}
              {e.kind === 'adoption' && <>
                <Select label="Route" value={e.route} options={ADOPTION_ROUTES} onChange={(v) => set((x) => { if (x.kind === 'adoption') x.route = v; })} />
                <Num label="Cost (0: the estimate)" value={e.cost ?? 0} hint={ADOPTION_SOURCE} onChange={(v) => set((x) => { if (x.kind === 'adoption') x.cost = v || undefined; })} />
                <div className="field"><span>Estimate</span><div className="muted">{money(adoptionCost(e.route))}</div></div>
              </>}
              {(e.kind === 'child' || e.kind === 'birth' || e.kind === 'adoption') && <>
                <Num label="Yearly cost to 18 (today's $)" value={e.yearlyCost} onChange={(v) => set((x) => { if (x.kind === 'child' || x.kind === 'birth' || x.kind === 'adoption') x.yearlyCost = v; })} />
                <Num label="College a year (today's $)" value={e.collegeYearly} onChange={(v) => set((x) => { if (x.kind === 'child' || x.kind === 'birth' || x.kind === 'adoption') x.collegeYearly = v; })} />
                <Num label="College years" value={e.collegeYears} onChange={(v) => set((x) => { if (x.kind === 'child' || x.kind === 'birth' || x.kind === 'adoption') x.collegeYears = v; })} />
              </>}
              {(e.kind === 'careerBreak' || e.kind === 'payChange') && (
                <Select label="Person" value={e.personId} options={people} onChange={(v) => set((x) => { if (x.kind === 'careerBreak' || x.kind === 'payChange') x.personId = v; })} />
              )}
              {e.kind === 'rentalProperty' && <>
                <Num label="Price (today's $)" value={e.price} onChange={(v) => set((x) => { if (x.kind === 'rentalProperty') x.price = v; })} />
                <Num label="Down payment" percent value={e.downPayment} onChange={(v) => set((x) => { if (x.kind === 'rentalProperty') x.downPayment = v; })} />
                <Num label="Mortgage rate" percent value={e.rate} onChange={(v) => set((x) => { if (x.kind === 'rentalProperty') x.rate = v; })} />
                <Num label="Term (years)" value={e.termYears} onChange={(v) => set((x) => { if (x.kind === 'rentalProperty') x.termYears = v; })} />
                <Num label="Yearly rent (today's $)" value={e.rent} onChange={(v) => set((x) => { if (x.kind === 'rentalProperty') x.rent = v; })} />
                <Num label="Vacancy" percent value={e.vacancy} onChange={(v) => set((x) => { if (x.kind === 'rentalProperty') x.vacancy = v; })} />
                <Num label="Costs (share of rent)" percent value={e.costs} onChange={(v) => set((x) => { if (x.kind === 'rentalProperty') x.costs = v; })} />
                <Num label="Yearly appreciation" percent value={e.appreciation} onChange={(v) => set((x) => { if (x.kind === 'rentalProperty') x.appreciation = v; })} />
              </>}
              {e.kind === 'move' && <>
                <Select label="New state" value={e.state} options={Object.keys(statesJson).sort().map((k) => [k, k] as [string, string])} onChange={(v) => set((x) => { if (x.kind === 'move') x.state = v; })} />
                <div className="span"><LocalTaxFields value={e.local} onChange={(v) => set((x) => { if (x.kind === 'move') x.local = v; })} /></div>
              </>}
              {e.kind === 'inheritance' && <>
                <Num label="Amount (today's $)" value={e.amount} onChange={(v) => set((x) => { if (x.kind === 'inheritance') x.amount = v; })} />
                <Check label="As an inherited IRA (10-year rule)" value={e.asIra} onChange={(v) => set((x) => { if (x.kind === 'inheritance') x.asIra = v; })} />
              </>}
              {e.kind === 'annuity' && <>
                <Num label="Premium" value={e.premium} onChange={(v) => set((x) => { if (x.kind === 'annuity') x.premium = v; })} />
                <Select label="Paid from" value={e.fromAccount ?? ''} options={[['', 'Cash flow'], ...plan.accounts.filter((q) => q.kind !== 'debt' && q.kind !== 'asset').map((q) => [q.id, q.name] as [string, string])]} onChange={(v) => set((x) => { if (x.kind === 'annuity') x.fromAccount = v || undefined; })} />
                <Num label="Payout a year (share of premium)" percent value={e.payoutRate} onChange={(v) => set((x) => { if (x.kind === 'annuity') x.payoutRate = Math.max(0, v); })} />
                <Num label="Payouts start in" value={e.payoutYear} onChange={(v) => set((x) => { if (x.kind === 'annuity') x.payoutYear = Math.round(v); })} />
                <Select label="Annuitant" value={e.personId} options={plan.people.map((q) => [q.id, q.name] as [string, string])} onChange={(v) => set((x) => { if (x.kind === 'annuity') x.personId = v; })} />
                <Check label="Payout rises with inflation" value={!!e.inflationAdjusted} onChange={(v) => set((x) => { if (x.kind === 'annuity') x.inflationAdjusted = v || undefined; })} />
              </>}
              {e.kind === 'recurring' && <>
                <Num label="Amount (today's $)" value={e.amount} onChange={(v) => set((x) => { if (x.kind === 'recurring') x.amount = v; })} />
                <Num label="Every (years)" value={e.everyYears} onChange={(v) => set((x) => { if (x.kind === 'recurring') x.everyYears = v; })} />
                <Num label="Last year" value={e.endYear} onChange={(v) => set((x) => { if (x.kind === 'recurring') x.endYear = v; })} />
              </>}
              {e.kind === 'separation' && <>
                <Select label="Who leaves the plan" value={e.personId} options={people} onChange={(v) => set((x) => { if (x.kind === 'separation') x.personId = v; })} />
                <Num label="Share of every account kept" percent value={e.keepShare} onChange={(v) => set((x) => { if (x.kind === 'separation') x.keepShare = v; })} />
                <Num label="Expenses from then on (× before)" step={0.05} value={e.expenseFactor} onChange={(v) => set((x) => { if (x.kind === 'separation') x.expenseFactor = v; })} />
                <Num label="Support paid a year (today's $)" value={e.support} onChange={(v) => set((x) => { if (x.kind === 'separation') x.support = v; })} />
                <Num label="Support for (years)" value={e.supportYears} onChange={(v) => set((x) => { if (x.kind === 'separation') x.supportYears = v; })} />
              </>}
              {e.kind === 'payChange' && <Num label="Pay from then on (× current)" step={0.05} value={e.factor} onChange={(v) => set((x) => { if (x.kind === 'payChange') x.factor = v; })} />}
            </>
          );
        }}
      />
    </Card>
  );
}
