import { useActivePlan } from '../store';
import { Card, Chart, Check, Num, Select, pct } from '../ui';
import { CURRENCIES, foreignCurrencies, formatMoney, planCurrency } from '../engine/currency';
import { MARKET, assumptionAt, consensus } from '../engine/assumptions';
import { PROVINCES } from '../engine/ca';
import { ES_REGIONS } from '../engine/es';
import { useUpdate } from './editorParts';

function ExpatCard() {
  const plan = useActivePlan();
  const update = useUpdate();
  const e = plan.assumptions.expat ?? { exclusion: false, housing: 0 };
  const abroad = plan.incomes.some((i) => i.abroad);
  if (plan.assumptions.taxModel?.kind === 'flat') return null;
  return (
    <Card title="Living abroad as a US person">
      <div className="grid">
        <Check label="Claim the foreign earned income exclusion" value={e.exclusion} onChange={(v) => update((p) => { p.assumptions.expat = { ...e, exclusion: v }; })} />
        {e.exclusion && <Num label="Yearly housing cost abroad (today's $)" step={500} value={e.housing} hint="Rent, utilities, and insurance abroad. The part between 16% and 30% of the exclusion limit is excluded too." onChange={(v) => update((p) => { p.assumptions.expat = { ...e, housing: v }; })} />}
      </div>
    </Card>
  );
}

