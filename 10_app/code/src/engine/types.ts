
export type FilingStatus = 'single' | 'mfj' | 'hoh';

export interface Person {
  ownPlanTo?: boolean;
  ownRetirementAge?: boolean;
  id: string;
  name: string;
  birthYear: number;
  lifeExpectancy: number;
  birthDate?: string;
  sex?: 'male' | 'female' | 'unknown';
  race?: 'all' | 'hispanic' | 'aian' | 'asian' | 'black' | 'white';
  conditions?: string[];
  ownLife?: boolean;
  foodPlan?: import('./food').FoodPlan;
  diet?: import('./food').Diet;
  foodPaidByOthers?: boolean;
  joins?: string;
  leaves?: string;
}

export type AccountKind =
  | 'cash'
  | 'taxable'
  | 'traditional' // 401(k), 403(b), 457, traditional IRA: pre-tax
  | 'roth' // Roth 401(k), Roth IRA
  | 'hsa'
  | 'college529'
  | 'asset' // home, car, other illiquid asset: no withdrawals
  | 'debt'; // mortgage, loans, credit: a negative balance paid down by a payment

export interface Allocation {
  stocks: number;
  bonds: number;
  cash: number;
}

export interface Account {
  id: string;
  providerMatch?: { rate: number; years: number };
  debtType?: 'mortgage' | 'homeEquity' | 'auto' | 'student' | 'card' | 'personal' | 'medical' | 'other';
  assetType?: 'realEstate' | 'vehicle' | 'valuables' | 'other';
  municipalShare?: number;
  creditLimit?: number;
  name: string;
  kind: AccountKind;
  ownerId: string;
  balance: number;
  costBasis?: number;
  allocation: Allocation;
  appreciation?: number;
  paidInFull?: boolean;
  cardSpendShare?: number;
  cashBackRate?: number;
  rewards?: import('./cards').RewardRate[];
  annualFee?: number;
  withdrawRule?: 'always' | 'qualifiedAge' | 'year' | 'never';
  qualifiedAge?: number;
  withdrawYear?: number;
  liquidFrom?: 'now' | 'year' | 'qualifiedAge' | 'never';
  liquidYear?: number;
  collectible?: boolean;
  interestRate?: number;
  payment?: number;
  securedBy?: string;
  realEstate?: boolean;
  saleYear?: number;
  fee?: number;
  extraPayment?: number;
  startYear?: number;
  inheritedYear?: number;
  forgiveYear?: number;
  forgivenTaxFree?: boolean;
  rent?: number;
  vacancy?: number;
  rentalCosts?: number;
  customReturn?: number;
  dividendsPaidOut?: boolean;
  currency?: string;
  primaryResidence?: boolean;
  sellingCosts?: number;
  inflationLinked?: number;
  foreignWithholding?: number;
}

export interface Step {
  year: number;
  amount: number;
  date?: string;
  nominal?: boolean;
}

export type IncomeKind = 'salary' | 'selfEmployment' | 'rental' | 'pension' | 'annuity' | 'other' | 'windfall' | 'rsu' | 'bonus' | 'accountBonus' | 'settlement' | 'options';

export interface PayDeduction {
  name: string;
  amount: number;
  per: 'year' | 'paycheck';
  treatment: 'all' | 'incomeTax' | 'none';
  nominal?: boolean;
}

export interface Income {
  id: string;
  name: string;
  kind: IncomeKind;
  ownerId: string;
  amount: number;
  growth: number;
  startYear: number;
  endYear?: number;
  inflationAdjusted: boolean;
  contributionRate?: number;
  contributionAmount?: number;
  deductions?: PayDeduction[];
  paychecks?: number;
  indexFrom?: number;
  start?: import('./dates').DateRef;
  end?: import('./dates').DateRef;
  contributionRoth?: boolean;
  employerMatch?: number;
  nlBox2?: boolean;
  hourly?: { rate: number; hours: number };
  employerHsa?: number;
  matchLimit?: number;
  bonusSource?: 'card' | 'bank' | 'brokerage' | 'referral';
  requirement?: string;
  taxable: boolean;
  vestYears?: number;
  options?: { type: 'nso' | 'iso'; shares: number; strike: number; price: number; growth: number };
  vestCliffYears?: number;
  bonusRate?: number;
  contributionRothShare?: number;
  steps?: Step[];
  nominal?: boolean;
  serviceBusiness?: boolean;
  currency?: string;
  healthPremium?: number;
  employerContributionRate?: number;
  abroad?: boolean;
  usPayroll?: boolean;
  foreignTaxRate?: number;
}

export interface SocialSecurity {
  ownerId: string;
  pia: number;
  claimAge: number;
  ssdi?: boolean;
  ssdiOnset?: string;
}

export type ExpenseKind = 'living' | 'housing' | 'healthcare' | 'education' | 'travel' | 'other' | 'oneTime' | 'insurance' | 'longTermCare' | 'childcare' | 'transportation' | 'pets' | 'homeProjects';

