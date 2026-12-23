import { AlertTriangle, FileText, RotateCcw, Upload } from 'lucide-react';
import type { AnalysisError, CompanyAnalysis } from '../types/filings';

interface ErrorStateProps {
  error: AnalysisError;
  onResetDefault: () => void;
  onOpenDatasetModal: () => void;
}

export function ErrorStateView({ error, onResetDefault, onOpenDatasetModal }: ErrorStateProps) {
  return (
    <div className="mx-auto max-w-2xl rounded-xl border border-rose-200 bg-white p-6 sm:p-8 shadow-sm">
      <div className="flex items-start gap-3.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-rose-700">
          <AlertTriangle className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <span className="inline-flex rounded bg-rose-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-rose-700 border border-rose-200">
            {error.errorType}
          </span>
          <h1 className="mt-2 text-lg font-bold text-slate-900">{error.title}</h1>
          <p className="mt-1 text-sm text-slate-600 leading-relaxed">{error.message}</p>

          {error.details && (
            <pre className="mt-3 overflow-x-auto rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-rose-800 whitespace-pre-wrap break-words">
              {error.details}
            </pre>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onResetDefault}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Restore Tarangini Packaging Sample
            </button>
            <button
              type="button"
              onClick={onOpenDatasetModal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Upload className="h-3.5 w-3.5" />
              Try Another JSON
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface EmptyStateProps {
  analysis: CompanyAnalysis;
  onResetDefault: () => void;
  onOpenDatasetModal: () => void;
}

export function EmptyStateView({ analysis, onResetDefault, onOpenDatasetModal }: EmptyStateProps) {
  return (
    <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-6 sm:p-8 text-center shadow-sm">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
        <FileText className="h-6 w-6" />
      </div>
      <h1 className="mt-4 text-xl font-bold text-slate-900 break-words">{analysis.companyName}</h1>
      <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
        This company record is valid, but contains <strong>0 corporate filings</strong>. Financial charts, director history, and compliance timelines will appear as soon as filings are available.
      </p>

      {analysis.datasetNote && (
        <div className="mt-4 inline-block rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-500">
          Note: {analysis.datasetNote}
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={onResetDefault}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Load Tarangini Packaging Sample
        </button>
        <button
          type="button"
          onClick={onOpenDatasetModal}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Upload className="h-3.5 w-3.5" />
          Upload / Paste JSON
        </button>
      </div>
    </div>
  );
}
