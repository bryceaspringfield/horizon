import type { Plan } from './types';

export const CURRENCIES: [string, string][] = [
  ['USD', 'US dollar'], ['EUR', 'Euro'], ['GBP', 'Pound sterling'], ['CAD', 'Canadian dollar'], ['AUD', 'Australian dollar'], ['NOK', 'Norwegian krone'],
  ['CHF', 'Swiss franc'], ['CNY', 'Chinese yuan'], ['BRL', 'Brazilian real'], ['ILS', 'Israeli new shekel'], ['HKD', 'Hong Kong dollar'], ['SGD', 'Singapore dollar'],
  ['NZD', 'New Zealand dollar'], ['MXN', 'Mexican peso'], ['ARS', 'Argentine peso'], ['INR', 'Indian rupee'], ['IDR', 'Indonesian rupiah'], ['PKR', 'Pakistani rupee'],
  ['RUB', 'Russian ruble'], ['JPY', 'Japanese yen'], ['NGN', 'Nigerian naira'], ['BDT', 'Bangladeshi taka'], ['EGP', 'Egyptian pound'], ['VND', 'Vietnamese dong'],
  ['IRR', 'Iranian rial'], ['PHP', 'Philippine peso'], ['TRY', 'Turkish lira'], ['THB', 'Thai baht'], ['ZAR', 'South African rand'], ['KRW', 'South Korean won'],
  ['COP', 'Colombian peso'], ['IQD', 'Iraqi dinar'], ['SAR', 'Saudi riyal'], ['DZD', 'Algerian dinar'], ['MYR', 'Malaysian ringgit'], ['MAD', 'Moroccan dirham'],
  ['UZS', 'Uzbekistani som'], ['PLN', 'Polish zloty'], ['UAH', 'Ukrainian hryvnia'], ['ETB', 'Ethiopian birr'], ['PEN', 'Peruvian sol'], ['GHS', 'Ghanaian cedi'],
  ['TWD', 'New Taiwan dollar'], ['KES', 'Kenyan shilling'], ['KZT', 'Kazakhstani tenge'], ['CLP', 'Chilean peso'], ['RON', 'Romanian leu'], ['AED', 'UAE dirham'],
  ['SEK', 'Swedish krona'], ['DKK', 'Danish krone'], ['CZK', 'Czech koruna'], ['HUF', 'Hungarian forint'], ['BGN', 'Bulgarian lev'], ['ISK', 'Icelandic króna'],
  ['QAR', 'Qatari riyal'], ['KWD', 'Kuwaiti dinar'], ['JOD', 'Jordanian dinar'], ['LKR', 'Sri Lankan rupee'], ['NPR', 'Nepalese rupee'], ['TZS', 'Tanzanian shilling'],
  ['XOF', 'West African CFA franc'], ['XAF', 'Central African CFA franc'], ['DOP', 'Dominican peso'], ['GTQ', 'Guatemalan quetzal'], ['UYU', 'Uruguayan peso'],
];

export const planCurrency = (plan: Plan) => plan.currency ?? 'USD';

export function foreignCurrencies(plan: Plan): string[] {
  const home = planCurrency(plan);
  const all = [...plan.accounts, ...plan.incomes, ...plan.expenses].map((x) => x.currency).filter((c): c is string => !!c && c !== home);
  return [...new Set(all)];
}

const compound = (a: number, b: number) => (1 + a) * (1 + b) - 1;

export function convertCurrencies(plan: Plan): Plan {
  const home = planCurrency(plan);
  const fx = (c: string | undefined) => (c && c !== home ? plan.assumptions.fx?.[c] ?? { rate: 1, drift: 0 } : null);
  for (const a of plan.accounts) {
    const f = fx(a.currency);
    delete a.currency;
    if (!f) continue;
    a.balance *= f.rate;
    for (const k of ['costBasis', 'payment', 'extraPayment', 'rent'] as const) if (a[k] !== undefined) a[k] = a[k]! * f.rate;
    if (a.kind === 'asset') a.appreciation = compound(a.appreciation ?? 0, f.drift);
    else if (a.kind === 'debt') a.interestRate = compound(a.interestRate ?? 0, f.drift);
    else if (a.customReturn !== undefined) a.customReturn = compound(a.customReturn, f.drift);
  }
  for (const x of [...plan.incomes, ...plan.expenses]) {
    const f = fx(x.currency);
    delete x.currency;
    if (!f) continue;
    x.amount *= f.rate;
    x.steps?.forEach((s) => { s.amount *= f.rate; });
    x.growth = compound(x.growth, f.drift);
  }
  return plan;
}

const formatters = new Map<string, Intl.NumberFormat>();
export function formatMoney(v: number, code: string, compact = false): string {
  const key = code + (compact ? ':c' : '');
  let f = formatters.get(key);
  if (!f) {
    try {
      f = new Intl.NumberFormat('en-US', { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0, notation: compact ? 'compact' : 'standard' });
    } catch {
      f = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0, notation: compact ? 'compact' : 'standard' });
    }
    formatters.set(key, f);
  }
  return f.format(v || 0);
}