export interface Expense {
  id: string;
  name: string;
  kind: ExpenseKind;
  reimbursedShare?: number;
  reimbursedAfterYears?: number;
  paidBy?: { from: string; to?: string; share: number; who?: string }[];
  fsa?: boolean;
  incomeShare?: number;
  start?: import('./dates').DateRef;
  end?: import('./dates').DateRef;
  incomeBasis?: 'pay' | 'all';
  spendCategory?: import('./cards').SpendCategory;
  onCard?: boolean;
  amount: number;
  startYear: number;
  endYear?: number;
  growth: number;
  fundedBy?: string;
  steps?: Step[];
  nominal?: boolean;
  currency?: string;
  discretionary?: number;
  spender?: string;
  everyYears?: number;
  scalesWithHousehold?: boolean;
  sharedWith?: number;
  soloPrice?: number;
  coverage?: { deductible: number; coinsurance: number; oopMax: number };
}

export interface Milestone {
  id: string;
  name: string;
  kind: 'year' | 'age' | 'financialIndependence' | 'netWorth' | 'liquidNetWorth' | 'coastFi' | 'debtFree' | 'all';
  year?: number;
  personId?: string;
  age?: number;
  netWorth?: number;
  conditions?: { kind: 'year' | 'age' | 'financialIndependence' | 'netWorth' | 'liquidNetWorth' | 'coastFi' | 'debtFree'; year?: number; personId?: string; age?: number; netWorth?: number }[];
  retires?: string[];
}

export type WithdrawalStep = 'cash' | 'taxable' | 'traditional' | 'roth' | 'hsa';

export interface Strategy {
  autoRoth?: boolean;
  rothConversionCap?: number;
  retirementAge: Record<string, number>;
  withdrawalOrder: WithdrawalStep[];
  withdrawalOrderLater?: { year: number; order: WithdrawalStep[]; /** From the year after this milestone is reached, in place of the year. */ milestoneId?: string };
  cashTarget: number;
  iraContribution: number;
  rothIraContribution: number;
  hsaContribution: number;
  rothConversionBracket: number;
  rothConversionStart?: number;
  rothConversionEnd?: number;
  withdrawalMethod: 'order' | 'proportional';
  harvestZeroGains: boolean;
  fplMultiple?: number;
  shields?: ('bracket12' | 'bracket22' | 'bracket24' | 'irmaa' | 'aca')[];
  incomeCeiling?: number;
  shieldFrom?: number;
  shieldTo?: number;
  rothConversionSource?: string;
  shield?: 'none' | 'bracket12' | 'bracket22' | 'bracket24' | 'irmaa' | 'aca';
  manualConversions?: { year: number; amount: number }[];
  sepp?: { enabled: boolean; startYear: number };
  backdoorRoth?: boolean;
  megaBackdoor?: number;
  surplusTo?: 'invest' | 'debt';
  spending: 'expenses' | 'fixedPercent' | 'guardrails' | 'vpw' | 'textbook' | 'cape';
  cape?: { now: number; base: number; weight: number };
  spendingRate: number;
  safeWithdrawalRate: number;
  glidePath?: { enabled: boolean; startAge: number; endAge: number; endStocks: number };
  transfers?: Transfer[];
  qcd?: boolean;
  flex?: { enabled: boolean; drop: number; cut: number; rise?: number; boost?: number;
    rules?: { drop: number; cut: number }[]; interpolate?: boolean;
    from?: number; to?: number; scope?: 'discretionary' | 'all' };
  fiCountsRealAssets?: boolean;
}

export interface Transfer {
  id: string;
  name: string;
  from: string;
  to: string;
  amount: number;
  startYear: number;
  endYear?: number;
}

export interface Deductions {
  itemize: boolean;
  propertyTaxRate: number;
  charity: number;
  mortgageDebtLimit?: number;
}

export interface Healthcare {
  medicare: boolean;
  partDBase: number;
  aca: boolean;
  acaBenchmark: number;
  medigap?: number;
}

export interface LocalTax {
  kind: 'none' | 'nyc' | 'wages' | 'income';
  rate?: number;
  name?: string;
}

export interface Assumptions {
  metrics?: { liquidDebts?: 'none' | 'unsecured' | 'all'; charityShare?: number; taxRateBase?: 'gross' | 'agi' | 'taxable'; spendingWithTaxes?: boolean;
    spendingDebts?: { mortgage?: 'all' | 'interest' | 'none'; debtPrincipal?: boolean };
    rateWithoutLocal?: boolean; rateWithProperty?: boolean;
    rateReturnOfCapital?: boolean; rateTaxFree?: boolean; rateSaleProceeds?: boolean };
  planTo?: { mode: 'person' | 'age' | 'year'; age?: number; year?: number };
  retirementAgeAll?: number;
  inflation: number;
  returns: { stocks: number; bonds: number; cash: number };
  volatility: { stocks: number; bonds: number; cash: number };
  correlation: number;
  horizons?: import('./assumptions').HorizonBand[];
  dividendYield: number;
  state: string;
  filingStatus: FilingStatus;
  local?: LocalTax;
  crash?: { enabled: boolean; year: number; drop: number };
  taxModel?: { kind: 'us' | 'flat'; rate: number };
  benefitCola?: number;
  announcedCola?: boolean;
  taxCountry?: 'US' | 'UK' | 'AU' | 'CA' | 'DE' | 'NL' | 'ES';
  scotland?: boolean;
  auNoCover?: boolean;
  historicalStart?: number;
  extraIncomeRate?: number;
  extraGainsRate?: number;
  withholdTraditional?: number;
  withholdTaxable?: number;
  deChurch?: number;
  deChildless?: boolean;
  esRegion?: string;
  ukLumpSum?: boolean;
  province?: string;
  qualifiedDividendShare?: number;
  fx?: Record<string, { rate: number; drift: number }>;
  expat?: { exclusion: boolean; housing: number };
}

