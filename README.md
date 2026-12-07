# Horizon

A browser app for financial and retirement planning, with year-by-year projections, tax estimates, and investment simulations.

## Example plan

![Horizon dashboard with the built-in example household](docs/images/example-dashboard.png)

![Horizon Monte Carlo results for the built-in example household](docs/images/example-monte-carlo.png)

## Features

- Plan income, expenses, accounts, debts, and life events for a household.
- Model taxes, Social Security, withdrawals, and Roth conversions.
- Chart net worth and cash flow, compare plans, and test them with simulated or historical returns.
- Save plans in the browser with optional password encryption. Export or import plans as JSON.
- Use an account to sync plans encrypted in the browser.

## Run locally

```bash
cd 10_app/code
npm ci
npm run dev
```

Choose **Use without an account, on this device only** and then **Skip the setup and explore an example plan** to load the example.

## Layout

| Path | Contents |
| --- | --- |
| [`10_app/code/`](10_app/code/) | React app, TypeScript projection engine, and tests |
| [`20_tax_rules/`](20_tax_rules/) | Tax and health care rules |
| [`30_market_history/`](30_market_history/) | Historical U.S. stocks, bonds, bills, and inflation from NYU Stern |
| [`40_sync_server/`](40_sync_server/) | Optional account and sync server |

See the [data sources](.claude/context/sources.md) and [Unlicense](LICENSE).

## License

- [PolyForm Noncommercial 1.0.0](LICENSE.md): people, nonprofits, schools, public research, and government bodies may use, copy, change, and share it; commercial use is not allowed.
- Credit is appreciated but not required.
