import { TARANGINI_FILINGS } from '../data/taranginiFilings';
import type { RawCompanyDataset, RawFiling } from '../types/filings';

export type PresetKey = 'tarangini' | 'empty' | 'invalid_syntax' | 'invalid_schema' | 'very_long';

export interface DatasetPreset {
  key: PresetKey;
  label: string;
  shortDesc: string;
  badge: string;
  getJsonText: () => string;
}

function generateLongDataset(): RawCompanyDataset {
  const filings: RawFiling[] = [];
  let seq = 2001;

  filings.push({
    id: `L${seq++}`,
    form: 'Incorporation',
    filed: '2001-04-12',
    financial_year: null,
    directors: ['Rajeshwar Kulkarni', 'Nandini Deshmukh', 'Prakash Iyer'],
    capital_inr: 500000,
  });

  const directorsPool = [
    'Vikramaditya Mehta',
    'Ananya Subramanian',
    'Siddharth Chatterjee',
    'Kavita Nair',
    'Rohan Malhotra',
    'Deepika Sengupta',
  ];

  let revenueLakhs = 42;
  let shareholders = 3;

  for (let year = 2001; year <= 2024; year++) {
    const fy = `${year}-${String((year + 1) % 100).padStart(2, '0')}`;

    // Intentionally leave 2009-10 missing to demonstrate gap detection at scale
    if (year !== 2009) {
      const growth = year === 2008 || year === 2020 ? 0.88 : 1.18 + ((year * 7) % 11) * 0.015;
      revenueLakhs = Number((revenueLakhs * growth).toFixed(1));
      const margin = year === 2008 || year === 2020 ? -0.04 : 0.075 + ((year * 3) % 5) * 0.012;
      const profitLakhs = Number((revenueLakhs * margin).toFixed(1));

      const useCrores = year >= 2018;
      const useRupees = year <= 2003;

      filings.push({
        id: `L${seq++}`,
        form: 'Accounts',
        filed: `${year + 1}-10-28`,
        financial_year: fy,
        unit: useRupees ? 'rupees' : useCrores ? 'crores' : 'lakhs',
        revenue: useRupees
          ? Math.round(revenueLakhs * 100_000)
          : useCrores
          ? Number((revenueLakhs / 100).toFixed(2))
          : revenueLakhs,
        profit: useRupees
          ? Math.round(profitLakhs * 100_000)
          : useCrores
          ? Number((profitLakhs / 100).toFixed(2))
          : profitLakhs,
      });

      // Add a revised filing in 2015-16
      if (year === 2015) {
        filings.push({
          id: `L${seq++}`,
          form: 'Accounts',
          filed: `${year + 1}-12-19`,
          financial_year: fy,
          unit: 'lakhs',
          revenue: Number((revenueLakhs + 14.5).toFixed(1)),
          profit: Number((profitLakhs - 3.2).toFixed(1)),
          note: 'Revised',
        });
      }
    }

    // Annual return
    filings.push({
      id: `L${seq++}`,
      form: 'Annual return',
      filed: `${year + 1}-11-25`,
      financial_year: fy,
      shareholders,
    });

    // Periodic share allotments, loans, and board changes to reach ~125+ filings
    if (year % 4 === 0) {
      shareholders += 2;
      filings.push({
        id: `L${seq++}`,
        form: 'Share allotment',
        filed: `${year}-06-14`,
        financial_year: null,
        shares: 25000,
        raised_inr: 15000000 + (year - 2000) * 500000,
      });
    }

    if (year % 5 === 2) {
      const amt = 25000000 + (year - 2000) * 1000000;
      const lender = year % 2 === 0 ? 'National Commercial Bank' : 'Deccan Industrial Finance';
      filings.push({
        id: `L${seq++}`,
        form: 'Loan registered',
        filed: `${year}-03-10`,
        financial_year: null,
        lender,
        amount_inr: amt,
      });
      filings.push({
        id: `L${seq++}`,
        form: 'Loan repaid',
        filed: `${year + 2}-08-18`,
        financial_year: null,
        lender,
        amount_inr: amt,
      });
    }

    if (year % 4 === 3) {
      const idx = Math.floor((year - 2001) / 4) % directorsPool.length;
      filings.push({
        id: `L${seq++}`,
        form: 'Director joined',
        filed: `${year}-09-05`,
        financial_year: null,
        name: directorsPool[idx],
      });
    }

    // Extra compliance notices to stress-test very long timelines
    filings.push({
      id: `L${seq++}`,
      form: 'Board resolution',
      filed: `${year}-07-19`,
      financial_year: fy,
      note: `Approved annual operating budget and statutory auditor appointment for FY ${fy}`,
    });
    filings.push({
      id: `L${seq++}`,
      form: 'GST compliance summary',
      filed: `${year}-12-05`,
      financial_year: fy,
      note: `Quarterly statutory return reconciliation filed for FY ${fy}`,
    });
  }

  return {
    note: 'Synthetic 24-year stress-test dataset with 120+ corporate filings.',
    company: 'Vindhya Precision Components & Industrial Logistics Private Limited',
    filings,
  };
}

export const DATASET_PRESETS: DatasetPreset[] = [
  {
    key: 'tarangini',
    label: 'Tarangini Packaging (Official Sample)',
    shortDesc: '19 raw filings · 7+ planted data quality anomalies',
    badge: 'Default',
    getJsonText: () => JSON.stringify(TARANGINI_FILINGS, null, 2),
  },
  {
    key: 'very_long',
    label: 'Very Long History (120+ Filings)',
    shortDesc: '24 financial years · stress-tests charts, filters & pagination',
    badge: 'Edge Case',
    getJsonText: () => JSON.stringify(generateLongDataset(), null, 2),
  },
  {
    key: 'empty',
    label: 'Empty Filings Array',
    shortDesc: 'Valid company wrapper with 0 filings recorded',
    badge: 'Edge Case',
    getJsonText: () =>
      JSON.stringify(
        {
          note: 'Newly incorporated shell entity with no filings yet.',
          company: 'Narmada Agro Ventures Private Limited',
          filings: [],
        },
        null,
        2
      ),
  },
  {
    key: 'invalid_syntax',
    label: 'Broken JSON Syntax',
    shortDesc: 'Malformed JSON string to test graceful error state',
    badge: 'Edge Case',
    getJsonText: () => `{
  "company": "Broken Payload Private Limited",
  "filings": [
    { "id": "S1001", "form": "Incorporation", "filed": "2020-01-01",
  ]
}`,
  },
  {
    key: 'invalid_schema',
    label: 'Wrong Schema (Missing Filings)',
    shortDesc: 'Valid JSON but missing required "filings" array',
    badge: 'Edge Case',
    getJsonText: () =>
      JSON.stringify(
        {
          company: 'Incomplete Schema LLP',
          status: 'Active',
        },
        null,
        2
      ),
  },
];
