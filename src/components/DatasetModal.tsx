import { useState, type ChangeEvent } from 'react';
import { Code2, Upload, X } from 'lucide-react';
import { DATASET_PRESETS, type PresetKey } from '../lib/sampleDatasets';

interface DatasetModalProps {
  open: boolean;
  activePreset: PresetKey | 'custom';
  onClose: () => void;
  onSelectPreset: (key: PresetKey) => void;
  onApplyRawJson: (rawText: string, label: string) => void;
}

export function DatasetModal({
  open,
  activePreset,
  onClose,
  onSelectPreset,
  onApplyRawJson,
}: DatasetModalProps) {
  const [pasteText, setPasteText] = useState('');

  if (!open) return null;

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      onApplyRawJson(text, file.name);
      onClose();
    };
    reader.readAsText(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dataset-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div>
            <h2 id="dataset-modal-title" className="text-base font-semibold text-slate-900">
              Open a filings file
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Switch between built-in edge cases, upload a .json file, or paste raw JSON.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-5">
          {/* Presets */}
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2.5">
              Built-in Sample &amp; Edge-Case Presets
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {DATASET_PRESETS.map((preset) => {
                const isSelected = activePreset === preset.key;
                return (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => {
                      onSelectPreset(preset.key);
                      onClose();
                    }}
                    className={`rounded-lg border p-3 text-left transition-all ${
                      isSelected
                        ? 'border-teal-600 bg-teal-50/50 ring-1 ring-teal-600/20'
                        : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-900">{preset.label}</span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          preset.badge === 'Default'
                            ? 'bg-teal-100 text-teal-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {preset.badge}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500 leading-snug">
                      {preset.shortDesc}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* File Upload */}
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/70 p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2.5">
                <Upload className="h-4 w-4 text-teal-700 shrink-0" />
                <div>
                  <div className="text-xs font-semibold text-slate-900">Upload a filings JSON file</div>
                  <div className="text-[11px] text-slate-500">
                    Processed 100% locally in your browser — never sent to a server.
                  </div>
                </div>
              </div>
              <label className="inline-flex cursor-pointer items-center justify-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                Choose .json
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Paste raw JSON */}
          <div>
            <label
              htmlFor="paste-json-input"
              className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-2"
            >
              <Code2 className="h-3.5 w-3.5" /> Paste JSON
            </label>
            <textarea
              id="paste-json-input"
              rows={6}
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder='{"company": "Acme India Pvt Ltd", "filings": [...]}'
              className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-500 focus:bg-white focus:outline-none"
            />
            <div className="mt-2.5 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!pasteText.trim()}
                onClick={() => {
                  onApplyRawJson(pasteText, 'Pasted JSON');
                  onClose();
                }}
                className="rounded-lg bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Analyze Pasted JSON
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
