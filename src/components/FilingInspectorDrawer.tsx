import { useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import type { DataAnomaly, ProcessedFiling } from '../types/filings';
import { formatDateShort } from '../lib/formatters';

interface FilingInspectorDrawerProps {
  filing: ProcessedFiling | null;
  anomalies: DataAnomaly[];
  onClose: () => void;
}

export function FilingInspectorDrawer({ filing, anomalies, onClose }: FilingInspectorDrawerProps) {
  const [copied, setCopied] = useState(false);

  if (!filing) return null;

  const linkedAnomalies = anomalies.filter((a) => filing.anomalyIds.includes(a.id));
  const rawJsonString = JSON.stringify(
    filing.mergedRawEntries.length > 1 ? filing.mergedRawEntries : filing.raw,
    null,
    2
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(rawJsonString);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures in restricted environments
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={`Source filing inspector for ${filing.id}`}
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl border-l border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-xs font-semibold text-teal-400">
              {filing.id}
            </span>
            <h2 className="text-sm font-semibold text-slate-900">{filing.form}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close inspector"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Normalized Summary
            </div>
            <p className="mt-1 text-sm font-semibold text-slate-900">{filing.headline}</p>
            <dl className="mt-3 grid grid-cols-2 gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
              <div>
                <dt className="text-[10px] uppercase tracking-wider text-slate-400">Filed Date</dt>
                <dd className="mt-0.5 font-medium text-slate-800">{formatDateShort(filing.isoDate)}</dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase tracking-wider text-slate-400">Financial Year</dt>
                <dd className="mt-0.5 font-medium text-slate-800">
                  {filing.financialYear ? `FY ${filing.financialYear}` : 'N/A (Event filing)'}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase tracking-wider text-slate-400">Raw Records Merged</dt>
                <dd className="mt-0.5 font-medium text-slate-800">{filing.mergedRawEntries.length}</dd>
              </div>
              <div>
                <dt className="text-[10px] uppercase tracking-wider text-slate-400">Status</dt>
                <dd className="mt-0.5 font-medium text-slate-800">
                  {filing.isSuperseded
                    ? `Superseded by ${filing.supersededById}`
                    : filing.isRevised
                      ? 'Active (Revised)'
                      : 'Active'}
                </dd>
              </div>
            </dl>
          </div>

          {linkedAnomalies.length > 0 && (
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Linked Audit Notes ({linkedAnomalies.length})
              </div>
              {linkedAnomalies.map((a) => (
                <div
                  key={a.id}
                  className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 space-y-1"
                >
                  <div className="font-semibold text-slate-900">{a.title}</div>
                  <p className="text-slate-700 leading-relaxed">{a.whatWeFound}</p>
                  <p className="text-slate-600 leading-relaxed">
                    <strong>Handling:</strong> {a.howWeHandled}
                  </p>
                </div>
              ))}
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Exact Source JSON {filing.mergedRawEntries.length > 1 ? '(Both duplicate entries)' : ''}
              </span>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50"
              >
                {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                {copied ? 'Copied' : 'Copy JSON'}
              </button>
            </div>
            <pre className="overflow-x-auto rounded-lg border border-slate-200 bg-slate-950 p-3.5 font-mono text-[11px] text-teal-200 leading-relaxed">
              {rawJsonString}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
