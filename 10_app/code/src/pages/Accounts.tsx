import { uid } from '../engine/defaults';
import type { Account, AccountKind } from '../engine/types';
import { useProjection } from '../useProjection';
import { useActivePlan } from '../store';
import { Card, Check, ListEditor, Num, Select, Text, money } from '../ui';
import { SPEND_CATEGORIES, type RewardRate } from '../engine/cards';
import { CurrencySelect, useUpdate } from './editorParts';

const ACCOUNT_KINDS: [AccountKind, string][] = [
  ['cash', 'Cash (checking, savings)'], ['taxable', 'Taxable brokerage'], ['traditional', 'Traditional 401(k) / IRA'],
  ['roth', 'Roth 401(k) / IRA'], ['hsa', 'HSA'], ['college529', '529 college savings'], ['asset', 'Asset (home, car)'], ['debt', 'Debt (mortgage, loan)'],
];
function RatesEditor({ rates, onChange }: { rates?: RewardRate[]; onChange: (r: RewardRate[]) => void }) {
  const list = rates ?? [];
  const cats: [RewardRate['category'], string][] = [['all', 'All spending'], ...SPEND_CATEGORIES.map(([k, l]) => [k, l] as [RewardRate['category'], string])];
  const set = (i: number, f: (r: RewardRate) => void) => { const next = structuredClone(list); f(next[i]); onChange(next); };
  return (
    <div className="span rates">
      <strong>Earning rates</strong>
      {list.map((r, i) => (
        <div key={i} className="grid rate">
          <Select label="On" value={r.category} options={cats} onChange={(v) => set(i, (x) => { x.category = v; })} />
          <Num label="Cash back" percent value={r.rate} onChange={(v) => set(i, (x) => { x.rate = v; })} />
          <Num label="Up to a year (0: no cap)" value={r.capYearly ?? 0} onChange={(v) => set(i, (x) => { x.capYearly = v || undefined; })} />
          <Num label="Bonus rate ends after (0: never)" value={r.untilYear ?? 0} onChange={(v) => set(i, (x) => { x.untilYear = v || undefined; })} />
          {!!r.untilYear && <Num label="Then" percent value={r.thenRate ?? 0} onChange={(v) => set(i, (x) => { x.thenRate = v; })} />}
          <button className="ghost danger" onClick={() => onChange(list.filter((_, k) => k !== i))}>Remove</button>
        </div>
      ))}
      <button className="ghost" onClick={() => onChange([...list, { category: list.length ? 'groceries' : 'all', rate: list.length ? 0.03 : 0.015 }])}>+ Earning rate</button>
    </div>
  );
}

const DEBT_TYPES: [NonNullable<Account['debtType']>, string, number][] = [['mortgage', 'Mortgage', 0.065], ['homeEquity', 'Home equity loan', 0.085], ['auto', 'Auto loan', 0.075], ['student', 'Student loan', 0.065], ['card', 'Credit card', 0.22], ['personal', 'Personal loan', 0.12], ['medical', 'Medical debt', 0], ['other', 'Other debt', 0.08]];
const ASSET_DEFAULTS: Record<NonNullable<Account['assetType']>, { appreciation: number }> = { realEstate: { appreciation: 0.03 }, vehicle: { appreciation: -0.15 }, valuables: { appreciation: 0.02 }, other: { appreciation: 0 } };

function PayoffYear({ id }: { id: string }) {
  const { proj } = useProjection();
  const owing = proj.years.findIndex((r) => (r.balances[id] ?? 0) < -1);
  const paid = owing < 0 ? undefined : proj.years.slice(owing).find((r) => (r.balances[id] ?? 0) > -1);
  return <div className="field"><span>Paid off</span><div className="readout">{owing < 0 ? 'Not owed' : paid ? paid.year : 'After the plan'}</div></div>;
}

