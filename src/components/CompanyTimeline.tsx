import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  FileText,
  FileWarning,
  Landmark,
  Search,
  ShieldAlert,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { DataAnomaly, DisplayUnit, FilingCategory, TimelineItem } from '../types/filings';
import { formatDateShort, formatLakhsAsUnit } from '../lib/formatters';

interface CompanyTimelineProps {
  timeline: TimelineItem[];
  anomalies: DataAnomaly[];
  unit: DisplayUnit;
  useCorrectedUnit: boolean;
  onInspectFilingId: (filingId: string) => void;
}

type FilterMode = 'all' | FilingCategory | 'flagged';

const PAGE_SIZE = 20;

export function CompanyTimeline({
  timeline,
  anomalies,
  unit,
  useCorrectedUnit,
  onInspectFilingId,
}: CompanyTimelineProps) {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [search, setSearch] = useState('');
  const [showSuperseded, setShowSuperseded] = useState(true);
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);

  const anomalyMap = useMemo(() => {
    const map = new Map<string, DataAnomaly>();
    for (const a of anomalies) map.set(a.id, a);
    return map;
  }, [anomalies]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return timeline.filter((item) => {
      if (item.type === 'missing_fy') {
        if (filter !== 'all' && filter !== 'financial' && filter !== 'flagged') return false;
        if (q && !`missing fy ${item.missingFy} accounts`.includes(q)) return false;
        return true;
      }

      const f = item.filing!;
      if (!showSuperseded && f.isSuperseded) return false;

      if (filter === 'flagged') {
        if (f.anomalyIds.length === 0 && !f.isSuperseded && !f.suspectedUnitError) return false;
      } else if (filter !== 'all' && f.category !== filter) {
        return false;
      }

      if (q) {
        const hay = `${f.id} ${f.form} ${f.headline} ${f.detailLine} ${f.financialYear ?? ''} ${f.isoDate ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [timeline, filter, search, showSuperseded]);

  const paginatedItems = filteredItems.slice(0, visibleLimit);
  const remainingCount = Math.max(0, filteredItems.length - paginatedItems.length);

  // Group paginated items by yearGroup preserving chronological order
  const groupedByYear = useMemo(() => {
    const groups: Array<{ year: string; items: TimelineItem[] }> = [];
    for (const item of paginatedItems) {
      const last = groups[groups.length - 1];
      if (last && last.year === item.yearGroup) {
        last.items.push(item);
      } else {
        groups.push({ year: item.yearGroup, items: [item] });
      }
    }
    return groups;
  }, [paginatedItems]);

  const categoryIcon = (cat: FilingCategory) => {
    switch (cat) {
      case 'incorporation':
        return <Building2 className="h-3.5 w-3.5 text-slate-700" />;
      case 'financial':
        return <TrendingUp className="h-3.5 w-3.5 text-teal-700" />;
      case 'governance':
        return <Users className="h-3.5 w-3.5 text-indigo-700" />;
      case 'capital_debt':
        return <Landmark className="h-3.5 w-3.5 text-amber-700" />;
      default:
        return <FileText className="h-3.5 w-3.5 text-slate-500" />;
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
      {/* Header & Controls */}
      <div className="border-b border-slate-200 px-5 py-4 space-y-3.5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Year-by-Year Company Timeline
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Chronological history sorted by normalized filing date. Click any ID to inspect raw data.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none no-print">
            <input
              type="checkbox"
              checked={showSuperseded}
              onChange={(e) => setShowSuperseded(e.target.checked)}
              className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
            />
            Show superseded filings
          </label>
        </div>

        {/* Search & Filter pills */}
        <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between no-print">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            {(
              [
                ['all', 'All Events'],
                ['financial', 'Financials'],
                ['capital_debt', 'Capital & Debt'],
                ['governance', 'Board & Returns'],
                ['flagged', 'Flagged Issues'],
              ] as Array<[FilterMode, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setFilter(key);
                  setVisibleLimit(PAGE_SIZE);
                }}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                  filter === key
                    ? 'bg-slate-900 text-white'
                    : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setVisibleLimit(PAGE_SIZE);
              }}
              placeholder="Search ID, director, form, FY..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-1.5 pl-8 pr-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Timeline Body */}
      <div className="p-5 sm:p-6">
        {groupedByYear.length === 0 ? (
          <div className="rounded-lg border border-dashed border-slate-200 py-10 text-center text-xs text-slate-500">
            No timeline events match the current filter or search query.
          </div>
        ) : (
          <div className="space-y-8">
            {groupedByYear.map((group) => (
              <div key={group.year} className="relative grid grid-cols-1 gap-3 sm:grid-cols-[76px_1fr] sm:gap-5">
                {/* Year Column */}
                <div className="flex items-center sm:block">
                  <span className="inline-flex items-center justify-center rounded-md bg-slate-900 px-2.5 py-1 font-mono text-xs font-semibold text-white tabular-nums sm:sticky sm:top-20">
                    {group.year}
                  </span>
                </div>

                {/* Events Rail */}
                <div className="relative space-y-3 border-l border-slate-200 pl-4 sm:pl-6">
                  {group.items.map((item) => {
                    if (item.type === 'missing_fy') {
                      return (
                        <div
                          key={item.key}
                          className="relative rounded-lg border border-dashed border-rose-300 bg-rose-50/60 p-4 print-break-avoid"
                        >
                          <span className="absolute -left-[21px] sm:-left-[29px] top-4 h-2.5 w-2.5 rounded-full border-2 border-white bg-rose-500 ring-2 ring-rose-100" />
                          <div className="flex flex-wrap items-center gap-2">
                            <FileWarning className="h-4 w-4 text-rose-600 shrink-0" />
                            <span className="text-xs font-semibold uppercase tracking-wider text-rose-800">
                              Missing Accounts Filing · FY {item.missingFy}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-rose-800/90 leading-relaxed">
                            No financial statement for FY {item.missingFy} was found in the filings record. Verify directly on MCA before relying on multi-year continuity.
                          </p>
                        </div>
                      );
                    }

                    const f = item.filing!;
                    const linkedAnomalies = f.anomalyIds
                      .map((id) => anomalyMap.get(id))
                      .filter((a): a is DataAnomaly => Boolean(a));
                    const hasCritical = linkedAnomalies.some((a) => a.severity === 'critical');

                    // Dynamic headline for Accounts so it respects display unit & correction preview
                    let displayHeadline = f.headline;
                    if (f.category === 'financial' && f.revenueLakhs !== undefined) {
                      const revVal =
                        f.suspectedUnitError && useCorrectedUnit
                          ? f.suspectedUnitError.correctedRevenueLakhs
                          : f.revenueLakhs;
                      const profVal =
                        f.suspectedUnitError && useCorrectedUnit
                          ? f.suspectedUnitError.correctedProfitLakhs
                          : f.profitLakhs;
                      const revTxt = formatLakhsAsUnit(revVal, unit);
                      const profTxt = formatLakhsAsUnit(profVal, unit, { signed: true });
                      const prefix = f.isRevised ? '(Revised) ' : '';
                      displayHeadline = `${prefix}FY ${f.financialYear ?? ''} Accounts — Revenue ${revTxt}, Profit ${profTxt}`;
                    }

                    return (
                      <article
                        key={item.key}
                        className={`relative rounded-lg border p-4 transition-colors print-break-avoid ${
                          f.isSuperseded
                            ? 'border-slate-200 bg-slate-50/80 opacity-75'
                            : hasCritical
                              ? 'border-amber-300 bg-amber-50/25'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        {/* Timeline dot */}
                        <span
                          className={`absolute -left-[21px] sm:-left-[29px] top-4 h-2.5 w-2.5 rounded-full border-2 border-white ring-2 ${
                            f.isSuperseded
                              ? 'bg-slate-300 ring-slate-100'
                              : hasCritical
                                ? 'bg-amber-500 ring-amber-100'
                                : f.category === 'financial'
                                  ? 'bg-teal-600 ring-teal-100'
                                  : 'bg-slate-700 ring-slate-100'
                          }`}
                        />

                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                              {categoryIcon(f.category)}
                              {f.form}
                            </span>
                            <span className="text-slate-500 tabular-nums">
                              {formatDateShort(f.isoDate)}
                            </span>
                            {f.financialYear && (
                              <span className="rounded border border-slate-200 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                                FY {f.financialYear}
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => onInspectFilingId(f.id)}
                            className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700 transition-colors hover:border-teal-500 hover:text-teal-700"
                          >
                            {f.id}
                          </button>
                        </div>

                        <h3
                          className={`mt-2 text-sm font-semibold leading-snug ${
                            f.isSuperseded ? 'line-through text-slate-500' : 'text-slate-900'
                          }`}
                        >
                          {displayHeadline}
                        </h3>

                        <p className="mt-1 text-xs text-slate-600">{f.detailLine}</p>

                        {/* Status / Audit Badges */}
                        {(f.isSuperseded ||
                          f.isRevised ||
                          f.isDuplicateMerged ||
                          f.suspectedUnitError ||
                          hasCritical) && (
                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                            {f.isSuperseded && (
                              <span className="inline-flex items-center rounded-full border border-slate-300 bg-slate-200/70 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                                Superseded by {f.supersededById}
                              </span>
                            )}
                            {f.isRevised && !f.isSuperseded && (
                              <span className="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-800">
                                Revised filing (active)
                              </span>
                            )}
                            {f.isDuplicateMerged && (
                              <span className="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-medium text-sky-800">
                                Duplicate merged · Date normalized
                              </span>
                            )}
                            {f.suspectedUnitError && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                                <AlertTriangle className="h-3 w-3" />
                                {useCorrectedUnit
                                  ? 'Previewed in Crores (raw filed as Lakhs)'
                                  : 'Suspected unit error: filed as Lakhs'}
                              </span>
                            )}
                          </div>
                        )}

                        {/* Inline critical warning for loan date conflict or similar */}
                        {linkedAnomalies
                          .filter((a) => a.category === 'LOAN_DATE_ANOMALY')
                          .map((a) => (
                            <div
                              key={a.id}
                              className="mt-2.5 flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900"
                            >
                              <ShieldAlert className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                              <span>{a.whatWeFound}</span>
                            </div>
                          ))}
                      </article>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Load more pagination for very long datasets */}
        {remainingCount > 0 && (
          <div className="mt-6 flex flex-col items-center justify-center gap-2 border-t border-slate-100 pt-5 no-print">
            <p className="text-xs text-slate-500 tabular-nums">
              Showing {paginatedItems.length} of {filteredItems.length} timeline events
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setVisibleLimit((n) => n + PAGE_SIZE)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Load {Math.min(PAGE_SIZE, remainingCount)} more
              </button>
              <button
                type="button"
                onClick={() => setVisibleLimit(filteredItems.length)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                Show all ({filteredItems.length})
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
