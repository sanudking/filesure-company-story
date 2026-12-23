import { useMemo, useState } from 'react';
import { TARANGINI_FILINGS } from './data/taranginiFilings';
import { analyzeCompanyDataset, parseAndAnalyzeJson } from './lib/filingsEngine';
import { DATASET_PRESETS, type PresetKey } from './lib/sampleDatasets';
import type { AnalysisResult, DisplayUnit } from './types/filings';
import { Header } from './components/Header';
import { Story } from './components/Story';
import { DataQualityPanel } from './components/DataQualityPanel';

import { FinancialTable } from './components/FinancialTable';
import { CompanyTimeline } from './components/CompanyTimeline';
import { DatasetModal } from './components/DatasetModal';
import { FilingInspectorDrawer } from './components/FilingInspectorDrawer';
import { EmptyStateView, ErrorStateView } from './components/StateViews';

export default function App() {
  const [rawJsonText, setRawJsonText] = useState<string | null>(null);
  const [activePreset, setActivePreset] = useState<PresetKey | 'custom'>('tarangini');
  const [activePresetLabel, setActivePresetLabel] = useState('Tarangini Packaging (Official Sample)');
  const [unit, setUnit] = useState<DisplayUnit>('lakhs');
  const [useCorrectedUnit, setUseCorrectedUnit] = useState(false);
  const [datasetModalOpen, setDatasetModalOpen] = useState(false);
  const [inspectedFilingId, setInspectedFilingId] = useState<string | null>(null);

  const analysis: AnalysisResult = useMemo(() => {
    if (rawJsonText === null) {
      return analyzeCompanyDataset(TARANGINI_FILINGS);
    }
    return parseAndAnalyzeJson(rawJsonText);
  }, [rawJsonText]);

  const handleSelectPreset = (key: PresetKey) => {
    const preset = DATASET_PRESETS.find((p) => p.key === key);
    if (!preset) return;
    setActivePreset(key);
    setActivePresetLabel(preset.label);
    setUseCorrectedUnit(false);
    setInspectedFilingId(null);
    if (key === 'tarangini') {
      setRawJsonText(null);
    } else {
      setRawJsonText(preset.getJsonText());
    }
  };

  const handleApplyRawJson = (text: string, label: string) => {
    setActivePreset('custom');
    setActivePresetLabel(label);
    setUseCorrectedUnit(false);
    setInspectedFilingId(null);
    setRawJsonText(text);
  };

  const handleResetDefault = () => handleSelectPreset('tarangini');

  const inspectedFiling = useMemo(() => {
    if (!inspectedFilingId || !analysis.ok) return null;
    return analysis.filings.find((f) => f.id === inspectedFilingId) ?? null;
  }, [inspectedFilingId, analysis]);



  return (
    <div className="publication min-h-screen">
      <Header onOpenDatasetModal={() => setDatasetModalOpen(true)} />
      {/* Active edge-case dataset banner when not on default */}
      {activePreset !== 'tarangini' && (
        <div className="border-b border-teal-200 bg-teal-50/80 px-4 py-2 text-xs text-teal-900 no-print">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 sm:px-2">
            <span>
              Viewing dataset: <strong>{activePresetLabel}</strong>
            </span>
            <button
              type="button"
              onClick={handleResetDefault}
              className="font-semibold text-teal-800 underline underline-offset-2 hover:text-teal-950"
            >
              Return to Tarangini Packaging
            </button>
          </div>
        </div>
      )}

      <main key={activePresetLabel + rawJsonText} className="report">
        {!analysis.ok ? (
          <ErrorStateView
            error={analysis}
            onResetDefault={handleResetDefault}
            onOpenDatasetModal={() => setDatasetModalOpen(true)}
          />
        ) : analysis.isEmpty ? (
          <EmptyStateView
            analysis={analysis}
            onResetDefault={handleResetDefault}
            onOpenDatasetModal={() => setDatasetModalOpen(true)}
          />
        ) : (
          <>
            <Story changeUnit={setUnit} data={analysis} unit={unit} preview={useCorrectedUnit} toggle={setUseCorrectedUnit} inspect={setInspectedFilingId} />
            <details><summary>Filing timeline <span>{analysis.cleanFilingCount} records</span></summary>
            <CompanyTimeline
              timeline={analysis.timeline}
              anomalies={analysis.anomalies}
              unit={unit}
              useCorrectedUnit={useCorrectedUnit}
              onInspectFilingId={(fid) => setInspectedFilingId(fid)}
            />
            </details>
            <details><summary>Data checks <span>{analysis.anomalies.length} findings</span></summary>
            <DataQualityPanel
              anomalies={analysis.anomalies}
              onInspectFilingId={(fid) => setInspectedFilingId(fid)}
            />

            </details><details><summary>Annual statements</summary><FinancialTable
              series={analysis.financialSeries}
              unit={unit}
              useCorrectedUnit={useCorrectedUnit}
              onInspectFilingId={(fid) => setInspectedFilingId(fid)}
            />

            </details>
          </>
        )}
      </main>

      <footer>FileSure &nbsp; / &nbsp; {analysis.ok && analysis.datasetNote} Files stay in your browser.</footer>

      <DatasetModal
        open={datasetModalOpen}
        activePreset={activePreset}
        onClose={() => setDatasetModalOpen(false)}
        onSelectPreset={handleSelectPreset}
        onApplyRawJson={handleApplyRawJson}
      />

      <FilingInspectorDrawer
        filing={inspectedFiling}
        anomalies={analysis.ok ? analysis.anomalies : []}
        onClose={() => setInspectedFilingId(null)}
      />
    </div>
  );
}
