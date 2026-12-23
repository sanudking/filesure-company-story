import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Info,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { AnomalySeverity, DataAnomaly } from '../types/filings';

interface DataQualityPanelProps {
  anomalies: DataAnomaly[];
  onInspectFilingId: (filingId: string) => void;
}

const SEVERITY_META: Record<
  AnomalySeverity,
  { label: string; pill: string; border: string; iconBg: string }
> = {
  critical: {
    label: 'Needs Verification',
    pill: 'bg-rose-100 text-rose-800 border-rose-200',
    border: 'border-rose-200/80 bg-rose-50/30',
    iconBg: 'text-rose-600',
  },
  warning: {
    label: 'Audit Notice',
    pill: 'bg-amber-100 text-amber-800 border-amber-200',
    border: 'border-amber-200/80 bg-amber-50/30',
    iconBg: 'text-amber-600',
  },
  cleaned: {
    label: 'Auto-Cleaned',
    pill: 'bg-sky-100 text-sky-800 border-sky-200',
    border: 'border-slate-200 bg-slate-50/50',
    iconBg: 'text-sky-600',
  },
};

export function DataQualityPanel({ anomalies, onInspectFilingId }: DataQualityPanelProps) {
  const [filter, setFilter] = useState<'all' | AnomalySeverity>('all');
  const [collapsed, setCollapsed] = useState(false);

  const criticalCount = anomalies.filter((a) => a.severity === 'critical').length;
  const warningCount = anomalies.filter((a) => a.severity === 'warning').length;
  const cleanedCount = anomalies.filter((a) => a.severity === 'cleaned').length;

  const visible = filter === 'all' ? anomalies : anomalies.filter((a) => a.severity === filter);

  if (anomalies.length === 0) {
    return (
      <section
        id="data-audit"
        className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-5 flex items-center gap-3"
      >
        <ShieldCheck className="h-5 w-5 text-emerald-700 shrink-0" />
        <div>
          <h2 className="text-sm font-semibold text-emerald-900">No issues found by these checks</h2>
          <p className="text-xs text-emerald-800/80 mt-0.5">
            No duplicate filings, unit inconsistencies, date conflicts, or missing financial years were detected.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section
      id="data-audit"
      className="rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden"
    >
      {/* Header bar */}
      <div className="flex flex-col gap-3 border-b border-slate-200 bg-slate-50/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="flex items-start gap-2.5 text-left group"
        >
          <span className="mt-0.5 text-slate-400 group-hover:text-slate-700">
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Data Quality &amp; Audit Findings ({anomalies.length})
              </h2>
              <span className="rounded-full bg-slate-200/80 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                Source review
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              See which records changed the figures and what still needs verification.
            </p>
          </div>
        </button>

        {/* Filter pills */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs no-print">
          <button
            type="button"
            onClick={() => {
              setFilter('all');
              setCollapsed(false);
            }}
            className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
              filter === 'all'
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
            }`}
          >
            All ({anomalies.length})
          </button>
          {criticalCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setFilter('critical');
                setCollapsed(false);
              }}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                filter === 'critical'
                  ? 'bg-rose-700 text-white'
                  : 'bg-white border border-rose-200 text-rose-700 hover:bg-rose-50'
              }`}
            >
              Critical ({criticalCount})
            </button>
          )}
          {warningCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setFilter('warning');
                setCollapsed(false);
              }}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                filter === 'warning'
                  ? 'bg-amber-700 text-white'
                  : 'bg-white border border-amber-200 text-amber-800 hover:bg-amber-50'
              }`}
            >
              Notices ({warningCount})
            </button>
          )}
          {cleanedCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setFilter('cleaned');
                setCollapsed(false);
              }}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                filter === 'cleaned'
                  ? 'bg-sky-700 text-white'
                  : 'bg-white border border-sky-200 text-sky-800 hover:bg-sky-50'
              }`}
            >
              Auto-cleaned ({cleanedCount})
            </button>
          )}
        </div>
      </div>

      {/* Findings list */}
      {!collapsed && (
        <div className="divide-y divide-slate-100 p-4 sm:p-5 space-y-3">
          {visible.map((item) => {
            const meta = SEVERITY_META[item.severity];
            const Icon =
              item.severity === 'critical'
                ? ShieldAlert
                : item.severity === 'warning'
                  ? AlertTriangle
                  : CheckCircle2;

            return (
              <div
                key={item.id}
                className={`rounded-lg border p-4 first:mt-0 print-break-avoid ${meta.border}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${meta.iconBg}`} />
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-900 leading-snug">
                        {item.title}
                      </h3>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${meta.pill}`}
                  >
                    {meta.label}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-1 gap-3 pl-0 sm:pl-6 md:grid-cols-2 text-xs leading-relaxed">
                  <div>
                    <div className="font-semibold uppercase tracking-wider text-[10px] text-slate-500">
                      What we found
                    </div>
                    <p className="mt-1 text-slate-700">{item.whatWeFound}</p>
                  </div>
                  <div>
                    <div className="font-semibold uppercase tracking-wider text-[10px] text-slate-500">
                      How we handled it
                    </div>
                    <p className="mt-1 text-slate-700">{item.howWeHandled}</p>
                  </div>
                </div>

                {item.affectedFilingIds.length > 0 && (
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 pl-0 sm:pl-6">
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 mr-1">
                      <Info className="h-3 w-3" /> Source filing{item.affectedFilingIds.length > 1 ? 's' : ''}:
                    </span>
                    {item.affectedFilingIds.slice(0, 8).map((fid) => (
                      <button
                        key={fid}
                        type="button"
                        onClick={() => onInspectFilingId(fid)}
                        className="rounded border border-slate-300/80 bg-white px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700 transition-colors hover:border-teal-500 hover:text-teal-700"
                      >
                        {fid}
                      </button>
                    ))}
                    {item.affectedFilingIds.length > 8 && (
                      <span className="text-[11px] text-slate-500">
                        +{item.affectedFilingIds.length - 8} more
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
