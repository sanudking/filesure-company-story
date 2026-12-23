import type { DisplayUnit, FinancialYearPoint } from '../types/filings';
import { formatLakhsAsUnit, formatOriginalAmount, formatPercent } from '../lib/formatters';

interface FinancialTableProps {
  series: FinancialYearPoint[];
  unit: DisplayUnit;
  useCorrectedUnit: boolean;
  onInspectFilingId: (filingId: string) => void;
}

export function FinancialTable({
  series,
  unit,
  useCorrectedUnit,
  onInspectFilingId,
}: FinancialTableProps) {
  if (series.length === 0) return null;

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
      <div className="border-b border-slate-200 px-5 py-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Annual accounts
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Select a filing ID to compare its original values with the figures shown here.
          </p>
        </div>
        <span className="text-xs font-medium text-slate-500 tabular-nums">
          {series.length} financial years covered
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-3 pl-5 pr-3 whitespace-nowrap">FY</th>
              <th className="py-3 px-3 whitespace-nowrap">Filing ID</th>
              <th className="py-3 px-3 whitespace-nowrap">Original Filed</th>
              <th className="py-3 px-3 text-right whitespace-nowrap">
                Revenue ({unit === 'crores' ? '₹ Cr' : '₹ L'})
              </th>
              <th className="py-3 px-3 text-right whitespace-nowrap">
                Net Profit ({unit === 'crores' ? '₹ Cr' : '₹ L'})
              </th>
              <th className="py-3 px-3 text-right whitespace-nowrap">Margin</th>
              <th className="py-3 px-3 text-right whitespace-nowrap">YoY Rev</th>
              <th className="py-3 pl-3 pr-5 whitespace-nowrap">Audit Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 tabular-nums">
            {series.map((row) => {
              if (row.isMissing) {
                return (
                  <tr key={row.fy} className="bg-rose-50/40">
                    <td className="py-3 pl-5 pr-3 font-semibold text-rose-900 whitespace-nowrap">
                      FY {row.fy}
                    </td>
                    <td className="py-3 px-3 font-mono text-rose-600">—</td>
                    <td className="py-3 px-3 text-rose-700 italic" colSpan={5}>
                      No Accounts filing submitted for this financial year
                    </td>
                    <td className="py-3 pl-3 pr-5 whitespace-nowrap">
                      <span className="inline-flex items-center rounded-full border border-rose-200 bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-800">
                        Missing Filing
                      </span>
                    </td>
                  </tr>
                );
              }

              const rev = useCorrectedUnit ? row.correctedRevenueLakhs : row.revenueLakhs;
              const prof = useCorrectedUnit ? row.correctedProfitLakhs : row.profitLakhs;
              const margin = useCorrectedUnit ? row.correctedMarginPct : row.marginPct;
              const yoy = useCorrectedUnit ? row.correctedYoyRevenuePct : row.yoyRevenuePct;

              return (
                <tr
                  key={row.fy}
                  className={`transition-colors hover:bg-slate-50/80 ${
                    row.hasSuspectedUnitError ? 'bg-amber-50/35' : ''
                  }`}
                >
                  <td className="py-3 pl-5 pr-3 font-semibold text-slate-900 whitespace-nowrap">
                    FY {row.fy}
                  </td>
                  <td className="py-3 px-3 whitespace-nowrap">
                    {row.filingId ? (
                      <button
                        type="button"
                        onClick={() => onInspectFilingId(row.filingId!)}
                        className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700 hover:border-teal-500 hover:text-teal-700"
                      >
                        {row.filingId}
                      </button>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="py-3 px-3 text-slate-500 whitespace-nowrap">
                    {formatOriginalAmount(row.originalRevenue, row.originalUnit)}
                    <span className="text-slate-400"> ({row.originalUnit ?? 'lakhs'})</span>
                  </td>
                  <td className="py-3 px-3 text-right font-semibold text-slate-900 whitespace-nowrap">
                    {formatLakhsAsUnit(rev, unit)}
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-semibold whitespace-nowrap ${
                      prof !== null && prof < 0 ? 'text-rose-700' : 'text-emerald-700'
                    }`}
                  >
                    {formatLakhsAsUnit(prof, unit, { signed: true })}
                  </td>
                  <td className="py-3 px-3 text-right text-slate-600 whitespace-nowrap">
                    {formatPercent(margin)}
                  </td>
                  <td
                    className={`py-3 px-3 text-right font-medium whitespace-nowrap ${
                      yoy === null
                        ? 'text-slate-400'
                        : yoy < 0
                          ? 'text-rose-700'
                          : 'text-teal-700'
                    }`}
                  >
                    {formatPercent(yoy, true)}
                  </td>
                  <td className="py-3 pl-3 pr-5 whitespace-nowrap">
                    <div className="flex flex-wrap items-center gap-1">
                      {row.hasSuspectedUnitError && (
                        <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                          {useCorrectedUnit ? 'Preview: Cr' : 'Suspected Unit Error'}
                        </span>
                      )}
                      {row.isRevised && (
                        <span className="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-800">
                          Revised (replaces {row.supersededFilingId})
                        </span>
                      )}
                      {!row.hasSuspectedUnitError && !row.isRevised && (
                        <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800">
                          Verified
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
