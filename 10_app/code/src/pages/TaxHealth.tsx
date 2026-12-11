import { useActivePlan } from '../store';
import { Card, Check, Num } from '../ui';
import { LocalTaxFields, useUpdate } from './editorParts';

export function TaxHealthPage() {
  const plan = useActivePlan();
  const update = useUpdate();
  const d = plan.deductions, h = plan.healthcare;
  return (
    <>
      <Card title="Deductions">
        <div className="grid">
          <Check label="Itemize when it beats the standard deduction" value={d.itemize} onChange={(v) => update((p) => { p.deductions.itemize = v; })} />
          <Num label="Property tax (share of home value)" percent step={0.05} value={d.propertyTaxRate} onChange={(v) => update((p) => { p.deductions.propertyTaxRate = v; })} />
          <Check label="Limit mortgage interest to the first $750,000 of home debt" value={!!d.mortgageDebtLimit} onChange={(v) => update((p) => { p.deductions.mortgageDebtLimit = v ? 750000 : undefined; })} />
          {!!d.mortgageDebtLimit && <Num label="Home debt limit ($1,000,000 for loans from before December 16, 2017)" step={50000} value={d.mortgageDebtLimit} onChange={(v) => update((p) => { p.deductions.mortgageDebtLimit = v || undefined; })} />}
          <Num label="Charitable giving a year (today's $)" value={d.charity} onChange={(v) => update((p) => { p.deductions.charity = v; })} />
        </div>
      </Card>
      <Card title="Local income tax">
        <LocalTaxFields value={plan.assumptions.local} onChange={(v) => update((p) => { p.assumptions.local = v; })} />
      </Card>
      <Card title="Health insurance">
        <div className="grid">
          <Check label="Medicare from 65, with income surcharges (IRMAA)" value={h.medicare} onChange={(v) => update((p) => { p.healthcare.medicare = v; })} />
          <Num label="Part D premium a month before surcharges" value={h.partDBase} onChange={(v) => update((p) => { p.healthcare.partDBase = v; })} />
          <Num label="Medigap or Advantage premium a person a month (today's $)" value={h.medigap ?? 0} onChange={(v) => update((p) => { p.healthcare.medigap = v || undefined; })} />
          <Check label="ACA marketplace coverage from retirement to 65" value={h.aca} onChange={(v) => update((p) => { p.healthcare.aca = v; })} />
          <Num label="Benchmark silver premium a person a year" value={h.acaBenchmark} onChange={(v) => update((p) => { p.healthcare.acaBenchmark = v; })} />
        </div>
      </Card>
    </>
  );
}