export type LifeEvent = { date?: string; endDate?: string } & (
  | { id: string; kind: 'homePurchase'; name: string; year: number; price: number; downPayment: number; rate: number; termYears: number; appreciation: number; closingCosts: number }
  | { id: string; kind: 'child'; name: string; year: number; yearlyCost: number; collegeYearly: number; collegeYears: number }
  | { id: string; kind: 'birth'; name: string; year: number; cover: import('./lifeCosts').BirthCover; cesarean: boolean; cost?: number; yearlyCost: number; collegeYearly: number; collegeYears: number }
  | { id: string; kind: 'adoption'; name: string; year: number; route: import('./lifeCosts').AdoptionRoute; cost?: number; yearlyCost: number; collegeYearly: number; collegeYears: number }
  | { id: string; kind: 'wedding'; name: string; year: number; style: import('./lifeCosts').WeddingStyle; guests: number; days: number; locations: number; destination: import('./lifeCosts').Destination; cost?: number }
  | { id: string; kind: 'careerBreak'; name: string; personId: string; year: number; endYear: number }
  | { id: string; kind: 'payChange'; name: string; personId: string; year: number; factor: number }
  | { id: string; kind: 'move'; name: string; year: number; state: string; local?: LocalTax }
  | { id: string; kind: 'inheritance'; name: string; year: number; amount: number; asIra: boolean }
  | { id: string; kind: 'annuity'; name: string; year: number; premium: number; fromAccount?: string; payoutRate: number; payoutYear: number; personId: string; inflationAdjusted?: boolean }
  | { id: string; kind: 'recurring'; name: string; year: number; amount: number; everyYears: number; endYear: number }
  | { id: string; kind: 'separation'; name: string; year: number; personId: string; keepShare: number; expenseFactor: number; support: number; supportYears: number }
  | { id: string; kind: 'rentalProperty'; name: string; year: number; price: number; downPayment: number; rate: number; termYears: number; rent: number; vacancy: number; costs: number; appreciation: number }
);

export interface Estate {
  heirsTaxRate: number;
  exemption: number;
  heirs?: 'children' | 'siblings' | 'others';
  heirCount?: number;
  liquidationShare?: number;
  adminShare?: number;
  steppedUp?: boolean;
  gainsRate?: number;
}

export interface Plan {
  id: string;
  name: string;
  transactions?: import('./statements').Txn[];
  currency?: string;
  startYear: number;
  people: Person[];
  accounts: Account[];
  incomes: Income[];
  socialSecurity: SocialSecurity[];
  expenses: Expense[];
  milestones: Milestone[];
  strategy: Strategy;
  assumptions: Assumptions;
  deductions: Deductions;
  healthcare: Healthcare;
  events?: LifeEvent[];
  estate?: Estate;
  purchaseGoals?: import('./goals').PurchaseGoal[];
  notes?: string;
  rollingStart?: boolean;
  followsMain?: boolean;
}

export interface YearResult {
  year: number;
  ages: Record<string, number>;
  balances: Record<string, number>;
  basis?: Record<string, number>;
  netWorth: number;
  liquidNetWorth: number;
  income: Record<string, number>;
  socialSecurity: number;
  expenses: Record<string, number>;
  totalExpenses: number;
  spending?: number;
  contributions: Record<string, number>;
  employerMatch: number;
  withdrawals: Record<string, number>;
  rmd: number;
  rothConversion: number;
  qcd?: number;
  transfers?: number;
  financialNetWorth?: number;
  taxes: {
    federal: number;
    state: number;
    fica: number;
    capitalGains: number;
    niit: number;
    penalty: number;
    qbi?: number;
    medicare: number;
    aca: number;
    credits?: number;
    amt?: number;
    local?: number;
    assetGain?: number;
    homeExclusion?: number;
    foreign?: number;
    foreignCredit?: number;
    foreignExclusion?: number;
    estate?: number;
    itemized: boolean;
    deduction: number;
    total: number;
    taxableIncome: number;
    ordinaryTaxable?: number;
    marginalRate: number;
    withheld?: number;
    effectiveRate: number;
  };
  investmentReturn: number;
  shortfall: number;
  flexChange?: number;
  discretionary?: number;
  milestonesReached: string[];
}

export interface Projection {
  years: YearResult[];
  depletionYear: number | null;
  financialIndependenceYear: number | null;
  endingNetWorthReal: number;
}

export interface ReturnPath {
  stocks: number[];
  bonds: number[];
  cash: number[];
  inflation: number[];
}
