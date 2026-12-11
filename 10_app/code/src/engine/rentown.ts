
export interface RentOwnInputs {
  price: number; downShare: number; closingShare: number; rate: number; termYears: number;
  propertyTaxRate: number; insuranceYearly: number; upkeepRate: number; appreciation: number; sellingShare: number;
  rentMonthly: number; rentGrowth: number; investReturn: number; years: number;
}

export interface RentOwnYear { year: number; buy: number; rent: number }

export function rentVsOwn(x: RentOwnInputs): { years: RentOwnYear[]; breakEven: number | null } {
  const loan = x.price * (1 - x.downShare);
  const r = x.rate / 12, n = x.termYears * 12;
  const monthly = r > 0 ? (loan * r) / (1 - Math.pow(1 + r, -n)) : loan / n;
  let balance = loan, value = x.price, rent = x.rentMonthly * 12;
  let invested = x.price * (x.downShare + x.closingShare);
  const out: RentOwnYear[] = [];
  let breakEven: number | null = null;
  for (let y = 1; y <= x.years; y++) {
    let paid = 0;
    for (let m = 0; m < 12 && balance > 0; m++) {
      const interest = balance * r, pay = Math.min(monthly, balance + interest);
      balance -= pay - interest; paid += pay;
    }
    const owning = paid + value * x.propertyTaxRate + x.insuranceYearly + value * x.upkeepRate;
    invested = invested * (1 + x.investReturn) + (owning - rent);
    value *= 1 + x.appreciation;
    rent *= 1 + x.rentGrowth;
    const buy = value * (1 - x.sellingShare) - Math.max(0, balance);
    out.push({ year: y, buy, rent: invested });
    if (breakEven === null && buy >= invested) breakEven = y;
  }
  return { years: out, breakEven };
}
