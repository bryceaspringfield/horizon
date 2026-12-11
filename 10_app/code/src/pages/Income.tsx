import { useState } from 'react';
import { uid } from '../engine/defaults';
import type { PayDeduction, Income, IncomeKind } from '../engine/types';
import { estimatePia } from '../engine/retirement';
import { useActivePlan } from '../store';
import { Card, Check, ListEditor, Num, Select, Text, money } from '../ui';
import { benefitAtClaim } from '../engine/retirement';
import { MIT, applyMit, type MitGroup, type MitPlan, type MitTier } from '../engine/benefits';
import { CurrencySelect, StepsEditor, WhenField, useUpdate } from './editorParts';

const INCOME_KINDS: [IncomeKind | 'socialSecurity' | 'ssdi', string][] = [
  ['salary', 'Salary'], ['selfEmployment', 'Self-employment'], ['rental', 'Rental'], ['pension', 'Pension'], ['annuity', 'Annuity'], ['windfall', 'One-time windfall'], ['options', 'Stock options (exercised and held)'], ['rsu', 'RSU grant (total value)'], ['bonus', 'Bonus (taxed as wages)'], ['socialSecurity', 'Social Security (retirement)'], ['ssdi', 'Social Security disability (SSDI)'], ['accountBonus', 'Account or referral bonus (one-time)'], ['settlement', 'Settlement payout (one-time)'], ['other', 'Other'],
];
const BONUS_SOURCES: [NonNullable<Income['bonusSource']>, string][] = [['card', 'Credit card'], ['bank', 'Bank'], ['brokerage', 'Brokerage'], ['referral', 'Referral']];
function MitPreset({ onApply }: { onApply: (g: MitGroup, p: MitPlan, t: MitTier) => void }) {
  const [g, setG] = useState<MitGroup>('staff');
  const [p, setP] = useState<MitPlan>('ppo');
  const [t, setT] = useState<MitTier>('employee');
  return (
    <div className="span row">
      <Select label="MIT pay group" value={g} options={Object.entries(MIT.groups).map(([k, v]) => [k as MitGroup, v.label])} onChange={setG} />
      <Select label="MIT medical plan" value={p} options={[['ppo', MIT.medical.ppo.name], ['hdhp', MIT.medical.hdhp.name]]} onChange={setP} />
      <Select label="Covered" value={t} options={MIT.tiers as [MitTier, string][]} onChange={setT} />
      <button className="ghost" onClick={() => onApply(g, p, t)}>Apply MIT's {MIT.year} benefits</button>
    </div>
  );
}

function DeductionsEditor({ list, onChange }: { list?: PayDeduction[]; onChange: (d: PayDeduction[]) => void }) {
  const ds = list ?? [];
  const put = (j: number, f: (x: PayDeduction) => PayDeduction) => onChange(ds.map((x, k) => (k === j ? f(x) : x)));
  return (
    <div className="span steps">
      <strong>Paycheck deductions</strong>
      {ds.map((d, j) => (
        <div key={j} className="row">
          <Text label="Deduction" value={d.name} onChange={(v) => put(j, (x) => ({ ...x, name: v }))} />
          <Num label="Amount" value={d.amount} onChange={(v) => put(j, (x) => ({ ...x, amount: Math.max(0, v) }))} />
          <Select label="Per" value={d.per} options={[['paycheck', 'Paycheck'], ['year', 'Year']]} onChange={(v) => put(j, (x) => ({ ...x, per: v }))} />
          <Select label="Taxes" value={d.treatment} options={[['all', 'Excluded from all taxable wages'], ['incomeTax', 'Excluded from federal and state wages'], ['none', 'Not excluded']]} onChange={(v) => put(j, (x) => ({ ...x, treatment: v }))} />
          <button className="ghost danger" onClick={() => onChange(ds.filter((_, k) => k !== j))}>Remove</button>
        </div>
      ))}
      <div className="chips">
        {DEDUCTION_PRESETS.map(([name, treatment]) => (
          <button key={name} className="ghost" onClick={() => onChange([...ds, { name, amount: 0, per: 'paycheck', treatment }])}>+ {name}</button>
        ))}
      </div>
    </div>
  );
}

const DEDUCTION_PRESETS: [string, PayDeduction['treatment']][] = [
  ['Health insurance', 'all'], ['Dental', 'all'], ['Vision', 'all'], ['FSA: health care', 'all'], ['FSA: dependent care', 'all'],
  ['Commuter benefits', 'all'], ['Life or disability insurance', 'none'], ['Union dues', 'none'], ['Other', 'none'],
];