function CurrencyCard() {
  const plan = useActivePlan();
  const update = useUpdate();
  const home = planCurrency(plan);
  const foreign = foreignCurrencies(plan);
  const options: [string, string][] = CURRENCIES.map(([c, n]) => [c, `${c}: ${n}`]);
  if (!options.some(([c]) => c === home)) options.push([home, home]);
  return (
    <Card title="Currency and exchange rates">
      <div className="grid">
        <Select label="Plan currency" value={home} options={options} onChange={(v) => update((p) => { p.currency = v === 'USD' ? undefined : v; })} />
      </div>
      {foreign.map((c) => {
        const f = plan.assumptions.fx?.[c] ?? { rate: 1, drift: 0 };
        const set = (patch: Partial<typeof f>) => update((p) => { p.assumptions.fx = { ...p.assumptions.fx, [c]: { ...f, ...patch } }; });
        return (
          <div className="grid" key={c}>
            <Num label={`1 ${c} in ${home} today`} step={0.0001} value={f.rate} onChange={(v) => set({ rate: v })} />
            <Num label={`Yearly change of ${c} in ${home}`} percent value={f.drift} onChange={(v) => set({ drift: v })} hint="Positive: the foreign currency gains on the plan's currency each year." />
            <div className="field"><span>Example</span><div className="muted">{formatMoney(1000, c)} is {formatMoney(1000 * f.rate, home)} today</div></div>
          </div>
        );
      })}
      {foreign.length > 0 && <p className="muted small">Amounts convert at today's rate, and incomes, expenses, assets, and debts then follow the yearly change. Investment accounts convert at today's rate and follow the plan's market returns.</p>}
    </Card>
  );
}

export function AssumptionsPage() {
  const plan = useActivePlan();
  const update = useUpdate();
  const a = plan.assumptions;
  return (
    <>
    <CurrencyCard />
    <Card title="Tax country">
      <div className="grid">
        <Num label="Extra tax on income" percent value={a.extraIncomeRate ?? 0} onChange={(v) => update((p) => { p.assumptions.extraIncomeRate = v || undefined; })} />
        <Num label="Extra tax on capital gains" percent value={a.extraGainsRate ?? 0} onChange={(v) => update((p) => { p.assumptions.extraGainsRate = v || undefined; })} />
        <Num label="Withheld from tax-deferred withdrawals" percent value={a.withholdTraditional ?? 0} onChange={(v) => update((p) => { p.assumptions.withholdTraditional = v || undefined; })} />
        <Num label="Withheld from taxable withdrawals" percent value={a.withholdTaxable ?? 0} onChange={(v) => update((p) => { p.assumptions.withholdTaxable = v || undefined; })} />
        <Select label="Taxes follow" value={a.taxCountry ?? 'US'} options={[['US', 'United States (federal and state)'], ['UK', 'United Kingdom (England, Wales, Northern Ireland)'], ['AU', 'Australia (residents)'], ['CA', 'Canada'], ['DE', 'Germany'], ['NL', 'Netherlands'], ['ES', 'Spain']]} onChange={(v) => update((p) => { p.assumptions.taxCountry = v === 'US' ? undefined : v; })} />
        {a.taxCountry === 'AU' && <Check label="No private hospital cover (Medicare levy surcharge)" value={!!a.auNoCover} onChange={(v) => update((p) => { p.assumptions.auNoCover = v || undefined; })} />}
        {a.taxCountry === 'ES' && <Select label="Region" value={a.esRegion ?? ''} options={[['', 'Reference scale'], ...Object.keys(ES_REGIONS).sort().map((k) => [k, k] as [string, string])]} onChange={(v) => update((p) => { p.assumptions.esRegion = v || undefined; })} />}
        {a.taxCountry === 'DE' && <Select label="Church tax" value={String(a.deChurch ?? 0)} options={[['0', 'Not a member'], ['0.08', '8% (Bavaria, Baden-Wuerttemberg)'], ['0.09', '9% (other states)']]} onChange={(v) => update((p) => { p.assumptions.deChurch = Number(v) || undefined; })} />}
        {a.taxCountry === 'UK' && <Check label="Scottish taxpayer" value={!!a.scotland} onChange={(v) => update((p) => { p.assumptions.scotland = v || undefined; })} />}
        {a.taxCountry === 'UK' && <Check label="Take a quarter of each pension withdrawal tax-free" value={!!a.ukLumpSum} onChange={(v) => update((p) => { p.assumptions.ukLumpSum = v || undefined; })} />}
        {a.taxCountry === 'CA' && <Select label="Province or territory" value={a.province ?? 'ON'} options={Object.entries(PROVINCES).map(([k, v]) => [k, v.name] as [string, string])} onChange={(v) => update((p) => { p.assumptions.province = v === 'ON' ? undefined : v; })} />}
      </div>
    </Card>
    <ExpatCard />
    <Card title="Metrics">
        <div className="grid">
          <Select label="Liquid net worth subtracts" value={a.metrics?.liquidDebts ?? 'none'} options={[['none', 'No debts'], ['unsecured', 'Unsecured debts'], ['all', 'All debts, home loans included']]} onChange={(v) => update((p) => { p.assumptions.metrics = { ...p.assumptions.metrics, liquidDebts: v }; })} />
          <Num label="Share of the estate left to charity" percent value={a.metrics?.charityShare ?? 0} onChange={(v) => update((p) => { p.assumptions.metrics = { ...p.assumptions.metrics, charityShare: Math.max(0, Math.min(1, v)) || undefined }; })} />
          <Select label="Effective tax rate over" value={a.metrics?.taxRateBase ?? 'gross'} options={[['gross', 'Gross income'], ['agi', 'Adjusted gross income'], ['taxable', 'Taxable income']]} onChange={(v) => update((p) => { p.assumptions.metrics = { ...p.assumptions.metrics, taxRateBase: v === 'gross' ? undefined : v }; })} />
          <Select label="Mortgage payments in spending" value={a.metrics?.spendingDebts?.mortgage ?? 'all'} options={[['all', 'The whole payment'], ['interest', 'Interest only (principal is saving)'], ['none', 'None of it']]} onChange={(v) => update((p) => { p.assumptions.metrics = { ...p.assumptions.metrics, spendingDebts: { ...p.assumptions.metrics?.spendingDebts, mortgage: v === 'all' ? undefined : v } }; })} />
          <Check label="Count consumer debt principal as spending" value={a.metrics?.spendingDebts?.debtPrincipal !== false} onChange={(v) => update((p) => { p.assumptions.metrics = { ...p.assumptions.metrics, spendingDebts: { ...p.assumptions.metrics?.spendingDebts, debtPrincipal: v ? undefined : false } }; })} />
          <Check label="Effective rate includes local income tax" value={!a.metrics?.rateWithoutLocal} onChange={(v) => update((p) => { p.assumptions.metrics = { ...p.assumptions.metrics, rateWithoutLocal: v ? undefined : true }; })} />
          <Check label="Effective rate's income includes return of capital" value={!!a.metrics?.rateReturnOfCapital} onChange={(v) => update((p) => { p.assumptions.metrics = { ...p.assumptions.metrics, rateReturnOfCapital: v || undefined }; })} />
          <Check label="Effective rate's income includes tax-free withdrawals" value={!!a.metrics?.rateTaxFree} onChange={(v) => update((p) => { p.assumptions.metrics = { ...p.assumptions.metrics, rateTaxFree: v || undefined }; })} />
          <Check label="Effective rate's income includes non-taxable sale proceeds" value={!!a.metrics?.rateSaleProceeds} onChange={(v) => update((p) => { p.assumptions.metrics = { ...p.assumptions.metrics, rateSaleProceeds: v || undefined }; })} />
          <Check label="Effective rate includes property tax" value={!!a.metrics?.rateWithProperty} onChange={(v) => update((p) => { p.assumptions.metrics = { ...p.assumptions.metrics, rateWithProperty: v || undefined }; })} />
          <Check label="Count taxes as spending" value={!!a.metrics?.spendingWithTaxes} onChange={(v) => update((p) => { p.assumptions.metrics = { ...p.assumptions.metrics, spendingWithTaxes: v || undefined }; })} />
        </div>
      </Card>
    <Card title="Rates">
      <div className="grid">
        <Select label="Rates follow" value={a.historicalStart ? 'history' : 'fixed'} options={[['fixed', 'The assumptions below (fixed)'], ['history', 'History from a start year']]} onChange={(v) => update((p) => { p.assumptions.historicalStart = v === 'history' ? 1966 : undefined; })} />
        {!!a.historicalStart && <Num label="History from the year" value={a.historicalStart} onChange={(v) => update((p) => { p.assumptions.historicalStart = Math.max(1928, Math.min(2025, Math.round(v))); })} />}
      </div>
    </Card>
    <Card title="By horizon">
        {(() => {
          const born = plan.people[0]?.birthYear ?? plan.startYear;
          const n = Math.max(30, ...(a.horizons ?? []).map((h) => h.through + 5));
          const ages = Array.from({ length: n }, (_, i) => plan.startYear + i - born);
          const line = (name: string, key: 'inflation' | 'stocks' | 'bonds' | 'cash') => ({ name, type: 'line', step: 'end', symbol: 'none', data: ages.map((_, i) => +(assumptionAt(a, key, i) * 100).toFixed(2)) });
          return <Chart height={240} option={{
            tooltip: { trigger: 'axis', valueFormatter: (v: number) => v + '%' }, legend: {},
            xAxis: { type: 'category', name: 'Age', data: ages }, yAxis: { type: 'value', axisLabel: { formatter: '{value}%' } },
            series: [line('Inflation', 'inflation'), line('Stocks', 'stocks'), line('Bonds', 'bonds'), line('Cash', 'cash')],
          }} />;
        })()}
        <div className="horizons">
          <div className="hrow head"><span>Plan years</span><span>Inflation</span><span>Stocks</span><span>Bonds</span><span>Cash</span><span /></div>
          {(a.horizons ?? []).map((h, k, all) => (
            <div className="hrow" key={k}>
              <span>{(k ? all[k - 1].through + 1 : 1) + (h.through > (k ? all[k - 1].through + 1 : 1) ? ' to ' + h.through : '')}</span>
              {(['inflation', 'stocks', 'bonds', 'cash'] as const).map((key) => (
                <Num key={key} label="" percent value={h[key] ?? (key === 'inflation' ? a.inflation : a.returns[key])} onChange={(v) => update((p) => { p.assumptions.horizons![k][key] = v; })} />
              ))}
              <button className="ghost danger" onClick={() => update((p) => { p.assumptions.horizons!.splice(k, 1); })}>Remove</button>
            </div>
          ))}
          <div className="hrow"><span>After</span><span>{pct(a.inflation)}</span><span>{pct(a.returns.stocks)}</span><span>{pct(a.returns.bonds)}</span><span>{pct(a.returns.cash)}</span><span /></div>
        </div>
        <div className="row">
          <Num label="New band through plan year" value={0} onChange={(v) => { if (v > 0) update((p) => { (p.assumptions.horizons ??= []).push({ through: Math.round(v) }); p.assumptions.horizons.sort((x, y) => x.through - y.through); }); }} />
          <button className="ghost" onClick={() => update((p) => { Object.assign(p.assumptions, consensus()); })}>Use the analysts' consensus ({MARKET.asOf})</button>
        </div>
      </Card>
      <Card title="Market and inflation assumptions">
      <div className="grid">
        <Num label="Inflation" percent value={a.inflation} onChange={(v) => update((p) => { p.assumptions.inflation = v; })} />
        <Num label="Stock return" percent value={a.returns.stocks} onChange={(v) => update((p) => { p.assumptions.returns.stocks = v; })} />
        <Num label="Bond return" percent value={a.returns.bonds} onChange={(v) => update((p) => { p.assumptions.returns.bonds = v; })} />
        <Num label="Cash return" percent value={a.returns.cash} onChange={(v) => update((p) => { p.assumptions.returns.cash = v; })} />
        <Num label="Stock volatility" percent value={a.volatility.stocks} onChange={(v) => update((p) => { p.assumptions.volatility.stocks = v; })} />
        <Num label="Bond volatility" percent value={a.volatility.bonds} onChange={(v) => update((p) => { p.assumptions.volatility.bonds = v; })} />
        <Num label="Stock-bond correlation" step={0.05} value={a.correlation} onChange={(v) => update((p) => { p.assumptions.correlation = v; })} />
        <Num label="Dividend yield" percent value={a.dividendYield} onChange={(v) => update((p) => { p.assumptions.dividendYield = v; })} />
        <Num label="Qualified share of dividends" percent value={a.qualifiedDividendShare ?? 1} hint="Qualified dividends are taxed at capital gains rates; the rest is ordinary income." onChange={(v) => update((p) => { p.assumptions.qualifiedDividendShare = Math.max(0, Math.min(1, v)); })} />
        <Check label="Use SSA's announced COLAs (2.8% for 2026, 3.6% for 2027)" value={a.announcedCola !== false} onChange={(v) => update((p) => { p.assumptions.announcedCola = v ? undefined : false; })} />
        <Num label="Social Security raises beside inflation" percent step={0.1} value={a.benefitCola ?? 0} hint="0 keeps benefits level with inflation; -0.5 has them lose half a point a year." onChange={(v) => update((p) => { p.assumptions.benefitCola = v || undefined; })} />
      </div>
      <div className="grid" style={{ marginTop: 14 }}>
        <Select label="Tax model" value={a.taxModel?.kind ?? 'us'} options={[['us', 'United States rules (federal, state, local, payroll)'], ['flat', 'One flat rate on all income']]}
          onChange={(v) => update((p) => { p.assumptions.taxModel = { rate: 0.2, ...p.assumptions.taxModel, kind: v }; })} />
        {a.taxModel?.kind === 'flat' && <Num label="Flat rate" percent value={a.taxModel.rate} onChange={(v) => update((p) => { p.assumptions.taxModel!.rate = v; })} />}
      </div>
      <div className="grid" style={{ marginTop: 14 }}>
        <Check label="Stress test: a market crash" value={!!a.crash?.enabled} onChange={(v) => update((p) => { p.assumptions.crash = { year: p.startYear + 5, drop: 0.35, ...p.assumptions.crash, enabled: v }; })} />
        {a.crash?.enabled && <>
          <Num label="Crash year" value={a.crash.year} onChange={(v) => update((p) => { p.assumptions.crash!.year = v; })} />
          <Num label="Stocks fall by" percent value={a.crash.drop} onChange={(v) => update((p) => { p.assumptions.crash!.drop = v; })} />
        </>}
      </div>
    </Card>
    </>
  );
}