export function AccountsPage() {
  const plan = useActivePlan();
  const update = useUpdate();
  const owner = plan.people.map((p) => [p.id, p.name] as [string, string]);
  const total = (kinds: AccountKind[]) => plan.accounts.filter((a) => kinds.includes(a.kind)).reduce((t, a) => t + a.balance, 0);
  const assets = plan.accounts.filter((a) => a.kind === 'asset').map((a) => [a.id, a.name] as [string, string]);
  return (
    <>
      <div className="stats">
        <div className="stat"><div className="label">Investments</div><div className="value">{money(total(['cash', 'taxable', 'traditional', 'roth', 'hsa', 'college529']))}</div></div>
        <div className="stat"><div className="label">Assets</div><div className="value">{money(total(['asset']))}</div></div>
        <div className="stat"><div className="label">Debts</div><div className="value">{money(-total(['debt']))}</div></div>
        <div className="stat"><div className="label">Net worth</div><div className="value">{money(total(['cash', 'taxable', 'traditional', 'roth', 'hsa', 'college529', 'asset']) - total(['debt']))}</div></div>
      </div>
      <Card title="Accounts, assets, and debts">
        <ListEditor<Account>
          items={plan.accounts}
          title={(a) => `${a.name} · ${ACCOUNT_KINDS.find((k) => k[0] === a.kind)?.[1]} · ${money(a.kind === 'debt' ? -a.balance : a.balance)}`}
          empty="Add your accounts."
          onAdd={() => update((p) => { p.accounts.push({ id: 'a' + uid(), name: 'New account', kind: 'taxable', ownerId: p.people[0].id, balance: 0, costBasis: 0, allocation: { stocks: 0.8, bonds: 0.2, cash: 0 } }); })}
          onRemove={(i) => update((p) => { p.accounts.splice(i, 1); })}
          render={(a, i) => {
            const set = (fn: (x: Account) => void) => update((p) => fn(p.accounts[i]));
            const invested = !['asset', 'debt', 'cash'].includes(a.kind);
            return (
              <>
                <Text label="Name" value={a.name} onChange={(v) => set((x) => { x.name = v; })} />
                <CurrencySelect value={a.currency} onChange={(v) => set((x) => { x.currency = v; })} />
                <Select label="Type" value={a.kind} options={ACCOUNT_KINDS} onChange={(v) => set((x) => { x.kind = v; })} />
                <Select label="Owner" value={a.ownerId} options={owner} onChange={(v) => set((x) => { x.ownerId = v; })} />
                <Num label={a.kind === 'debt' ? 'Amount owed' : 'Balance'} value={a.balance} onChange={(v) => set((x) => { x.balance = v; })} />
                {(a.kind === 'traditional' || a.kind === 'roth') && <Check label="Broker match on contributions" value={!!a.providerMatch} onChange={(v) => set((x) => { x.providerMatch = v ? { rate: 0.01, years: 5 } : undefined; })} />}
                {a.providerMatch && <Num label="Match rate" percent value={a.providerMatch.rate} onChange={(v) => set((x) => { x.providerMatch = { ...x.providerMatch!, rate: Math.max(0, v) }; })} />}
                {a.providerMatch && <Num label="Years to keep each match" value={a.providerMatch.years} onChange={(v) => set((x) => { x.providerMatch = { ...x.providerMatch!, years: Math.max(0, Math.round(v)) }; })} />}
                {a.kind === 'taxable' && <Num label="Cost basis" value={a.costBasis} onChange={(v) => set((x) => { x.costBasis = v; })} />}
                {invested && <>
                  <Num label="Stocks" percent value={a.allocation.stocks} onChange={(v) => set((x) => { x.allocation.stocks = v; x.allocation.bonds = Math.max(0, 1 - v - x.allocation.cash); })} />
                  <Num label="Bonds" percent value={a.allocation.bonds} onChange={(v) => set((x) => { x.allocation.bonds = v; })} />
                  <Num label="Cash" percent value={a.allocation.cash} onChange={(v) => set((x) => { x.allocation.cash = v; })} />
                  <Num label="Yearly fee" percent step={0.01} value={a.fee ?? 0} onChange={(v) => set((x) => { x.fee = v; })} />
                  <Select label="Withdrawals allowed" value={a.withdrawRule ?? 'always'} options={[['always', 'Any time'], ['qualifiedAge', 'From a qualified age'], ['year', 'From a year'], ['never', 'Never (kept whole)']]} onChange={(v) => set((x) => { x.withdrawRule = v === 'always' ? undefined : v; })} />
                  {(a.withdrawRule === 'qualifiedAge' || a.kind === 'traditional' || a.liquidFrom === 'qualifiedAge') && <Num label="Qualified age" value={a.qualifiedAge ?? 59.5} step={0.5} onChange={(v) => set((x) => { x.qualifiedAge = v === 59.5 ? undefined : v; })} />}
                  {a.withdrawRule === 'year' && <Num label="Withdrawals from year" value={a.withdrawYear ?? plan.startYear} onChange={(v) => set((x) => { x.withdrawYear = v; })} />}
                  <Select label="Counts as liquid" value={a.liquidFrom ?? 'now'} options={[['now', 'Now'], ['qualifiedAge', 'From the qualified age'], ['year', 'From a year'], ['never', 'Never']]} onChange={(v) => set((x) => { x.liquidFrom = v === 'now' ? undefined : v; })} />
                  {a.liquidFrom === 'year' && <Num label="Liquid from year" value={a.liquidYear ?? plan.startYear} onChange={(v) => set((x) => { x.liquidYear = v; })} />}
                </>}
                {(invested || a.kind === 'cash') && <>
                  <Check label="Its own yearly return, not the market mix" value={typeof a.customReturn === 'number'} onChange={(v) => set((x) => { x.customReturn = v ? 0.05 : undefined; })} />
                  {typeof a.customReturn === 'number' && <Num label="Yearly return (after fees)" percent value={a.customReturn} onChange={(v) => set((x) => { x.customReturn = v; })} />}
                  <Check label="Return tied to inflation (Series I bonds, TIPS)" value={typeof a.inflationLinked === 'number'} onChange={(v) => set((x) => { x.inflationLinked = v ? 0.01 : undefined; })} />
                  {typeof a.inflationLinked === 'number' && <Num label="Fixed rate above inflation" percent value={a.inflationLinked} onChange={(v) => set((x) => { x.inflationLinked = v; })} />}
                </>}
                {a.kind === 'taxable' && <Num label="Municipal share of bond income" percent value={a.municipalShare ?? 0} onChange={(v) => set((x) => { x.municipalShare = Math.max(0, Math.min(1, v)) || undefined; })} />}
                {a.kind === 'taxable' && <Check label="Pay dividends and interest out to cash (not reinvested)" value={!!a.dividendsPaidOut} onChange={(v) => set((x) => { x.dividendsPaidOut = v; })} />}
                {a.kind === 'taxable' && <Num label="Foreign tax withheld on dividends" percent value={a.foreignWithholding ?? 0} hint="The share of this account's dividends a foreign country withholds; it counts toward the US foreign tax credit." onChange={(v) => set((x) => { x.foreignWithholding = v || undefined; })} />}
                {a.kind === 'asset' && <>
                  <Select label="Asset type" value={a.assetType ?? 'other'} options={[['realEstate', 'Real estate'], ['vehicle', 'Vehicle'], ['valuables', 'Valuables'], ['other', 'Other']]} onChange={(v) => set((x) => { x.assetType = v; const d = ASSET_DEFAULTS[v]; x.appreciation = d.appreciation; x.realEstate = v === 'realEstate' || undefined; })} />
                  <Check label="Real estate (property tax, deductible mortgage interest)" value={!!a.realEstate} onChange={(v) => set((x) => { x.realEstate = v; })} />
                  {!a.realEstate && <Check label="A collectible (coins, cards, plush toys, art)" value={!!a.collectible} onChange={(v) => set((x) => { x.collectible = v || undefined; })} />}
                  <Num label="Yearly appreciation" percent value={a.appreciation ?? 0.03} onChange={(v) => set((x) => { x.appreciation = v; })} />
                  <Num label="Yearly rent, if rented (today's $)" value={a.rent ?? 0} onChange={(v) => set((x) => { x.rent = v || undefined; })} />
                  {!!a.rent && <Num label="Vacancy" percent value={a.vacancy ?? 0.05} onChange={(v) => set((x) => { x.vacancy = v; })} />}
                  {!!a.rent && <Num label="Rental costs (share of rent)" percent value={a.rentalCosts ?? 0.35} onChange={(v) => set((x) => { x.rentalCosts = v; })} />}
                  <Num label="Sale year (0 for none)" value={a.saleYear ?? 0} onChange={(v) => set((x) => { x.saleYear = v || undefined; })} />
                  <Num label="Cost basis: price paid plus improvements (0 for none)" step={1000} value={a.costBasis ?? 0} hint="With a basis, a sale's gain is taxed as a long-term gain. With none, the sale is taken as made at cost." onChange={(v) => set((x) => { x.costBasis = v || undefined; })} />
                  <Num label="Selling costs (share of the price)" percent value={a.sellingCosts ?? 0} onChange={(v) => set((x) => { x.sellingCosts = v || undefined; })} />
                  {a.realEstate && <Check label="The home you live in (its sale excludes $250,000 of gain a person)" value={!!a.primaryResidence} onChange={(v) => set((x) => { x.primaryResidence = v || undefined; })} />}
                </>}
                {a.kind === 'debt' && <>
                  <Select label="Debt type" value={a.debtType ?? 'other'} options={DEBT_TYPES.map(([k, l]) => [k, l] as [NonNullable<Account['debtType']>, string])} onChange={(v) => set((x) => { x.debtType = v; const r = DEBT_TYPES.find((d) => d[0] === v)?.[2]; if (r !== undefined && !x.interestRate) x.interestRate = r; })} />
                  <Check label="Paid in full every month (a card)" value={!!a.paidInFull} onChange={(v) => set((x) => { x.paidInFull = v || undefined; if (v) { x.balance = 0; x.interestRate = undefined; x.payment = undefined; } })} />
                  {!a.paidInFull && <>
                  <Num label="Interest rate" percent value={a.interestRate ?? 0} onChange={(v) => set((x) => { x.interestRate = v; })} />
                  <Num label="Credit limit (a HELOC or credit line)" value={a.creditLimit ?? 0} onChange={(v) => set((x) => { x.creditLimit = v > 0 ? v : undefined; })} />
                  <Num label="Yearly payment" value={a.payment ?? 0} onChange={(v) => set((x) => { x.payment = v; })} />
                  <Num label="Extra payment a year (today's $)" value={a.extraPayment ?? 0} onChange={(v) => set((x) => { x.extraPayment = v; })} />
                  <Num label="Forgiven in year (0 for none)" value={a.forgiveYear ?? 0} onChange={(v) => set((x) => { x.forgiveYear = v || undefined; })} />
                  {!!a.forgiveYear && <Check label="Forgiveness is tax-free (PSLF)" value={!!a.forgivenTaxFree} onChange={(v) => set((x) => { x.forgivenTaxFree = v || undefined; })} />}
                  </>}
                  <Num label="Annual fee" value={a.annualFee ?? 0} onChange={(v) => set((x) => { x.annualFee = v || undefined; })} />
                  <RatesEditor rates={a.rewards} onChange={(r) => set((x) => { x.rewards = r.length ? r : undefined; })} />
                  {!a.rewards?.length && <>
                    <Num label="Share of spending on this card" percent value={a.cardSpendShare ?? 0} onChange={(v) => set((x) => { x.cardSpendShare = v || undefined; })} />
                    <Num label="Cash back" percent value={a.cashBackRate ?? 0} onChange={(v) => set((x) => { x.cashBackRate = v || undefined; })} />
                  </>}
                  <PayoffYear id={a.id} />
                  <Select label="Secured by" value={a.securedBy ?? ''} options={[['', 'Nothing'], ...assets]} onChange={(v) => set((x) => { x.securedBy = v || undefined; })} />
                </>}
              </>
            );
          }}
        />
      </Card>
    </>
  );
}