export function IncomePage() {
  const plan = useActivePlan();
  const update = useUpdate();
  const toSocialSecurity = (i: number, ssdi: boolean) => update((p) => {
    const inc = p.incomes[i];
    let ss = p.socialSecurity.find((x) => x.ownerId === inc.ownerId);
    if (!ss) { ss = { ownerId: inc.ownerId, pia: Math.round(inc.amount / 12) || 2000, claimAge: 67 }; p.socialSecurity.push(ss); }
    else if (inc.amount) ss.pia = Math.round(inc.amount / 12);
    ss.ssdi = ssdi || undefined;
    if (ssdi) ss.ssdiOnset ??= inc.startYear + '-01-01';
    p.incomes.splice(i, 1);
  });
  const owner = plan.people.map((p) => [p.id, p.name] as [string, string]);
  return (
    <>
      <Card title="Income">
        <ListEditor<Income>
          items={plan.incomes}
          title={(x) => `${x.name} · ${money(x.amount)}/yr from ${x.startYear}${x.endYear ? ' to ' + x.endYear : ''}`}
          empty="Add salaries, pensions, rental income, and other income."
          onAdd={() => update((p) => { p.incomes.push({ id: 'i' + uid(), name: 'New income', kind: 'salary', ownerId: p.people[0].id, amount: 50000, growth: 0, startYear: p.startYear, inflationAdjusted: true, taxable: true }); })}
          onRemove={(i) => update((p) => { p.incomes.splice(i, 1); })}
          render={(x, i) => {
            const set = (fn: (v: Income) => void) => update((p) => fn(p.incomes[i]));
            return (
              <>
                <Text label="Name" value={x.name} onChange={(v) => set((y) => { y.name = v; })} />
                <CurrencySelect value={x.currency} onChange={(v) => set((y) => { y.currency = v; })} />
                <Num label="Foreign income tax paid on it" percent value={x.foreignTaxRate ?? 0} hint="Income tax a foreign country takes from this income, as a share of it. A US taxpayer gets the foreign tax credit for it." onChange={(v) => set((y) => { y.foreignTaxRate = v || undefined; })} />
                {(x.kind === 'salary' || x.kind === 'selfEmployment') && <Check label="Earned while living abroad (a US person)" value={!!x.abroad} onChange={(v) => set((y) => { y.abroad = v || undefined; })} />}
                {x.kind === 'salary' && x.abroad && <Check label="US Social Security and Medicare tax still applies (a US employer)" value={!!x.usPayroll} onChange={(v) => set((y) => { y.usPayroll = v || undefined; })} />}
                <Select label="Type" value={x.kind} options={INCOME_KINDS} onChange={(v) => { if (v === 'socialSecurity' || v === 'ssdi') { toSocialSecurity(i, v === 'ssdi'); return; } set((y) => { y.kind = v; if (v === 'accountBonus') { y.bonusSource ??= 'bank'; y.taxable = true; } if (v === 'settlement') y.taxable = true; }); }} />
                {x.kind === 'accountBonus' && <>
                  <Select label="Bonus from" value={x.bonusSource ?? 'bank'} options={BONUS_SOURCES} onChange={(v) => set((y) => { y.bonusSource = v; y.taxable = v !== 'card'; })} />
                  <Text label="Requirement" value={x.requirement ?? ''} onChange={(v) => set((y) => { y.requirement = v || undefined; })} />
                </>}
                <Select label="Owner" value={x.ownerId} options={owner} onChange={(v) => set((y) => { y.ownerId = v; })} />
                <Num label={x.nominal ? 'Yearly amount (start year\'s $)' : "Yearly amount (today's $)"} value={x.amount} onChange={(v) => set((y) => { y.amount = v; })} />
                <Num label="Real growth a year" percent value={x.growth} onChange={(v) => set((y) => { y.growth = v; })} />
                <WhenField label="Starts" value={x.start} year={x.startYear} onChange={(r) => set((y) => { y.start = r; })} onYear={(v) => set((y) => { y.startYear = v ?? y.startYear; })} />
                <WhenField label="Ends" value={x.end} year={x.endYear} defaultLabel={x.kind === 'salary' || x.kind === 'selfEmployment' ? 'At retirement' : 'For life'} onChange={(r) => set((y) => { y.end = r; })} onYear={(v) => set((y) => { y.endYear = v; })} />
                {x.kind === 'salary' && <Check label="Paid by the hour" value={!!x.hourly} onChange={(v) => set((y) => { y.hourly = v ? { rate: 25, hours: 40 } : undefined; if (v) y.amount = 25 * 40 * 52; })} />}
                {x.kind === 'salary' && x.hourly && <>
                  <Num label="Hourly rate" value={x.hourly.rate} onChange={(v) => set((y) => { y.hourly = { ...y.hourly!, rate: v }; y.amount = v * y.hourly.hours * 52; })} />
                  <Num label="Hours a week" value={x.hourly.hours} onChange={(v) => set((y) => { y.hourly = { ...y.hourly!, hours: v }; y.amount = y.hourly.rate * v * 52; })} />
                </>}
                {x.kind === 'salary' && <>
                  <Num label="Keeps pace with inflation from year (0: from the start)" value={x.indexFrom ?? 0} onChange={(v) => set((y) => { y.indexFrom = v || undefined; })} />
                  <Num label="Paychecks a year" value={x.paychecks ?? 26} onChange={(v) => set((y) => { y.paychecks = Math.max(1, Math.round(v)); })} />
                  <MitPreset onApply={(g, pl, t) => set((y) => { Object.assign(y, applyMit(y, g, pl, t)); })} />
                  <Num label="Employer HSA deposit a year" value={x.employerHsa ?? 0} onChange={(v) => set((y) => { y.employerHsa = v > 0 ? v : undefined; })} />
                  <DeductionsEditor list={x.deductions} onChange={(d) => set((y) => { y.deductions = d.length ? d : undefined; })} />
                </>}
                <Check label="Keeps pace with inflation" value={x.inflationAdjusted} onChange={(v) => set((y) => { y.inflationAdjusted = v; })} />
                <Check label="Taxable" value={x.taxable} onChange={(v) => set((y) => { y.taxable = v; })} />
                <Check label="Amounts in future dollars of their year" value={!!x.nominal} onChange={(v) => set((y) => { y.nominal = v; })} />
                {x.kind === 'selfEmployment' && <Check label="A specified service business (law, health, consulting...)" value={!!x.serviceBusiness} onChange={(v) => set((y) => { y.serviceBusiness = v; })} />}
                {x.kind === 'selfEmployment' && <>
                  <Num label="Health insurance premium a year (today's $)" step={500} value={x.healthPremium ?? 0} hint="The self-employed health insurance deduction, up to the business's profit." onChange={(v) => set((y) => { y.healthPremium = v || undefined; })} />
                  <Select label="Defer as" value={x.contributionAmount !== undefined ? 'amount' : 'share'} options={[['share', 'Share of profit'], ['amount', 'Amount a year']]} onChange={(v) => set((y) => { if (v === 'amount') y.contributionAmount = Math.round((y.contributionRate ?? 0.1) * y.amount); else y.contributionAmount = undefined; })} />
                  {x.contributionAmount !== undefined
                    ? <Num label="Solo 401(k) deferral a year (today's $)" value={x.contributionAmount} onChange={(v) => set((y) => { y.contributionAmount = Math.max(0, v); })} />
                    : <Num label="Solo 401(k) deferral (share of profit)" percent value={x.contributionRate ?? 0} onChange={(v) => set((y) => { y.contributionRate = v; })} />}
                  <Num label="Employer contribution: SEP IRA or solo 401(k)" percent value={x.employerContributionRate ?? 0} hint="A share of net earnings, at most 20% for a sole owner." onChange={(v) => set((y) => { y.employerContributionRate = Math.min(0.2, v) || undefined; })} />
                </>}
                {x.kind !== 'windfall' && <StepsEditor steps={x.steps} nominal={x.nominal} onChange={(st) => set((y) => { y.steps = st; })} />}
                {x.kind === 'options' && <>
                  <Select label="Option type" value={x.options?.type ?? 'nso'} options={[['nso', 'Non-qualified (NSO)'], ['iso', 'Incentive (ISO)']]} onChange={(v) => set((y) => { y.options = { ...(y.options ?? { type: 'nso' as const, shares: 0, strike: 0, price: 0, growth: 0.07 }), type: v }; y.endYear = y.startYear; })} />
                  <Num label="Shares" value={x.options?.shares ?? 0} onChange={(v) => set((y) => { y.options = { ...(y.options ?? { type: 'nso' as const, shares: 0, strike: 0, price: 0, growth: 0.07 }), shares: v }; y.endYear = y.startYear; })} />
                  <Num label="Strike price" value={x.options?.strike ?? 0} onChange={(v) => set((y) => { y.options = { ...(y.options ?? { type: 'nso' as const, shares: 0, strike: 0, price: 0, growth: 0.07 }), strike: v }; })} />
                  <Num label="Share price today" value={x.options?.price ?? 0} onChange={(v) => set((y) => { y.options = { ...(y.options ?? { type: 'nso' as const, shares: 0, strike: 0, price: 0, growth: 0.07 }), price: v }; })} />
                  <Num label="Share price growth a year" percent value={x.options?.growth ?? 0.07} onChange={(v) => set((y) => { y.options = { ...(y.options ?? { type: 'nso' as const, shares: 0, strike: 0, price: 0, growth: 0.07 }), growth: v }; })} />
                </>}
                {plan.assumptions.taxCountry === 'NL' && x.taxable && <Check label="From a substantial shareholding (box 2)" value={!!x.nlBox2} onChange={(v) => set((y) => { y.nlBox2 = v || undefined; })} />}
                {x.kind === 'rsu' && <Num label="Vests over (years)" value={x.vestYears ?? 4} onChange={(v) => set((y) => { y.vestYears = v; })} />}
                {x.kind === 'rsu' && <Num label="Cliff (years before the first vesting)" value={x.vestCliffYears ?? 0} hint="With a one-year cliff, nothing vests in the first year and two parts vest in the second." onChange={(v) => set((y) => { y.vestCliffYears = v || undefined; })} />}
                {x.kind === 'salary' && <>
                  <Select label="Contribute as" value={x.contributionAmount !== undefined ? 'amount' : 'share'} options={[['share', 'Share of pay'], ['amount', 'Amount a year']]} onChange={(v) => set((y) => { if (v === 'amount') y.contributionAmount = Math.round((y.contributionRate ?? 0.06) * y.amount); else y.contributionAmount = undefined; })} />
                  {x.contributionAmount !== undefined
                    ? <Num label="401(k) contribution a year (today's $)" value={x.contributionAmount} onChange={(v) => set((y) => { y.contributionAmount = Math.max(0, v); })} />
                    : <Num label="401(k) contribution" percent value={x.contributionRate ?? 0} onChange={(v) => set((y) => { y.contributionRate = v; })} />}
                  <Num label="Share of the contribution going to Roth" percent value={x.contributionRothShare ?? (x.contributionRoth ? 1 : 0)} onChange={(v) => set((y) => { y.contributionRothShare = Math.max(0, Math.min(1, v)); y.contributionRoth = v >= 1; })} />
                  <Num label="Yearly bonus (share of salary)" percent value={x.bonusRate ?? 0} onChange={(v) => set((y) => { y.bonusRate = v || undefined; })} />
                  <Num label="Employer match rate" percent value={x.employerMatch ?? 0} onChange={(v) => set((y) => { y.employerMatch = v; })} />
                  <Num label="Match up to (share of pay)" percent value={x.matchLimit ?? 0} onChange={(v) => set((y) => { y.matchLimit = v; })} />
                </>}
              </>
            );
          }}
        />
      </Card>
      <Card title="Social Security">
        {plan.people.map((person) => {
          const i = plan.socialSecurity.findIndex((s) => s.ownerId === person.id);
          const ss = plan.socialSecurity[i];
          if (!ss) return (
            <button key={person.id} onClick={() => update((p) => { p.socialSecurity.push({ ownerId: person.id, pia: 2000, claimAge: 67 }); })}>+ Social Security for {person.name}</button>
          );
          return (
            <div key={person.id} className="grid">
              <strong className="span">{person.name}</strong>
              <Num label="Benefit at 67, monthly" value={ss.pia} onChange={(v) => update((p) => { p.socialSecurity[i].pia = v; })} />
              <Select label="Benefit" value={ss.ssdi ? 'ssdi' : 'retirement'} options={[['retirement', 'Retirement'], ['ssdi', 'Disability (SSDI)']]} onChange={(v) => update((p) => { p.socialSecurity[i].ssdi = v === 'ssdi' || undefined; if (v === 'ssdi') p.socialSecurity[i].ssdiOnset ??= p.startYear + '-01-01'; })} />
              {ss.ssdi
                ? <label className="field"><span>Disability onset date</span><div className="input"><input type="date" value={ss.ssdiOnset ?? ''} onChange={(e) => update((p) => { p.socialSecurity[i].ssdiOnset = e.target.value || undefined; })} /></div></label>
                : <Num label="Claim age (62 to 70)" value={ss.claimAge} step={1} onChange={(v) => update((p) => { p.socialSecurity[i].claimAge = Math.min(70, Math.max(62, v)); })} />}
              <div className="field"><span>Monthly at that age</span><div className="readout">{money(benefitAtClaim(ss.pia, ss.claimAge))}</div></div>
              <div className="field"><span>No statement at hand?</span>
                <button className="ghost" onClick={() => update((p) => {
                  const sal = p.incomes.filter((x) => x.ownerId === person.id && (x.kind === 'salary' || x.kind === 'selfEmployment')).reduce((t, x) => t + x.amount, 0);
                  const years = (p.strategy.retirementAge[person.id] ?? 65) - 22;
                  p.socialSecurity[i].pia = Math.round(estimatePia(sal, years));
                })}>Estimate from salary</button></div>
            </div>
          );
        })}
      </Card>
    </>
  );
}
