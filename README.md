# A company’s story

A one-page reading of Tarangini Packaging Private Limited’s fictional filings. The first screen answers two questions. How has the company changed, and which figures should a reader check before acting?

## Run

Use Node 22 or newer. Run `npm ci`, then `npm run dev`. Use `npm test` for the regression suite and `npm run build` for the static site in `dist/`. Deploy that folder at the root of a static host. No secrets, API keys or backend are needed.

## Try it

1. Select Profit, then FY 2019–20. Profit crosses the zero line into a loss. The next year has no accounts in the supplied file. No growth rate is calculated across that gap.
2. Select FY 2018–19, then View S1081. The inspector retains both source rows for S1081, even though they count once.
3. Toggle **Preview the crores assumption**. FY 2024–25 revenue growth falls from 12,521.8% to 26.2%. FY 2023–24 margin stays constant because both inputs scale together. This is a sensitivity check. Only the original filing can establish which unit was intended.
4. Search the timeline for S1171 and inspect the revision. Open **Data checks** to review the loan conflict.
5. Use **Open JSON** to try empty, malformed and long inputs. Files stay in the browser.

## Decisions and limits

| Observation | Treatment |
| --- | --- |
| Amounts in rupees, lakhs and crores | Compare accounts in lakhs internally. Reject unknown units instead of guessing. |
| S1081 occurs twice with different date formats | Normalize the dates and retain both originals for inspection. |
| S1129 precedes earlier events in the source array | Sort events by filing date. Keep the financial year separate. |
| No FY 2020–21 accounts | Show a blank year. Absence from this extract does not prove noncompliance. |
| S1166 and S1171 cover the same year | Prefer the explicit revision. Revenue rose ₹10 lakh and profit fell ₹1.7 lakh in the revision. |
| S1190 predates S1102 by 204 days | Keep both dates. Do not infer a repayment date or outstanding balance. |
| S1239 reports ₹8.91 lakh between ₹638 lakh and ₹1,124.6 lakh | Keep reported figures by default and offer a separate 100× scenario. A real collapse is possible. |
| Annual returns are intermittent | Date the last observed count of five shareholders to FY 2022–23. |

The unit check looks for a small lakh amount between two larger observations. It cannot detect all scale errors or establish intent. Loan matching by lender and amount may be ambiguous with repeated borrowings. These checks cover the supplied extract and do not validate filings against external sources.

## Implementation

The original file is in `src/data/filings.json`. The pure TypeScript engine in `src/lib/filingsEngine.ts` parses, groups and normalizes records. React components consume a common series for chart, statements and timeline. The chart uses native buttons with CSS bars, a selected-year readout and a zero baseline for each metric. The same action opens the source on a touchscreen or keyboard. Vitest exercises the supplied data and synthetic edge cases.

AI assistance was used for implementation, review, layout and regression testing. The data and calculations run locally without a model.

## Design credits

This independent take-home prototype uses the [FileSure wordmark](https://filesure.in/brand/ds-filesure-logo.png) for the design exercise and bundles Geist through Fontsource.
