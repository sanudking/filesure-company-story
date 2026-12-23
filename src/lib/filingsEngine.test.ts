import { describe, expect, it } from 'vitest';
import { TARANGINI_FILINGS } from '../data/taranginiFilings';
import { analyzeCompanyDataset, parseAndAnalyzeJson } from './filingsEngine';
import { DATASET_PRESETS } from './sampleDatasets';

describe('filingsEngine — Tarangini Packaging full audit', () => {
  const result = analyzeCompanyDataset(TARANGINI_FILINGS);

  it('succeeds and identifies company metadata accurately', () => {
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.isEmpty).toBe(false);
    expect(result.companyName).toBe('Tarangini Packaging Private Limited');
    expect(result.rawFilingCount).toBe(19);
    // 19 raw filings minus 1 merged duplicate (S1081) = 18 unique filings
    expect(result.cleanFilingCount).toBe(18);
    expect(result.incorporationDate).toBe('2016-07-11');
    expect(result.initialCapitalInr).toBe(100000);
    expect(result.totalEquityRaisedInr).toBe(4500000);
  });

  it('detects all 7 planted data quality anomalies', () => {
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const categories = new Set(result.anomalies.map((a) => a.category));
    expect(categories.has('MIXED_UNITS')).toBe(true);
    expect(categories.has('DUPLICATE_FILING')).toBe(true);
    expect(categories.has('MISSING_FY')).toBe(true);
    expect(categories.has('REVISED_FILING')).toBe(true);
    expect(categories.has('LOAN_DATE_ANOMALY')).toBe(true);
    expect(categories.has('SUSPECTED_UNIT_ERROR')).toBe(true);
    expect(categories.has('OUT_OF_ORDER')).toBe(true);
  });

  it('normalizes mixed units and uses revised FY 2021-22 filing S1171', () => {
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const fy16 = result.financialSeries.find((p) => p.fy === '2016-17');
    const fy20 = result.financialSeries.find((p) => p.fy === '2020-21');
    const fy21 = result.financialSeries.find((p) => p.fy === '2021-22');
    const fy22 = result.financialSeries.find((p) => p.fy === '2022-23');
    const fy23 = result.financialSeries.find((p) => p.fy === '2023-24');
    const fy24 = result.financialSeries.find((p) => p.fy === '2024-25');

    expect(fy16?.revenueLakhs).toBeCloseTo(18.4, 2);
    expect(fy16?.profitLakhs).toBeCloseTo(-3.1, 2);

    expect(fy20?.isMissing).toBe(true);
    expect(fy20?.revenueLakhs).toBeNull();

    expect(fy21?.filingId).toBe('S1171');
    expect(fy21?.revenueLakhs).toBeCloseTo(412.9, 2);
    expect(fy21?.profitLakhs).toBeCloseTo(29.8, 2);
    expect(fy21?.isRevised).toBe(true);

    expect(fy22?.revenueLakhs).toBeCloseTo(638.0, 2);
    expect(fy22?.profitLakhs).toBeCloseTo(54.0, 2);

    expect(fy23?.hasSuspectedUnitError).toBe(true);
    expect(fy23?.revenueLakhs).toBeCloseTo(8.91, 2);
    expect(fy23?.correctedRevenueLakhs).toBeCloseTo(891.0, 2);

    expect(fy24?.revenueLakhs).toBeCloseTo(1124.6, 2);
    expect(fy24?.profitLakhs).toBeCloseTo(102.3, 2);
  });

  it('tracks active vs former directors accurately', () => {
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const active = result.directors.filter((d) => d.status === 'active').map((d) => d.name);
    const former = result.directors.filter((d) => d.status === 'former').map((d) => d.name);
    expect(active).toEqual(['Farah Khan', 'Meera Joshi']);
    expect(former).toEqual(['Arvind Rao']);
  });
});

describe('filingsEngine — Edge cases', () => {
  it('handles empty filings cleanly', () => {
    const preset = DATASET_PRESETS.find((p) => p.key === 'empty')!;
    const res = parseAndAnalyzeJson(preset.getJsonText());
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.isEmpty).toBe(true);
      expect(res.companyName).toBe('Narmada Agro Ventures Private Limited');
    }
  });

  it('handles broken JSON syntax gracefully', () => {
    const preset = DATASET_PRESETS.find((p) => p.key === 'invalid_syntax')!;
    const res = parseAndAnalyzeJson(preset.getJsonText());
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errorType).toBe('SYNTAX_ERROR');
    }
  });

  it('handles schema errors gracefully', () => {
    const preset = DATASET_PRESETS.find((p) => p.key === 'invalid_schema')!;
    const res = parseAndAnalyzeJson(preset.getJsonText());
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errorType).toBe('SCHEMA_ERROR');
    }
  });

  it('handles very long datasets (120+ filings) without errors', () => {
    const preset = DATASET_PRESETS.find((p) => p.key === 'very_long')!;
    const res = parseAndAnalyzeJson(preset.getJsonText());
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.cleanFilingCount).toBeGreaterThan(100);
      expect(res.missingFinancialYears).toContain('2009-10');
    }
  });
});

describe('Evidence and sensitivity', () => {
  const result = analyzeCompanyDataset(TARANGINI_FILINGS);
  if (!result.ok) throw Error(result.message);
  const rows = result.financialSeries;
  it('keeps the filed amount separate from the unit hypothesis', () => {
    const row = rows.find(r => r.filingId === 'S1239')!;
    expect(row.revenueLakhs).toBe(8.91);
    expect(row.correctedRevenueLakhs).toBeCloseTo(891);
    expect(row.correctedProfitLakhs).toBeCloseTo(77);
    expect(row.marginPct).toBeCloseTo(row.correctedMarginPct!);
    expect(result.latestFinancial?.yoyRevenuePct).toBeCloseTo(12521.8, 1);
    expect(result.latestFinancial?.correctedYoyRevenuePct).toBeCloseTo(26.2, 1);
  });
  it('does not bridge a missing year to compute growth', () => {
    expect(rows.find(r => r.fy === '2021-22')?.yoyRevenuePct).toBeNull();
  });
  it('preserves both source dates but counts the account once', () => {
    expect(rows.filter(r => r.filingId === 'S1081')).toHaveLength(1);
    expect(result.filings.find(r=>r.id==='S1081')?.mergedRawEntries.map(r=>r.filed))
      .toEqual(['29/10/2019','2019-10-29']);
  });
  it.each([{unit:'USD'}, {financial_year:'2023-27'}, {profit:'unknown'}, {directors:[{}]}])(
    'rejects unsafe row values %o', patch => {
      const res = analyzeCompanyDataset({filings:[{...TARANGINI_FILINGS.filings[1], ...patch}]});
      expect(res.ok).toBe(false);
    }
  );
});
